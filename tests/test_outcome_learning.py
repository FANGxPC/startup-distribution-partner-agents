"""Outcome learning remains deterministic and unknowns stay unknown."""

from __future__ import annotations

import sqlite3

from src.db import ReachBridgeDB
from src.schemas import PartnerCandidate
from src.tools.deterministic import _signal_sort_key, build_signal_breakdown
from src.tools.outcome_learning import compute_outcome_metrics, summarize_channel_outcomes


def test_metrics_require_recorded_denominators_and_inputs():
    snapshot = {
        "human_decision": {"predicted_signups": 5, "allocated_minutes": 20},
        "margin_limits": {"max_safe_cpa_eur": 50},
    }
    metrics = compute_outcome_metrics(
        snapshot,
        {
            "actual_outreach_minutes": 35,
            "actual_spend_eur": 240,
            "actual_signups": 4,
            "actual_clicks": 100,
            "actual_impressions": 5000,
        },
    )
    assert metrics == {
        "forecast_signups_error": -1.0,
        "actual_cpa_eur": 60.0,
        "within_safe_cpa_cap": False,
        "click_to_signup_pct": 4.0,
        "click_through_pct": 2.0,
        "outreach_minutes_vs_plan": 15.0,
    }

    unknown = compute_outcome_metrics(
        {"human_decision": {"predicted_signups": None, "allocated_minutes": 20}},
        {"actual_outreach_minutes": None, "actual_spend_eur": 10, "actual_signups": 0,
         "actual_clicks": None, "actual_impressions": 0},
    )
    assert unknown["forecast_signups_error"] is None
    assert unknown["actual_cpa_eur"] is None
    assert unknown["within_safe_cpa_cap"] is None
    assert unknown["click_to_signup_pct"] is None
    assert unknown["click_through_pct"] is None
    assert unknown["outreach_minutes_vs_plan"] is None


def test_channel_learning_is_sample_gated_and_bounded():
    outcomes = [
        {"channel_type": "newsletter", "status": "published"},
        {"channel_type": "newsletter", "status": "published"},
        {"channel_type": "newsletter", "status": "declined"},
        *([{"channel_type": "podcast", "status": "published"}] * 7),
        {"channel_type": "podcast", "status": "declined"},
        {"channel_type": "podcast", "status": "approved"},
    ]
    stats = summarize_channel_outcomes(outcomes)

    assert stats["newsletter"]["resolved_outcome_count"] == 3
    assert stats["newsletter"]["rank_adjustment"] == 0
    assert "informational only" in stats["newsletter"]["rank_explanation"]
    assert stats["podcast"]["resolved_outcome_count"] == 8
    assert "Directional, not causal" in stats["podcast"]["rank_explanation"]
    assert stats["podcast"]["observed_status_count"] == 8

    polarized = summarize_channel_outcomes(
        [
            *([{"channel_type": "podcast", "status": "published"}] * 8),
            *([{"channel_type": "newsletter", "status": "declined"}] * 8),
        ]
    )
    assert polarized["podcast"]["rank_adjustment"] == 2
    assert polarized["newsletter"]["rank_adjustment"] == -2

    podcast = PartnerCandidate(id="pod", name="Pod", channel_type="podcast", status="active", days_inactive=2)
    newsletter = PartnerCandidate(id="news", name="News", channel_type="newsletter", status="active", days_inactive=2)
    podcast.signal_breakdown = build_signal_breakdown(podcast, channel_learning=polarized)
    newsletter.signal_breakdown = build_signal_breakdown(newsletter, channel_learning=polarized)
    assert sorted([newsletter, podcast], key=_signal_sort_key, reverse=True)[0].id == "pod"
    assert "+2 point historical tie-break" in podcast.signal_breakdown.historical_rank_explanation


def test_outcome_snapshot_is_immutable_and_approved_is_not_pitched(tmp_path):
    db = ReachBridgeDB(tmp_path / "learning.db")
    snapshot = {
        "human_decision": {"predicted_signups": None, "allocated_minutes": 25, "rationale": "Founder call"},
        "margin_limits": {"max_safe_cpa_eur": 56.0},
        "evidence": [{"source_url": "https://example.test/episode", "quote_verified": True}],
    }
    db.upsert_outcome(
        run_id="r1", partner_id="p1", partner_name="Example Show",
        partner_key="https://example.test/rss", channel_type="podcast",
        utm_campaign="r1_p1", status="approved", predicted_outcome=None,
        predicted_signups=None, experiment_snapshot=snapshot,
    )
    assert "https://example.test/rss" not in db.get_previously_pitched_keys()

    db.upsert_outcome(
        run_id="r1", partner_id="p1", partner_name="Example Show",
        partner_key="https://example.test/rss", channel_type="podcast",
        utm_campaign="r1_p1", status="published", notes="Founder confirmed publication",
        actuals={
            "actual_outreach_minutes": 30,
            "actual_spend_eur": 100,
            "actual_signups": 4,
            "actual_clicks": 80,
            "actual_impressions": 4000,
        },
        experiment_snapshot={"human_decision": {"rationale": "Replacement must be ignored"}},
    )
    outcome = db.list_outcomes()[0]
    assert outcome["status"] == "published"
    assert outcome["experiment_snapshot"] == snapshot
    assert outcome["actuals_recorded"] is True
    assert outcome["outcome_metrics"]["actual_cpa_eur"] == 25
    assert outcome["outcome_metrics"]["forecast_signups_error"] is None
    assert "https://example.test/rss" in db.get_previously_pitched_keys()

    db.upsert_outcome(
        run_id="r2", partner_id="p1", partner_name="Example Show",
        partner_key="https://example.test/rss", channel_type="podcast",
        utm_campaign="r2_p1", status="approved",
        experiment_snapshot={"human_decision": {"rationale": "A separate weekly experiment"}},
    )
    rows = db.list_outcomes()
    assert len(rows) == 2
    second_experiment = next(row for row in rows if row["run_id"] == "r2")
    assert second_experiment["experiment_snapshot"]["human_decision"]["rationale"] == "A separate weekly experiment"


def test_existing_outcome_database_migrates_without_fabricating_actual_zero(tmp_path):
    path = tmp_path / "legacy.db"
    with sqlite3.connect(path) as conn:
        conn.execute(
            """CREATE TABLE outcomes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                run_id TEXT NOT NULL,
                partner_id TEXT NOT NULL,
                partner_name TEXT NOT NULL,
                partner_key TEXT NOT NULL,
                channel_type TEXT NOT NULL,
                utm_campaign TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pitched',
                signups_driven INTEGER NOT NULL DEFAULT 0,
                predicted_outcome TEXT DEFAULT '',
                predicted_signups INTEGER DEFAULT 0,
                notes TEXT DEFAULT '',
                updated_at TEXT NOT NULL
            )"""
        )
        conn.execute(
            """INSERT INTO outcomes
            (run_id, partner_id, partner_name, partner_key, channel_type, utm_campaign,
             status, signups_driven, predicted_outcome, predicted_signups, notes, updated_at)
            VALUES ('old', 'old-p', 'Old Show', 'https://old.test/rss', 'podcast', 'old-p',
                    'published', 3, 'replied', 1, '', '2026-12-01T00:00:00+00:00')"""
        )
        conn.execute(
            """INSERT INTO outcomes
            (run_id, partner_id, partner_name, partner_key, channel_type, utm_campaign,
             status, signups_driven, predicted_outcome, predicted_signups, notes, updated_at)
            VALUES ('old', 'old-zero', 'Old Zero Show', 'https://zero.test/rss', 'newsletter', 'old-z',
                    'pitched', 0, 'replied', 1, '', '2026-12-02T00:00:00+00:00')"""
        )

    db = ReachBridgeDB(path)
    migrated = {row["partner_id"]: row for row in db.list_outcomes()}
    assert migrated["old-p"]["actual_signups"] == 3
    assert migrated["old-p"]["predicted_signups"] is None
    assert migrated["old-p"]["experiment_snapshot"] == {}
    assert migrated["old-zero"]["actual_signups"] is None
    assert migrated["old-zero"]["actuals_recorded"] is False
    assert migrated["old-zero"]["status"] == "approved"

