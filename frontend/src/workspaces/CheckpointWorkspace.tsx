import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  Loader2,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { SpotlightCard } from "../components/motion/SpotlightCard";
import type {
  CritiqueHistoryItem,
  DecisionBrief,
  HumanDecision,
  HumanDecisionDraft,
  PartnerCandidate,
  ReachOverrides,
  RunDataPayload,
  RunParameters,
} from "../types";

export interface CheckpointWorkspaceProps {
  runData: RunDataPayload | null;
  status: string;
  activeCandidates: PartnerCandidate[];
  activeDebates: CritiqueHistoryItem[];
  draftDecisions: Record<string, HumanDecisionDraft>;
  setDraftDecisions: React.Dispatch<React.SetStateAction<Record<string, HumanDecisionDraft>>>;
  runParams: RunParameters;
  totalAllocatedMins: number;
  budgetMins: number;
  checkpointError: string;
  resuming: boolean;
  onResumeGraph: () => void;
  onGoToKits: () => void;
  onGoToDiscovery?: () => void;
  reachOverrides?: ReachOverrides;
  draftSaveStatus?: "idle" | "saving" | "saved" | "error";
}

const DEAL_FORMATS = [
  "Audience Swap",
  "Podcast Guest",
  "Capped Affiliate",
  "Co-Marketing Integration",
] as const;

const OFFER_TYPES: Array<HumanDecision["offer_type"]> = [
  "Zero-Cash Swap",
  "Capped Rev-Share",
  "Performance Bounty",
  "Free Community Accounts",
];

export const CheckpointWorkspace: React.FC<CheckpointWorkspaceProps> = ({
  runData,
  status,
  activeCandidates,
  activeDebates,
  draftDecisions,
  setDraftDecisions,
  runParams,
  totalAllocatedMins,
  budgetMins,
  checkpointError,
  resuming,
  onResumeGraph,
  onGoToKits,
  onGoToDiscovery,
  reachOverrides,
  draftSaveStatus = "idle",
}) => {
  const proposals = runData?.state?.proposals || {};
  const briefs = runData?.state?.decision_briefs || {};
  const proposalIds = Object.keys(proposals);
  const committedDecisions = runData?.state?.human_decisions || [];
  const isCompleted = status === "completed" || committedDecisions.length > 0;

  const queueIds = useMemo(() => {
    if (proposalIds.length > 0) return proposalIds;
    return committedDecisions.map((d) => d.partner_id);
  }, [proposalIds, committedDecisions]);

  const [activePartnerId, setActivePartnerId] = useState<string>(() => queueIds[0] || "");
  const [debateOpen, setDebateOpen] = useState<boolean>(false);
  const [commitAttempted, setCommitAttempted] = useState<boolean>(false);

  useEffect(() => {
    if (queueIds.length === 0) {
      setActivePartnerId("");
      return;
    }
    if (!activePartnerId || !queueIds.includes(activePartnerId)) {
      setActivePartnerId(queueIds[0]);
    }
  }, [queueIds, activePartnerId]);

  const candidateMap = useMemo(() => {
    const map: Record<string, PartnerCandidate> = {};
    for (const c of activeCandidates) map[c.id] = c;
    return map;
  }, [activeCandidates]);

  const committedMap = useMemo(() => {
    const map: Record<string, HumanDecisionDraft> = {};
    for (const d of committedDecisions) {
      map[d.partner_id] = {
        ...d,
        evidence_reviewed: Boolean(d.evidence_reviewed),
        offer_reviewed: Boolean(d.offer_reviewed),
        pitch_reviewed: Boolean(d.pitch_reviewed),
        critic_flags_reviewed: Boolean(d.critic_flags_reviewed),
      };
    }
    return map;
  }, [committedDecisions]);

  const getDecisionForPartner = (cid: string): HumanDecisionDraft | undefined => {
    if (isCompleted && committedMap[cid]) return committedMap[cid];
    return draftDecisions[cid];
  };

  const isCriticFlagged = (cid: string) => {
    const partnerDebates = activeDebates.filter((item) => item.partner_id === cid);
    const latestCritique = partnerDebates[partnerDebates.length - 1];
    return candidateMap[cid]?.status === "killed_critic" || latestCritique?.passed === false;
  };

  const hasRequiredReview = (dec?: HumanDecisionDraft) => Boolean(
    dec?.evidence_reviewed &&
      (dec.decision === "reject" || (
        dec.offer_reviewed &&
        dec.pitch_reviewed &&
        (dec.decision !== "override_approve" || dec.critic_flags_reviewed)
      ))
  );

  const getValidationIssues = (cid: string, dec?: HumanDecisionDraft) => {
    if (!dec) {
      return {
        decisionError: "Choose a verdict for this partner.",
        rationaleError: "Add a short reason for your decision.",
        offerError: "",
        minutesError: "",
        pitchError: "",
        reviewErrors: ["Review the cited evidence before deciding."],
        hasError: true,
      };
    }
    const rationale = (dec.rationale || "").trim();
    const mins = Number(dec.allocated_minutes);
    const flagged = isCriticFlagged(cid);
    const hasEvidence = (candidateMap[cid]?.evidence_items?.length || 0) > 0;
    const decisionError =
      dec.decision !== "approve" && dec.decision !== "override_approve" && dec.decision !== "reject"
        ? "Choose a verdict for this partner."
        : dec.decision !== "reject" && !hasEvidence
        ? "No public source evidence is attached; this partner cannot be approved."
        : flagged && dec.decision === "approve"
        ? "This partner is flagged. Choose Override AI or Reject."
        : !flagged && dec.decision === "override_approve"
        ? "Override is only available for a critic-flagged recommendation."
        : "";
    const rationaleMin = dec.decision === "override_approve" ? 24 : 12;
    const rationaleError = rationale.length < rationaleMin
      ? dec.decision === "override_approve"
        ? "Explain why you are overriding the critic (at least 24 characters)."
        : "Add a clear reason for your decision (at least 12 characters)."
      : "";
    const offerError = dec.decision !== "reject" && (dec.offer_value || "").trim().length < 5
      ? "Add clear offer terms before approving."
      : "";
    const minutesError = dec.decision === "reject"
      ? ""
      : !Number.isFinite(mins) || mins < 5 || mins > 180
      ? "Enter 5–180 minutes for an approved partner."
      : "";
    const pitchWords = (dec.edited_pitch || "").trim().split(/\s+/).filter(Boolean).length;
    const pitchLength = (dec.edited_pitch || "").trim().length;
    const pitchError = dec.decision !== "reject" && pitchLength < 20
      ? "Add a usable outreach draft before approving."
      : dec.decision !== "reject" && pitchWords > runParams.max_pitch_words
      ? `Keep the draft within ${runParams.max_pitch_words} words.`
      : "";
    const reviewErrors = [
      !dec.evidence_reviewed ? "Confirm that you checked the cited evidence." : "",
      dec.decision !== "reject" && !dec.offer_reviewed ? "Confirm that you reviewed the offer and margin limits." : "",
      dec.decision !== "reject" && !dec.pitch_reviewed ? "Confirm that you reviewed or edited the pitch." : "",
      dec.decision === "override_approve" && !dec.critic_flags_reviewed ? "Acknowledge the critic's flagged risks before overriding." : "",
    ].filter(Boolean);
    return {
      decisionError,
      rationaleError,
      offerError,
      minutesError,
      pitchError,
      reviewErrors,
      hasError: Boolean(decisionError || rationaleError || offerError || minutesError || pitchError || reviewErrors.length),
    };
  };

  const pendingCount = useMemo(() => {
    if (isCompleted) return 0;
    return queueIds.filter((cid) => !hasRequiredReview(draftDecisions[cid])).length;
  }, [queueIds, draftDecisions, isCompleted]);

  const invalidPartners = useMemo(() => {
    if (isCompleted) return [];
    return queueIds.filter((cid) => getValidationIssues(cid, draftDecisions[cid]).hasError);
  }, [queueIds, draftDecisions, activeCandidates, activeDebates, runParams.max_pitch_words, isCompleted]);

  const effectiveUsedMinutes = useMemo(() => {
    if (!isCompleted) return totalAllocatedMins;
    return committedDecisions.reduce(
      (sum, d) => (d.decision !== "reject" ? sum + (Number(d.allocated_minutes) || 0) : sum),
      0
    );
  }, [isCompleted, committedDecisions, totalAllocatedMins]);

  const overBudget = effectiveUsedMinutes > budgetMins;
  const approvedCount = queueIds.filter((cid) => {
    const d = getDecisionForPartner(cid);
    return d && d.decision !== "reject";
  }).length;

  const queueSectionRef = useRef<HTMLElement | null>(null);
  const detailSectionRef = useRef<HTMLElement | null>(null);

  const isCompactLayout = () =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 1023px)").matches;

  const revealDetail = () => {
    if (!isCompactLayout()) return;
    requestAnimationFrame(() => {
      detailSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const selectPartner = (cid: string) => {
    setActivePartnerId(cid);
    revealDetail();
  };

  const backToQueue = () => {
    queueSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const updateDecisionField = <K extends keyof HumanDecisionDraft>(
    cid: string,
    field: K,
    value: HumanDecisionDraft[K]
  ) => {
    if (isCompleted) return;
    setDraftDecisions((prev) => ({
      ...prev,
      [cid]: {
        ...prev[cid],
        [field]: value,
        ...(field === "edited_pitch" ? { pitch_reviewed: false } : {}),
        ...(field === "offer_value" || field === "offer_type" || field === "deal_format" ? { offer_reviewed: false } : {}),
        ...(field === "decision" && value === "reject" ? { allocated_minutes: 0 } : {}),
        ...(field === "decision" && value !== "reject" && (Number(prev[cid]?.allocated_minutes) < 5)
          ? { allocated_minutes: proposals[cid]?.estimated_prep_minutes || 25 }
          : {}),
      } as HumanDecisionDraft,
    }));
  };

  if (queueIds.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-[#ffffff]">
        <span className="neu-chip neu-chip--pink flex h-14 w-14 items-center justify-center rounded-2xl text-[#17243d]">
          <ShieldCheck className="w-7 h-7" aria-hidden="true" />
        </span>
        <p className="font-display text-[24px] font-bold tracking-tight text-[#17243d] mt-5">
          No partner offers to review yet
        </p>
        <p className="text-[13px] text-[#5c6770] max-w-md mt-2 leading-relaxed">
          Run a scan under Find channels. When it finishes, offers will appear here for you to accept, edit, or decline. ReachBridge does not send outreach.
        </p>
        {onGoToDiscovery && (
          <button
            type="button"
            onClick={onGoToDiscovery}
            className="btn-primary mt-6 h-10 px-5 text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            Find channels <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
    );
  }

  const activeCand = activePartnerId ? candidateMap[activePartnerId] : undefined;
  const sourceEvidenceItems = activeCand?.evidence_items || [];
  const activeProp = activePartnerId ? proposals[activePartnerId] : undefined;
  const activeBrief: DecisionBrief | undefined = activePartnerId ? briefs[activePartnerId] : undefined;
  const activeDec = activePartnerId ? getDecisionForPartner(activePartnerId) : undefined;
  const activeFlagged = isCriticFlagged(activePartnerId);
  const scopedDebates = activeDebates.filter((d) => d.partner_id === activePartnerId);
  const activeWordCount = activeDec ? activeDec.edited_pitch.trim().split(/\s+/).filter(Boolean).length : 0;
  const displayBriefText = (item: string) =>
    item.replace(/https?:\/\/[^\s)]+/g, (u) => {
      try {
        return new URL(u).hostname;
      } catch {
        return u.slice(0, 28) + "…";
      }
    });
  const activeValidation = getValidationIssues(activePartnerId, activeDec);
  const rationaleNeedsAttention = Boolean(
    activeValidation.rationaleError &&
      (commitAttempted || (activeDec?.rationale || "").trim().length > 0)
  );
  const offerNeedsAttention = Boolean(activeValidation.offerError && (commitAttempted || (activeDec?.offer_value || "").trim().length > 0));
  const minutesNeedAttention = Boolean(activeValidation.minutesError && commitAttempted);
  const pitchNeedsAttention = Boolean(activeValidation.pitchError);

  const effectiveReach = activeCand
    ? reachOverrides && Object.prototype.hasOwnProperty.call(reachOverrides, activeCand.id)
      ? reachOverrides[activeCand.id]
      : activeCand.estimated_reach
    : null;

  const budgetPct = Math.min(100, Math.round((effectiveUsedMinutes / Math.max(1, budgetMins)) * 100));

  const handlePrimaryGateAction = () => {
    if (isCompleted || resuming || overBudget) return;
    if (pendingCount > 0) {
      const nextPending = queueIds.find((cid) => !hasRequiredReview(draftDecisions[cid]));
      if (nextPending) selectPartner(nextPending);
      return;
    }
    if (invalidPartners.length > 0) {
      setCommitAttempted(true);
      selectPartner(invalidPartners[0]);
      return;
    }
    onResumeGraph();
  };

  const decisionOptions: Array<{
    value: HumanDecision["decision"];
    label: string;
    ariaLabel: string;
  }> = activeFlagged
    ? [
        { value: "override_approve", label: "Override AI", ariaLabel: "Approve this critic-flagged partner after reviewing the risks" },
        { value: "reject", label: "Reject", ariaLabel: "Reject this critic-flagged partner" },
      ]
    : [
        { value: "approve", label: "Approve", ariaLabel: "Approve this partnership" },
        { value: "reject", label: "Reject", ariaLabel: "Reject this partnership" },
      ];

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
      {/* LEFT COLUMN (35%): Queue + Pinned Weekly Cap & Commit Footer */}
      <section ref={queueSectionRef} className="paper-pane lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-700/[0.15] flex flex-col min-h-0 lg:h-full">
        <div className="px-5 py-4 border-b border-slate-700/[0.15] bg-[#ffffff] flex items-center justify-between gap-2 shrink-0 flex-wrap">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-[17px] font-bold tracking-tight text-[#17243d]">
              Review partner offers ({queueIds.length})
            </h2>
            {isCompleted && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#1FA36B]/14 border border-[#1FA36B]/35 text-[11.5px] font-medium text-[#0B7A55]">
                <Lock className="w-3 h-3" /> Committed
              </span>
            )}
          </div>
        </div>

        {!isCompleted && (
          <p className="px-4 py-2 border-b border-slate-700/[0.15] bg-slate-700/[0.04] font-mono text-[11.5px] tnum text-[#5c6770] shrink-0">
            {queueIds.length - pendingCount}/{queueIds.length} reviewed
            {invalidPartners.length > 0 ? (
              <span className="text-[#8A551C]"> · {invalidPartners.length} awaiting verdict</span>
            ) : null}
            {overBudget ? (
              <span className="text-[#C22E1E]"> · {effectiveUsedMinutes - budgetMins}m over cap</span>
            ) : null}
          </p>
        )}

        {/* Queue Cards */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
          {queueIds.map((cid, idx) => {
            const cand = candidateMap[cid];
            const dec = getDecisionForPartner(cid);
            if (!dec) return null;
            const isActive = cid === activePartnerId;
            const flagged = isCriticFlagged(cid);
            const partnerDebates = activeDebates.filter((d) => d.partner_id === cid);
            const latestDebate = partnerDebates[partnerDebates.length - 1];
            const criticIssueCount = latestDebate ? (latestDebate.critic_issues?.length || 0) : 0;
            const isReviewed = isCompleted || hasRequiredReview(dec);
            const v = getValidationIssues(cid, dec);

            return (
              <SpotlightCard
                key={cid}
                style={{ animationDelay: `${idx * 55}ms` }}
                className={`rise-in lift-card ${
                  isActive ? "!border-[#17243d]/40 !bg-[#f8f8f5] shadow-[inset_2px_0_0_#17243d]" : "hover:!border-slate-700/[0.34]"
                }`}
              >
                <button
                  type="button"
                  aria-current={isActive || undefined}
                  aria-label={`${cand?.name || cid}, ${flagged ? "flagged by critic" : "passed critic"}, ${isReviewed ? "reviewed" : "not reviewed yet"}`}
                  onClick={() => selectPartner(cid)}
                  className="w-full text-left p-4 cursor-pointer space-y-2 outline-none"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-[#17243d] truncate">
                      #{idx + 1} {cand?.name || cid}
                    </span>
                    <span
                      className={`font-mono text-[11px] px-1.5 py-0.5 rounded-md border shrink-0 ${
                        flagged
                          ? "bg-[#D63A2A]/15 border-[#D63A2A]/35 text-[#C22E1E]"
                          : criticIssueCount > 0
                          ? "bg-[#9A621F]/12 border-[#9A621F]/35 text-[#8A551C]"
                          : "bg-[#1FA36B]/15 border-[#1FA36B]/35 text-[#0B7A55]"
                      }`}
                    >
                      {flagged ? "FLAGGED" : criticIssueCount > 0 ? `${criticIssueCount} CRITIC FLAG${criticIssueCount === 1 ? "" : "S"}` : "PASS"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#5c6770]">
                    <span>
                      {dec.decision === "reject"
                        ? "Reject · 0m"
                        : dec.decision === "override_approve"
                        ? `Override · ${dec.allocated_minutes}m`
                        : dec.decision === "approve"
                        ? `Approve · ${dec.allocated_minutes}m`
                        : "No verdict yet"}
                    </span>
                  </div>

                  {!isCompleted && v.hasError && (
                    <div
                      className={`text-[11.5px] ${
                        v.decisionError && !v.rationaleError && !v.minutesError
                          ? "text-[#8A551C]"
                          : "text-[#C22E1E]"
                      }`}
                    >
                      {v.decisionError || v.rationaleError || v.offerError || v.minutesError || v.pitchError || v.reviewErrors[0]}
                    </div>
                  )}
                </button>
              </SpotlightCard>
            );
          })}
        </div>

        {/* Pinned Weekly Budget + Commit Footer */}
        <div className="p-4 border-t border-slate-700/[0.15] bg-[#ffffff] space-y-3 shrink-0">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#5c6770]">Weekly Focus Cap</span>
            <span className={`font-mono font-semibold tnum ${overBudget ? "text-[#C22E1E]" : "text-[#17243d]"}`}>
              {effectiveUsedMinutes} / {budgetMins}m ({approvedCount} approved)
            </span>
          </div>

          <div role="status" aria-live="polite" className={`text-[10.5px] ${draftSaveStatus === "error" ? "text-[#C22E1E]" : "text-[#68727D]"}`}>
            {draftSaveStatus === "saving"
              ? "Saving review progress…"
              : draftSaveStatus === "saved"
              ? "Review progress saved. You can return to this checkpoint later."
              : draftSaveStatus === "error"
                ? "Could not save review progress. Edit a decision to retry, or keep this page open."
              : "Your decisions save as you review each partner."}
          </div>

          <div
            className="w-full h-2 rounded-full bg-slate-700/[0.1] overflow-hidden"
            role="progressbar"
            aria-label={`Weekly focus time: ${effectiveUsedMinutes} of ${budgetMins} minutes allocated`}
            aria-valuemin={0}
            aria-valuemax={budgetMins}
            aria-valuenow={Math.min(effectiveUsedMinutes, budgetMins)}
            aria-valuetext={`${effectiveUsedMinutes} of ${budgetMins} minutes${overBudget ? ", over cap" : ""}`}
          >
            <motion.div
              className={`h-full rounded-full ${overBudget ? "bg-[#D63A2A]" : "bg-[#17243d]"}`}
              initial={false}
              animate={{ width: `${budgetPct}%` }}
              transition={{ type: "spring", stiffness: 280, damping: 28 }}
            />
          </div>

          {checkpointError && (
            <div className="status-callout status-callout--blocked p-2.5 text-[11px] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#D63A2A]" /> {checkpointError}
            </div>
          )}

          {!isCompleted ? (
            <button
              type="button"
              onClick={handlePrimaryGateAction}
              disabled={resuming || overBudget}
              className="btn-primary w-full h-9 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-100 disabled:bg-[#cdc8b8] disabled:border-[#333437] disabled:text-[#5C766F] disabled:shadow-none disabled:cursor-not-allowed"
            >
              {resuming && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {resuming
                ? "Committing Decisions..."
                : pendingCount > 0
                ? `Review ${pendingCount} Pending Proposal${pendingCount === 1 ? "" : "s"}`
                : overBudget
                ? `Over Weekly Cap (${effectiveUsedMinutes}/${budgetMins}m) — Reduce Focus Time`
                : invalidPartners.length > 0
                ? `Fix ${invalidPartners.length} Invalid Decision${invalidPartners.length === 1 ? "" : "s"}`
                : "Commit Decisions & Generate Kits"}
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoToKits}
              className="btn-primary w-full h-9 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              Open Outreach Kits <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </section>

      {/* RIGHT COLUMN (65%): Active Partner Brief & Form */}
      <section
        ref={detailSectionRef}
        className="lg:col-span-8 flex flex-col min-h-0 lg:h-full lg:overflow-y-auto p-6 sm:p-8"
      >
        {activePartnerId && activeDec && (
          <div key={activePartnerId} className="max-w-5xl flex flex-col gap-6 dossier-in">
            <button
              type="button"
              onClick={backToQueue}
              className="lg:hidden self-start inline-flex items-center gap-1 text-[11px] font-semibold text-[#17243d] cursor-pointer"
            >
              ← Back to queue
            </button>
            <div className="order-1 flex items-start justify-between gap-3 flex-wrap pb-5 masthead-glow">
              <div>
                <h2 className="font-display text-[26px] leading-[1.08] font-bold tracking-tight text-[#17243d]">
                  {activeCand?.name || activePartnerId}
                </h2>
                <div className="text-xs font-mono text-[#5c6770] mt-1 tnum">
                  {activeCand?.channel_type || "channel"} · {activeCand?.competitor_overlap?.length || 0} overlap ·{" "}
                  {activeCand?.days_inactive ?? "?"}d ago · Reach:{" "}
                  <span className="text-[#101c30]">
                    {effectiveReach && effectiveReach > 0 ? effectiveReach.toLocaleString() : "unknown"}
                  </span>
                </div>
                {!isCompleted && (
                  <p className="text-xs text-[#5c6770] mt-1.5 max-w-xl leading-relaxed">
                    Review the source and risks, then make your own decision. Approval prepares drafts; it never sends them.
                  </p>
                )}
              </div>

            </div>

            {activeFlagged && activeCand?.kill_reason && (
              <div className="status-callout status-callout--blocked order-2 p-3.5 text-xs flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 text-[#D63A2A]" />
                <span>{activeCand.kill_reason}</span>
              </div>
            )}

            {/* Decision Brief Triptych */}
            {activeBrief && (
              <div className="order-3 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#5c6770]">
                    Gate 1 · Partner fit &amp; critic review
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs items-start">
                <section className="decision-brief-card decision-brief-card--verified p-5">
                  <div className="decision-brief-card__title font-display text-[14px] font-bold mb-1.5">
                    Case For ({(activeBrief.case_for || []).length})
                  </div>
                  <ul className="space-y-1.5 text-[#101c30] break-words leading-relaxed">
                    {(activeBrief.case_for || []).slice(0, 3).map((item, i) => (
                      <li key={i}>• {displayBriefText(item)}</li>
                    ))}
                  </ul>
                </section>

                <section className="decision-brief-card decision-brief-card--blocked p-5">
                  <div className="decision-brief-card__title font-display text-[14px] font-bold mb-1.5">
                    Risks ({(activeBrief.case_against || []).length})
                  </div>
                  <div className="max-h-[320px] overflow-y-auto pr-1">
                    <ul className="space-y-1.5 text-[#52525B] break-words leading-relaxed">
                      {(activeBrief.case_against || []).length > 0 ? (
                        activeBrief.case_against.map((item, i) => <li key={i}>• {item}</li>)
                      ) : (
                        <li>• No Critic blockers raised.</li>
                      )}
                    </ul>
                  </div>
                </section>

                <section className="decision-brief-card decision-brief-card--caution p-5">
                  <div className="decision-brief-card__title font-display text-[14px] font-bold mb-1.5">
                    Gaps ({(activeBrief.unverified_claims || []).length})
                  </div>
                  <ul className="space-y-1.5 text-[#52525B] break-words leading-relaxed">
                    {(activeBrief.unverified_claims || []).length > 0 ? (
                      activeBrief.unverified_claims.map((item, i) => <li key={i}>• {item}</li>)
                    ) : (
                      <li>• Claims verified from live HTTP feed.</li>
                    )}
                  </ul>
                </section>
                </div>
              </div>
            )}

            <section aria-labelledby="founder-source-review" className="order-3 rounded-xl border border-slate-700/[0.16] bg-white/70 p-4 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 id="founder-source-review" className="font-display text-[14px] font-semibold text-[#17243d]">
                  Public source evidence ({activeCand?.evidence_items?.length || 0})
                </h3>
                <span className="text-[11px] text-[#5c6770]">
                  {activeCand?.competitor_overlap?.length
                    ? `Mention found: ${activeCand.competitor_overlap.join(", ")}`
                    : "No direct competitor mention found in fetched entries."}
                </span>
              </div>
              {sourceEvidenceItems.length > 0 ? (
                <ul className="space-y-2.5">
                  {sourceEvidenceItems.map((item, index) => {
                    const verifiedClaim = activeCand?.claims?.find((claim) => claim.source_url === item.source_url && claim.verified);
                    const verifiedQuote = verifiedClaim?.quote || (item.quote_verified ? item.verified_quote : "");
                    return (
                      <li key={`${item.source_url}-${index}`} className="rounded-lg border border-slate-700/[0.1] bg-[#f8f8f5] px-3 py-2.5 text-[11.5px]">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="font-semibold text-[#17243d]">{item.title || item.source_url}</span>
                          <a
                            href={item.source_url}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Open source: ${item.title || item.source_url}`}
                            className="font-semibold text-[#17243d] underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                          >
                            Open source ↗
                          </a>
                        </div>
                        <p className="mt-1.5 leading-relaxed text-[#353736]">
                          {verifiedQuote
                            ? <>Verified quote: “{verifiedQuote}”</>
                            : item.raw_excerpt
                            ? <>Fetched excerpt (not a verified quote): {item.raw_excerpt}</>
                            : "No excerpt or verified quote was retained for this source."}
                        </p>
                        <p className="mt-1 text-[10px] text-[#68727D]">
                          Published {item.published_at || "date unknown"} · HTTP {item.http_status || "unknown"} · {item.fetch_source || "fetch source unknown"}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-[11.5px] leading-relaxed text-[#8A551C]">
                  No public source record is attached. You may reject this partner, but ReachBridge will block approval until evidence is available.
                </p>
              )}
            </section>

            {/* Scoped Critic Debates Accordion */}
            <div className="order-4 rounded-xl border border-slate-700/[0.19] bg-slate-700/[0.06] overflow-hidden">
              <button
                type="button"
                aria-expanded={debateOpen}
                aria-controls="critic-debate-panel"
                onClick={() => setDebateOpen((v) => !v)}
                className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-medium text-[#101c30] cursor-pointer hover:bg-slate-700/[0.04] transition-colors"
              >
                <span>Strategist / Critic Audit ({scopedDebates.length})</span>
                <motion.span
                  animate={{ rotate: debateOpen ? 180 : 0 }}
                  transition={{ duration: 0.2 }}
                  className="inline-flex"
                >
                  <ChevronDown className="w-4 h-4 text-[#17243d]" />
                </motion.span>
              </button>
              <AnimatePresence initial={false}>
                {debateOpen && (
                  <motion.div
                    id="critic-debate-panel"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="px-4 pb-3.5 space-y-2 border-t border-slate-700/[0.15] pt-2.5 text-xs">
                      {scopedDebates.length === 0 ? (
                        <div className="text-[#5c6770]">No Critic revision loops required.</div>
                      ) : (
                        scopedDebates.map((d, i) => (
                          <div key={i} className="p-3 rounded-lg bg-[#ffffff] border border-slate-700/[0.15] space-y-1">
                            <div className="flex justify-between font-mono text-[11px]">
                              <span className="text-[#101c30]">
                                Round {d.iteration} ({d.strategist_model})
                              </span>
                              <span className={d.passed ? "text-[#0E7A52] font-semibold" : "text-[#17243d]"}>
                                {d.passed ? "PASS" : "REVISED"}
                              </span>
                            </div>
                            {d.revision_instructions && (
                              <div className="text-[#5c6770]">{d.revision_instructions}</div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Gate 2 — Offer & Margin Approval */}
            <div className="order-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#5c6770]">
                Gate 2 · Offer &amp; margin approval
              </span>
              {runData?.state?.margin_limits && (
                <span className="font-mono text-[11px] text-[#5c6770] tnum">
                  Max CPA{" "}
                  <span className="font-semibold text-[#0f766e]">
                    €{runData.state.margin_limits.max_safe_cpa_eur.toFixed(2)}
                  </span>
                  {" · "}Rev-share cap ≤ {runData.state.margin_limits.max_safe_rev_share_pct}%
                  {" · "}deterministic guardrails cannot be overridden by the AI
                </span>
              )}
            </div>

            {/* Editable Verdict & Outreach Controls */}
            <div className="order-6 grid grid-cols-1 md:grid-cols-5 gap-3 text-xs lg:sticky lg:top-0 z-10 paper-shell py-2.5 px-3 rounded-xl border border-slate-700/[0.15]">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-[#5c6770] mb-1">Verdict</label>
                <div
                  role="group"
                  aria-label="Verdict"
                  className="flex rounded-lg border border-slate-700/[0.23] bg-[#f8f8f5] p-0.5 gap-0.5"
                >
                  {decisionOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={isCompleted}
                      aria-pressed={activeDec.decision === opt.value}
                      aria-label={opt.ariaLabel}
                      onClick={() => updateDecisionField(activePartnerId, "decision", opt.value)}
                      className={`flex-1 py-1.5 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                        activeDec.decision === opt.value
                          ? opt.value === "reject"
                            ? "bg-[#C02718] text-white"
                            : opt.value === "override_approve"
                            ? "bg-[#B45309] text-[#FFFFFF]"
                            : "bg-[#12855C] text-[#FFFFFF]"
                          : "text-[#5c6770] hover:text-[#17243d]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {activeValidation.decisionError && (
                  <p className="mt-1 text-[11.5px] text-[#8A551C]">{activeValidation.decisionError}</p>
                )}
              </div>

              <div>
                <label htmlFor="gate-deal-format" className="block text-[11px] font-medium text-[#5c6770] mb-1">
                  Deal Format
                </label>
                <select
                  id="gate-deal-format"
                  disabled={isCompleted}
                  value={activeDec.deal_format}
                  onChange={(e) => updateDecisionField(activePartnerId, "deal_format", e.target.value)}
                  className="input-clean w-full h-9 px-2 text-xs outline-none"
                >
                  {DEAL_FORMATS.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {fmt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="gate-offer-terms" className="block text-[11px] font-medium text-[#5c6770] mb-1">
                  Offer Terms
                </label>
                <select
                  id="gate-offer-terms"
                  disabled={isCompleted}
                  value={activeDec.offer_type}
                  onChange={(e) =>
                    updateDecisionField(activePartnerId, "offer_type", e.target.value as HumanDecision["offer_type"])
                  }
                  className="input-clean w-full h-9 px-2 text-xs outline-none"
                >
                  {OFFER_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="gate-focus-mins" className="block text-[11px] font-medium text-[#5c6770] mb-1">
                  Focus Minutes
                </label>
                <input
                  id="gate-focus-mins"
                  type="number"
                  disabled={isCompleted || activeDec.decision === "reject"}
                  min={activeDec.decision === "reject" ? 0 : 5}
                  max={180}
                  aria-invalid={minutesNeedAttention}
                  value={activeDec.allocated_minutes}
                  onChange={(e) =>
                    updateDecisionField(activePartnerId, "allocated_minutes", Number(e.target.value))
                  }
                  className={`input-clean w-full h-9 px-2.5 text-xs font-mono outline-none ${
                    minutesNeedAttention ? "!border-[#D63A2A]" : ""
                  }`}
                />
                {minutesNeedAttention && (
                  <p className="mt-1 text-[11.5px] text-[#C22E1E]">{activeValidation.minutesError}</p>
                )}
                {activeDec.decision === "reject" && (
                  <p className="mt-1 text-[10.5px] text-[#68727D]">Rejected partners use no weekly focus time.</p>
                )}
              </div>
            </div>

            <div className="order-7 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#5c6770]">
                Gate 3 · Final selection &amp; justification
              </span>
              <span className="text-[11.5px] text-[#5c6770]">
                Weekly focus budget {budgetMins}m — a rationale is required before committing.
              </span>
            </div>

            <div className="order-8 space-y-3.5 text-xs">
              <div>
                <label htmlFor="gate-offer-summary" className="block text-[11px] font-medium text-[#5c6770] mb-1">
                  Offer Summary
                </label>
                <input
                  id="gate-offer-summary"
                  disabled={isCompleted}
                  maxLength={500}
                  aria-invalid={offerNeedsAttention}
                  value={activeDec.offer_value}
                  onChange={(e) => updateDecisionField(activePartnerId, "offer_value", e.target.value)}
                  className={`input-clean w-full h-9 px-3 text-xs outline-none ${offerNeedsAttention ? "!border-[#D63A2A]" : ""}`}
                />
                {offerNeedsAttention && <p className="mt-1 text-[11px] text-[#C22E1E]">{activeValidation.offerError}</p>}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1 text-[11px] text-[#5c6770]">
                  <label htmlFor="gate-outreach-email">
                    Outreach Email ({activeWordCount}/{runParams.max_pitch_words} words
                    {activeProp?.cited_episode_title ? ` · cites "${activeProp.cited_episode_title.slice(0, 42)}"` : ""})
                  </label>
                  {!isCompleted && activeProp && (
                    <button
                      type="button"
                      onClick={() => updateDecisionField(activePartnerId, "edited_pitch", activeProp.pitch_body)}
                      className="inline-flex items-center gap-1 text-[#17243d] hover:underline cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset
                    </button>
                  )}
                </div>
                <textarea
                  id="gate-outreach-email"
                  rows={4}
                  disabled={isCompleted}
                  maxLength={1200}
                  aria-invalid={pitchNeedsAttention}
                  value={activeDec.edited_pitch}
                  onChange={(e) => updateDecisionField(activePartnerId, "edited_pitch", e.target.value)}
                  className={`input-clean w-full px-3 py-2.5 text-[12.5px] leading-relaxed outline-none ${pitchNeedsAttention ? "!border-[#D63A2A]" : ""}`}
                />
                {pitchNeedsAttention && (
                  <p className="mt-1 text-[11px] text-[#C22E1E]">{activeValidation.pitchError}</p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="gate-pred-outcome" className="block text-[11px] font-medium text-[#5c6770] mb-1">
                    Predicted Outcome (optional)
                  </label>
                  <select
                    id="gate-pred-outcome"
                    disabled={isCompleted}
                    value={activeDec.predicted_outcome ?? ""}
                    onChange={(e) =>
                      updateDecisionField(
                        activePartnerId,
                        "predicted_outcome",
                        (e.target.value || null) as HumanDecision["predicted_outcome"]
                      )
                    }
                    className="input-clean w-full h-9 px-2 text-xs outline-none"
                  >
                    <option value="">No forecast entered</option>
                    <option value="replied">Expect Reply</option>
                    <option value="published">Expect Publish</option>
                    <option value="no_reply">Low Reply Odds</option>
                    <option value="declined">Likely Declined</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="gate-pred-signups" className="block text-[11px] font-medium text-[#5c6770] mb-1">
                    Expected Signups (optional)
                  </label>
                  <input
                    id="gate-pred-signups"
                    type="number"
                    disabled={isCompleted}
                    min={0}
                    max={10000}
                    value={activeDec.predicted_signups ?? ""}
                    onChange={(e) => updateDecisionField(
                      activePartnerId,
                      "predicted_signups",
                      e.target.value === "" ? null : Number(e.target.value)
                    )}
                    className="input-clean w-full h-9 px-2.5 text-xs font-mono outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="gate-rationale" className="block text-[11px] font-medium text-[#5c6770] mb-1">
                    Decision reason
                  </label>
                  <input
                    id="gate-rationale"
                    disabled={isCompleted}
                    maxLength={500}
                    aria-invalid={rationaleNeedsAttention}
                    value={activeDec.rationale}
                    onChange={(e) => updateDecisionField(activePartnerId, "rationale", e.target.value)}
                    placeholder={activeDec.decision === "override_approve" ? "Why proceed despite the critic's flags?" : "Why approve or reject this partner?"}
                    className={`input-clean w-full h-9 px-2.5 text-xs outline-none ${
                      rationaleNeedsAttention ? "!border-[#D63A2A]" : ""
                    }`}
                  />
                  {rationaleNeedsAttention && (
                    <p className="mt-1 text-[11.5px] text-[#C22E1E]">{activeValidation.rationaleError}</p>
                  )}
                </div>
              </div>

              {!isCompleted && (
                <fieldset className="rounded-xl border border-slate-700/[0.16] bg-slate-700/[0.035] p-3.5 space-y-2.5">
                  <legend className="px-1 font-display text-[13px] font-semibold text-[#17243d]">
                    Founder review · required before commit
                  </legend>
                  <label className="flex items-start gap-2.5 text-[11.5px] leading-relaxed text-[#353736] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activeDec.evidence_reviewed}
                      onChange={(event) => updateDecisionField(activePartnerId, "evidence_reviewed", event.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#17243d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17243d]"
                    />
                    <span>I checked the cited source and reviewed the evidence, risks, and unknowns above.</span>
                  </label>
                  {activeDec.decision !== "reject" && (
                    <>
                      <label className="flex items-start gap-2.5 text-[11.5px] leading-relaxed text-[#353736] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={activeDec.offer_reviewed}
                          onChange={(event) => updateDecisionField(activePartnerId, "offer_reviewed", event.target.checked)}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-[#17243d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17243d]"
                        />
                        <span>I reviewed the offer against my margin limits; any unverified reach stays unknown.</span>
                      </label>
                      <label className="flex items-start gap-2.5 text-[11.5px] leading-relaxed text-[#353736] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={activeDec.pitch_reviewed}
                          onChange={(event) => updateDecisionField(activePartnerId, "pitch_reviewed", event.target.checked)}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-[#17243d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17243d]"
                        />
                        <span>I reviewed or edited the draft and will verify its claims before sending it myself.</span>
                      </label>
                    </>
                  )}
                  {activeDec.decision === "override_approve" && (
                    <label className="flex items-start gap-2.5 text-[11.5px] leading-relaxed text-[#353736] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeDec.critic_flags_reviewed}
                        onChange={(event) => updateDecisionField(activePartnerId, "critic_flags_reviewed", event.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[#17243d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17243d]"
                      />
                      <span>I reviewed the critic’s flagged risks and still choose to proceed.</span>
                    </label>
                  )}
                  {commitAttempted && activeValidation.reviewErrors.length > 0 && (
                    <ul role="alert" className="pl-6 list-disc text-[11px] text-[#C22E1E] space-y-0.5">
                      {activeValidation.reviewErrors.map((message) => <li key={message}>{message}</li>)}
                    </ul>
                  )}
                </fieldset>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
