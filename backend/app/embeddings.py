"""Question classification with embeddings (Vertex AI text-embedding-005).

Each application question is embedded and compared (cosine) with the example wordings in intents.py; an intent's
score is its closest example. The result only says WHICH question it is: the extension's rules still compute the
answer from the profile. The extension sends the intent its own rules found, and the embedding result is used only
when it is clearly better:
  - rules found nothing: the best intent when it is close to an example and clearly ahead of the runner-up
    (a slightly lower score is enough when the lead is large);
  - rules found a different intent: only when the embedding match is strong and well ahead of the rules' own intent
    (this catches wordings like Nasdaq's "…restrictions that could limit your availability", which rules read as a
    start-date question). Intents the embeddings have no examples for are never overruled.
Wordings listed in intents.CORRECTIONS get their fixed intent first. Demographic, consent and conditional questions
always stay with the rules. Thresholds are calibrated with
`python -m eval.run` against held-out wordings (eval/cases.json).
"""
import asyncio
import hashlib
import json
import os
import re
import unicodedata
from collections import OrderedDict
from typing import Protocol

import numpy as np

from .intents import CORRECTIONS, INTENTS, KEEP_RULES, RULES_ALIAS, RULES_ONLY
from .settings import settings


def _env(name: str, fallback: float) -> float:
    try:
        return float(os.environ.get(name) or fallback)
    except ValueError:
        return fallback


ACCEPT = _env("CLASSIFY_ACCEPT", 0.80)            # rules found nothing: minimum similarity …
MARGIN = _env("CLASSIFY_MARGIN", 0.03)            # … and lead over the next intent,
ACCEPT_LEADING = _env("CLASSIFY_ACCEPT_LEADING", 0.76)  # or this similarity …
MARGIN_LEADING = _env("CLASSIFY_MARGIN_LEADING", 0.06)  # … with this larger lead.
OVERRIDE = _env("CLASSIFY_OVERRIDE", 0.86)        # rules disagree: minimum similarity …
LEAD = _env("CLASSIFY_LEAD", 0.06)                # … and lead over the rules' intent.


def thresholds() -> dict[str, float]:
    return {"accept": ACCEPT, "margin": MARGIN, "acceptLeading": ACCEPT_LEADING, "marginLeading": MARGIN_LEADING,
            "override": OVERRIDE, "lead": LEAD}


# Changes whenever a result could change, so the extension knows to drop the results it cached.
VERSION = hashlib.sha1(json.dumps([INTENTS, sorted(KEEP_RULES), RULES_ALIAS, sorted(RULES_ONLY), CORRECTIONS, thresholds(), settings.embedding_model],
                                  sort_keys=True).encode()).hexdigest()[:10]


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


def _unit(rows) -> np.ndarray:
    m = np.asarray(rows, dtype=np.float32)
    return m / np.maximum(np.linalg.norm(m, axis=-1, keepdims=True), 1e-9)


_CORRECTIONS = [(re.compile(pattern), intent) for pattern, intent in CORRECTIONS]


def correction(question: str, rules_intent: str | None) -> dict | None:
    """The fixed result for a wording listed in intents.CORRECTIONS, or None."""
    if (rules_intent or "UNKNOWN") in RULES_ONLY:
        return None
    text = normalize(question)
    for pattern, intent in _CORRECTIONS:
        if pattern.search(text):
            return {"intent": intent, "match": intent, "score": 1.0, "margin": 1.0, "corrected": True}
    return None


def decide(best: dict[str, float], rules_intent: str | None) -> dict:
    """The intent to use instead of the rules' (or None to keep the rules), with the numbers behind it."""
    ranked = sorted(best.items(), key=lambda kv: kv[1], reverse=True)
    (top, score), runner = ranked[0], (ranked[1][1] if len(ranked) > 1 else 0.0)
    result = {"intent": None, "match": top, "score": round(score, 4), "margin": round(score - runner, 4)}
    rules = rules_intent or "UNKNOWN"
    anchor = RULES_ALIAS.get(rules, rules)  # the rules' essay intents are the embeddings' OPEN_ENDED
    if rules in RULES_ONLY or top in KEEP_RULES or top == anchor:
        return result
    if rules == "UNKNOWN":
        margin = score - runner
        if (score >= ACCEPT and margin >= MARGIN) or (score >= ACCEPT_LEADING and margin >= MARGIN_LEADING):
            result["intent"] = top
        return result
    if anchor not in best:  # no examples to compare the rules' intent with: the rules stay
        return result
    result["rulesScore"] = round(best[anchor], 4)
    if score >= OVERRIDE and score - best[anchor] >= LEAD:
        result["intent"] = top
    return result


class Classifier:
    def __init__(self, embedder: Embedder, cache_size: int = 5000) -> None:
        self.embedder = embedder
        self._intents = list(INTENTS)
        self._examples: np.ndarray | None = None   # one unit vector per example wording, grouped by intent
        self._starts = np.cumsum([0] + [len(INTENTS[i]) for i in self._intents[:-1]])
        self._lock = asyncio.Lock()
        self._cache: OrderedDict[str, np.ndarray] = OrderedDict()
        self._cache_size = cache_size

    async def _load(self) -> np.ndarray:
        # The example embeddings are computed once per server instance.
        async with self._lock:
            if self._examples is None:
                self._examples = _unit(await self.embedder.embed([t for i in self._intents for t in INTENTS[i]]))
        return self._examples

    async def _vectors(self, questions: list[str]) -> np.ndarray:
        keys = [normalize(q) for q in questions]
        missing = list(dict.fromkeys(k for k in keys if k not in self._cache))
        if missing:
            for key, v in zip(missing, _unit(await self.embedder.embed(missing))):
                self._cache[key] = v
                while len(self._cache) > self._cache_size:
                    self._cache.popitem(last=False)
        for k in keys:
            self._cache.move_to_end(k)
        return np.stack([self._cache[k] for k in keys])

    async def scores(self, questions: list[str]) -> list[dict[str, float]]:
        """Each question's similarity to each intent (its closest example)."""
        examples = await self._load()
        best = np.maximum.reduceat((await self._vectors(questions)) @ examples.T, self._starts, axis=1)
        return [dict(zip(self._intents, map(float, row))) for row in best]

    async def classify(self, items: list[dict]) -> list[dict]:
        fixed = [correction(i["question"], i.get("rules")) for i in items]
        todo = [i for i, f in zip(items, fixed) if f is None]
        scores = iter(await self.scores([i["question"] for i in todo]) if todo else [])
        return [{"id": item["id"], **(f or decide(next(scores), item.get("rules")))} for item, f in zip(items, fixed)]

    async def explain(self, items: list[dict], top: int = 5) -> list[dict]:
        """classify() plus the best few intents and scores, for the admin question lab."""
        scores = await self.scores([i["question"] for i in items])
        return [{"id": item.get("id"), "top": [{"intent": k, "score": round(v, 4)} for k, v in sorted(best.items(), key=lambda kv: kv[1], reverse=True)[:top]],
                 **(correction(item["question"], item.get("rules")) or decide(best, item.get("rules")))} for item, best in zip(items, scores)]
