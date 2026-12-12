"""API tests with Supabase, OpenAI, Stripe and Vertex replaced by fakes."""
import json
import re

import httpx
import pytest
from fastapi.testclient import TestClient

from app import llm, main
from app import supabase as db
from app.embeddings import VERSION, Classifier, decide
from app.intents import INTENTS
from app.settings import settings


class WordEmbedder:
    """Bag-of-words vectors: similar wording → similar vectors, enough to exercise the decision logic."""
    async def embed(self, texts):
        out = []
        for t in texts:
            v = [0.0] * 512
            for w in re.findall(r"[a-z]+", t.lower()):
                v[hash(w) % 512] += 1
            out.append(v)
        return out


def fake_openai(monkeypatch, reply: dict) -> None:
    """OpenAI, as LangChain's ChatOpenAI reaches it, answering every request with `reply`."""
    full = {"id": "x", "object": "chat.completion", "created": 1, "model": "m", "usage": {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0}, **reply}
    for c in full["choices"]:
        c.setdefault("index", 0)
        c["message"].setdefault("role", "assistant")
    monkeypatch.setattr(llm, "OPENAI_HTTP", httpx.AsyncClient(transport=httpx.MockTransport(lambda request: httpx.Response(200, json=full))))


@pytest.fixture
def client(monkeypatch):
    object.__setattr__(settings, "anon_key", "pub")
    object.__setattr__(settings, "openai_key", "sk-test")
    main.app.state.classifier = Classifier(WordEmbedder())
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

    fake_openai(monkeypatch, {"choices": [{"message": {"content": "{\"answers\":[]}"}, "finish_reason": "stop"}], "usage": {"prompt_tokens": 3}})
    inserted = []

    async def insert(t, v):
        inserted.append((t, v))
    monkeypatch.setattr(db, "insert", insert)
    r = client.post("/v1/ai", json={"task": "answers", "system": "s", "user": "u", "schema": {"type": "object", "properties": {"answers": {"type": "array", "items": {"type": "string"}}}, "required": ["answers"], "additionalProperties": False}, "name": "application_answers"}, headers={"authorization": "Bearer good"})
    assert r.status_code == 200 and json.loads(r.json()["content"]) == {"answers": []}
    assert calls == ["use_ai_response"] and inserted[0][0] == "ai_usage"


def test_classify_needs_public_key_and_limits(client):
    q = {"questions": [{"id": "a", "question": "Do you require visa sponsorship?", "rules": "UNKNOWN"}]}
    assert client.post("/v1/classify", json=q).status_code == 401
    assert client.post("/v1/classify", json={"questions": []}, headers={"apikey": "pub"}).status_code == 400
    r = client.post("/v1/classify", json=q, headers={"apikey": "pub"})
    assert r.status_code == 200 and r.json()["results"][0]["id"] == "a" and r.json()["version"] == VERSION


def test_decide_rules():
    best = {"NON_COMPETE": 0.93, "AVAILABILITY": 0.70, "OPEN_ENDED": 0.4}
    assert decide(best, "AVAILABILITY")["intent"] == "NON_COMPETE"   # strong, well ahead of the rules' pick
    assert decide({"NON_COMPETE": 0.88, "AVAILABILITY": 0.85}, "AVAILABILITY")["intent"] is None  # too close
    assert decide({"SALARY_EXPECTATION": 0.84, "NOTICE_PERIOD": 0.6}, "UNKNOWN")["intent"] == "SALARY_EXPECTATION"
    assert decide({"SALARY_EXPECTATION": 0.70, "NOTICE_PERIOD": 0.6}, "UNKNOWN")["intent"] is None  # too weak
    assert decide({"OPEN_ENDED": 0.95, "NON_COMPETE": 0.5}, "UNKNOWN")["intent"] is None          # essays stay open
    assert decide({"WORK_AUTHORIZATION": 0.99, "GENDER": 0.1}, "GENDER")["intent"] is None        # rules-only intents
    # A slightly lower score is enough with a large lead, never with a small one.
    assert decide({"RELOCATION": 0.785, "WORK_ARRANGEMENT": 0.69}, "UNKNOWN")["intent"] == "RELOCATION"
    assert decide({"RELOCATION": 0.785, "WORK_ARRANGEMENT": 0.76}, "UNKNOWN")["intent"] is None
    # Essays and experience questions never replace the rules.
    assert decide({"TECHNOLOGY_EXPERIENCE": 0.95, "OPEN_ENDED": 0.5}, "UNKNOWN")["intent"] is None
    # The rules' essay intents are compared with OPEN_ENDED, not with nothing.
    assert decide({"WORK_AUTHORIZATION": 0.90, "OPEN_ENDED": 0.88}, "MOTIVATION")["intent"] is None
    assert decide({"WORK_AUTHORIZATION": 0.90, "OPEN_ENDED": 0.60}, "MOTIVATION")["intent"] == "WORK_AUTHORIZATION"
    # A rules intent the embeddings have no examples for is never overruled.
    assert decide({"WORK_AUTHORIZATION": 0.99, "OPEN_ENDED": 0.1}, "SOMETHING_NEW")["intent"] is None


async def test_classifier_matches_examples():
    c = Classifier(WordEmbedder())
    [r] = await c.classify([{"id": "1", "question": INTENTS["NON_COMPETE"][0], "rules": "UNKNOWN"}])
    assert r["match"] == "NON_COMPETE" and r["score"] > 0.99
    [e] = await c.explain([{"id": "1", "question": INTENTS["SALARY_EXPECTATION"][0], "rules": "UNKNOWN"}])
    assert e["top"][0]["intent"] == "SALARY_EXPECTATION" and len(e["top"]) == 5 and e["intent"] == "SALARY_EXPECTATION"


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


def test_admin_requires_allowlisted_email(client, monkeypatch):
    monkeypatch.setenv("ADMIN_EMAILS", "boss@example.com")
    assert client.get("/v1/admin/health").status_code == 401
    assert client.get("/v1/admin/health", headers={"authorization": "Bearer good"}).status_code == 403


def test_admin_overview_aggregates(client, monkeypatch):
    monkeypatch.setenv("ADMIN_EMAILS", "A@example.com")
    now = "2026-12-07T12:00:00+00:00"

    async def users():
        return [{"id": "u1", "email": "a@example.com", "created_at": now, "last_sign_in_at": now},
                {"id": "u2", "email": "b@example.com", "created_at": now, "last_sign_in_at": None}]

    async def rows(table, cols, params=None, page=1000):
        return {"accounts": [{"user_id": "u1", "plan": "pro", "ai_used": 1900, "period_start": now, "plan_renews_at": None, "created_at": now},
                             {"user_id": "u2", "plan": "free", "ai_used": 3, "period_start": now, "plan_renews_at": None, "created_at": now}],
                "ai_usage": [{"user_id": "u1", "at": now, "task": "answers", "input_tokens": 1_000_000, "cached_tokens": 500_000, "output_tokens": 100_000}],
                "classify_daily": []}[table]
    monkeypatch.setattr(db, "list_users", users)
    monkeypatch.setattr(db, "select_all", rows)
    r = client.get("/v1/admin/overview", headers={"authorization": "Bearer good"})
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["users"]["total"] == 2 and d["revenue"]["premium"] == 1 and d["revenue"]["mrr"] == 5.99
    assert abs(d["ai"]["cost"] - (0.05 + 0.005 + 0.05)) < 1e-9          # 0.5M input, 0.5M cached, 0.1M output
    assert d["ai"]["nearLimit"][0]["email"] == "a@example.com"


def test_owner_adds_admin_and_admin_ai_is_unlimited(client, monkeypatch):
    from app import admin
    monkeypatch.setenv("ADMIN_EMAILS", "boss@example.com")
    store = []

    async def added(force=False):
        return set(store)
    monkeypatch.setattr(admin, "added_admins", added)

    async def user_of(h):
        return {"Bearer good": {"id": "u1", "email": "a@example.com"}, "Bearer boss": {"id": "b1", "email": "Boss@example.com"}}.get(h)
    monkeypatch.setattr(db, "user_of", user_of)
    # a@example.com is nobody yet; the owner cannot be removed; only owners change the list.
    assert client.get("/v1/admin/me", headers={"authorization": "Bearer good"}).status_code == 403
    assert client.get("/v1/admin/me", headers={"authorization": "Bearer boss"}).json()["role"] == "owner"
    assert client.delete("/v1/admin/admins/boss@example.com", headers={"authorization": "Bearer boss"}).status_code == 409
    store.append("a@example.com")
    assert client.get("/v1/admin/me", headers={"authorization": "Bearer good"}).json()["role"] == "admin"
    assert client.post("/v1/admin/admins", json={"email": "c@example.com"}, headers={"authorization": "Bearer good"}).status_code == 403
    # An admin's AI request skips the allowance check entirely.
    calls = []

    async def rpc(name, args):
        calls.append(name)
        return "limit"
    monkeypatch.setattr(db, "rpc", rpc)

    fake_openai(monkeypatch, {"choices": [{"message": {"content": "{}"}, "finish_reason": "stop"}], "usage": {}})

    async def insert(t, v):
        pass
    monkeypatch.setattr(db, "insert", insert)
    r = client.post("/v1/ai", json={"task": "answers", "system": "s", "user": "u", "schema": {"type": "object", "properties": {}, "required": [], "additionalProperties": False}, "name": "x"}, headers={"authorization": "Bearer good"})
    assert r.status_code == 200 and calls == []


def test_err_accepts_a_message_for_the_user():
    from app.main import err
    r = err("limit", 402, message="You have used this month’s JobFiller AI responses.")
    assert r.status_code == 402 and b'"message"' in r.body and b'"limit"' in r.body
