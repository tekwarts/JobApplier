"""Admin API for jobfiller.app/admin.html. Only signed-in users whose email is in ADMIN_EMAILS get in.

  GET  /v1/admin/overview?days=30   users, plans, MRR, AI requests/tokens/cost per day, classifier volume
  GET  /v1/admin/users              every account with its plan, allowance use and 30-day AI usage
  GET  /v1/admin/users/{id}         one user's daily AI usage
  POST /v1/admin/classify           question lab: rules intent (sent by the page) + embedding scores + decision
  GET  /v1/admin/health             configuration and reachability of each dependency
  GET  /v1/admin/admins             owners and added admins
  POST /v1/admin/admins             add an admin by email (owners only)
  DELETE /v1/admin/admins/{email}   remove an added admin (owners only)

Owners are the ADMIN_EMAILS of the server's environment and cannot be removed from the page. Every admin (owner or
added) sees this dashboard and uses JobFiller AI without the monthly allowance (see /v1/ai).
"""
import re
import asyncio
import os
import time
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Header, HTTPException, Request

from . import supabase as db
from .settings import settings

router = APIRouter(prefix="/v1/admin")
DAY = 86400


def _price(name: str, fallback: float) -> float:
    try:
        return float(os.environ.get(name) or fallback)
    except ValueError:
        return fallback


# Dollars per 1M tokens (gpt-6-luna list price) and per 1M embedded characters (Vertex text-embedding-005).
PRICES = {"input": _price("PRICE_INPUT_PER_M", 0.10), "cached": _price("PRICE_CACHED_PER_M", 0.01),
          "output": _price("PRICE_OUTPUT_PER_M", 0.50), "embed_chars": _price("PRICE_EMBED_PER_M_CHARS", 0.025)}
PREMIUM_MONTH = _price("PREMIUM_PRICE_USD", 5.99)


def cost(input_tokens: int, cached: int, output: int) -> float:
    return ((input_tokens - cached) * PRICES["input"] + cached * PRICES["cached"] + output * PRICES["output"]) / 1e6


def owners() -> set[str]:
    return {e.strip().lower() for e in os.environ.get("ADMIN_EMAILS", "").split(",") if e.strip()}


_admins: tuple[float, set[str]] = (0.0, set())


async def added_admins(force: bool = False) -> set[str]:
    """Admins added from the page (cached for 30 seconds per server instance)."""
    global _admins
    if force or time.time() - _admins[0] > 30:
        try:
            _admins = (time.time(), {r["email"] for r in await _rows("admins", "email")})
        except Exception:  # noqa: BLE001 — the table may not exist yet; owners still work
            _admins = (time.time(), set())
    return _admins[1]


async def role_of(email: str | None) -> str | None:
    e = (email or "").lower()
    if not e:
        return None
    if e in owners():
        return "owner"
    return "admin" if e in await added_admins() else None


async def require_admin(authorization: str | None = Header(None)) -> dict:
    user = await db.user_of(authorization)
    if not user:
        raise HTTPException(401, "Sign in first.")
    role = await role_of(user.get("email"))
    if not role:
        raise HTTPException(403, "This account is not an admin.")
    return {**user, "role": role}


async def require_owner(user: dict = Depends(require_admin)) -> dict:
    if user["role"] != "owner":
        raise HTTPException(403, "Only an owner can change who is an admin.")
    return user


# ── Data (service role) ──────────────────────────────────────────────────────────────────────────────────────────────
async def _rows(table: str, columns: str, params: dict | None = None, page: int = 1000) -> list[dict]:
    out, start = [], 0
    while True:
        r = await db.client().get(f"{settings.supabase_url}/rest/v1/{table}", params={"select": columns, **(params or {})},
                                  headers={"apikey": settings.service_key, "authorization": f"Bearer {settings.service_key}",
                                           "range-unit": "items", "range": f"{start}-{start + page - 1}"})
        if r.status_code == 416:   # asked past the last row (the table holds an exact multiple of `page`)
            return out
        r.raise_for_status()
        batch = r.json()
        out += batch
        if len(batch) < page:
            return out
        start += page


async def _users() -> list[dict]:
    out, page = [], 1
    while True:
        r = await db.client().get(f"{settings.supabase_url}/auth/v1/admin/users", params={"page": page, "per_page": 1000},
                                  headers={"apikey": settings.service_key, "authorization": f"Bearer {settings.service_key}"})
        r.raise_for_status()
        batch = r.json().get("users", [])
        out += batch
        if len(batch) < 1000:
            return out
        page += 1


def _ts(value: str | None) -> float | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp()
    except ValueError:
        return None


def _day(ts: float) -> str:
    return datetime.fromtimestamp(ts, timezone.utc).date().isoformat()


def _limit(plan: str) -> int:
    return settings.premium_limit if plan in ("pro", "pass") else settings.free_limit


@router.get("/overview")
async def overview(days: int = 30, _: dict = Depends(require_admin)):
    days = max(7, min(days, 180))
    now = time.time()
    since = now - days * DAY
    users, accounts, usage, classify = await asyncio.gather(
        _users(), _rows("accounts", "user_id,plan,ai_used,period_start,plan_renews_at,created_at"),
        _rows("ai_usage", "user_id,at,task,input_tokens,cached_tokens,output_tokens", {"at": f"gte.{datetime.fromtimestamp(since, timezone.utc).isoformat()}", "order": "at.asc"}),
        _rows("classify_daily", "day,requests,questions,overrides,chars", {"day": f"gte.{date.fromtimestamp(since).isoformat()}", "order": "day.asc"}))
    plan = {a["user_id"]: a for a in accounts}
    days_list = [(date.fromtimestamp(now) - timedelta(days=i)).isoformat() for i in range(days - 1, -1, -1)]

    signups = defaultdict(int)
    for u in users:
        t = _ts(u.get("created_at"))
        if t and t >= since:
            signups[_day(t)] += 1
    seen = {u["id"]: _ts(u.get("last_sign_in_at")) or 0 for u in users}
    ai_days = defaultdict(lambda: {"answers": 0, "cv": 0, "input": 0, "cached": 0, "output": 0, "cost": 0.0, "users": set()})
    last_ai: dict[str, float] = {}
    per_user = defaultdict(lambda: {"requests": 0, "cost": 0.0})
    for row in usage:
        t = _ts(row["at"]) or now
        d = ai_days[_day(t)]
        d["answers" if row["task"] == "answers" else "cv"] += 1
        d["input"] += row["input_tokens"]
        d["cached"] += row["cached_tokens"]
        d["output"] += row["output_tokens"]
        c = cost(row["input_tokens"], row["cached_tokens"], row["output_tokens"])
        d["cost"] += c
        d["users"].add(row["user_id"])
        last_ai[row["user_id"]] = max(last_ai.get(row["user_id"], 0), t)
        per_user[row["user_id"]]["requests"] += 1
        per_user[row["user_id"]]["cost"] += c

    def active(window: int) -> int:
        # Active: signed in or used JobFiller AI within the window.
        return sum(1 for uid in seen if max(seen[uid], last_ai.get(uid, 0)) >= now - window * DAY)

    month_start = date.fromtimestamp(now).replace(day=1).isoformat()
    mtd = [v for k, v in ai_days.items() if k >= month_start]
    mtd_cost = sum(v["cost"] for v in mtd)
    embed = {c["day"]: c for c in classify}
    plans = defaultdict(int)
    for u in users:
        plans[(plan.get(u["id"]) or {}).get("plan", "free")] += 1
    premium = plans["pro"]
    tokens_in = sum(v["input"] for v in ai_days.values())
    emails = {u["id"]: u.get("email", "") for u in users}
    near = [{"email": emails.get(a["user_id"], ""), "plan": a["plan"], "used": a["ai_used"], "limit": _limit(a["plan"])}
            for a in accounts if a["ai_used"] >= 0.8 * _limit(a["plan"])]
    top = sorted(per_user.items(), key=lambda kv: kv[1]["requests"], reverse=True)[:10]
    return {
        "generatedAt": datetime.now(timezone.utc).isoformat(), "days": days, "prices": PRICES,
        "users": {"total": len(users), "new7": sum(1 for u in users if (_ts(u.get("created_at")) or 0) >= now - 7 * DAY),
                  "new30": sum(1 for u in users if (_ts(u.get("created_at")) or 0) >= now - 30 * DAY),
                  "active1": active(1), "active7": active(7), "active30": active(30), "plans": dict(plans)},
        "revenue": {"premium": premium, "mrr": round(premium * PREMIUM_MONTH, 2), "price": PREMIUM_MONTH,
                    "conversion": round(premium / len(users), 4) if users else 0},
        "ai": {"requests": sum(v["answers"] + v["cv"] for v in ai_days.values()), "cost": round(sum(v["cost"] for v in ai_days.values()), 4),
               "mtdCost": round(mtd_cost, 4), "costPerActive": round(mtd_cost / max(1, active(30)), 4),
               "cacheRate": round(sum(v["cached"] for v in ai_days.values()) / tokens_in, 4) if tokens_in else 0,
               "nearLimit": near,
               "top": [{"email": emails.get(uid, uid), "plan": (plan.get(uid) or {}).get("plan", "free"), "requests": v["requests"], "cost": round(v["cost"], 4)} for uid, v in top]},
        "series": [{"day": d, "signups": signups.get(d, 0),
                    "answers": ai_days[d]["answers"] if d in ai_days else 0, "cv": ai_days[d]["cv"] if d in ai_days else 0,
                    "input": ai_days[d]["input"] if d in ai_days else 0, "cached": ai_days[d]["cached"] if d in ai_days else 0,
                    "output": ai_days[d]["output"] if d in ai_days else 0, "cost": round(ai_days[d]["cost"], 5) if d in ai_days else 0,
                    "aiUsers": len(ai_days[d]["users"]) if d in ai_days else 0,
                    "classified": (embed.get(d) or {}).get("questions", 0), "overrides": (embed.get(d) or {}).get("overrides", 0),
                    "embedCost": round((embed.get(d) or {}).get("chars", 0) * PRICES["embed_chars"] / 1e6, 5)}
                   for d in days_list],
    }


@router.get("/users")
async def users(_: dict = Depends(require_admin)):
    since = datetime.fromtimestamp(time.time() - 30 * DAY, timezone.utc).isoformat()
    all_users, accounts, usage = await asyncio.gather(
        _users(), _rows("accounts", "user_id,plan,ai_used,period_start,plan_renews_at,plan_interval,pass_ends_at,stripe_customer_id"),
        _rows("ai_usage", "user_id,at,input_tokens,cached_tokens,output_tokens", {"at": f"gte.{since}"}))
    acc = {a["user_id"]: a for a in accounts}
    staff = owners() | await added_admins()
    agg = defaultdict(lambda: {"requests": 0, "cost": 0.0, "last": None})
    for row in usage:
        a = agg[row["user_id"]]
        a["requests"] += 1
        a["cost"] += cost(row["input_tokens"], row["cached_tokens"], row["output_tokens"])
        a["last"] = max(a["last"] or "", row["at"])
    out = []
    for u in all_users:
        a, g = acc.get(u["id"]) or {}, agg[u["id"]]
        p = a.get("plan", "free")
        out.append({"id": u["id"], "email": u.get("email", ""), "name": (u.get("user_metadata") or {}).get("full_name", ""),
                    "createdAt": u.get("created_at"), "lastSignIn": u.get("last_sign_in_at"), "plan": p,
                    "aiUsed": a.get("ai_used", 0), "limit": _limit(p), "renews": a.get("plan_renews_at") or a.get("pass_ends_at"),
                    "interval": a.get("plan_interval"), "stripe": bool(a.get("stripe_customer_id")),
                    "requests30": g["requests"], "cost30": round(g["cost"], 4), "lastAI": g["last"],
                    "admin": (u.get("email") or "").lower() in staff})
    out.sort(key=lambda x: x["createdAt"] or "", reverse=True)
    return {"users": out}


@router.get("/users/{user_id}")
async def user_detail(user_id: str, _: dict = Depends(require_admin)):
    since = time.time() - 30 * DAY
    rows = await _rows("ai_usage", "at,task,model,input_tokens,cached_tokens,output_tokens",
                       {"user_id": f"eq.{user_id}", "at": f"gte.{datetime.fromtimestamp(since, timezone.utc).isoformat()}", "order": "at.desc"})
    by = defaultdict(lambda: {"answers": 0, "cv": 0, "cost": 0.0, "tokens": 0})
    for r in rows:
        d = by[_day(_ts(r["at"]) or since)]
        d["answers" if r["task"] == "answers" else "cv"] += 1
        d["tokens"] += r["input_tokens"] + r["output_tokens"]
        d["cost"] += cost(r["input_tokens"], r["cached_tokens"], r["output_tokens"])
    days = [(date.today() - timedelta(days=i)).isoformat() for i in range(29, -1, -1)]
    return {"series": [{"day": d, **({k: (round(v, 5) if k == "cost" else v) for k, v in by[d].items()} if d in by else {"answers": 0, "cv": 0, "cost": 0, "tokens": 0})} for d in days],
            "recent": rows[:25]}


@router.post("/classify")
async def lab(request: Request, _: dict = Depends(require_admin)):
    from .embeddings import ACCEPT, LEAD, MARGIN, OVERRIDE, Classifier
    from .main import classifier

    body = await request.json()
    items = [i for i in (body.get("questions") or []) if isinstance(i, dict) and str(i.get("question", "")).strip()][:40]
    out = []
    for i in items:
        best = await classifier.scores(str(i["question"]).strip()[:1500])
        ranked = sorted(best.items(), key=lambda kv: kv[1], reverse=True)
        decision = Classifier.decide(best, i.get("rules") or "UNKNOWN")
        out.append({"id": i.get("id"), "top": [{"intent": k, "score": round(v, 4)} for k, v in ranked[:5]], **decision})
    return {"results": out, "thresholds": {"accept": ACCEPT, "margin": MARGIN, "override": OVERRIDE, "lead": LEAD}}


@router.get("/health")
async def health(_: dict = Depends(require_admin)):
    async def check(name, coro):
        t = time.perf_counter()
        try:
            ok = await coro
            return {"name": name, "ok": bool(ok), "ms": round((time.perf_counter() - t) * 1000)}
        except Exception as e:  # noqa: BLE001 — shown to the admin
            return {"name": name, "ok": False, "error": str(e)[:200], "ms": round((time.perf_counter() - t) * 1000)}

    async def supabase_ok():
        r = await db.client().get(f"{settings.supabase_url}/rest/v1/accounts", params={"select": "user_id", "limit": 1},
                                  headers={"apikey": settings.service_key, "authorization": f"Bearer {settings.service_key}"})
        return r.status_code == 200

    async def openai_ok():
        r = await db.client().get("https://api.openai.com/v1/models/gpt-6-luna", headers={"authorization": f"Bearer {settings.openai_key}"})
        return r.status_code == 200

    async def vertex_ok():
        from .main import classifier
        return len(await classifier.embedder.embed(["health check"])) == 1

    async def stripe_ok():
        r = await db.client().get("https://api.stripe.com/v1/subscriptions", params={"limit": 1}, auth=(settings.stripe_key, ""))
        return r.status_code == 200

    checks = await asyncio.gather(check("Supabase", supabase_ok()), check("OpenAI", openai_ok()), check("Vertex AI embeddings", vertex_ok()), check("Stripe", stripe_ok()))
    return {"revision": os.environ.get("K_REVISION", "local"), "service": os.environ.get("K_SERVICE", "local"),
            "supabase": settings.supabase_url, "model": "gpt-6-luna", "embeddingModel": settings.embedding_model,
            "limits": {"free": settings.free_limit, "premium": settings.premium_limit}, "stripePrice": settings.stripe_price or None,
            "webhookSecret": settings.stripe_webhook_secret.startswith("whsec_"), "prices": PRICES, "checks": checks}


# ── Admins ───────────────────────────────────────────────────────────────────────────────────────────────────────────
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


@router.get("/me")
async def me(user: dict = Depends(require_admin)):
    return {"email": user.get("email"), "role": user["role"]}


@router.get("/admins")
async def list_admins(_: dict = Depends(require_admin)):
    rows = await _rows("admins", "email,added_by,added_at", {"order": "added_at.asc"})
    return {"owners": sorted(owners()), "admins": rows}


@router.post("/admins")
async def add_admin(request: Request, user: dict = Depends(require_owner)):
    email = str((await request.json()).get("email", "")).strip().lower()
    if not EMAIL.match(email) or len(email) > 254:
        raise HTTPException(400, "Enter a valid email address.")
    if email in owners():
        raise HTTPException(409, "That email is already an owner.")
    r = await db.client().post(f"{settings.supabase_url}/rest/v1/admins", json={"email": email, "added_by": user.get("email", "")},
                               headers={"apikey": settings.service_key, "authorization": f"Bearer {settings.service_key}", "prefer": "resolution=ignore-duplicates,return=minimal"})
    r.raise_for_status()
    await added_admins(force=True)
    return await list_admins(user)


@router.delete("/admins/{email}")
async def remove_admin(email: str, user: dict = Depends(require_owner)):
    email = email.strip().lower()
    if email in owners():
        raise HTTPException(409, "Owners are set on the server (ADMIN_EMAILS) and can't be removed here.")
    r = await db.client().delete(f"{settings.supabase_url}/rest/v1/admins", params={"email": f"eq.{email}"},
                                 headers={"apikey": settings.service_key, "authorization": f"Bearer {settings.service_key}"})
    r.raise_for_status()
    await added_admins(force=True)
    return await list_admins(user)
