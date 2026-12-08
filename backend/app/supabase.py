"""The Supabase project (sign-in, database, storage) over its REST APIs with the service role key."""
from typing import Any

import httpx

from .settings import settings

_client: httpx.AsyncClient | None = None


def client() -> httpx.AsyncClient:
    global _client
    if _client is None:
        _client = httpx.AsyncClient(timeout=20)
    return _client


def _admin_headers(extra: dict | None = None) -> dict:
    return {"apikey": settings.service_key, "authorization": f"Bearer {settings.service_key}", **(extra or {})}


async def user_of(authorization: str | None) -> dict | None:
    """The caller's Supabase user from an `Authorization: Bearer <access token>` header, or None."""
    token = (authorization or "").removeprefix("Bearer ").removeprefix("bearer ").strip()
    if not token or not settings.supabase_url:
        return None
    r = await client().get(f"{settings.supabase_url}/auth/v1/user", headers={"apikey": settings.anon_key or settings.service_key, "authorization": f"Bearer {token}"})
    if r.status_code != 200:
        return None
    user = r.json()
    return user if user.get("id") else None


async def rpc(name: str, args: dict) -> Any:
    r = await client().post(f"{settings.supabase_url}/rest/v1/rpc/{name}", json=args, headers=_admin_headers())
    r.raise_for_status()
    return r.json() if r.content else None


async def select_one(table: str, columns: str, **eq: str) -> dict | None:
    params = {"select": columns, **{k: f"eq.{v}" for k, v in eq.items()}}
    r = await client().get(f"{settings.supabase_url}/rest/v1/{table}", params=params, headers=_admin_headers())
    r.raise_for_status()
    rows = r.json()
    return rows[0] if rows else None


async def update(table: str, values: dict, **eq: str) -> None:
    params = {k: f"eq.{v}" for k, v in eq.items()}
    r = await client().patch(f"{settings.supabase_url}/rest/v1/{table}", params=params, json=values, headers=_admin_headers({"prefer": "return=minimal"}))
    r.raise_for_status()


async def insert(table: str, values: dict) -> None:
    r = await client().post(f"{settings.supabase_url}/rest/v1/{table}", json=values, headers=_admin_headers({"prefer": "return=minimal"}))
    r.raise_for_status()


async def list_files(bucket: str, prefix: str) -> list[dict]:
    r = await client().post(f"{settings.supabase_url}/storage/v1/object/list/{bucket}", json={"prefix": prefix, "limit": 1000}, headers=_admin_headers())
    return r.json() if r.status_code == 200 else []


async def remove_files(bucket: str, paths: list[str]) -> None:
    await client().request("DELETE", f"{settings.supabase_url}/storage/v1/object/{bucket}", json={"prefixes": paths}, headers=_admin_headers())


async def delete_user(user_id: str) -> bool:
    r = await client().delete(f"{settings.supabase_url}/auth/v1/admin/users/{user_id}", headers=_admin_headers())
    return r.status_code in (200, 204)
