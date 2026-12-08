"""Runtime settings, all from the environment (Cloud Run env vars and Secret Manager)."""
import os
from dataclasses import dataclass, field


def _int(name: str, fallback: int) -> int:
    try:
        return int(os.environ.get(name) or fallback)
    except ValueError:
        return fallback


@dataclass(frozen=True)
class Settings:
    supabase_url: str = field(default_factory=lambda: os.environ.get("SUPABASE_URL", "").rstrip("/"))
    service_key: str = field(default_factory=lambda: os.environ.get("SUPABASE_SERVICE_ROLE_KEY", ""))
    # The extension's public (publishable) key: /v1/classify accepts callers that present it, signed in or not.
    anon_key: str = field(default_factory=lambda: os.environ.get("SUPABASE_ANON_KEY", ""))
    openai_key: str = field(default_factory=lambda: os.environ.get("OPENAI_API_KEY", ""))
    stripe_key: str = field(default_factory=lambda: os.environ.get("STRIPE_SECRET_KEY", ""))
    stripe_webhook_secret: str = field(default_factory=lambda: os.environ.get("STRIPE_WEBHOOK_SECRET", ""))
    stripe_price: str = field(default_factory=lambda: os.environ.get("STRIPE_PRICE_PREMIUM_MONTH", ""))
    # JobFiller AI (app/llm.py): "openai" or "gemini"; AI_MODEL empty = the provider's default model. AI_LOCATION is
    # the Vertex AI location for Gemini. Changing these needs no extension release.
    ai_provider: str = field(default_factory=lambda: (os.environ.get("AI_PROVIDER") or "openai").lower())
    ai_model: str = field(default_factory=lambda: os.environ.get("AI_MODEL", ""))
    ai_location: str = field(default_factory=lambda: os.environ.get("AI_LOCATION", "global"))
    site_url: str = field(default_factory=lambda: os.environ.get("SITE_URL", "https://jobfiller.app").rstrip("/"))
    # JobFiller AI allowances per calendar month (keep in step with extension/plans.js and website/src/config.js).
    free_limit: int = field(default_factory=lambda: _int("FREE_AI_RESPONSES", 50))
    premium_limit: int = field(default_factory=lambda: _int("PREMIUM_AI_RESPONSES", 2000))
    # Vertex AI embeddings for question classification.
    gcp_project: str = field(default_factory=lambda: os.environ.get("GOOGLE_CLOUD_PROJECT", ""))
    gcp_region: str = field(default_factory=lambda: os.environ.get("VERTEX_REGION", "us-central1"))
    embedding_model: str = field(default_factory=lambda: os.environ.get("EMBEDDING_MODEL", "text-embedding-005"))
    classify_per_minute: int = field(default_factory=lambda: _int("CLASSIFY_PER_MINUTE", 300))
    # Sent to the extension with every /v1/classify reply and used from its next request on: how long it waits for an
    # answer before the rules decide alone, and how long it keeps a result.
    classify_timeout_ms: int = field(default_factory=lambda: _int("CLASSIFY_TIMEOUT_MS", 6000))
    classify_ttl_days: int = field(default_factory=lambda: _int("CLASSIFY_TTL_DAYS", 14))


settings = Settings()
