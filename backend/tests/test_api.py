"""API tests with Supabase, OpenAI, Stripe and Vertex replaced by fakes."""
import json
import math
import re

import pytest
from fastapi.testclient import TestClient

from app import main
from app import supabase as db
from app.embeddings import Classifier
from app.intents import INTENTS
from app.settings import settings


class WordEmbedder:
    """Bag-of-words vectors: similar wording → similar vectors, enough to exercise the decision logic."""
    async def embed(self, texts):
        vocab = {}
        out = []
        for t in texts:
            v = [0.0] * 512
            for w in re.findall(r"[a-z]+", t.lower()):
                v[hash(w) % 512] += 1
            out.append(v)
        return out


@pytest.fixture
def client(monkeypatch):
    object.__setattr__(settings, "anon_key", "pub")
    monkeypatch.setattr(main, "classifier", Classifier(WordEmbedder()))
    main._recent.clear()
    users = {"Bearer good": {"id": "u1", "email": "a@example.com"}}

    async def user_of(h):
        return users.get(h)
    monkeypatch.setattr(db, "user_of", user_of)
    return TestClient(main.app)


def test_auth_required(client):
    for path in ("/v1/ai", "/v1/billing", "/v1/delete-account"):
        assert client.post(path, json={}).status_code == 401


def test_ai_validates_and_counts(client, monkeypatch):
    calls = []

    async def rpc(name, args):
        calls.append(name)
        return "limit" if args["uid"] == "none" else "ok"
    monkeypatch.setattr(db, "rpc", rpc)
    assert client.post("/v1/ai", json={"task": "x"}, headers={"authorization": "Bearer good"}).status_code == 400

    class R:
        status_code = 200
        content = b"1"
        def json(self):
            return {"choices": [{"message": {"content": "{\"answers\":[]}"}, "finish_reason": "stop"}], "usage": {"prompt_tokens": 3}}

    class C:
        async def post(self, *a, **k):
            return R()
    monkeypatch.setattr(db, "client", lambda: C())
    inserted = []

    async def insert(t, v):
        inserted.append((t, v))
    monkeypatch.setattr(db, "insert", insert)
    r = client.post("/v1/ai", json={"task": "answers", "system": "s", "user": "u", "schema": {"type": "object"}, "name": "application_answers"}, headers={"authorization": "Bearer good"})
    assert r.status_code == 200 and r.json()["content"] == "{\"answers\":[]}"
    assert calls == ["use_ai_response"] and inserted[0][0] == "ai_usage"


def test_classify_needs_public_key_and_limits(client):
    q = {"questions": [{"id": "a", "question": "Do you require visa sponsorship?", "rules": "UNKNOWN"}]}
    assert client.post("/v1/classify", json=q).status_code == 401
    assert client.post("/v1/classify", json={"questions": []}, headers={"apikey": "pub"}).status_code == 400
    r = client.post("/v1/classify", json=q, headers={"apikey": "pub"})
    assert r.status_code == 200 and r.json()["results"][0]["id"] == "a"


def test_decide_rules():
    best = {"NON_COMPETE": 0.93, "AVAILABILITY": 0.70, "OPEN_ENDED": 0.4}
    assert Classifier.decide(best, "AVAILABILITY")["intent"] == "NON_COMPETE"   # strong, well ahead of the rules' pick
    assert Classifier.decide({"NON_COMPETE": 0.88, "AVAILABILITY": 0.85}, "AVAILABILITY")["intent"] is None  # too close
    assert Classifier.decide({"SALARY_EXPECTATION": 0.84, "NOTICE_PERIOD": 0.6}, "UNKNOWN")["intent"] == "SALARY_EXPECTATION"
    assert Classifier.decide({"SALARY_EXPECTATION": 0.70, "NOTICE_PERIOD": 0.6}, "UNKNOWN")["intent"] is None  # too weak
    assert Classifier.decide({"OPEN_ENDED": 0.95, "NON_COMPETE": 0.5}, "UNKNOWN")["intent"] is None          # essays stay open
    assert Classifier.decide({"WORK_AUTHORIZATION": 0.99, "GENDER": 0.1}, "GENDER")["intent"] is None        # rules-only intents


async def test_classifier_matches_examples():
    c = Classifier(WordEmbedder())
    [r] = await c.classify([{"id": "1", "question": INTENTS["NON_COMPETE"][0], "rules": "UNKNOWN"}])
    assert r["match"] == "NON_COMPETE" and r["score"] > 0.99


def test_stripe_webhook_updates_plan(client, monkeypatch):
    import hashlib, hmac, time, stripe
    object.__setattr__(settings, "stripe_webhook_secret", "whsec_test")
    payload = json.dumps({"id": "evt_1", "object": "event", "type": "customer.subscription.updated", "data": {"object": {"id": "sub_1", "object": "subscription", "customer": "cus_1", "status": "active"}}})
    t = int(time.time())
    sig = hmac.new(b"whsec_test", f"{t}.{payload}".encode(), hashlib.sha256).hexdigest()
    live = stripe.StripeObject.construct_from({"id": "sub_1", "customer": "cus_1", "status": "active", "items": {"data": [{"current_period_end": t + 86400, "price": {"recurring": {"interval": "year"}}}]}}, "k")
    monkeypatch.setattr(stripe.Subscription, "retrieve", lambda *a, **k: live)
    seen = []

    async def select_one(*a, **k):
        return {"pass_ends_at": None}

    async def update(table, values, **eq):
        seen.append((table, values, eq))
    monkeypatch.setattr(db, "select_one", select_one)
    monkeypatch.setattr(db, "update", update)
    assert client.post("/v1/stripe-webhook", content=payload, headers={"stripe-signature": "t=1,v1=bad"}).status_code == 400
    r = client.post("/v1/stripe-webhook", content=payload, headers={"stripe-signature": f"t={t},v1={sig}", "content-type": "application/json"})
    assert r.status_code == 200
    assert seen[0][1]["plan"] == "pro" and seen[0][1]["plan_interval"] == "year" and seen[0][2] == {"stripe_customer_id": "cus_1"}
