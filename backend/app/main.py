"""JobFiller API (FastAPI on Cloud Run). Supabase stays the sign-in, database and storage; this service holds the
server-side keys (OpenAI, Stripe, Supabase service role), the AI prompts and model, and the question classifier, so
all of these improve without a Chrome Web Store release (see docs/backend-owned.md).

  POST /v1/ai              JobFiller AI (answers, résumé reads), counted against the plan's monthly allowance
  POST /v1/billing         Stripe Checkout (Premium) or the Customer Portal
  POST /v1/stripe-webhook  keeps accounts.plan in step with Stripe (signed by Stripe, no user token)
  POST /v1/delete-account  deletes the caller's account and everything stored for it
  POST /v1/classify        which closed question each application question is (embeddings), not counted
"""
import asyncio
import json
import logging
import re
import time
from collections import defaultdict, deque

import httpx
import stripe
from fastapi import FastAPI, Header, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse
from langchain_core.messages import HumanMessage, SystemMessage

from . import ai_tasks, llm, supabase as db
from .admin import role_of, router as admin_router
from .embeddings import VERSION, Classifier, VertexEmbedder
from .settings import settings

log = logging.getLogger("jobfiller")
app = FastAPI(title="JobFiller API", docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
                   allow_headers=["authorization", "apikey", "content-type", "x-client-info"])

app.state.classifier = Classifier(VertexEmbedder())   # shared with the admin question lab
app.include_router(admin_router)


def err(error: str, status: int, /, **extra) -> JSONResponse:
    # Positional-only, so a caller can pass its own `message=` (402 "limit" replies carry one for the user).
    return JSONResponse({"error": error, **extra}, status_code=status)


@app.get("/health")
async def health():
    return {"ok": True}


# ── JobFiller AI ─────────────────────────────────────────────────────────────────────────────────────────────────────
# The extension sends a task name and its raw input; the Task in ai_tasks builds the LangChain prompt and llm sends it
# to the configured chat model (AI_PROVIDER / AI_MODEL), so prompts and models change here, never in a store release.
# Extensions up to 4.0.4 send their own prompt ({system, user, schema, name}), which still works. One response is
# counted against the plan's monthly allowance; prompts and answers are never stored, only token counts.
@app.post("/v1/ai")
async def ai(request: Request, authorization: str | None = Header(None)):
    user = await db.user_of(authorization)
    if not user:
        return err("Sign in to JobFiller again.", 401)
    body = await _json(request)
    name, data = body.get("task"), body.get("input")
    task = ai_tasks.TASKS.get(name)
    if not task:
        return err("Bad request", 400)
    try:
        if isinstance(data, dict):
            if len(json.dumps(data)) > 120000:
                return err("Request too large", 413)
            messages = task.messages(data)
        else:
            messages, schema, schema_name = _legacy_prompt(body)
    except ai_tasks.TooLarge:
        return err("Request too large", 413)
    except (ValueError, KeyError):
        return err("Bad request", 400)
    # Admins (owners and those they add on the admin page) use JobFiller AI without the monthly allowance; their
    # requests are still logged in ai_usage so the dashboard shows what they cost.
    unlimited = bool(await role_of(user.get("email")))
    if not unlimited:
        try:
            verdict = await db.rpc("use_ai_response", {"uid": user["id"], "free_limit": settings.free_limit, "premium_limit": settings.premium_limit})
        except httpx.HTTPError:
            return err("Account check failed. Try again.", 500)
        if verdict != "ok":
            return err("limit", 402, message="You have used this month’s JobFiller AI responses.")
    # A page's requests share the provider's cache of their long identical start.
    options = {"cache_key": f"{user['id']}:{name}", "user": user["id"]}
    try:
        if isinstance(data, dict):
            result = await task.run(messages, data, **options)
        else:
            result = await llm.complete(messages, schema, schema_name, max_tokens=task.max_tokens, **options)
    except llm.LLMError as e:
        if e.detail:
            log.error("AI %s", e.detail)   # the provider's own reason goes to the log, never to the user
        if e.refund and not unlimited:
            await db.rpc("refund_ai_response", {"uid": user["id"]})
        return err(e.message, e.status)
    u = result.usage
    await db.insert("ai_usage", {"user_id": user["id"], "task": name, "model": result.model, "input_tokens": u["prompt_tokens"],
                                 "cached_tokens": u["prompt_tokens_details"]["cached_tokens"], "output_tokens": u["completion_tokens"]})
    return {"content": json.dumps(result.reply, ensure_ascii=False), "model": result.model, "usage": u}


def _legacy_prompt(body: dict) -> tuple[list, dict, str]:
    """Extensions up to 4.0.4 send the whole prompt and schema."""
    system, prompt, schema, name = (body.get(k) for k in ("system", "user", "schema", "name"))
    if not isinstance(system, str) or not isinstance(prompt, str) or not isinstance(schema, dict) or not isinstance(name, str):
        raise ValueError("Bad request")
    if len(system) > 12000 or len(prompt) > 60000 or len(json.dumps(schema)) > 20000 or not re.fullmatch(r"[a-z_]{1,40}", name):
        raise ai_tasks.TooLarge
    return [SystemMessage(system), HumanMessage(prompt)], schema, name


# ── Billing ──────────────────────────────────────────────────────────────────────────────────────────────────────────
@app.post("/v1/billing")
async def billing(request: Request, authorization: str | None = Header(None)):
    user = await db.user_of(authorization)
    if not user:
        return err("Sign in to JobFiller again.", 401)
    action = (await _json(request)).get("action")
    stripe.api_key = settings.stripe_key
    account = await db.select_one("accounts", "*", user_id=user["id"]) or {}
    customer = account.get("stripe_customer_id")
    if not customer:
        customer = stripe.Customer.create(email=user.get("email"), metadata={"user_id": user["id"]}).id
        await db.update("accounts", {"stripe_customer_id": customer}, user_id=user["id"])
    if action == "portal":
        return {"url": stripe.billing_portal.Session.create(customer=customer, return_url=f"{settings.site_url}/account.html").url}
    if account.get("plan") == "pro":
        return err("You are already on Premium.", 409)
    if not settings.stripe_price:
        return err("Premium is not available yet.", 503)
    session = stripe.checkout.Session.create(
        mode="subscription", customer=customer, client_reference_id=user["id"], allow_promotion_codes=True,
        line_items=[{"price": settings.stripe_price, "quantity": 1}], subscription_data={"metadata": {"interval": "month"}},
        success_url=f"{settings.site_url}/thanks.html?plan=premium", cancel_url=f"{settings.site_url}/#pricing")
    return {"url": session.url}


async def _json(request: Request) -> dict:
    try:
        data = await request.json()
        return data if isinstance(data, dict) else {}
    except ValueError:
        return {}


# ── Stripe webhook ───────────────────────────────────────────────────────────────────────────────────────────────────
# Premium (plan 'pro') follows the subscription's status. When it ends while an old Sprint Pass is still running, the
# account falls back to the pass, otherwise to Free.
ACTIVE = {"active", "trialing", "past_due"}


@app.post("/v1/stripe-webhook")
async def stripe_webhook(request: Request, stripe_signature: str | None = Header(None)):
    payload = await request.body()
    try:
        event = stripe.Webhook.construct_event(payload, stripe_signature or "", settings.stripe_webhook_secret)
    except (ValueError, stripe.SignatureVerificationError):
        return PlainTextResponse("Bad signature", status_code=400)
    if event["type"].startswith("customer.subscription."):
        stripe.api_key = settings.stripe_key
        sent = _plain(event["data"]["object"])
        # Events can arrive out of order, so read the subscription's current state from Stripe.
        try:
            sub = _plain(stripe.Subscription.retrieve(sent["id"]))
        except stripe.StripeError:
            sub = sent
        pro = sub["status"] != "canceled" and sub["status"] in ACTIVE
        items = (sub.get("items") or {}).get("data") or []
        item = items[0] if items else {}
        renews = item.get("current_period_end") or sub.get("current_period_end")
        customer = str(sub["customer"])
        row = await db.select_one("accounts", "pass_ends_at", stripe_customer_id=customer) or {}
        pass_left = (db.timestamp(row.get("pass_ends_at")) or 0) > time.time()
        interval = ((item.get("price") or {}).get("recurring") or {}).get("interval")
        try:
            await db.update("accounts", {
                "plan": "pro" if pro else "pass" if pass_left else "free",
                "stripe_subscription_id": sub["id"] if pro else None,
                "plan_interval": ("year" if interval == "year" else "month") if pro else None,
                "plan_renews_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(renews)) if pro and renews else None,
            }, stripe_customer_id=customer)
        except httpx.HTTPError:
            return PlainTextResponse("Retry", status_code=500)
    return PlainTextResponse("ok")


def _plain(obj) -> dict:
    # Stripe objects are not dicts in stripe-python 12+.
    if hasattr(obj, "to_dict"):
        return obj.to_dict()
    return json.loads(json.dumps(obj, default=dict))


# ── Delete account ───────────────────────────────────────────────────────────────────────────────────────────────────
@app.post("/v1/delete-account")
async def delete_account(authorization: str | None = Header(None)):
    user = await db.user_of(authorization)
    if not user:
        return err("Sign in to JobFiller again.", 401)
    account = await db.select_one("accounts", "stripe_subscription_id", user_id=user["id"]) or {}
    if account.get("stripe_subscription_id") and settings.stripe_key:
        stripe.api_key = settings.stripe_key
        try:
            stripe.Subscription.cancel(account["stripe_subscription_id"])
        except stripe.StripeError:
            pass
    files = await db.list_files("resumes", user["id"])
    if files:
        await db.remove_files("resumes", [f"{user['id']}/{f['name']}" for f in files])
    # Rows in accounts, sync_items and ai_usage go with the user (on delete cascade).
    return {"deleted": True} if await db.delete_user(user["id"]) else err("Could not delete the account. Try again.", 500)


# ── Question classification ──────────────────────────────────────────────────────────────────────────────────────────
# Questions are the employer's own wording (no profile data). Works signed out too: callers present the extension's
# public key, and each address is rate-limited. Results are not stored.
_recent: dict[str, deque] = defaultdict(deque)
_background: set[asyncio.Task] = set()


def _allow(key: str, cost: int) -> bool:
    now = time.monotonic()
    if len(_recent) > 10000:  # forget addresses with nothing in the last minute
        for k in [k for k, w in _recent.items() if not w or now - w[-1] > 60]:
            del _recent[k]
    window = _recent[key]
    while window and now - window[0] > 60:
        window.popleft()
    if len(window) + cost > settings.classify_per_minute:
        return False
    window.extend([now] * cost)
    return True


async def _bump(questions: int, overrides: int, chars: int) -> None:
    try:
        await db.rpc("bump_classify", {"q": questions, "o": overrides, "c": chars})
    except Exception as e:  # noqa: BLE001 — statistics never fail a request
        log.warning("bump_classify: %s", e)


@app.post("/v1/classify")
async def classify(request: Request, apikey: str | None = Header(None)):
    if not settings.anon_key or apikey != settings.anon_key:
        return err("Unknown client", 401)
    body = await _json(request)
    items = body.get("questions")
    if not isinstance(items, list) or not items or len(items) > 60:
        return err("Bad request", 400)
    clean = []
    for i in items:
        if not isinstance(i, dict) or not isinstance(i.get("question"), str) or not 3 <= len(i["question"].strip()) <= 1500:
            return err("Bad request", 400)
        clean.append({"id": str(i.get("id", ""))[:80], "question": i["question"].strip(), "rules": str(i.get("rules") or "UNKNOWN")[:40]})
    who = (request.headers.get("x-forwarded-for") or (request.client.host if request.client else "?")).split(",")[0].strip()
    if not _allow(who, len(clean)):
        return err("Too many questions; try again in a minute.", 429)
    try:
        results = await request.app.state.classifier.classify(clean)
        # Daily totals for the admin page: counts only, never the questions.
        task = asyncio.create_task(_bump(len(clean), sum(1 for r in results if r["intent"]), sum(len(c["question"]) for c in clean)))
        _background.add(task)   # held until done, so it is not garbage-collected mid-flight
        task.add_done_callback(_background.discard)
        # The extension drops its cached results when the version (examples, corrections, thresholds, model) changes,
        # and uses `client` (after 4.0.4) for its next requests.
        return {"results": results, "version": VERSION,
                "client": {"timeoutMs": settings.classify_timeout_ms, "ttlDays": settings.classify_ttl_days}}
    except Exception as e:  # The extension falls back to its rules on any failure.
        log.error("classify failed: %s", e)
        return err("Classification is unavailable.", 503)
