"""Deterministic, inspectable metrics for founder-recorded partner outcomes."""

from __future__ import annotations

from typing import Any, Dict, Iterable, Optional


MIN_RESOLVED_OUTCOMES_FOR_RANK_ADJUSTMENT = 5
MAX_HISTORICAL_RANK_ADJUSTMENT = 2
RESOLVED_OUTCOME_STATUSES = {"published", "declined"}


def _optional_float(value: Any) -> Optional[float]:
    if value is None or value == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def compute_outcome_metrics(
    snapshot: Dict[str, Any],
    actuals: Dict[str, Any],
) -> Dict[str, Any]:
    """Return only metrics whose recorded inputs are present and valid."""
    predicted_signups = _optional_float(
        (snapshot.get("human_decision") or {}).get("predicted_signups")
    )
    actual_signups = _optional_float(actuals.get("actual_signups"))
    spend = _optional_float(actuals.get("actual_spend_eur"))
    clicks = _optional_float(actuals.get("actual_clicks"))
    impressions = _optional_float(actuals.get("actual_impressions"))
    actual_minutes = _optional_float(actuals.get("actual_outreach_minutes"))
    planned_minutes = _optional_float(
        (snapshot.get("human_decision") or {}).get("allocated_minutes")
    )
    safe_cpa = _optional_float((snapshot.get("margin_limits") or {}).get("max_safe_cpa_eur"))

    forecast_error = None
    if predicted_signups is not None and actual_signups is not None:
        forecast_error = round(actual_signups - predicted_signups, 2)

    actual_cpa = None
    within_safe_cpa = None
    if spend is not None and actual_signups is not None and actual_signups > 0:
        actual_cpa = round(spend / actual_signups, 2)
        if safe_cpa is not None:
            within_safe_cpa = actual_cpa <= safe_cpa

    click_to_signup_pct = None
    if actual_signups is not None and clicks is not None and clicks > 0:
        click_to_signup_pct = round((actual_signups / clicks) * 100.0, 2)

    click_through_pct = None
    if clicks is not None and impressions is not None and impressions > 0:
        click_through_pct = round((clicks / impressions) * 100.0, 2)

    outreach_variance = None
    if actual_minutes is not None and planned_minutes is not None:
        outreach_variance = round(actual_minutes - planned_minutes, 2)

    return {
        "forecast_signups_error": forecast_error,
        "actual_cpa_eur": actual_cpa,
        "within_safe_cpa_cap": within_safe_cpa,
        "click_to_signup_pct": click_to_signup_pct,
        "click_through_pct": click_through_pct,
        "outreach_minutes_vs_plan": outreach_variance,
    }


def summarize_channel_outcomes(outcomes: Iterable[Dict[str, Any]]) -> Dict[str, Dict[str, Any]]:
    """Summarize completed founder-recorded outcomes and conservative rank nudges.

    Only explicit ``published`` and ``declined`` outcomes are treated as resolved.
    A Beta(1, 1) smoothed publication rate is compared with the pooled rate. A
    bounded +/-2 point tie-break adjustment is enabled after five resolved
    outcomes for that channel. This is a directional ranking aid, not a causal
    claim or a signup conversion rate.
    """
    by_channel: Dict[str, Dict[str, Any]] = {}
    all_published = 0
    all_declined = 0

    for outcome in outcomes:
        channel = str(outcome.get("channel_type") or "unknown")
        status = str(outcome.get("status") or "").lower()
        entry = by_channel.setdefault(
            channel,
            {
                "published": 0,
                "declined": 0,
                "observed_statuses": 0,
                "records": 0,
                "signup_observations": 0,
                "recorded_signups": 0,
                "paired_clicks": 0,
                "paired_signups": 0,
                "paired_ctr_clicks": 0,
                "paired_impressions": 0,
                "spend_with_signups_eur": 0.0,
                "spend_signup_count": 0,
                "cpa_observation_count": 0,
                "known_spend_eur": 0.0,
                "spend_observation_count": 0,
            },
        )
        entry["records"] += 1
        if status not in {"", "approved"}:
            entry["observed_statuses"] += 1
        if status in RESOLVED_OUTCOME_STATUSES:
            entry[status] += 1
            if status == "published":
                all_published += 1
            else:
                all_declined += 1

        signups = _optional_float(outcome.get("actual_signups"))
        clicks = _optional_float(outcome.get("actual_clicks"))
        impressions = _optional_float(outcome.get("actual_impressions"))
        spend = _optional_float(outcome.get("actual_spend_eur"))
        if signups is not None:
            entry["signup_observations"] += 1
            entry["recorded_signups"] += signups
        if spend is not None:
            entry["known_spend_eur"] += spend
            entry["spend_observation_count"] += 1
        if signups is not None and clicks is not None and clicks > 0:
            entry["paired_clicks"] += clicks
            entry["paired_signups"] += signups
        if clicks is not None and impressions is not None and impressions > 0:
            entry["paired_ctr_clicks"] += clicks
            entry["paired_impressions"] += impressions
        if signups is not None and signups > 0 and spend is not None:
            entry["spend_with_signups_eur"] += spend
            entry["spend_signup_count"] += signups
            entry["cpa_observation_count"] += 1

    global_n = all_published + all_declined
    global_smoothed_rate = (all_published + 1) / (global_n + 2)
    summaries: Dict[str, Dict[str, Any]] = {}

    for channel, counts in by_channel.items():
        n = counts["published"] + counts["declined"]
        raw_rate = counts["published"] / n if n else None
        smoothed_rate = (counts["published"] + 1) / (n + 2) if n else None
        adjustment = 0
        if n >= MIN_RESOLVED_OUTCOMES_FOR_RANK_ADJUSTMENT and smoothed_rate is not None:
            adjustment = round((smoothed_rate - global_smoothed_rate) * 10)
            adjustment = max(
                -MAX_HISTORICAL_RANK_ADJUSTMENT,
                min(MAX_HISTORICAL_RANK_ADJUSTMENT, adjustment),
            )

        if n < MIN_RESOLVED_OUTCOMES_FOR_RANK_ADJUSTMENT:
            explanation = (
                f"{n}/{MIN_RESOLVED_OUTCOMES_FOR_RANK_ADJUSTMENT} resolved outcomes; "
                "informational only, no rank adjustment."
            )
        elif adjustment:
            signed = f"{adjustment:+d}"
            explanation = (
                f"{n} resolved outcomes ({counts['published']} published, {counts['declined']} declined); "
                f"{signed} point historical tie-break vs. portfolio baseline. Directional, not causal."
            )
        else:
            explanation = (
                f"{n} resolved outcomes; no relative historical rank adjustment. "
                "Directional, not causal."
            )

        summaries[channel] = {
            "channel_type": channel,
            "record_count": counts["records"],
            "observed_status_count": counts["observed_statuses"],
            "resolved_outcome_count": n,
            "published_count": counts["published"],
            "declined_count": counts["declined"],
            "published_rate_pct": round(raw_rate * 100, 1) if raw_rate is not None else None,
            "signup_observation_count": counts["signup_observations"],
            "recorded_signups": int(counts["recorded_signups"]),
            "recorded_spend_eur": round(counts["known_spend_eur"], 2),
            "spend_observation_count": counts["spend_observation_count"],
            "measured_clicks": int(counts["paired_clicks"]),
            "click_to_signup_pct": (
                round(counts["paired_signups"] / counts["paired_clicks"] * 100, 2)
                if counts["paired_clicks"] > 0
                else None
            ),
            "measured_impressions": int(counts["paired_impressions"]),
            "click_through_pct": (
                round(counts["paired_ctr_clicks"] / counts["paired_impressions"] * 100, 2)
                if counts["paired_impressions"] > 0
                else None
            ),
            "measured_cpa_eur": (
                round(counts["spend_with_signups_eur"] / counts["spend_signup_count"], 2)
                if counts["spend_signup_count"] > 0
                else None
            ),
            "cpa_signup_observations": counts["spend_signup_count"],
            "cpa_observation_count": counts["cpa_observation_count"],
            "smoothed_published_rate_pct": round(smoothed_rate * 100, 1) if smoothed_rate is not None else None,
            "portfolio_baseline_pct": round(global_smoothed_rate * 100, 1) if global_n else None,
            "rank_adjustment": adjustment,
            "rank_explanation": explanation,
            "minimum_resolved_for_adjustment": MIN_RESOLVED_OUTCOMES_FOR_RANK_ADJUSTMENT,
        }
    return summaries
