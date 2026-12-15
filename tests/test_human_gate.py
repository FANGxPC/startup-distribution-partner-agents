"""Focused checks for the durable founder decision gate."""

from __future__ import annotations

import sqlite3
from concurrent.futures import ThreadPoolExecutor

import pytest

from src.db import ReachBridgeDB
from src.schemas import HumanDecision
from src.tools.human_gate import HumanGateError, validate_human_decisions


def _state(partner_ids=("partner-1",), *, flagged=()):
    candidates = []
    proposals = {}
    critiques = {}
    for partner_id in partner_ids:
        candidates.append(
            {
                "id": partner_id,
                "name": f"Channel {partner_id}",
                "status": "killed_critic" if partner_id in flagged else "needs_review",
                "evidence_items": [{"source_url": f"https://example.com/{partner_id}"}],
            }
        )
        proposals[partner_id] = {"partner_id": partner_id}
        if partner_id in flagged:
            critiques[partner_id] = {"passed": False}
    return {
        "proposals": proposals,
        "candidates": candidates,
        "critiques": critiques,
        "startup_profile": {"weekly_hours": 2},
        "parameters": {"max_pitch_words": 145},
    }


def _decision(partner_id="partner-1", **overrides):
    values = {
        "partner_id": partner_id,
        "decision": "approve",
        "deal_format": "Podcast Guest",
        "offer_type": "Zero-Cash Swap",
        "offer_value": "Guest interview with a capped 50-word mention",
        "edited_pitch": "I noticed your recent episode about this problem and have a practical idea to share.",
        "evidence_reviewed": True,
        "offer_reviewed": True,
        "pitch_reviewed": True,
        "rationale": "The cited audience and low-cost offer fit our current constraints.",
        "allocated_minutes": 25,
    }
    values.update(overrides)
    return HumanDecision(**values)


def test_gate_requires_one_reviewed_decision_per_proposal():
    state = _state(("partner-1", "partner-2"))
    first = _decision("partner-1")

    with pytest.raises(HumanGateError, match="every partner"):
        validate_human_decisions(state, [first])
    with pytest.raises(HumanGateError, match="Duplicate"):
        validate_human_decisions(state, [first, first, _decision("partner-2")])
    with pytest.raises(HumanGateError, match="outside this review queue"):
        validate_human_decisions(state, [first, _decision("partner-2"), _decision("extra")])
    with pytest.raises(HumanGateError, match="Review the cited evidence"):
        validate_human_decisions(
            _state(), [_decision(evidence_reviewed=False)]
        )


def test_gate_requires_critic_override_and_approval_review_acknowledgements():
    flagged_state = _state(flagged=("partner-1",))
    with pytest.raises(HumanGateError, match="critic-flagged"):
        validate_human_decisions(flagged_state, [_decision()])
    with pytest.raises(HumanGateError, match="flagged risks"):
        validate_human_decisions(
            flagged_state,
            [
                _decision(
                    decision="override_approve",
                    critic_flags_reviewed=False,
                    rationale="The evidence supports a narrow pilot despite the risk.",
                )
            ],
        )
    with pytest.raises(HumanGateError, match="offer terms and margin limits"):
        validate_human_decisions(_state(), [_decision(offer_reviewed=False)])
    with pytest.raises(HumanGateError, match="outreach draft"):
        validate_human_decisions(_state(), [_decision(pitch_reviewed=False)])

    accepted = validate_human_decisions(
        flagged_state,
        [
            _decision(
                decision="override_approve",
                critic_flags_reviewed=True,
                rationale="I reviewed the critic's concern and choose a small capped pilot because the cited audience is unusually relevant.",
            )
        ],
    )
    assert accepted[0].decision == "override_approve"


def test_gate_applies_time_cap_to_approved_decisions_only():
    state = _state(("partner-1", "partner-2"))
    state["startup_profile"]["weekly_hours"] = 0.5
    with pytest.raises(HumanGateError, match="Weekly focus cap exceeded"):
        validate_human_decisions(
            state,
            [_decision("partner-1"), _decision("partner-2")],
        )

    rejected = _decision(
        "partner-1",
        decision="reject",
        offer_reviewed=False,
        pitch_reviewed=False,
        allocated_minutes=0,
        rationale="The source is real, but its audience is outside our target market.",
    )
    accepted = validate_human_decisions(_state(), [rejected])
    assert accepted[0].decision == "reject"


def test_legacy_human_decisions_migrate_and_gate_drafts_survive_reopen(tmp_path):
    path = tmp_path / "legacy_human_gate.db"
    with sqlite3.connect(path) as conn:
        conn.execute(
            """
            CREATE TABLE human_decisions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                run_id TEXT NOT NULL,
                partner_id TEXT NOT NULL,
                decision TEXT NOT NULL,
                deal_format TEXT NOT NULL,
                offer_type TEXT NOT NULL,
                offer_value TEXT NOT NULL,
                edited_pitch TEXT NOT NULL,
                rationale TEXT NOT NULL,
                allocated_minutes INTEGER NOT NULL,
                decided_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """INSERT INTO human_decisions
               (run_id, partner_id, decision, deal_format, offer_type, offer_value,
                edited_pitch, rationale, allocated_minutes, decided_at)
               VALUES ('run-1', 'partner-1', 'approve', 'Podcast Guest', 'Zero-Cash Swap',
                       'Old offer', 'Old pitch text long enough.', 'Legacy choice', 25, '2026-12-12')"""
        )

    db = ReachBridgeDB(path)
    with db.connect() as conn:
        columns = {row["name"] for row in conn.execute("PRAGMA table_info(human_decisions)")}
        row = conn.execute("SELECT * FROM human_decisions WHERE partner_id = 'partner-1'").fetchone()
    assert {"evidence_reviewed", "offer_reviewed", "pitch_reviewed", "critic_flags_reviewed"} <= columns
    assert row["evidence_reviewed"] == 0
    assert row["offer_reviewed"] == 0
    assert row["pitch_reviewed"] == 0
    assert row["critic_flags_reviewed"] == 0

    draft = {
        "partner-1": {
            "partner_id": "partner-1",
            "decision": None,
            "rationale": "Still comparing the audience fit.",
            "evidence_reviewed": True,
        }
    }
    db.save_human_decision_drafts("thread-1", "run-1", draft)
    reopened = ReachBridgeDB(path)
    assert reopened.get_human_decision_drafts("thread-1") == draft


def test_resume_claim_is_atomic_across_database_instances(tmp_path):
    path = tmp_path / "resume_claim.db"
    tokens = [f"claim-{index}" for index in range(8)]
    managers = [ReachBridgeDB(path) for _ in tokens]

    def claim(item):
        manager, token = item
        return manager.claim_human_gate_resume("thread-1", token)

    with ThreadPoolExecutor(max_workers=len(tokens)) as pool:
        results = list(pool.map(claim, zip(managers, tokens)))
    assert sum(results) == 1
