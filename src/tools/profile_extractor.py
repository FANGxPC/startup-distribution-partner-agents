"""Auto-extract a grounded StartupProfile directly from a real live startup URL."""

from __future__ import annotations

from typing import List, Optional
from urllib.parse import urlparse

import httpx
from bs4 import BeautifulSoup
from pydantic import BaseModel, Field

from src.db import ReachBridgeDB
from src.llm_router import FreeLLMRouter
from src.schemas import StartupProfile
from src.tools.feeds import USER_AGENT, clean_html_text, fetch_url_live_or_cached


class ExtractedProfileFields(BaseModel):
    name: str
    one_liner: str
    target_icp: str
    niche_keywords: List[str] = Field(default_factory=list, max_length=5)
    verified_capabilities: List[str] = Field(default_factory=list, max_length=5)
    suggested_competitors: List[str] = Field(default_factory=list, max_length=3)


def extract_startup_from_url(
    url: str,
    db: ReachBridgeDB,
    router: Optional[FreeLLMRouter] = None,
) -> dict:
    """Fetch a live startup URL and extract real grounded profile fields."""
    norm_url = url.strip()
    if norm_url and not norm_url.startswith(("http://", "https://")):
        norm_url = f"https://{norm_url}"

    with httpx.Client(headers={"User-Agent": USER_AGENT}, follow_redirects=True) as client:
        status_code, html_body, fetch_label = fetch_url_live_or_cached(norm_url, db, client)

    if status_code < 200 or status_code >= 400 or not html_body:
        raise ValueError(f"Could not fetch {norm_url} ({fetch_label}, HTTP {status_code}).")

    soup = BeautifulSoup(html_body, "html.parser")
    parsed = urlparse(norm_url)
    domain_name = parsed.netloc.replace("www.", "").split(".")[0].capitalize()

    raw_title = soup.title.string.strip() if soup.title and soup.title.string else domain_name
    meta_desc_tag = soup.find("meta", attrs={"name": "description"}) or soup.find(
        "meta", attrs={"property": "og:description"}
    )
    meta_desc = str(meta_desc_tag.get("content", "")).strip() if meta_desc_tag else ""

    headings = [
        h.get_text(" ", strip=True)
        for h in soup.find_all(["h1", "h2", "h3"])[:8]
        if len(h.get_text(" ", strip=True)) > 8
    ]
    clean_body = clean_html_text(html_body, max_len=2400)

    if router is not None and router.available_providers():
        try:
            extracted, provider, model = router.call_structured(
                role="scout",
                system_prompt=(
                    "Extract factual startup profile fields ONLY from the provided live webpage content. "
                    "Do not invent unstated features. Suggest 2 real well-known competitors in the same category."
                ),
                user_prompt=(
                    f"URL: {norm_url}\nTitle: {raw_title}\nMeta: {meta_desc}\n"
                    f"Headings: {headings}\nPage Text:\n{clean_body[:1800]}"
                ),
                schema_cls=ExtractedProfileFields,
                run_id="profile_extract",
                node_name="profile_extractor",
            )
            return {
                "profile": {
                    "name": extracted.name or domain_name,
                    "url": norm_url,
                    "one_liner": extracted.one_liner or meta_desc or raw_title,
                    "target_icp": extracted.target_icp,
                    "niche_keywords": extracted.niche_keywords,
                    "verified_capabilities": extracted.verified_capabilities,
                    "competitors": extracted.suggested_competitors,
                    "ltv_eur": 0.0,
                    "gross_margin_pct": 0.0,
                    "weekly_hours": 0.0,
                },
                "source_status": f"Extracted via {provider}:{model} (HTTP {status_code})",
            }
        except Exception:
            pass

    # Deterministic HTML metadata extraction (0 tokens; leaves unknown fields blank for founder input)
    kw_tag = soup.find("meta", attrs={"name": "keywords"})
    raw_keywords = str(kw_tag.get("content", "")).strip() if kw_tag else ""
    parsed_keywords = [k.strip() for k in raw_keywords.split(",") if k.strip()][:5]
    fallback_caps = headings[:3] if headings else [raw_title]
    return {
        "profile": {
            "name": raw_title.split("|")[0].split("-")[0].strip()[:40] or domain_name,
            "url": norm_url,
            "one_liner": (meta_desc or (headings[0] if headings else raw_title))[:300],
            "target_icp": "",
            "niche_keywords": parsed_keywords,
            "verified_capabilities": [c[:120] for c in fallback_caps],
            "competitors": [],
            "ltv_eur": 0.0,
            "gross_margin_pct": 0.0,
            "weekly_hours": 0.0,
        },
        "source_status": f"Extracted HTML metadata (HTTP {status_code})",
    }

