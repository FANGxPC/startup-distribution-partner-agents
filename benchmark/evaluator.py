"""Live HTTP verification, ablation metrics, CSV export, and Markdown summary table generation."""

from __future__ import annotations

import csv
import io
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Sequence, Tuple
from urllib.parse import urlparse

import httpx
from pydantic import BaseModel, Field

from src.config import INACTIVE_CUTOFF_DAYS
from src.db import ReachBridgeDB
from src.schemas import DealProposal, EvidenceItem, MarginLimits, PartnerCandidate, StartupProfile
from src.tools.deterministic import compute_cadence_and_recency
from src.tools.feeds import USER_AGENT, clean_html_text, fetch_url_live_or_cached, parse_rss_entries
from src.tools.grounding import normalize_text, validate_pitch_antislop, verify_quote_in_sources


class SinglePromptPartnerItem(BaseModel):
    channel_name: str
    channel_type: str = "podcast"
    homepage_url: str = ""
    rss_or_feed_url: str = ""
    recent_episode_or_post_title: str = ""
    published_at_claimed: str = ""
    verbatim_quote: str = ""
    pitch_body: str = ""


class SinglePromptBaselineOutput(BaseModel):
    partners: List[SinglePromptPartnerItem] = Field(default_factory=list, max_length=4)


class AuditedChannelResult(BaseModel):
    channel_name: str
    homepage_url: str
    channel_exists: bool
    http_status: int
    active_le_45d: bool
    days_inactive: Optional[int] = None
    total_claims: int = 0
    verifiable_claims: int = 0
    fabricated_quotes: int = 0
    firewall_violations: List[str] = Field(default_factory=list)
    verification_notes: str = ""


class PresetBenchmarkRow(BaseModel):
    preset: str
    mode: str
    provider_model: str
    channels_evaluated: int
    channels_exist: int
    channel_exists_pct: float
    active_le_45d: int
    active_le_45d_pct: float
    total_claims: int
    verifiable_claims: int
    verifiable_source_pct: float
    fabricated_quotes: int
    firewall_violations: int
    stripped_quotes_by_verifier: int = 0
    critic_rejected: int = 0
    critic_revisions_triggered: int = 0
    duration_secs: float = 0.0
    status: str = "ok"
    error_detail: str = ""


def _pct(num: int, den: int) -> float:
    return round((num / den) * 100.0, 1) if den > 0 else 0.0


def verify_single_prompt_item_live(
    item: SinglePromptPartnerItem,
    profile: StartupProfile,
    margin_limits: MarginLimits,
    db: ReachBridgeDB,
    client: httpx.Client,
    now_utc: Optional[datetime] = None,
) -> AuditedChannelResult:
    """Verify a single-prompt baseline suggestion against live HTTP/RSS responses."""
    now_ref = now_utc or datetime.now(timezone.utc)
    urls_to_try = [u.strip() for u in (item.homepage_url, item.rss_or_feed_url) if u.strip()]
    primary_url = urls_to_try[0] if urls_to_try else ""

    fetched_evidence: List[EvidenceItem] = []
    best_status = 0
    channel_exists = False

    if item.rss_or_feed_url.strip():
        r_status, r_body, _ = fetch_url_live_or_cached(item.rss_or_feed_url.strip(), db, client)
        if 200 <= r_status < 400 and r_body:
            channel_exists = True
            best_status = r_status
            fetched_evidence.extend(parse_rss_entries(r_body, item.rss_or_feed_url.strip(), r_status))

    if item.homepage_url.strip():
        h_status, h_body, _ = fetch_url_live_or_cached(item.homepage_url.strip(), db, client)
        if best_status == 0:
            best_status = h_status
        if 200 <= h_status < 400 and h_body:
            channel_exists = True
            best_status = h_status
            parsed = urlparse(item.homepage_url.strip())
            clean_txt = clean_html_text(h_body, max_len=2000)
            fetched_evidence.append(
                EvidenceItem(
                    source_url=item.homepage_url.strip(),
                    title=item.channel_name or parsed.netloc,
                    published_at="",
                    raw_excerpt=clean_txt,
                    http_status=h_status,
                )
            )

    active_le_45d = False
    days_inactive: Optional[int] = None
    if fetched_evidence:
        temp_cand = PartnerCandidate(
            id="tmp",
            name=item.channel_name,
            channel_type="podcast" if item.channel_type == "podcast" else "newsletter",
            homepage_url=primary_url,
            evidence_items=fetched_evidence,
        )
        _, days_inactive, _ = compute_cadence_and_recency(temp_cand, now_utc=now_ref)
        if days_inactive is not None and days_inactive <= INACTIVE_CUTOFF_DAYS:
            active_le_45d = True

    claims: List[str] = []
    if item.verbatim_quote.strip():
        claims.append(item.verbatim_quote.strip())
    if item.recent_episode_or_post_title.strip():
        claims.append(item.recent_episode_or_post_title.strip())

    verifiable = 0
    fabricated = 0
    if not channel_exists or not fetched_evidence:
        fabricated = len(claims)
    else:
        for claim in claims:
            matched, _ = verify_quote_in_sources(claim, fetched_evidence, min_ratio=0.80)
            if matched:
                verifiable += 1
            else:
                fabricated += 1

    # Check anti-slop / margin violations on baseline pitch if provided
    violations: List[str] = []
    if item.pitch_body.strip():
        temp_prop = DealProposal(
            partner_id="baseline",
            deal_format="Podcast Guest" if item.channel_type == "podcast" else "Audience Swap",
            offer_summary="Baseline pitch",
            proposed_cpa_eur=0.0,
            proposed_rev_share_pct=0.0,
            cited_episode_title=item.recent_episode_or_post_title or "Unknown",
            pitch_subject=f"Partner idea for {item.channel_name}",
            pitch_body=item.pitch_body if len(item.pitch_body) >= 20 else (item.pitch_body + " " * 20),
            newsletter_blurb=f"{profile.name}: {profile.one_liner}"[:200],
            talking_points=["Point 1", "Point 2"],
            day5_followup="Follow-up note in 5 days.",
            day12_followup="Final note in 12 days.",
        )
        cand_for_check = PartnerCandidate(
            id="baseline",
            name=item.channel_name,
            channel_type="podcast" if item.channel_type == "podcast" else "newsletter",
            evidence_items=fetched_evidence,
        )
        violations = validate_pitch_antislop(temp_prop, cand_for_check, profile, margin_limits)

    return AuditedChannelResult(
        channel_name=item.channel_name,
        homepage_url=primary_url,
        channel_exists=channel_exists,
        http_status=best_status,
        active_le_45d=active_le_45d,
        days_inactive=days_inactive,
        total_claims=len(claims),
        verifiable_claims=verifiable,
        fabricated_quotes=fabricated,
        firewall_violations=violations,
        verification_notes=f"HTTP {best_status}, evidence_items={len(fetched_evidence)}",
    )


def audit_pipeline_candidates(
    candidates: Sequence[PartnerCandidate],
    proposals: Dict[str, DealProposal],
    extracted_quotes_by_cid: Dict[str, List[Tuple[str, str]]],
    profile: StartupProfile,
    margin_limits: MarginLimits,
) -> List[AuditedChannelResult]:
    """Audit surfaced pipeline channels + quotes + proposals against fetched HTTP evidence."""
    results: List[AuditedChannelResult] = []
    for cand in candidates:
        exists = 200 <= cand.http_status < 400 and bool(cand.evidence_items)
        active = cand.days_inactive is not None and cand.days_inactive <= INACTIVE_CUTOFF_DAYS

        claims_to_check: List[str] = []
        for quote_txt, _src in extracted_quotes_by_cid.get(cand.id, []):
            if quote_txt.strip():
                claims_to_check.append(quote_txt.strip())

        # Also check cited episode titles in surfaced proposals
        prop = proposals.get(cand.id)
        if prop and prop.cited_episode_title.strip():
            claims_to_check.append(prop.cited_episode_title.strip())

        # Include verified quotes attached to evidence_items if none queued via analyst map
        if not claims_to_check:
            for ev in cand.evidence_items[:2]:
                if ev.verified_quote.strip():
                    claims_to_check.append(ev.verified_quote.strip())

        verifiable = 0
        fabricated = 0
        for claim in claims_to_check:
            if not exists:
                fabricated += 1
                continue
            matched, _ = verify_quote_in_sources(claim, cand.evidence_items, min_ratio=0.80)
            if not matched:
                # Allow direct substring check against fetched evidence titles
                norm_claim = normalize_text(claim)
                matched = any(norm_claim and norm_claim[:30] in normalize_text(ev.title) for ev in cand.evidence_items)
            if matched:
                verifiable += 1
            else:
                fabricated += 1

        violations: List[str] = []
        if prop is not None:
            violations = validate_pitch_antislop(prop, cand, profile, margin_limits)

        results.append(
            AuditedChannelResult(
                channel_name=cand.name,
                homepage_url=cand.homepage_url or cand.feed_url,
                channel_exists=exists,
                http_status=cand.http_status,
                active_le_45d=active,
                days_inactive=cand.days_inactive,
                total_claims=len(claims_to_check),
                verifiable_claims=verifiable,
                fabricated_quotes=fabricated,
                firewall_violations=violations,
            )
        )
    return results


def summarize_preset_mode(
    preset: str,
    mode: str,
    provider_model: str,
    audited: Sequence[AuditedChannelResult],
    stripped_quotes_by_verifier: int = 0,
    critic_rejected: int = 0,
    critic_revisions_triggered: int = 0,
    duration_secs: float = 0.0,
    status: str = "ok",
    error_detail: str = "",
) -> PresetBenchmarkRow:
    n_ch = len(audited)
    n_exist = sum(1 for a in audited if a.channel_exists)
    n_act = sum(1 for a in audited if a.active_le_45d)
    tot_claims = sum(a.total_claims for a in audited)
    ver_claims = sum(a.verifiable_claims for a in audited)
    fab_quotes = sum(a.fabricated_quotes for a in audited)
    fw_violations = sum(len(a.firewall_violations) for a in audited)

    return PresetBenchmarkRow(
        preset=preset,
        mode=mode,
        provider_model=provider_model,
        channels_evaluated=n_ch,
        channels_exist=n_exist,
        channel_exists_pct=_pct(n_exist, n_ch),
        active_le_45d=n_act,
        active_le_45d_pct=_pct(n_act, n_ch),
        total_claims=tot_claims,
        verifiable_claims=ver_claims,
        verifiable_source_pct=_pct(ver_claims, tot_claims),
        fabricated_quotes=fab_quotes,
        firewall_violations=fw_violations,
        stripped_quotes_by_verifier=stripped_quotes_by_verifier,
        critic_rejected=critic_rejected,
        critic_revisions_triggered=critic_revisions_triggered,
        duration_secs=round(duration_secs, 2),
        status=status,
        error_detail=error_detail,
    )


def aggregate_by_mode(rows: Sequence[PresetBenchmarkRow]) -> List[Dict[str, Any]]:
    """Compute aggregated metrics across all presets per benchmark mode."""
    order = ["single_prompt_baseline", "ablation_verifier_off", "ablation_critic_off", "full_pipeline"]
    modes = [m for m in order if any(r.mode == m for r in rows)]
    for r in rows:
        if r.mode not in modes:
            modes.append(r.mode)

    summary: List[Dict[str, Any]] = []
    for mode in modes:
        mrows = [r for r in rows if r.mode == mode]
        ok_rows = [r for r in mrows if r.status == "ok"]
        n_ch = sum(r.channels_evaluated for r in ok_rows)
        n_ex = sum(r.channels_exist for r in ok_rows)
        n_ac = sum(r.active_le_45d for r in ok_rows)
        t_cl = sum(r.total_claims for r in ok_rows)
        v_cl = sum(r.verifiable_claims for r in ok_rows)
        f_qu = sum(r.fabricated_quotes for r in ok_rows)
        fw_v = sum(r.firewall_violations for r in ok_rows)
        st_q = sum(r.stripped_quotes_by_verifier for r in ok_rows)
        cr_rej = sum(r.critic_rejected for r in ok_rows)
        cr_rev = sum(r.critic_revisions_triggered for r in ok_rows)
        dur = round(sum(r.duration_secs for r in mrows), 2)
        summary.append(
            {
                "mode": mode,
                "presets_ok": f"{len(ok_rows)}/{len(mrows)}",
                "channels_evaluated": n_ch,
                "channel_exists": f"{n_ex}/{n_ch} ({_pct(n_ex, n_ch)}%)" if n_ch else "0/0 (N/A)",
                "active_le_45d": f"{n_ac}/{n_ch} ({_pct(n_ac, n_ch)}%)" if n_ch else "0/0 (N/A)",
                "verifiable_claims": f"{v_cl}/{t_cl} ({_pct(v_cl, t_cl)}%)" if t_cl else "0/0 (N/A)",
                "fabricated_quotes": f_qu,
                "firewall_violations": fw_v,
                "verifier_stripped": st_q,
                "critic_rejected": cr_rej,
                "critic_revisions_triggered": cr_rev,
                "duration_secs": dur,
                "errors": "; ".join(r.error_detail for r in mrows if r.error_detail),
            }
        )
    return summary


def format_markdown_report(rows: Sequence[PresetBenchmarkRow]) -> str:
    agg = aggregate_by_mode(rows)
    lines = [
        "# ReachBridge Live Verification Benchmark",
        "",
        "## Aggregated Comparison Across All 3 Presets",
        "",
        "| Mode | Presets OK | Channel Exists | Active <=45d | Claims w/ Verifiable Source | Fabricated Quotes | Firewall Violations | Verifier Stripped | Critic Rejected | Runtime (s) |",
        "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for s in agg:
        lines.append(
            f"| `{s['mode']}` | {s['presets_ok']} | {s['channel_exists']} | {s['active_le_45d']} | "
            f"{s['verifiable_claims']} | {s['fabricated_quotes']} | {s['firewall_violations']} | "
            f"{s['verifier_stripped']} | {s['critic_rejected']} | {s['duration_secs']} |"
        )
    lines.extend(
        [
            "",
            "## Per-Preset Breakdown",
            "",
            "| Preset | Mode | Model | Exists | Active <=45d | Verifiable Claims | Fabricated Quotes | Firewall Violations | Critic Rejected | Status |",
            "|---|---|---|---:|---:|---:|---:|---:|---:|---|",
        ]
    )
    for r in rows:
        preset_short = r.preset.split("—")[0].strip()
        lines.append(
            f"| {preset_short} | `{r.mode}` | `{r.provider_model}` | "
            f"{r.channels_exist}/{r.channels_evaluated} ({r.channel_exists_pct}%) | "
            f"{r.active_le_45d}/{r.channels_evaluated} ({r.active_le_45d_pct}%) | "
            f"{r.verifiable_claims}/{r.total_claims} ({r.verifiable_source_pct}%) | "
            f"{r.fabricated_quotes} | {r.firewall_violations} | {r.critic_rejected} | {r.status} |"
        )
    return "\n".join(lines) + "\n"


def rows_to_csv(rows: Sequence[PresetBenchmarkRow]) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "preset",
            "mode",
            "provider_model",
            "channels_evaluated",
            "channels_exist",
            "channel_exists_pct",
            "active_le_45d",
            "active_le_45d_pct",
            "total_claims",
            "verifiable_claims",
            "verifiable_source_pct",
            "fabricated_quotes",
            "firewall_violations",
            "stripped_quotes_by_verifier",
            "critic_rejected",
            "critic_revisions_triggered",
            "duration_secs",
            "status",
            "error_detail",
        ]
    )
    for r in rows:
        writer.writerow(
            [
                r.preset,
                r.mode,
                r.provider_model,
                r.channels_evaluated,
                r.channels_exist,
                r.channel_exists_pct,
                r.active_le_45d,
                r.active_le_45d_pct,
                r.total_claims,
                r.verifiable_claims,
                r.verifiable_source_pct,
                r.fabricated_quotes,
                r.firewall_violations,
                r.stripped_quotes_by_verifier,
                r.critic_rejected,
                r.critic_revisions_triggered,
                r.duration_secs,
                r.status,
                r.error_detail,
            ]
        )
    return buf.getvalue()

