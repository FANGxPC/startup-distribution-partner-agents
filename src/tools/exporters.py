"""Export utilities: Visual Partner Kit HTML, Markdown pitches, CSV tracker, .ics follow-ups, and AI Disclosure."""

from __future__ import annotations

import csv
import html
import io
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Tuple
from urllib.parse import urlencode

from icalendar import Calendar, Event

from src.config import PROVIDER_SPECS
from src.schemas import DealProposal, HumanDecision, PartnerCandidate, StartupProfile


def build_utm_url(base_url: str, utm_campaign: str) -> str:
    target = base_url.strip() if base_url.strip().startswith("http") else "https://example.com"
    sep = "&" if "?" in target else "?"
    qs = urlencode(
        {
            "utm_source": "reachbridge",
            "utm_medium": "partner",
            "utm_campaign": utm_campaign or "partner_campaign",
        }
    )
    return f"{target}{sep}{qs}"


def render_partner_kit_html(
    profile: StartupProfile,
    candidate: PartnerCandidate,
    proposal: DealProposal,
    decision: HumanDecision,
) -> str:
    utm_url = build_utm_url(profile.url, proposal.utm_campaign)
    points_html = "".join(f"<li>{html.escape(tp)}</li>" for tp in proposal.talking_points)
    return f"""
    <div style="border:1px solid #2e3440; border-radius:12px; padding:18px; background:#0f172a; color:#f8fafc; font-family:sans-serif;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
        <span style="font-size:12px; text-transform:uppercase; letter-spacing:0.08em; color:#38bdf8;">Plug-and-Play Partner Kit</span>
        <span style="font-size:12px; background:#1e293b; padding:4px 10px; border-radius:999px;">{html.escape(decision.deal_format)} · {html.escape(decision.offer_type)}</span>
      </div>
      <h3 style="margin:0 0 6px 0; color:#ffffff;">{html.escape(profile.name)} × {html.escape(candidate.name)}</h3>
      <p style="margin:0 0 12px 0; color:#cbd5e1; font-size:14px;"><strong>Approved Offer:</strong> {html.escape(decision.offer_value)}</p>
      <div style="background:#1e293b; border-radius:8px; padding:12px; margin-bottom:12px;">
        <div style="font-size:12px; color:#94a3b8; margin-bottom:4px;">Ready-to-Paste 50-Word Audience Blurb</div>
        <div style="font-size:14px; color:#f1f5f9;">{html.escape(proposal.newsletter_blurb)}</div>
      </div>
      <div style="margin-bottom:12px;">
        <div style="font-size:12px; color:#94a3b8; margin-bottom:4px;">3 Concrete Interview / Content Angles</div>
        <ul style="margin:0; padding-left:18px; font-size:14px; color:#e2e8f0;">{points_html}</ul>
      </div>
      <div style="font-size:12px; color:#94a3b8;">
        <strong>Attribution Link:</strong> <code style="color:#38bdf8;">{html.escape(utm_url)}</code>
      </div>
    </div>
    """


def export_pitches_markdown(
    profile: StartupProfile,
    approved_items: List[Tuple[PartnerCandidate, DealProposal, HumanDecision]],
) -> str:
    lines = [
        f"# ReachBridge Weekly Distribution Pack — {profile.name}",
        "",
        f"**Target ICP:** {profile.target_icp}",
        "",
    ]
    for cand, prop, dec in approved_items:
        utm_url = build_utm_url(profile.url, prop.utm_campaign)
        lines.extend(
            [
                f"## {cand.name} ({cand.channel_type})",
                f"- **Deal Format:** {dec.deal_format} | **Offer:** {dec.offer_type} ({dec.offer_value})",
                f"- **Public Submission / Homepage:** {cand.submission_url or cand.homepage_url}",
                f"- **Cited Evidence:** {prop.cited_episode_title}",
                f"- **UTM Attribution URL:** `{utm_url}`",
                f"- **Founder Rationale:** {dec.rationale}",
                "",
                f"**Subject:** {prop.pitch_subject}",
                "",
                dec.edited_pitch,
                "",
                "### Plug-and-Play Blurb",
                prop.newsletter_blurb,
                "",
                "### Talking Points",
                *[f"- {tp}" for tp in prop.talking_points],
                "",
                "### Scheduled Follow-Ups",
                f"- **Day 5:** {prop.day5_followup}",
                f"- **Day 12:** {prop.day12_followup}",
                "",
                "---",
                "",
            ]
        )
    return "\n".join(lines)


def export_pipeline_csv(
    profile: StartupProfile,
    approved_items: List[Tuple[PartnerCandidate, DealProposal, HumanDecision]],
) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Partner",
            "Channel",
            "VerifiedOverlapCount",
            "DaysInactive",
            "PostsPerMonth",
            "EstimatedReach",
            "DealFormat",
            "OfferType",
            "OfferValue",
            "SubmissionURL",
            "HomepageURL",
            "CitedContent",
            "UTMLink",
            "Subject",
            "PitchBody",
            "Day5FollowUp",
            "Day12FollowUp",
            "FounderRationale",
        ]
    )
    for cand, prop, dec in approved_items:
        reach_str = str(cand.estimated_reach) if cand.estimated_reach else "unknown"
        writer.writerow(
            [
                cand.name,
                cand.channel_type,
                cand.signal_breakdown.verified_competitor_overlap_count,
                cand.days_inactive if cand.days_inactive is not None else "unknown",
                cand.posts_per_month,
                reach_str,
                dec.deal_format,
                dec.offer_type,
                dec.offer_value,
                cand.submission_url,
                cand.homepage_url,
                prop.cited_episode_title,
                build_utm_url(profile.url, prop.utm_campaign),
                prop.pitch_subject,
                dec.edited_pitch,
                prop.day5_followup,
                prop.day12_followup,
                dec.rationale,
            ]
        )
    return buf.getvalue()


def export_followup_ics(
    approved_items: List[Tuple[PartnerCandidate, DealProposal, HumanDecision]],
    start_dt: datetime | None = None,
) -> bytes:
    cal = Calendar()
    cal.add("prodid", "-//ReachBridge//HETIC 2026//EN")
    cal.add("version", "2.0")
    base = start_dt or datetime.now(timezone.utc)

    for cand, prop, dec in approved_items:
        for offset_days, label, body in (
            (5, "Day-5 Follow-Up", prop.day5_followup),
            (12, "Day-12 Follow-Up", prop.day12_followup),
        ):
            ev = Event()
            when = base + timedelta(days=offset_days)
            ev.add("summary", f"[ReachBridge {label}] {cand.name}")
            ev.add("dtstart", when)
            ev.add("dtend", when + timedelta(minutes=15))
            ev.add(
                "description",
                f"Channel: {cand.submission_url or cand.homepage_url}\nOffer: {dec.offer_value}\n\nSuggested Message:\n{body}",
            )
            cal.add_component(ev)

    return cal.to_ical()


def export_ai_disclosure_markdown(usage_summary: Dict[str, Any]) -> str:
    lines = [
        "# AI Disclosure Statement (Auto-Generated from ReachBridge Telemetry)",
        "",
        f"- **Runtime AI Spend:** ${usage_summary.get('estimated_cost_usd', 0.0):.2f} (100% Free-Tier / Open-Weight)",
        f"- **Total LLM Calls:** {usage_summary.get('total_calls', 0)} "
        f"({usage_summary.get('live_calls', 0)} live, {usage_summary.get('cache_hits', 0)} cached)",
        f"- **Total Tokens Used (Live):** {usage_summary.get('total_tokens', 0)} "
        f"(Prompt: {usage_summary.get('prompt_tokens', 0)}, Completion: {usage_summary.get('completion_tokens', 0)})",
        f"- **Failovers Triggered:** {', '.join(usage_summary.get('failovers', [])) or 'None'}",
        "",
        "| Provider : Model | Calls | Cached Calls | Prompt Tokens | Completion Tokens | Free-Tier Policy Note |",
        "|---|---:|---:|---:|---:|---|",
    ]
    for model_key, stats in usage_summary.get("by_model", {}).items():
        provider = model_key.split(":", 1)[0]
        note = PROVIDER_SPECS.get(provider).free_tier_note if provider in PROVIDER_SPECS else "Free tier"
        lines.append(
            f"| `{model_key}` | {stats['calls']} | {stats['cached_calls']} | "
            f"{stats['prompt_tokens']} | {stats['completion_tokens']} | {note} |"
        )
    return "\n".join(lines)

