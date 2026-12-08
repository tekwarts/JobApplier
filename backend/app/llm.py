"""The language model behind JobFiller AI, as a LangChain chat model chosen by env vars (no extension release needed).

  AI_PROVIDER=openai  ChatOpenAI, strict JSON Schema, low reasoning effort (OPENAI_API_KEY)
  AI_PROVIDER=gemini  ChatGoogleGenerativeAI on Vertex AI, as the Cloud Run service account (no key; AI_LOCATION)

`complete()` sends a task's messages with its JSON Schema (LangChain structured output) and returns the parsed reply
with the token counts in the OpenAI shape the extension and the ai_usage table read. Another provider is one more
branch in `chat_model()` (e.g. langchain-anthropic's ChatAnthropic). Switching provider or model: set the env vars and
the PRICE_* vars (admin.py) to the new list prices, and check answers on dev first.

Tracing: set LANGSMITH_TRACING=true and LANGSMITH_API_KEY to see every prompt and reply in LangSmith (that sends
users' profile text to LangSmith, so only on dev).
"""
from dataclasses import dataclass, field

from langchain_core.language_models import BaseChatModel
from langchain_core.messages import BaseMessage, HumanMessage

from .settings import settings

DEFAULT_MODELS = {"openai": "gpt-6-luna", "gemini": "gemini-3.1-flash-lite"}
FAILED = "AI request failed. Try again in a moment."
OPENAI_HTTP = None   # an httpx.AsyncClient for ChatOpenAI (tests replace OpenAI with a mock transport)


@dataclass
class Completion:
    reply: dict
    model: str
    usage: dict = field(default_factory=dict)


class LLMError(Exception):
    """A failed request. `message` is safe to show the user; `detail` goes to the log only."""

    def __init__(self, message: str, status: int = 502, detail: str = "", refund: bool = True) -> None:
        super().__init__(message)
        self.message, self.status, self.detail, self.refund = message, status, detail, refund


def model_name() -> str:
    return settings.ai_model or DEFAULT_MODELS.get(settings.ai_provider, DEFAULT_MODELS["openai"])


def chat_model(max_tokens: int = 2000, cache_key: str = "", user: str = "") -> BaseChatModel:
    """The configured chat model. cache_key lets requests sharing a long identical start hit OpenAI's prompt cache."""
    if settings.ai_provider == "gemini":
        from langchain_google_genai import ChatGoogleGenerativeAI
        return ChatGoogleGenerativeAI(model=model_name(), vertexai=True, project=settings.gcp_project, location=settings.ai_location,
                                      max_output_tokens=max_tokens + 2000, max_retries=1, timeout=120)  # + room for its thinking
    from langchain_openai import ChatOpenAI
    extra = {k: v for k, v in (("prompt_cache_key", cache_key), ("user", user)) if v}
    return ChatOpenAI(model=model_name(), api_key=settings.openai_key, reasoning_effort="low", max_tokens=max_tokens,
                      max_retries=1, timeout=120, model_kwargs=extra, http_async_client=OPENAI_HTTP)


def usage(meta: dict | None) -> dict:
    m = meta or {}
    return {"prompt_tokens": m.get("input_tokens", 0), "completion_tokens": m.get("output_tokens", 0),
            "prompt_tokens_details": {"cached_tokens": (m.get("input_token_details") or {}).get("cache_read", 0)},
            "completion_tokens_details": {"reasoning_tokens": (m.get("output_token_details") or {}).get("reasoning", 0)}}


CUT_OFF = {"length", "MAX_TOKENS"}
DECLINED = {"content_filter", "SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION"}


async def complete(messages: list[BaseMessage], schema: dict, name: str, *, max_tokens: int = 2000,
                   cache_key: str = "", user: str = "", model: BaseChatModel | None = None) -> Completion:
    """One structured request: the reply as a dict matching `schema`, or LLMError."""
    strict = {"strict": True} if settings.ai_provider == "openai" else {}
    try:
        model = model or chat_model(max_tokens, cache_key, user)
        structured = model.with_structured_output({"title": name, **schema}, method="json_schema", include_raw=True, **strict)
        out = await structured.ainvoke(messages)
    except Exception as e:  # noqa: BLE001 — every provider raises its own types
        kind = type(e).__name__
        if kind == "LengthFinishReasonError":
            raise LLMError("The AI answer was cut off.", 422, detail=kind, refund=False)
        if kind == "ContentFilterFinishReasonError":
            raise LLMError("The AI declined the request.", 422, detail=kind, refund=False)
        raise LLMError(FAILED, detail=f"{settings.ai_provider} {model_name()} {kind}: {str(e)[:300]}")
    raw = out.get("raw")
    meta = getattr(raw, "response_metadata", {}) or {}
    finish = meta.get("finish_reason") or meta.get("finishReason")
    result = Completion(reply=out.get("parsed"), model=model_name(), usage=usage(getattr(raw, "usage_metadata", None)))
    if finish in DECLINED or type(out.get("parsing_error")).__name__ == "OpenAIRefusalError":
        raise LLMError("The AI declined the request.", 422, detail=str(finish), refund=False)
    if finish in CUT_OFF:
        raise LLMError("The AI answer was cut off.", 422, detail=str(finish), refund=False)
    if not isinstance(result.reply, dict):
        raise LLMError(FAILED, detail=f"{model_name()} unparsable reply: {str(out.get('parsing_error'))[:300]}")
    return result


async def ping() -> bool:
    """Whether the configured model answers (admin Health tab)."""
    reply = await chat_model(50).ainvoke([HumanMessage("Reply OK.")])
    return bool(reply)
