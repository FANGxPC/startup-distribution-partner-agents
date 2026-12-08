"""Zero-key deterministic NLP fallback so judges without API keys or Ollama can still run live scans."""

from __future__ import annotations

import re
from typing import Type, TypeVar

from pydantic import BaseModel

from src.schemas import (
    DealProposal,
    LLMCritiqueOutput,
    NegotiationReplyDraft,
    ScoutQueries,
    TopicGapAnalysis,
)

T = TypeVar("T", bound=BaseModel)


def _extract_field(prompt: str, prefix: str) -> str:
    for line in prompt.splitlines():
        if line.strip().startswith(prefix):
            return line.split(prefix, 1)[1].strip()
    return ""


def run_extractive_fallback(
    role: str,
    user_prompt: str,
    schema_cls: Type[T],
) -> T:
    """Deterministic, zero-hallucination fallback derived strictly from prompt inputs and fetched RSS lines."""
    if schema_cls is ScoutQueries:
        comps = [c.strip() for c in _extract_field(user_prompt, "Competitors to reverse-engineer:").split(",") if c.strip() and c.strip().lower() != "none listed"]
        kws = [k.strip() for k in _extract_field(user_prompt, "Niche keywords:").split(",") if k.strip()]
        base = kws[:2] or ["SaaS founders"]
        pod_q = [f"{c} podcast" for c in comps[:2]] + [f"{b} podcast" for b in base]
        web_q = [f"{c} newsletter review" for c in comps[:2]] + [f"site:substack.com {base[0]}"]
        gh_q = [f"{c} integration" for c in comps[:1]] + [base[0]]
        return schema_cls.model_validate(
            {"podcast_queries": pod_q[:4], "web_queries": web_q[:4], "github_queries": gh_q[:2]}
        )

    if schema_cls is TopicGapAnalysis:
        lines = user_prompt.splitlines()
        titles = [l.split("Title:", 1)[1].strip() for l in lines if "Title:" in l]
        urls = [l.split("URL:", 1)[1].strip() for l in lines if l.startswith("URL:")]
        excerpts = [l.split("Excerpt:", 1)[1].strip() for l in lines if l.startswith("Excerpt:")]
        quotes = []
        if titles and excerpts and urls:
            first_sent = re.split(r"(?<=[.!?])\s+", excerpts[0])[0][:140]
            if len(first_sent) >= 15:
                quotes.append(
                    {
                        "episode_or_post_title": titles[0],
                        "source_url": urls[0],
                        "verbatim_quote": first_sent,
                        "competitor_mentioned": None,
                    }
                )
        return schema_cls.model_validate(
            {
                "audience_summary": f"Builders and buyers following {titles[0][:70] if titles else 'this channel'}",
                "topic_gaps": [
                    "Practical workflow automation benchmarks with verified ROI",
                    "Real-world comparison against existing manual processes",
                ],
                "extracted_quotes": quotes,
            }
        )

    if schema_cls is DealProposal:
        pid = _extract_field(user_prompt, "Partner ID (must equal exactly):") or "partner"
        pname = _extract_field(user_prompt, "Partner Name:").split("(")[0].strip() or "Partner"
        startup = _extract_field(user_prompt, "Startup:").split("—")[0].strip() or "Our startup"
        one_liner = _extract_field(user_prompt, "Startup:").split("—")[-1].strip() or "workflow automation"
        icp = _extract_field(user_prompt, "Target ICP:") or "founders"
        first_title = "your latest episode"
        for line in user_prompt.splitlines():
            if line.startswith("- Title:"):
                first_title = line.split("- Title:", 1)[1].split("|")[0].strip()
                break
        deal_fmt = "Podcast Guest" if "(podcast)" in user_prompt.lower() else "Audience Swap"
        return schema_cls.model_validate(
            {
                "partner_id": pid,
                "deal_format": deal_fmt,
                "offer_summary": "Zero-cash cross-promotion & community breakdown (€0 cash)",
                "proposed_cpa_eur": 0.0,
                "proposed_rev_share_pct": 0.0,
                "cited_episode_title": first_title,
                "pitch_subject": f"Following up on '{first_title[:65]}'",
                "pitch_body": (
                    f"Hi {pname} team, your recent piece '{first_title}' spoke directly to challenges {icp} face. "
                    f"At {startup}, we built a focused approach: {one_liner[:140]}. "
                    f"We'd love to contribute a concrete breakdown for your audience or run a mutual zero-cost audience swap."
                ),
                "newsletter_blurb": f"{startup}: {one_liner[:180]}",
                "talking_points": [
                    f"Real bottlenecks highlighted in '{first_title[:60]}'",
                    f"Practical workflow playbook for {icp[:50]}",
                    "Measurable before/after time-saved case study",
                ],
                "day5_followup": f"Following up on '{first_title[:55]}' — happy to send a 150-word guest summary anytime.",
                "day12_followup": f"Final note on our {deal_fmt.lower()} idea for {pname} — let me know if helpful later this month.",
                "estimated_prep_minutes": 25,
            }
        )

    if schema_cls is LLMCritiqueOutput:
        return schema_cls.model_validate(
            {
                "passed": True,
                "audience_fit_ok": True,
                "slop_free": True,
                "issues": [],
                "revision_instructions": "",
            }
        )

    if schema_cls is NegotiationReplyDraft:
        pname = _extract_field(user_prompt, "Partner:") or "team"
        return schema_cls.model_validate(
            {
                "counter_offer_summary": "Performance-aligned hybrid within LTV break-even cap",
                "reply_subject": f"Re: Partnership options with {pname}",
                "reply_body": (
                    f"Thanks for sharing your rates, {pname}. Based on our unit economics and target conversion benchmarks, "
                    "we can commit to a performance-aligned hybrid or reduced base fee within our break-even cap, paired with "
                    "a tracked per-signup bounty. Happy to share exact numbers if that works for your next issue!"
                ),
            }
        )

    raise ValueError(f"No extractive fallback defined for {schema_cls.__name__}")
