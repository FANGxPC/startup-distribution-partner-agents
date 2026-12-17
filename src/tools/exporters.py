"""Export utilities: Visual Partner Kit HTML, Markdown pitches, CSV tracker, and AI Disclosure."""

from __future__ import annotations

import csv
import html
import io
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlencode

from src.config import PROVIDER_SPECS
from src.schemas import DealProposal, HumanDecision, PartnerCandidate, StartupProfile


def build_utm_url(base_url: str, utm_campaign: str) -> str:
    target = base_url.strip()
    if not target.startswith(("http://", "https://")):
        return ""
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
    <div style="border:1px solid rgba(63,63,70,0.14); border-radius:14px; padding:18px; background:#E8E8E8; color:#3F3F46; font-family:Inter,system-ui,sans-serif;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
        <span style="font-size:12px; font-weight:600; text-transform:uppercase; letter-spacing:0.08em; color:#5342BD;">Plug-and-Play Partner Kit</span>
        <span style="font-size:12px; background:#C8E0F4; color:#3F3F46; padding:4px 10px; border-radius:999px;">{html.escape(decision.deal_format)} · {html.escape(decision.offer_type)}</span>
      </div>
      <h3 style="margin:0 0 6px 0; color:#3F3F46;">{html.escape(profile.name)} × {html.escape(candidate.name)}</h3>
      <p style="margin:0 0 12px 0; color:#52525B; font-size:14px;"><strong>Approved Offer:</strong> {html.escape(decision.offer_value)}</p>
      <div style="background:#FFFFFF; border:1px solid rgba(63,63,70,0.1); border-radius:10px; padding:12px; margin-bottom:12px;">
        <div style="font-size:12px; color:#52525B; margin-bottom:4px;">Ready-to-Paste 50-Word Audience Blurb</div>
        <div style="font-size:14px; color:#3F3F46;">{html.escape(proposal.newsletter_blurb)}</div>
      </div>
      <div style="margin-bottom:12px;">
        <div style="font-size:12px; color:#52525B; margin-bottom:4px;">3 Concrete Interview / Content Angles</div>
        <ul style="margin:0; padding-left:18px; font-size:14px; color:#3F3F46;">{points_html}</ul>
      </div>
      <div style="font-size:12px; color:#52525B;">
        <strong>Attribution Link:</strong> <code style="color:#5342BD;">{html.escape(utm_url)}</code>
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


def _ics_escape(text: str) -> str:
    return (
        text.replace("\\", "\\\\")
        .replace(";", "\\;")
        .replace(",", "\\,")
        .replace("\r\n", "\\n")
        .replace("\n", "\\n")
    )


def export_followups_ics(
    profile: StartupProfile,
    approved_items: List[Tuple[PartnerCandidate, DealProposal, HumanDecision]],
    start_utc: Optional[datetime] = None,
) -> str:
    """Build an RFC 5545 calendar file with Day-5 and Day-12 follow-up reminders."""
    base_dt = (start_utc or datetime.now(timezone.utc)).astimezone(timezone.utc).replace(
        hour=9, minute=0, second=0, microsecond=0
    )
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//ReachBridge//Partner Followups//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
    ]
    for cand, prop, dec in approved_items:
        target_url = cand.submission_url or cand.homepage_url
        utm_url = build_utm_url(profile.url, prop.utm_campaign)
        for day_offset, label, body in (
            (5, "Day 5 Follow-Up", prop.day5_followup),
            (12, "Day 12 Follow-Up", prop.day12_followup),
        ):
            evt_start = base_dt + timedelta(days=day_offset)
            evt_end = evt_start + timedelta(minutes=15)
            uid = f"reachbridge-{cand.id}-day{day_offset}@reachbridge.local"
            desc = (
                f"Partner: {cand.name} ({dec.deal_format} / {dec.offer_value})\n"
                f"Where to send: {target_url}\n"
                f"UTM Link: {utm_url}\n\n"
                f"{body}"
            )
            lines.extend(
                [
                    "BEGIN:VEVENT",
                    f"UID:{uid}",
                    f"DTSTAMP:{stamp}",
                    f"DTSTART:{evt_start.strftime('%Y%m%dT%H%M%SZ')}",
                    f"DTEND:{evt_end.strftime('%Y%m%dT%H%M%SZ')}",
                    f"SUMMARY:{_ics_escape(f'{profile.name}: {label} — {cand.name}')}",
                    f"DESCRIPTION:{_ics_escape(desc)}",
                    "END:VEVENT",
                ]
            )
    lines.append("END:VCALENDAR")
    return "\r\n".join(lines) + "\r\n"


def _infer_role_label(node_name: str) -> str:
    prefix = node_name.split(":", 1)[0].strip().lower()
    mapping = {
        "scout_queries": "Scout / Query Planner",
        "analyst": "Evidence Analyst (topic gaps & quote verification)",
        "strategist": "Deal Strategist (offer & kit drafting)",
        "critic": "Red-Team Critic (cross-model anti-slop & margin audit)",
        "negotiation": "Negotiation Counter-Offer Drafter",
        "negotiate": "Negotiation Counter-Offer Drafter",
        "profile_extractor": "Startup Website Extractor",
    }
    return mapping.get(prefix, node_name or "Agent step")


def export_ai_disclosure_markdown(usage_summary: Dict[str, Any]) -> str:
    logs = usage_summary.get("logs") or []
    roles_seen: List[str] = []
    for row in logs:
        label = _infer_role_label(str(row.get("node_name", "")))
        if label not in roles_seen:
            roles_seen.append(label)

    lines = [
        "# AI Disclosure Statement (Auto-Generated from ReachBridge Telemetry)",
        "",
        f"- **Runtime AI Cost Estimate:** ${usage_summary.get('estimated_cost_usd', 0.0):.2f} (app estimate; not verified against provider billing)",
        "- **Free-access check:** The app cannot inspect the billing plan attached to an API key. For a compliant run, the team must use only a currently free model/API tier or a local open-weight model; do not use paid credits or paid inference routes.",
        f"- **Total LLM Calls:** {usage_summary.get('total_calls', 0)} "
        f"({usage_summary.get('live_calls', 0)} live, {usage_summary.get('cache_hits', 0)} cached)",
        f"- **Total Tokens Used (Live):** {usage_summary.get('total_tokens', 0)} "
        f"(Prompt: {usage_summary.get('prompt_tokens', 0)}, Completion: {usage_summary.get('completion_tokens', 0)})",
        f"- **Failovers Triggered:** {', '.join(usage_summary.get('failovers', [])) or 'None'}",
        f"- **Agent Roles Exercised:** {', '.join(roles_seen) or 'None recorded for this run'}",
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
    lines.extend(
        [
            "",
            "## Non-LLM Public Data Sources & Deterministic Guardrails",
            "- **Public Sources:** iTunes Podcast Search API + RSS, DuckDuckGo (`ddgs`) + public HTML RSS autodiscovery, Hacker News Algolia API, and public `/guest`, `/sponsor`, or `/partners` pages (no private PII scraping).",
            "- **Zero-Token Python Verification:** 45-day inactivity filter, HTTP reachability check, word-boundary competitor matching, quote grounding verifier, anti-slop regex firewall, LTV/gross-margin caps, and human-gate validation.",
            "- **Human-in-the-Loop Policy:** Approval prepares draft outreach only and persists an immutable experiment snapshot; ReachBridge never sends messages automatically.",
            "- **Build-Time AI Coding Assistance:** AI coding assistance was used during development alongside manual verification (`pytest`, TypeScript typecheck, live HTTP checks); see repository `README.md` for full disclosure.",
        ]
    )
    return "\n".join(lines)

