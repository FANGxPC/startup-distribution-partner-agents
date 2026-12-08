"""Configuration, free-tier model registry, and real startup quick-fill inputs."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List

BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = Path(os.getenv("REACHBRIDGE_DB_PATH", str(BASE_DIR / "reachbridge.db")))

HTTP_CACHE_TTL_SECONDS = 6 * 3600  # Cache genuinely fetched live HTTP/RSS responses for 6h
LLM_CACHE_TTL_SECONDS = 24 * 3600  # Cache identical prompt hashes for 24h
INACTIVE_CUTOFF_DAYS = 45
MAX_PITCH_WORDS = 145
MAX_CRITIC_REVISIONS = 2
RISK_BUFFER = 0.35
HTTP_TIMEOUT_SECONDS = 8.0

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
    "scout": ["groq", "gemini", "mistral", "ollama"],
    "analyst": ["gemini", "groq", "mistral", "ollama"],
    "strategist": ["groq", "gemini", "mistral", "ollama"],
    "critic": ["mistral", "gemini", "ollama", "groq"],
}

# Quick-fill INPUT templates ONLY (real startup scenarios & real competitors; always runs live ingestion)
QUICK_FILL_INPUTS: Dict[str, dict] = {
    "B2B SaaS — Meeting & Task Automation (vs Notion / Linear)": {
        "name": "SyncPulse",
        "url": "https://example.com",
        "one_liner": "Turns customer engineering calls into verified product specs and linear issues without losing context.",
        "target_icp": "Seed to Series A B2B SaaS founders and product leads (5–40 employees)",
        "niche_keywords": ["SaaS founder", "product management", "B2B startup"],
        "verified_capabilities": [
            "Automatic call-to-ticket extraction with timestamp citations",
            "Two-way sync with Linear and GitHub Issues",
            "Human review gate before pushing roadmap items",
        ],
        "competitors": ["Linear", "Notion"],
        "ltv_eur": 240.0,
        "gross_margin_pct": 80.0,
        "weekly_hours": 2.5,
    },
    "Developer Tool — Open-Source API Observability (vs PostHog / Datadog)": {
        "name": "TraceLite",
        "url": "https://example.com",
        "one_liner": "Lightweight open-source API latency and LLM token cost observability for indie devs and lean startups.",
        "target_icp": "Indie developers, AI app builders, and small technical startups",
        "niche_keywords": ["developer tools", "open source", "AI engineering"],
        "verified_capabilities": [
            "Self-hosted Docker deployment in 2 minutes",
            "Zero-config FastAPI and Python middleware",
            "Real-time token and latency anomaly alerts",
        ],
        "competitors": ["PostHog", "Langfuse"],
        "ltv_eur": 180.0,
        "gross_margin_pct": 85.0,
        "weekly_hours": 2.0,
    },
    "Marketing & Creator SaaS — Newsletter Growth (vs Beehiiv / ConvertKit)": {
        "name": "CreatorLoop",
        "url": "https://example.com",
        "one_liner": "Helps solo newsletter operators and CMOs run cross-promotions and track referral ROI without spreadsheets.",
        "target_icp": "Independent newsletter operators, B2B CMOs, and digital creators",
        "niche_keywords": ["newsletter growth", "creator economy", "content marketing"],
        "verified_capabilities": [
            "Automated UTM and referral attribution across newsletter swaps",
            "Verified subscriber overlap scoring",
            "One-click co-promotion scheduling calendar",
        ],
        "competitors": ["Beehiiv", "ConvertKit"],
        "ltv_eur": 150.0,
        "gross_margin_pct": 78.0,
        "weekly_hours": 2.0,
    },
}

