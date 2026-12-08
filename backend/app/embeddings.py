"""Question classification with embeddings (Vertex AI text-embedding-005).

Each application question is embedded and compared (cosine) with the example wordings in intents.py. The result only
says which question it is; the extension's rules still compute the answer from the profile. The extension sends the
intent its own rules found, and the embedding result is used only when it is clearly better:
  - rules found nothing: the best intent if it is close enough to an example and clearly ahead of the runner-up;
  - rules found a different intent: only when the embedding match is strong and well ahead of the rules' intent
    (this catches wordings like Nasdaq's "…restrictions that could limit your availability", which rules read as a
    start-date question).
Demographic, consent and conditional questions always stay with the rules.
"""
import asyncio
import math
import os
import re
import unicodedata
from collections import OrderedDict
from typing import Protocol

from .intents import INTENTS, RULES_ONLY
from .settings import settings

ACCEPT = float(os.environ.get("CLASSIFY_ACCEPT", 0.80))      # rules found nothing: minimum similarity
MARGIN = float(os.environ.get("CLASSIFY_MARGIN", 0.03))      # …and lead over the next intent
OVERRIDE = float(os.environ.get("CLASSIFY_OVERRIDE", 0.86))  # rules disagree: minimum similarity
LEAD = float(os.environ.get("CLASSIFY_LEAD", 0.06))          # …and lead over the rules' intent


def normalize(text: str) -> str:
    t = unicodedata.normalize("NFKC", str(text or "")).lower()
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9+%$ ]+", " ", t)).strip()


class Embedder(Protocol):
    async def embed(self, texts: list[str]) -> list[list[float]]: ...


class VertexEmbedder:
    """Vertex AI text embeddings, authenticated as the Cloud Run service account (Application Default Credentials)."""

    BATCH = 100

    def __init__(self) -> None:
        self._credentials = None

    def _token(self) -> str:
        import google.auth
        import google.auth.transport.requests

        if self._credentials is None:
            self._credentials, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/cloud-platform"])
        if not self._credentials.valid:
            self._credentials.refresh(google.auth.transport.requests.Request())
        return self._credentials.token

    async def embed(self, texts: list[str]) -> list[list[float]]:
        from .supabase import client

        token = await asyncio.to_thread(self._token)
        url = (f"https://{settings.gcp_region}-aiplatform.googleapis.com/v1/projects/{settings.gcp_project}"
               f"/locations/{settings.gcp_region}/publishers/google/models/{settings.embedding_model}:predict")
        out: list[list[float]] = []
        for i in range(0, len(texts), self.BATCH):
            body = {"instances": [{"content": t[:2000], "task_type": "SEMANTIC_SIMILARITY"} for t in texts[i:i + self.BATCH]]}
            r = await client().post(url, json=body, headers={"authorization": f"Bearer {token}"}, timeout=30)
            r.raise_for_status()
            out += [p["embeddings"]["values"] for p in r.json()["predictions"]]
        return out


def _unit(v: list[float]) -> list[float]:
    n = math.sqrt(sum(x * x for x in v)) or 1.0
    return [x / n for x in v]


def _dot(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b))


class Classifier:
    def __init__(self, embedder: Embedder, cache_size: int = 5000) -> None:
        self.embedder = embedder
        self.examples: list[tuple[str, list[float]]] | None = None
        self._lock = asyncio.Lock()
        self._cache: OrderedDict[str, list[float]] = OrderedDict()
        self._cache_size = cache_size

    async def _load(self) -> list[tuple[str, list[float]]]:
        # The example embeddings are computed once per server instance.
        async with self._lock:
            if self.examples is None:
                pairs = [(intent, text) for intent, texts in INTENTS.items() for text in texts]
                vectors = await self.embedder.embed([t for _, t in pairs])
                self.examples = [(intent, _unit(v)) for (intent, _), v in zip(pairs, vectors)]
        return self.examples

    async def _vectors(self, questions: list[str]) -> list[list[float]]:
        keys = [normalize(q) for q in questions]
        missing = list(dict.fromkeys(k for k in keys if k not in self._cache))
        if missing:
            for key, v in zip(missing, await self.embedder.embed(missing)):
                self._cache[key] = _unit(v)
                while len(self._cache) > self._cache_size:
                    self._cache.popitem(last=False)
        for k in keys:
            self._cache.move_to_end(k)
        return [self._cache[k] for k in keys]

    async def scores(self, question: str) -> dict[str, float]:
        examples = await self._load()
        [v] = await self._vectors([question])
        best: dict[str, float] = {}
        for intent, e in examples:
            s = _dot(v, e)
            if s > best.get(intent, -1):
                best[intent] = s
        return best

    @staticmethod
    def decide(best: dict[str, float], rules_intent: str) -> dict:
        ranked = sorted(best.items(), key=lambda kv: kv[1], reverse=True)
        (top, score), runner = ranked[0], (ranked[1][1] if len(ranked) > 1 else 0.0)
        result = {"intent": None, "match": top, "score": round(score, 4), "margin": round(score - runner, 4)}
        rules_intent = rules_intent or "UNKNOWN"
        if rules_intent in RULES_ONLY or top == "OPEN_ENDED" or top == rules_intent:
            return result
        if rules_intent == "UNKNOWN":
            if score >= ACCEPT and score - runner >= MARGIN:
                result["intent"] = top
            return result
        rules_score = best.get(rules_intent, 0.0)
        result["rulesScore"] = round(rules_score, 4)
        if score >= OVERRIDE and score - rules_score >= LEAD:
            result["intent"] = top
        return result

    async def classify(self, items: list[dict]) -> list[dict]:
        examples = await self._load()
        vectors = await self._vectors([i["question"] for i in items])
        out = []
        for item, v in zip(items, vectors):
            best: dict[str, float] = {}
            for intent, e in examples:
                s = _dot(v, e)
                if s > best.get(intent, -1):
                    best[intent] = s
            out.append({"id": item["id"], **self.decide(best, item.get("rules") or "UNKNOWN")})
        return out
