"""ReachBridge — Streamlit 5-Tab Interactive App (LangGraph + Multi-Provider Free AI)."""

from __future__ import annotations

import uuid
from typing import Any, Dict, List

import streamlit as st
from dotenv import load_dotenv
from langgraph.types import Command

from src.config import QUICK_FILL_INPUTS
from src.db import ReachBridgeDB
from src.graph import build_reachbridge_graph, initial_graph_state
from src.llm_router import FreeLLMRouter, NoLLMProviderError
from src.schemas import (
    DealProposal,
    HumanDecision,
    MarginLimits,
    PartnerCandidate,
    StartupProfile,
)
from src.tools.deterministic import compute_margin_limits
from src.tools.exporters import (
    build_utm_url,
    export_ai_disclosure_markdown,
    export_followup_ics,
    export_pipeline_csv,
    export_pitches_markdown,
    render_partner_kit_html,
)
from src.tools.graph_viz import build_overlap_graph_figure
from src.tools.negotiation import evaluate_partner_quote

load_dotenv()

st.set_page_config(
    page_title="ReachBridge — Weekly Distribution-Partner Agent",
    page_icon="🌉",
    layout="wide",
)


@st.cache_resource
def get_db() -> ReachBridgeDB:
    return ReachBridgeDB()


db = get_db()


def get_router() -> FreeLLMRouter:
    return FreeLLMRouter(
        db=db,
        api_keys={
            "groq": st.session_state.get("key_groq", ""),
            "gemini": st.session_state.get("key_gemini", ""),
            "mistral": st.session_state.get("key_mistral", ""),
        },
        ollama_url=st.session_state.get("ollama_url", "http://localhost:11434"),
    )


def load_run_state(thread_id: str, router: FreeLLMRouter) -> Dict[str, Any]:
    graph = build_reachbridge_graph(db, router)
    snap = graph.get_state({"configurable": {"thread_id": thread_id}})
    if snap and snap.values:
        return dict(snap.values)
    return {}


# --- Sidebar: Free-Tier Providers & Safety ---
with st.sidebar:
    st.title("🌉 ReachBridge")
    st.caption("Free-Tier Multi-Agent Distribution & Margin Guardian")

    st.subheader("1. Free AI Providers ($0.00)")
    st.text_input("Groq API Key (Free Tier)", type="password", key="key_groq")
    st.text_input("Google AI Studio Key (Free Tier)", type="password", key="key_gemini")
    st.text_input("Mistral API Key (Free Mode)", type="password", key="key_mistral")
    st.text_input("Local Ollama URL", value="http://localhost:11434", key="ollama_url")

    router = get_router()
    avail = router.available_providers()
    if avail:
        st.success(f"Active Free Providers: {', '.join(p.upper() for p in avail)}")
    else:
        st.warning("No free provider detected yet. Add a free API key above or run Ollama locally.")

    st.divider()
    st.subheader("2. Past Runs (SQLite Memory)")
    past_runs = db.list_runs(limit=10)
    if past_runs:
        run_options = {
            f"{r['startup_name']} ({r['status']}) — {r['started_at'][:16]}": r["thread_id"]
            for r in past_runs
        }
        chosen_label = st.selectbox("Load Saved Thread", list(run_options.keys()))
        if st.button("Load Selected Run", use_container_width=True):
            st.session_state["active_thread_id"] = run_options[chosen_label]
            for r in past_runs:
                if r["thread_id"] == run_options[chosen_label]:
                    st.session_state["active_run_id"] = r["run_id"]
            st.rerun()

# --- Top Frugality & Time-Saved HUD ---
st.title("ReachBridge — Weekly Distribution-Partner Agent")
active_run_id = st.session_state.get("active_run_id", "")
active_thread_id = st.session_state.get("active_thread_id", "")

if active_run_id:
    usage = db.get_run_usage_summary(active_run_id)
    run_rows = [r for r in db.list_runs(limit=20) if r["run_id"] == active_run_id]
    agent_secs = run_rows[0]["agent_duration_secs"] if run_rows else 0.0
    c1, c2, c3, c4, c5 = st.columns(5)
    c1.metric("Runtime AI Spend", "$0.00")
    c2.metric("LLM Tokens (Live)", f"{usage['total_tokens']:,}")
    c3.metric("Cache Hits", f"{usage['cache_hits']} / {usage['total_calls']}")
    c4.metric("Agent Runtime", f"{agent_secs:.1f}s")
    c5.metric("Manual Baseline", "~6.5 hrs/wk")

active_state = load_run_state(active_thread_id, router) if active_thread_id else {}

tab1, tab2, tab3, tab4, tab5 = st.tabs(
    [
        "1. Mission & Live Scan",
        "2. Overlap Graph & Evidence",
        "3. Debate & Human Checkpoint",
        "4. Partner Kit & Negotiation",
        "5. Memory, Testers & Disclosure",
    ]
)

# ==============================================================================
# TAB 1: MISSION & LIVE SCAN
# ==============================================================================
with tab1:
    st.subheader("Configure Weekly Distribution Mission (100% Live Feeds — Zero Mock Data)")

    preset_names = ["Custom Startup"] + list(QUICK_FILL_INPUTS.keys())
    selected_preset = st.selectbox("Quick-Fill Real Input Template (triggers live scan)", preset_names)
    preset = QUICK_FILL_INPUTS.get(selected_preset, {})

    with st.form("mission_form"):
        col_a, col_b = st.columns(2)
        with col_a:
            s_name = st.text_input("Startup Name", value=preset.get("name", ""))
            s_url = st.text_input("Startup URL", value=preset.get("url", "https://"))
            s_one_liner = st.text_area("One-Liner Value Proposition", value=preset.get("one_liner", ""), height=80)
            s_icp = st.text_input("Target ICP", value=preset.get("target_icp", ""))
        with col_b:
            s_keywords = st.text_input(
                "Niche Keywords (comma-separated)",
                value=", ".join(preset.get("niche_keywords", [])),
            )
            s_competitors = st.text_input(
                "Competitors to Reverse-Engineer (comma-separated)",
                value=", ".join(preset.get("competitors", [])),
            )
            s_caps = st.text_area(
                "Verified Capabilities ONLY (one per line — anti-overpromise truth base)",
                value="\n".join(preset.get("verified_capabilities", [])),
                height=80,
            )
            uc1, uc2, uc3 = st.columns(3)
            s_ltv = uc1.number_input("Customer LTV (€)", min_value=10.0, value=float(preset.get("ltv_eur", 180.0)))
            s_margin = uc2.number_input("Gross Margin (%)", min_value=5.0, max_value=100.0, value=float(preset.get("gross_margin_pct", 80.0)))
            s_hours = uc3.number_input("Weekly Outreach Budget (hrs)", min_value=0.5, max_value=20.0, value=float(preset.get("weekly_hours", 2.0)))

        submitted = st.form_submit_button("Run Live Multi-Agent Scan", type="primary", use_container_width=True)

    if submitted:
        caps_list = [line.strip() for line in s_caps.splitlines() if line.strip()]
        try:
            profile = StartupProfile(
                name=s_name,
                url=s_url,
                one_liner=s_one_liner,
                target_icp=s_icp,
                niche_keywords=s_keywords,
                verified_capabilities=caps_list,
                competitors=s_competitors,
                ltv_eur=s_ltv,
                gross_margin_pct=s_margin,
                weekly_hours=s_hours,
            )
        except Exception as exc:
            st.error(f"Invalid startup inputs: {exc}")
            st.stop()

        run_id = f"run_{uuid.uuid4().hex[:8]}"
        thread_id = f"thread_{uuid.uuid4().hex[:10]}"
        db.save_run_start(run_id, thread_id, profile)
        graph = build_reachbridge_graph(db, router)
        init_state = initial_graph_state(run_id, profile)

        with st.status("Running Live Multi-Agent Pipeline (Scout → Filter → Analyst → Strategist ↔ Critic)...", expanded=True) as status_box:
            try:
                st.write("1. Scouting live podcasts (iTunes), newsletters/blogs (RSS), YouTube, GitHub & HN...")
                result = graph.invoke(init_state, {"configurable": {"thread_id": thread_id}})
                st.session_state["active_run_id"] = run_id
                st.session_state["active_thread_id"] = thread_id

                cands = result.get("candidates", [])
                active_cnt = sum(1 for c in cands if c.get("status") not in ("killed_inactive", "killed_unreachable", "killed_critic"))
                killed_cnt = len(cands) - active_cnt
                st.write(f"2. Found {len(cands)} live channels ({active_cnt} active/viable, {killed_cnt} filtered out).")
                st.write("3. Paused cleanly at LangGraph Durable Human Checkpoint! Open Tab 2 & Tab 3.")
                status_box.update(label="Scan Complete — Paused at Human Judgment Gate!", state="complete")
                st.rerun()
            except NoLLMProviderError as exc:
                db.update_run_status(run_id, "failed_no_provider")
                status_box.update(label="Free LLM Provider Required", state="error")
                st.error(str(exc))
            except Exception as exc:
                db.update_run_status(run_id, "failed")
                status_box.update(label="Run Failed", state="error")
                st.exception(exc)

# ==============================================================================
# TAB 2: OVERLAP GRAPH & VERIFIED EVIDENCE
# ==============================================================================
with tab2:
    if not active_state:
        st.info("Run a live scan in Tab 1 (or load a saved run in the sidebar) to view the Overlap Graph.")
    else:
        profile = StartupProfile.model_validate(active_state["startup_profile"])
        candidates = [PartnerCandidate.model_validate(c) for c in active_state.get("candidates", [])]

        if not candidates:
            st.warning("No live channels were returned for those search queries. Try broader niche keywords.")
        else:
            fig = build_overlap_graph_figure(profile, candidates)
            st.plotly_chart(fig, use_container_width=True)

            st.subheader("Inspect Channel Evidence (Verified Live Feeds Only)")
            cand_labels = {
                f"[{c.status.upper()}] {c.name} ({c.channel_type}) — Score {c.leverage_score}": c
                for c in candidates
            }
            chosen_c = st.selectbox("Select any channel node to inspect receipts", list(cand_labels.keys()))
            cand = cand_labels[chosen_c]

            ec1, ec2, ec3, ec4 = st.columns(4)
            ec1.metric("Leverage Score", f"{cand.leverage_score}/100")
            ec2.metric("Days Since Last Post", str(cand.days_inactive) if cand.days_inactive is not None else "N/A")
            ec3.metric("Fetch Status", f"{cand.fetch_status} (HTTP {cand.http_status})")
            ec4.metric("Competitor Overlap", ", ".join(cand.competitor_overlap) or "None direct")

            if cand.kill_reason:
                st.error(f"Filter / Critic Note: {cand.kill_reason}")
            if cand.submission_url:
                st.markdown(f"**Public Submission / Partners Path:** {cand.submission_url}")
            if cand.audience_summary:
                st.markdown(f"**Audience Summary:** {cand.audience_summary}")
            if cand.topic_gaps:
                st.markdown("**Identified Topic Gaps:** " + " · ".join(cand.topic_gaps))

            st.markdown("**Fetched Real Episodes / Posts:**")
            for ev in cand.evidence_items:
                with st.expander(f"{ev.title} ({ev.published_at[:16] or 'no date'})"):
                    st.markdown(f"**Source URL:** {ev.source_url}")
                    if ev.competitor_mentioned:
                        st.success(f"Competitor Mentioned: {ev.competitor_mentioned}")
                    if ev.quote_verified and ev.verified_quote:
                        st.info(f"Verified Grounded Quote: “{ev.verified_quote}”")
                    st.caption(ev.raw_excerpt)

# ==============================================================================
# TAB 3: DEBATE LOG & 3-GATE HUMAN CHECKPOINT
# ==============================================================================
with tab3:
    if not active_state:
        st.info("Run a live scan in Tab 1 first.")
    else:
        profile = StartupProfile.model_validate(active_state["startup_profile"])
        limits = MarginLimits.model_validate(active_state["margin_limits"])
        candidates = [PartnerCandidate.model_validate(c) for c in active_state.get("candidates", [])]
        proposals = {k: DealProposal.model_validate(v) for k, v in active_state.get("proposals", {}).items()}
        debates = active_state.get("debate_history", [])
        cand_map = {c.id: c for c in candidates}

        st.subheader("1. Strategist vs. Red-Team Critic Debate Log")
        if not debates:
            st.info("No debate logs recorded for this run.")
        else:
            for d in debates:
                cname = cand_map[d["partner_id"]].name if d["partner_id"] in cand_map else d["partner_id"]
                badge = "✅ PASSED" if d["passed"] else "⚠️ REVISION / FLAGGED"
                with st.expander(f"Iter {d['iteration']} · {cname} — {badge} ({d['strategist_model']} vs {d['critic_model']})"):
                    if d["deterministic_violations"]:
                        st.error("Deterministic Guardrail Violations: " + " | ".join(d["deterministic_violations"]))
                    if d["critic_issues"]:
                        st.warning("Red-Team Critic Issues: " + " | ".join(d["critic_issues"]))
                    if d["passed"]:
                        st.success("Passed all grounding, anti-slop, and margin checks.")

        st.divider()
        st.subheader("2. Mandatory 3-Gate Founder Judgment Checkpoint")
        st.info(
            f"**Live Unit-Economics Guardrail:** Max Safe CPA = **€{limits.max_safe_cpa_eur:.2f}** · "
            f"Max Safe Rev-Share = **{limits.max_safe_rev_share_pct:.1f}%** · "
            f"Weekly Budget = **{profile.weekly_hours:.1f} hrs ({int(profile.weekly_hours * 60)} mins)**"
        )

        if active_state.get("status") == "completed":
            st.success("Human checkpoint already completed for this thread! View outputs in Tab 4.")
        elif not proposals:
            st.warning("No proposals reached the checkpoint.")
        else:
            with st.form("hitl_checkpoint_form"):
                decision_inputs: List[Dict[str, Any]] = []
                for cid, prop in proposals.items():
                    cand = cand_map[cid]
                    st.markdown(f"### {cand.name} ({cand.channel_type}) — Leverage {cand.leverage_score}/100")
                    if cand.status == "killed_critic":
                        st.warning(f"Critic Flagged: {cand.kill_reason} (Choose 'override_approve' only if justified)")

                    c1, c2, c3, c4 = st.columns(4)
                    dec_choice = c1.selectbox(
                        "Gate 1: Decision",
                        ["approve", "reject", "override_approve"] if cand.status == "killed_critic" else ["approve", "reject"],
                        key=f"dec_{cid}",
                    )
                    offer_type = c2.selectbox(
                        "Gate 2: Offer Type",
                        ["Zero-Cash Swap", "Capped Rev-Share", "Performance Bounty", "Free Community Accounts"],
                        index=0 if prop.proposed_cpa_eur == 0 and prop.proposed_rev_share_pct == 0 else 1,
                        key=f"otype_{cid}",
                    )
                    offer_val = c3.text_input(
                        "Offer Terms (within cap)",
                        value=prop.offer_summary,
                        key=f"oval_{cid}",
                    )
                    alloc_mins = c4.number_input(
                        "Gate 3: Prep Mins",
                        min_value=5,
                        max_value=180,
                        value=prop.estimated_prep_minutes,
                        key=f"mins_{cid}",
                    )
                    edited_pitch = st.text_area(
                        "Edit Pitch Inline (must keep real episode citation)",
                        value=prop.pitch_body,
                        height=130,
                        key=f"pitch_{cid}",
                    )
                    rationale = st.text_input(
                        "Required 1-Line Strategic Rationale (saved to Memory Ledger)",
                        value=f"Strong ICP match ({cand.channel_type}); fits safe margin terms.",
                        key=f"rat_{cid}",
                    )
                    decision_inputs.append(
                        {
                            "partner_id": cid,
                            "decision": dec_choice,
                            "deal_format": prop.deal_format,
                            "offer_type": offer_type,
                            "offer_value": offer_val,
                            "edited_pitch": edited_pitch,
                            "rationale": rationale,
                            "allocated_minutes": int(alloc_mins),
                        }
                    )
                    st.divider()

                resume_clicked = st.form_submit_button("Lock Decisions & Generate Partner Pack", type="primary", use_container_width=True)

            if resume_clicked:
                total_mins = sum(
                    d["allocated_minutes"] for d in decision_inputs if d["decision"] != "reject"
                )
                budget_mins = int(profile.weekly_hours * 60)
                if total_mins > budget_mins:
                    st.error(
                        f"Gate 3 Focus Cap Exceeded: Selected partners require {total_mins} mins, "
                        f"exceeding your {budget_mins}-min weekly budget. Reject low-priority items or lower prep time."
                    )
                else:
                    try:
                        validated = [HumanDecision.model_validate(d).model_dump() for d in decision_inputs]
                        graph = build_reachbridge_graph(db, router)
                        graph.invoke(
                            Command(resume=validated),
                            {"configurable": {"thread_id": active_thread_id}},
                        )
                        st.success("Decisions locked! Partner Kits and exports are ready in Tab 4.")
                        st.rerun()
                    except Exception as exc:
                        st.error(f"Validation or resume error: {exc}")

# ==============================================================================
# TAB 4: PARTNER KIT, NEGOTIATION MODE & EXPORTS
# ==============================================================================
with tab4:
    if not active_state:
        st.info("Complete a run in Tab 1–3 to see approved Partner Kits & Exports. You can still test the Break-Even Negotiation Calculator below.")
        profile = StartupProfile(
            name="Your Startup",
            url="https://example.com",
            one_liner="Workflow automation SaaS for lean teams.",
            target_icp="Early-stage startup founders",
            ltv_eur=180.0,
            gross_margin_pct=80.0,
        )
        approved_pairs = []
    else:
        profile = StartupProfile.model_validate(active_state["startup_profile"])
        candidates = {c["id"]: PartnerCandidate.model_validate(c) for c in active_state.get("candidates", [])}
        proposals = {k: DealProposal.model_validate(v) for k, v in active_state.get("proposals", {}).items()}
        decisions = [HumanDecision.model_validate(d) for d in active_state.get("human_decisions", [])]

        approved_pairs = [
            (candidates[d.partner_id], proposals[d.partner_id], d)
            for d in decisions
            if d.decision in ("approve", "override_approve") and d.partner_id in candidates and d.partner_id in proposals
        ]

    st.subheader("1. Approved Plug-and-Play Partner Kits")
    if not approved_pairs:
        st.info("Approve partners at the Human Checkpoint in Tab 3 to unlock Partner Kits & Exports.")
    else:
        for cand, prop, dec in approved_pairs:
            st.markdown(render_partner_kit_html(profile, cand, prop, dec), unsafe_allow_html=True)
            with st.expander(f"Full Pitch & Follow-Up Schedule — {cand.name}"):
                st.markdown(f"**Subject:** {prop.pitch_subject}")
                st.write(dec.edited_pitch)
                st.markdown(f"**UTM Link:** `{build_utm_url(profile.url, prop.utm_campaign)}`")
                st.markdown(f"**Day-5 Follow-Up:** {prop.day5_followup}")
                st.markdown(f"**Day-12 Follow-Up:** {prop.day12_followup}")

        st.subheader("2. Export Action Pack")
        ex1, ex2, ex3 = st.columns(3)
        ex1.download_button(
            "Download Pitches & Kits (.md)",
            data=export_pitches_markdown(profile, approved_pairs),
            file_name=f"{profile.name.lower().replace(' ', '_')}_reachbridge_pack.md",
            mime="text/markdown",
            use_container_width=True,
        )
        ex2.download_button(
            "Download Pipeline Tracker (.csv)",
            data=export_pipeline_csv(profile, approved_pairs),
            file_name=f"{profile.name.lower().replace(' ', '_')}_pipeline.csv",
            mime="text/csv",
            use_container_width=True,
        )
        ex3.download_button(
            "Download Follow-Up Reminders (.ics)",
            data=export_followup_ics(approved_pairs),
            file_name=f"{profile.name.lower().replace(' ', '_')}_followups.ics",
            mime="text/calendar",
            use_container_width=True,
        )

    st.divider()
    st.subheader("3. Break-Even Negotiation & Counter-Offer Calculator")
    st.caption("Paste a partner's sponsorship/affiliate quote to run deterministic LTV break-even math.")
    with st.form("negotiation_form"):
        nc1, nc2, nc3 = st.columns(3)
        neg_partner = nc1.text_input("Partner Name", value=approved_pairs[0][0].name if approved_pairs else "Tech Newsletter")
        neg_fee = nc2.number_input("Asked Flat Fee (€)", min_value=0.0, value=400.0)
        neg_rev = nc3.number_input("Asked Rev-Share (%)", min_value=0.0, max_value=100.0, value=0.0)

        nc4, nc5, nc6 = st.columns(3)
        neg_reach = nc4.number_input("Estimated Audience Reach", min_value=100, value=4000, step=500)
        neg_ctr = nc5.number_input("Assumed Click Rate (%)", min_value=0.1, max_value=20.0, value=2.0)
        neg_conv = nc6.number_input("Assumed Paid Conversion (%)", min_value=0.1, max_value=30.0, value=2.5)
        neg_reply = st.text_area("Partner's Reply Message (optional)", value="We charge €400 for a featured newsletter slot.")
        neg_submit = st.form_submit_button("Analyze Break-Even & Draft Counter-Offer", use_container_width=True)

    if neg_submit:
        neg_res = evaluate_partner_quote(
            partner_name=neg_partner,
            asked_flat_fee_eur=neg_fee,
            asked_rev_share_pct=neg_rev,
            estimated_reach=int(neg_reach),
            assumed_ctr_pct=neg_ctr,
            assumed_signup_conv_pct=neg_conv,
            profile=profile,
            partner_reply_text=neg_reply,
            router=router,
            run_id=active_run_id or "negotiation",
        )
        mc1, mc2, mc3, mc4 = st.columns(4)
        mc1.metric("Expected Paid Signups", f"{neg_res.expected_paid_signups}")
        mc2.metric("Expected Gross Profit", f"€{neg_res.expected_gross_profit_eur:.2f}")
        mc3.metric("Max Safe Flat Fee", f"€{neg_res.max_safe_flat_fee_eur:.2f}")
        mc4.metric("Max Safe Bounty / Signup", f"€{neg_res.max_safe_bounty_per_signup_eur:.2f}")
        if neg_res.is_profitable_at_ask:
            st.success(neg_res.recommendation)
        else:
            st.error(neg_res.recommendation)
        if neg_res.counter_draft:
            st.markdown(f"**Counter-Offer Subject:** {neg_res.counter_draft.reply_subject}")
            st.info(neg_res.counter_draft.reply_body)

# ==============================================================================
# TAB 5: WEEKLY MEMORY, OUTSIDE TESTERS & AI DISCLOSURE
# ==============================================================================
with tab5:
    st.subheader("1. Weekly Partner Outcome Memory (Closed-Loop Learning)")
    outcomes = db.list_outcomes()
    if not outcomes:
        st.info("Approved partners will appear here so you can log replies and signups next week.")
    else:
        for row in outcomes[:15]:
            oc1, oc2, oc3, oc4 = st.columns([3, 2, 2, 1])
            oc1.write(f"**{row['partner_name']}** ({row['channel_type']}) · `{row['utm_campaign']}`")
            new_status = oc2.selectbox(
                "Status",
                ["pitched", "replied", "published", "declined"],
                index=["pitched", "replied", "published", "declined"].index(row["status"]) if row["status"] in ["pitched", "replied", "published", "declined"] else 0,
                key=f"out_st_{row['partner_id']}",
                label_visibility="collapsed",
            )
            new_signups = oc3.number_input(
                "Signups",
                min_value=0,
                value=int(row["signups_driven"]),
                key=f"out_sig_{row['partner_id']}",
                label_visibility="collapsed",
            )
            if oc4.button("Save", key=f"out_btn_{row['partner_id']}"):
                db.upsert_outcome(
                    run_id=row["run_id"],
                    partner_id=row["partner_id"],
                    partner_name=row["partner_name"],
                    partner_key=row["partner_key"],
                    channel_type=row["channel_type"],
                    utm_campaign=row["utm_campaign"],
                    status=new_status,
                    signups_driven=int(new_signups),
                )
                st.success("Outcome saved to memory!")
                st.rerun()

    st.divider()
    st.subheader("2. Outside-Founder Timing & Usability Log (Time-Saved Report)")
    with st.form("tester_form"):
        tc1, tc2, tc3, tc4 = st.columns(4)
        t_label = tc1.text_input("Tester Name / Role", placeholder="Founder #1")
        t_startup = tc2.text_input("Startup Tested", placeholder="SyncPulse")
        t_manual = tc3.number_input("Manual Baseline (mins)", min_value=1.0, value=360.0)
        t_agent = tc4.number_input("ReachBridge Time (mins)", min_value=1.0, value=10.0)
        t_unassisted = st.checkbox("Completed unassisted without help from team", value=True)
        t_notes = st.text_input("Tester Feedback")
        if st.form_submit_button("Log Outside Tester Result"):
            if t_label.strip():
                db.save_tester_log(t_label.strip(), t_startup.strip(), t_manual, t_agent, t_unassisted, t_notes)
                st.success("Tester timing saved!")
                st.rerun()

    testers = db.list_tester_logs()
    if testers:
        st.dataframe(testers, use_container_width=True)

    st.divider()
    st.subheader("3. Auto-Generated AI Disclosure Statement")
    if active_run_id:
        disclosure_md = export_ai_disclosure_markdown(db.get_run_usage_summary(active_run_id))
        st.markdown(disclosure_md)
        st.download_button(
            "Download AI Disclosure (.md)",
            data=disclosure_md,
            file_name="AI_Disclosure_Statement.md",
            mime="text/markdown",
        )
    else:
        st.info("Run a scan first to generate live provider & token disclosure telemetry.")
