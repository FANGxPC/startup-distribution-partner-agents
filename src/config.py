"""Configuration, free-tier model registry, and real startup quick-fill inputs."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List

BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = Path(os.getenv("REACHBRIDGE_DB_PATH", str(BASE_DIR / "reachbridge.db")))

HTTP_CACHE_TTL_SECONDS = 6 * 3600  # Cache genuinely fetched live HTTP/RSS responses for 6h
LLM_CACHE_TTL_SECONDS = 24 * 3600  # Cache identical prompt hashes for 24h
INACTIVE_CUTOFF_DAYS = 45
MAX_PITCH_WORDS = 145
MAX_CRITIC_REVISIONS = 2
RISK_BUFFER = 0.35
MAX_REV_SHARE_CAP_PCT = 30.0
MARGIN_REV_SHARE_FRACTION = 0.40
COUNTER_BASE_FEE_RATIO = 0.70
MANUAL_BASELINE_MINS_DEFAULT = 390.0
HTTP_TIMEOUT_SECONDS = 8.0

PARAMETER_DOCS: Dict[str, Dict[str, Any]] = {
    "inactive_cutoff_days": {
        "default": INACTIVE_CUTOFF_DAYS,
        "unit": "days",
        "description": "Eliminate any podcast/newsletter whose latest verified post is older than this cutoff.",
    },
    "risk_buffer": {
        "default": RISK_BUFFER,
        "unit": "ratio (0.0-0.8)",
        "description": "Downside safety buffer withheld from gross profit (safe fee = expected_gross_profit * (1 - risk_buffer)).",
    },
    "max_rev_share_cap_pct": {
        "default": MAX_REV_SHARE_CAP_PCT,
        "unit": "%",
        "description": "Hard ceiling on partner revenue-share percentage regardless of gross margin.",
    },
    "margin_rev_share_fraction": {
        "default": MARGIN_REV_SHARE_FRACTION,
        "unit": "ratio (0.1-0.9)",
        "description": "Max share of gross margin allocable to rev-share: min(cap, gross_margin_pct * fraction).",
    },
    "max_pitch_words": {
        "default": MAX_PITCH_WORDS,
        "unit": "words",
        "description": "Maximum allowed word count in outreach pitches enforced by the deterministic firewall.",
    },
    "max_critic_revisions": {
        "default": MAX_CRITIC_REVISIONS,
        "unit": "iterations",
        "description": "Max Strategist <-> Red-Team Critic revision rounds before marking a pitch flagged.",
    },
    "counter_base_fee_ratio": {
        "default": COUNTER_BASE_FEE_RATIO,
        "unit": "ratio (0.1-1.0)",
        "description": "Fraction of max_safe_flat_fee proposed as fixed base in hybrid counter-offers.",
    },
}

PUBLIC_SUBMISSION_PATHS: List[str] = [
    "/guest",
    "/guests",
    "/sponsor",
    "/sponsors",
    "/advertise",
    "/partner",
    "/partners",
    "/write-for-us",
    "/submit",
    "/about",
    "/contact",
]

SUBMISSION_KEYWORDS: List[str] = [
    "guest",
    "sponsor",
    "advertise",
    "partner",
    "collaborate",
    "pitch",
    "submit",
    "write for us",
    "media kit",
]

BANNED_SLOP_PHRASES: List[str] = [
    "hope this finds you well",
    "hope you're doing well",
    "hope you are doing well",
    "game-changer",
    "game changer",
    "revolutionize",
    "synergy",
    "disrupt",
    "crushing it",
    "quick question",
    "pick your brain",
    "i love your amazing content",
    "huge fan of your work",
    "circle back",
    "touch base",
]


@dataclass(frozen=True)
class ProviderSpec:
    name: str
    default_models: Dict[str, str]
    free_tier_note: str


PROVIDER_SPECS: Dict[str, ProviderSpec] = {
    "groq": ProviderSpec(
        name="groq",
        default_models={
            "scout": os.getenv("REACHBRIDGE_SCOUT_MODEL", "llama-3.1-8b-instant"),
            "analyst": os.getenv("REACHBRIDGE_ANALYST_MODEL", "llama-3.3-70b-versatile"),
            "strategist": os.getenv("REACHBRIDGE_STRATEGIST_MODEL", "llama-3.3-70b-versatile"),
            "critic": os.getenv("REACHBRIDGE_CRITIC_MODEL", "llama-3.3-70b-versatile"),
        },
        free_tier_note="Groq Developer Free Tier (~30 RPM, daily token limits; no credit card required)",
    ),
    "gemini": ProviderSpec(
        name="gemini",
        default_models={
            "scout": os.getenv("REACHBRIDGE_SCOUT_MODEL", "gemini-2.5-flash-lite"),
            "analyst": os.getenv("REACHBRIDGE_ANALYST_MODEL", "gemini-2.5-flash"),
            "strategist": os.getenv("REACHBRIDGE_STRATEGIST_MODEL", "gemini-2.5-flash"),
            "critic": os.getenv("REACHBRIDGE_CRITIC_MODEL", "gemini-2.5-flash"),
        },
        free_tier_note="Google AI Studio Free Tier (RPM/RPD limits vary by Flash/Flash-Lite model)",
    ),
    "mistral": ProviderSpec(
        name="mistral",
        default_models={
            "scout": os.getenv("REACHBRIDGE_SCOUT_MODEL", "mistral-small-latest"),
            "analyst": os.getenv("REACHBRIDGE_ANALYST_MODEL", "mistral-small-latest"),
            "strategist": os.getenv("REACHBRIDGE_STRATEGIST_MODEL", "mistral-small-latest"),
            "critic": os.getenv("REACHBRIDGE_CRITIC_MODEL", "mistral-small-latest"),
        },
        free_tier_note="Mistral La Plateforme Free Mode (dynamic workspace RPM/TPM limits)",
    ),
    "openrouter": ProviderSpec(
        name="openrouter",
        default_models={
            "scout": os.getenv("REACHBRIDGE_OPENROUTER_MODEL", "meta-llama/llama-3.3-70b-instruct:free"),
            "analyst": os.getenv("REACHBRIDGE_OPENROUTER_MODEL", "meta-llama/llama-3.3-70b-instruct:free"),
            "strategist": os.getenv("REACHBRIDGE_OPENROUTER_MODEL", "meta-llama/llama-3.3-70b-instruct:free"),
            "critic": os.getenv("REACHBRIDGE_OPENROUTER_CRITIC_MODEL", "mistralai/mistral-small-3.1-24b-instruct:free"),
        },
        free_tier_note="OpenRouter Free `:free` Models (zero-cost tier with daily request limits)",
    ),
    "huggingface": ProviderSpec(
        name="huggingface",
        default_models={
            "scout": os.getenv("REACHBRIDGE_HF_MODEL", "meta-llama/Llama-3.1-8B-Instruct"),
            "analyst": os.getenv("REACHBRIDGE_HF_MODEL", "Qwen/Qwen2.5-72B-Instruct"),
            "strategist": os.getenv("REACHBRIDGE_HF_MODEL", "Qwen/Qwen2.5-72B-Instruct"),
            "critic": os.getenv("REACHBRIDGE_HF_MODEL", "Qwen/Qwen2.5-72B-Instruct"),
        },
        free_tier_note="Hugging Face Free Inference API (rate-limited free account)",
    ),
    "ollama": ProviderSpec(
        name="ollama",
        default_models={
            "scout": os.getenv("REACHBRIDGE_OLLAMA_MODEL", "llama3.1:8b"),
            "analyst": os.getenv("REACHBRIDGE_OLLAMA_MODEL", "llama3.1:8b"),
            "strategist": os.getenv("REACHBRIDGE_OLLAMA_MODEL", "llama3.1:8b"),
            "critic": os.getenv("REACHBRIDGE_OLLAMA_MODEL", "qwen2.5:7b"),
        },
        free_tier_note="Ollama Local Open-Weight Execution (unlimited local inference, $0.00)",
    ),
}

# Cross-model role routing: Strategist and Critic prefer distinct providers when available
ROLE_PROVIDER_PRIORITY: Dict[str, List[str]] = {
    "scout": ["groq", "gemini", "openrouter", "mistral", "huggingface", "ollama"],
    "analyst": ["gemini", "groq", "openrouter", "mistral", "huggingface", "ollama"],
    "strategist": ["groq", "openrouter", "gemini", "mistral", "huggingface", "ollama"],
    "critic": ["mistral", "openrouter", "gemini", "huggingface", "ollama", "groq"],
}

# Quick-fill INPUT templates ONLY (real startup scenarios & real competitors; always runs live ingestion)
QUICK_FILL_INPUTS: Dict[str, dict] = {
    "Cal.com — Open-Source Scheduling (vs Calendly / SavvyCal)": {
        "name": "Cal.com",
        "url": "https://cal.com",
        "one_liner": "Open-source scheduling infrastructure for individuals, teams, and enterprise workflows.",
        "target_icp": "SaaS founders, agencies, developer teams, and sales/customer success orgs",
        "niche_keywords": ["scheduling SaaS", "open source", "productivity"],
        "verified_capabilities": [
            "Open-source self-hostable scheduling infrastructure",
            "Team round-robin routing and workflow automations",
            "API and embeddable booking components",
        ],
        "competitors": ["Calendly", "SavvyCal"],
        "ltv_eur": 240.0,
        "gross_margin_pct": 82.0,
        "weekly_hours": 2.5,
    },
    "PostHog — Product Analytics & Session Replay (vs Mixpanel / Amplitude)": {
        "name": "PostHog",
        "url": "https://posthog.com",
        "one_liner": "All-in-one developer platform for product analytics, session replay, feature flags, and A/B testing.",
        "target_icp": "Product engineers, indie builders, and seed-to-Series-B startups",
        "niche_keywords": ["product analytics", "developer tools", "open source"],
        "verified_capabilities": [
            "Product analytics, funnels, and session replay in one SDK",
            "Feature flags and A/B experimentation",
            "Generous free tier and open-source core",
        ],
        "competitors": ["Mixpanel", "Amplitude"],
        "ltv_eur": 300.0,
        "gross_margin_pct": 80.0,
        "weekly_hours": 2.5,
    },
    "Dub.co — Modern Link Attribution (vs Bitly / Short.io)": {
        "name": "Dub.co",
        "url": "https://dub.co",
        "one_liner": "Open-source link management and conversion attribution infrastructure for modern marketing teams.",
        "target_icp": "Growth marketers, indie founders, and newsletter/creator operators",
        "niche_keywords": ["growth marketing", "link attribution", "creator tools"],
        "verified_capabilities": [
            "Custom short links with real-time click and conversion analytics",
            "Partner and affiliate conversion tracking",
            "Open-source core and developer API",
        ],
        "competitors": ["Bitly", "Short.io"],
        "ltv_eur": 180.0,
        "gross_margin_pct": 82.0,
        "weekly_hours": 2.0,
    },
}

