"""JobFiller AI tasks (LangChain prompts), the chat model in llm.py, and server-side matching fixes."""
import json
import re
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient
from langchain_core.messages import AIMessage, HumanMessage
from langchain_core.runnables import RunnableLambda

from app import ai_tasks, embeddings, intents, llm, main
from app import supabase as db
from app.embeddings import Classifier
from app.settings import settings
from tests.test_api import WordEmbedder

ENGINE = (Path(__file__).resolve().parents[2] / "extension" / "question-engine.js").read_text()


def openai_reply(content, finish="stop", refusal=None, **usage):
    return {"id": "x", "object": "chat.completion", "created": 1, "model": "gpt-6-luna",
            "choices": [{"index": 0, "finish_reason": finish, "message": {"role": "assistant", "content": content, "refusal": refusal}}],
            "usage": {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0, **usage}}


@pytest.fixture
def api(monkeypatch):
    """The API with a signed-in user, and OpenAI (through the real LangChain ChatOpenAI) answering from `replies`."""
    object.__setattr__(settings, "anon_key", "pub")
    object.__setattr__(settings, "openai_key", "sk-test")
    object.__setattr__(settings, "ai_provider", "openai")
    object.__setattr__(settings, "ai_model", "")
    main.app.state.classifier = Classifier(WordEmbedder())
    main._recent.clear()
    sent, replies, usage, refunds = [], [], [], []

    async def user_of(h):
        return {"id": "u1", "email": "a@example.com"} if h == "Bearer good" else None

    async def rpc(name, args):
        if name == "refund_ai_response":
            refunds.append(args)
        return "ok"

    async def insert(table, row, **k):
        usage.append(row)

    async def role_of(email):
        return None

    def handler(request):
        sent.append(json.loads(request.content))
        status, body = replies.pop(0)
        return httpx.Response(status, json=body)
    monkeypatch.setattr(llm, "OPENAI_HTTP", httpx.AsyncClient(transport=httpx.MockTransport(handler)))
    monkeypatch.setattr(db, "user_of", user_of)
    monkeypatch.setattr(db, "rpc", rpc)
    monkeypatch.setattr(db, "insert", insert)
    monkeypatch.setattr(main, "role_of", role_of)
    yield TestClient(main.app), sent, replies, usage, refunds
    object.__setattr__(settings, "ai_provider", "openai")


def ask(client, task, data):
    return client.post("/v1/ai", headers={"authorization": "Bearer good"}, json={"task": task, "input": data})


PROFILE = {"jobTitle": "Data Engineer",
           "workHistory": [{"title": "Engineer", "company": "Acme", "startDate": "2020-01", "current": True, "employmentType": "Contract",
                            "description": "• Scaled Kafka pipelines to 2M events/s\n• Cut costs 30%\n• Three\n• Four\n• FIFTH BULLET"}],
           "education": [{"school": "Waterloo", "degree": "BMath", "fieldOfStudy": "CS", "startDate": "2014", "endDate": "2018", "gpa": "3.9"}],
           "technicalSkills": ["Kafka", "Python"]}


def test_answers_prompt_template():
    task = ai_tasks.TASKS["answers"]
    system, human = task.messages({"candidate": PROFILE, "resumeText": "RESUME TEXT", "job": {"jobTitle": "Data Engineer", "company": "Beta", "description": "Build   streaming systems."},
                                   "questions": [{"id": "a", "question": "Why are you a fit?", "kind": "essay"}]})
    assert system.content == ai_tasks.ANSWER_SYSTEM
    assert human.content.startswith("Candidate:\nHeadline: Data Engineer\nExperience:\n- Engineer, Acme (2020-01–now): Scaled Kafka pipelines to 2M events/s; Cut costs 30%; Three; Four\n"
                                    "Education:\n- BMath, CS, Waterloo (2014–2018)\nSkills: Kafka, Python\nJob: Data Engineer at Beta\nBuild streaming systems.\nQuestions")
    assert not re.search(r"FIFTH BULLET|RESUME TEXT|Contract|3\.9", human.content)
    # No experience bullets: a short résumé excerpt instead (page numbers dropped).
    _, human = task.messages({"candidate": {"workHistory": [{"title": "Engineer", "company": "Acme"}]}, "resumeText": "Alex Doe\n\nPage 1 of 2\n• Scaled Kafka\n" + "x" * 5000,
                              "questions": [{"id": "a", "question": "q"}]})
    assert "Resume:\nAlex Doe\n• Scaled Kafka" in human.content and len(human.content) < 3600
    # Consent questions never reach the model.
    with pytest.raises(ValueError):
        task.messages({"questions": [{"id": "c", "question": "Privacy", "kind": "choice", "options": ["I agree", "No"]}]})


def test_resume_prompt_template():
    system, human = ai_tasks.TASKS["cv"].messages({"resumeText": "Jordan {curly} Rivers"})
    assert system.content.endswith(json.dumps(ai_tasks.PROFILE_SCHEMA, separators=(",", ":")))
    assert re.fullmatch(r"Today is \d{4}-\d\d\.\n<resume_text>\nJordan \{curly\} Rivers\n</resume_text>", human.content)
    with pytest.raises(ValueError):
        ai_tasks.TASKS["cv"].messages({"resumeText": " "})


def test_answers_are_cleaned():
    data = {"questions": [{"id": "a", "question": "Years?", "kind": "text"}, {"id": "b", "question": "Kafka?", "kind": "choice", "options": ["Yes", "No"]},
                          {"id": "c", "question": "Relocate?", "kind": "choice", "options": ["Yes", "No"]}, {"id": "e", "question": "Tell us", "kind": "essay", "maxLength": 21}]}
    reply = {"answers": [{"id": "a", "answer": 6}, {"id": "b", "answer": "yes"}, {"id": "c", "answer": "Maybe"}, {"id": "zz", "answer": "x"},
                         {"id": "e", "answer": "One. Two! Three? Four. Five. Six."}]}
    assert ai_tasks.finish_answers(reply, data)["answers"] == [{"id": "a", "answer": "6"}, {"id": "b", "answer": "Yes"}, {"id": "e", "answer": "One. Two! Three? Four"}]
    assert ai_tasks.pick_option(["Bachelor's degree in Computer Science", "Master's"], "bachelor s degree in computer") == "Bachelor's degree in Computer Science"
    assert ai_tasks.pick_option(["A", "B"], "Option 2") == "B"


def test_tasks_run_through_langchain_openai(api):
    client, sent, replies, usage, _ = api
    replies.append((200, openai_reply('{"answers":[{"id":"q1","answer":"no"}]}', prompt_tokens=900, completion_tokens=20, prompt_tokens_details={"cached_tokens": 512})))
    r = ask(client, "answers", {"candidate": PROFILE, "questions": [{"id": "q1", "question": "Licence?", "kind": "choice", "options": ["Yes", "No"]}]})
    assert r.status_code == 200, r.text
    assert json.loads(r.json()["content"]) == {"answers": [{"id": "q1", "answer": "No"}]}
    assert r.json()["model"] == "gpt-6-luna" and r.json()["usage"]["prompt_tokens"] == 900
    body = sent[0]
    assert body["model"] == "gpt-6-luna" and body["reasoning_effort"] == "low" and body["max_completion_tokens"] == 2000
    assert body["prompt_cache_key"] == "u1:answers" and body["messages"][0]["content"] == ai_tasks.ANSWER_SYSTEM
    assert body["response_format"]["json_schema"]["name"] == "application_answers" and body["response_format"]["json_schema"]["strict"] is True
    assert usage[0] == {"user_id": "u1", "task": "answers", "model": "gpt-6-luna", "input_tokens": 900, "cached_tokens": 512, "output_tokens": 20}
    # A résumé read.
    replies.append((200, openai_reply('{"firstName":"Jordan"}')))
    r = ask(client, "cv", {"resumeText": "Jordan Rivers"})
    assert json.loads(r.json()["content"]) == {"firstName": "Jordan"} and sent[1]["max_completion_tokens"] == 8000
    assert ask(client, "cv", {"resumeText": ""}).status_code == 400
    assert ask(client, "nope", {"x": 1}).status_code == 400


def test_old_extensions_prompt_still_works(api):
    client, sent, replies, *_ = api
    replies.append((200, openai_reply('{"answers":[]}')))
    r = client.post("/v1/ai", headers={"authorization": "Bearer good"},
                    json={"task": "answers", "system": "s", "user": "u", "schema": ai_tasks.ANSWERS_SCHEMA, "name": "application_answers"})
    assert r.status_code == 200 and json.loads(r.json()["content"]) == {"answers": []}
    assert [m["content"] for m in sent[0]["messages"]] == ["s", "u"]


def test_failures_are_reported_and_refunded(api):
    client, sent, replies, usage, refunds = api
    q = {"questions": [{"id": "q1", "question": "x"}]}
    replies.append((200, openai_reply('{"answers":', finish="length")))
    assert ask(client, "answers", q).status_code == 422 and not refunds          # cut off: the model did work
    replies.append((200, openai_reply(None, refusal="no")))
    assert ask(client, "answers", q).json()["error"] == "The AI declined the request."
    replies.append((500, {"error": {"message": "down"}}))
    assert ask(client, "answers", q).status_code == 502 and len(refunds) == 1    # provider down: given back


class FakeGemini:
    """Stands in for ChatGoogleGenerativeAI's structured output: the raw message carries Gemini's metadata."""

    def __init__(self, finish="STOP", parsed=None):
        self.finish, self.parsed = finish, parsed

    def with_structured_output(self, schema, **kwargs):
        assert "strict" not in kwargs and kwargs["method"] == "json_schema" and schema["title"]
        raw = AIMessage("", response_metadata={"finish_reason": self.finish},
                        usage_metadata={"input_tokens": 100, "output_tokens": 15, "total_tokens": 115, "input_token_details": {"cache_read": 40}})
        return RunnableLambda(lambda _: {"raw": raw, "parsed": self.parsed, "parsing_error": None})


async def test_gemini_model_and_replies():
    object.__setattr__(settings, "ai_provider", "gemini")
    object.__setattr__(settings, "gcp_project", "proj")
    try:
        model = llm.chat_model(2000)
        assert type(model).__name__ == "ChatGoogleGenerativeAI" and model.model.endswith("gemini-3.1-flash-lite")
        assert model.vertexai and model.project == "proj" and model.location == "global" and model.max_output_tokens == 4000
        r = await llm.complete([HumanMessage("q")], ai_tasks.ANSWERS_SCHEMA, "application_answers", model=FakeGemini(parsed={"answers": []}))
        assert r.reply == {"answers": []} and r.usage["prompt_tokens"] == 100 and r.usage["prompt_tokens_details"]["cached_tokens"] == 40
        for finish, message in (("MAX_TOKENS", "cut off"), ("SAFETY", "declined")):
            with pytest.raises(llm.LLMError, match=message):
                await llm.complete([HumanMessage("q")], {}, "x", model=FakeGemini(finish, {"answers": []}))
    finally:
        object.__setattr__(settings, "ai_provider", "openai")


async def test_corrections_and_client_settings(api, monkeypatch):
    client, *_ = api
    monkeypatch.setattr(embeddings, "_CORRECTIONS", [(re.compile(r"\bat least 21\b"), "UNKNOWN")])
    r = client.post("/v1/classify", headers={"apikey": "pub"}, json={"questions": [
        {"id": "a", "question": "Are you at least 21 years old?", "rules": "LEGAL_AGE"},
        {"id": "b", "question": "Are you at least 21?", "rules": "GENDER"},
        {"id": "c", "question": "Do you require visa sponsorship?", "rules": "UNKNOWN"}]})
    a, b, c = r.json()["results"]
    assert a["intent"] == "UNKNOWN" and a["corrected"] and "corrected" not in b and c["id"] == "c"
    assert r.json()["client"] == {"timeoutMs": settings.classify_timeout_ms, "ttlDays": settings.classify_ttl_days}


def test_every_server_intent_is_known_to_the_extension():
    names = set(intents.INTENTS) | {i for _, i in intents.CORRECTIONS} | set(intents.RULES_ALIAS) | intents.RULES_ONLY
    missing = sorted(n for n in names - {"UNKNOWN", "OPEN_ENDED"} if f"'{n}'" not in ENGINE)
    assert not missing, f"question-engine.js does not handle {missing}"


def test_candidate_facts_reach_the_prompt():
    from app.ai_tasks import candidate_brief
    brief = candidate_brief({"jobTitle": "Engineer", "facts": ["Authorized to work without visa sponsorship in: United States", "Needs visa sponsorship to work in any other country: yes", 7]})
    assert "Facts (confirmed by the candidate):\n- Authorized to work without visa sponsorship in: United States\n- Needs visa sponsorship" in brief
    assert "7" not in brief.split("Facts")[1]
