import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Flame,
  Loader2,
  Lock,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from "lucide-react";
import type {
  CritiqueHistoryItem,
  HumanDecision,
  PartnerCandidate,
  ReachOverrides,
  RunDataPayload,
  RunParameters,
} from "../types";

interface CheckpointWorkspaceProps {
  runData: RunDataPayload | null;
  status: string;
  activeCandidates: PartnerCandidate[];
  activeDebates: CritiqueHistoryItem[];
  draftDecisions: Record<string, HumanDecision>;
  setDraftDecisions: React.Dispatch<React.SetStateAction<Record<string, HumanDecision>>>;
  runParams: RunParameters;
  totalAllocatedMins: number;
  budgetMins: number;
  checkpointError: string;
  resuming: boolean;
  onResumeGraph: () => void;
  onGoToKits: () => void;
  reviewedMap?: Record<string, boolean>;
  setReviewedMap?: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  reachOverrides?: ReachOverrides;
}

const DEAL_FORMATS = [
  "Audience Swap",
  "Podcast Guest",
  "Capped Affiliate",
  "Co-Marketing Integration",
];

const OFFER_TYPES: HumanDecision["offer_type"][] = [
  "Zero-Cash Swap",
  "Capped Rev-Share",
  "Performance Bounty",
  "Free Community Accounts",
];

function decisionBadgeStyle(decision: HumanDecision["decision"]) {
  if (decision === "reject") {
    return "bg-[#FDF1F3] border-[#F5C2CC] text-[#881337]";
  }
  if (decision === "override_approve") {
    return "bg-[#FCF6E8] border-[#EAD29C] text-[#78490A]";
  }
  return "bg-[#EEF8F2] border-[#B8DFC9] text-[#0D4A31]";
}

function decisionLabel(decision: HumanDecision["decision"]) {
  if (decision === "override_approve") return "Override AI";
  if (decision === "reject") return "Reject";
  return "Approve";
}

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
  reviewedMap,
  setReviewedMap,
  reachOverrides,
}) => {
  const proposals = runData?.state?.proposals || {};
  const isCompleted =
    status === "completed" ||
    runData?.state?.status === "completed" ||
    runData?.run_meta?.status === "completed";

  // Fallback local reviewedMap when parent doesn't supply props (Wave 2 compatibility)
  const [localReviewedMap, setLocalReviewedMap] = useState<Record<string, boolean>>({});
  useEffect(() => {
    setLocalReviewedMap({});
  }, [runData?.run_id]);

  const effectiveReviewedMap = reviewedMap ?? localReviewedMap;
  const updateReviewedMap = setReviewedMap ?? setLocalReviewedMap;

  const markReviewed = (partnerId: string) => {
    updateReviewedMap((prev) => (prev[partnerId] ? prev : { ...prev, [partnerId]: true }));
  };

  // Map committed human_decisions by partner_id for Completed Read-Only Audit Mode
  const committedByPartner = useMemo(() => {
    const map: Record<string, HumanDecision> = {};
    for (const hd of runData?.state?.human_decisions || []) {
      map[hd.partner_id] = hd;
    }
    return map;
  }, [runData?.state?.human_decisions]);

  const candidateMap = useMemo(
    () => Object.fromEntries(activeCandidates.map((c) => [c.id, c])),
    [activeCandidates]
  );

  // Determine ordered partner IDs in the review queue
  const queueIds = useMemo(() => {
    const propKeys = Object.keys(proposals);
    if (propKeys.length > 0) return propKeys;
    if (isCompleted) return Object.keys(committedByPartner);
    return [];
  }, [proposals, isCompleted, committedByPartner]);

  const [activePartnerId, setActivePartnerId] = useState<string>("");
  const [debateOpen, setDebateOpen] = useState<boolean>(true);

  useEffect(() => {
    if (queueIds.length === 0) {
      setActivePartnerId("");
      return;
    }
    if (!activePartnerId || !queueIds.includes(activePartnerId)) {
      setActivePartnerId(queueIds[0]);
    }
  }, [queueIds, activePartnerId]);

  const activeIndex = queueIds.indexOf(activePartnerId);

  const getDecisionForPartner = (cid: string): HumanDecision | undefined => {
    if (isCompleted && committedByPartner[cid]) {
      return committedByPartner[cid];
    }
    return draftDecisions[cid];
  };

  // Compute live or committed totals and validation status
  const activeDecisionsList = queueIds
    .map((cid) => getDecisionForPartner(cid))
    .filter((d): d is HumanDecision => Boolean(d));

  const effectiveUsedMinutes = isCompleted
    ? activeDecisionsList.reduce(
        (sum, d) => (d.decision !== "reject" ? sum + (Number(d.allocated_minutes) || 0) : sum),
        0
      )
    : totalAllocatedMins;

  const overBudget = effectiveUsedMinutes > budgetMins;
  const approvedCount = activeDecisionsList.filter((d) => d.decision !== "reject").length;
  const overrideCount = activeDecisionsList.filter((d) => d.decision === "override_approve").length;
  const rejectedCount = activeDecisionsList.filter((d) => d.decision === "reject").length;

  const pendingIds = useMemo(
    () => (isCompleted ? [] : queueIds.filter((cid) => !effectiveReviewedMap[cid])),
    [isCompleted, queueIds, effectiveReviewedMap]
  );
  const pendingCount = pendingIds.length;

  const criticPassedUnreviewedIds = useMemo(() => {
    return queueIds.filter((cid) => {
      const cand = candidateMap[cid];
      const flagged = cand?.status === "killed_critic";
      return !flagged && !effectiveReviewedMap[cid];
    });
  }, [queueIds, candidateMap, effectiveReviewedMap]);

  const handleBulkApproveCriticPassed = () => {
    if (isCompleted || criticPassedUnreviewedIds.length === 0) return;
    setDraftDecisions((prev) => {
      const next = { ...prev };
      for (const cid of queueIds) {
        const cand = candidateMap[cid];
        const flagged = cand?.status === "killed_critic";
        if (!flagged && next[cid]) {
          next[cid] = {
            ...next[cid],
            decision: "approve",
          };
        }
      }
      return next;
    });
    updateReviewedMap((prev) => {
      const next = { ...prev };
      for (const cid of queueIds) {
        const cand = candidateMap[cid];
        const flagged = cand?.status === "killed_critic";
        if (!flagged) {
          next[cid] = true;
        }
      }
      return next;
    });
  };

  // Per-partner backend schema validation check
  const getValidationIssues = (dec: HumanDecision | undefined) => {
    if (!dec) return { rationaleError: "", minutesError: "", hasError: false };
    // Non-rejected decisions must pass rationale & minutes validation;
    // backend Pydantic also validates ge=5..180 and min_length=3 on all submitted HumanDecision items.
    const mins = Number(dec.allocated_minutes);
    const rationaleTooShort = dec.rationale.trim().length < 3;
    const minutesOutOfRange = !Number.isFinite(mins) || mins < 5 || mins > 180;
    const enforce = dec.decision !== "reject" || rationaleTooShort || minutesOutOfRange;
    const rationaleError =
      enforce && rationaleTooShort
        ? "Rationale must be at least 3 characters."
        : "";
    const minutesError =
      enforce && minutesOutOfRange
        ? "Focus minutes must be between 5 and 180."
        : "";
    return {
      rationaleError,
      minutesError,
      hasError: Boolean(rationaleError || minutesOutOfRange),
    };
  };

  const invalidPartners = useMemo(() => {
    if (isCompleted) return [];
    return queueIds.filter((cid) => {
      const dec = draftDecisions[cid];
      if (!dec) return false;
      const { rationaleError, minutesError } = getValidationIssues(dec);
      return Boolean(rationaleError || minutesError);
    });
  }, [isCompleted, queueIds, draftDecisions]);

  const nonRejectedInvalidCount = useMemo(() => {
    if (isCompleted) return 0;
    return queueIds.filter((cid) => {
      const dec = draftDecisions[cid];
      if (!dec || dec.decision === "reject") return false;
      const { rationaleError, minutesError } = getValidationIssues(dec);
      return Boolean(rationaleError || minutesError);
    }).length;
  }, [isCompleted, queueIds, draftDecisions]);

  const canCommit =
    !isCompleted &&
    !resuming &&
    queueIds.length > 0 &&
    pendingCount === 0 &&
    !overBudget &&
    invalidPartners.length === 0;

  const updateDecisionField = <K extends keyof HumanDecision>(
    cid: string,
    field: K,
    value: HumanDecision[K]
  ) => {
    if (isCompleted) return;
    setDraftDecisions((prev) => {
      const current = prev[cid];
      if (!current) return prev;
      return {
        ...prev,
        [cid]: { ...current, [field]: value },
      };
    });
    markReviewed(cid);
  };

  // Active partner details
  const activeCand = activePartnerId ? candidateMap[activePartnerId] : undefined;
  const activeProp = activePartnerId ? proposals[activePartnerId] : undefined;
  const activeDec = activePartnerId ? getDecisionForPartner(activePartnerId) : undefined;
  const activeBrief = activePartnerId ? runData?.state?.decision_briefs?.[activePartnerId] : undefined;
  const activeFlagged = activeCand?.status === "killed_critic";
  const scopedDebates = useMemo(
    () => (activePartnerId ? activeDebates.filter((item) => item.partner_id === activePartnerId) : []),
    [activeDebates, activePartnerId]
  );

  const effectiveReach =
    activePartnerId && reachOverrides && activePartnerId in reachOverrides
      ? reachOverrides[activePartnerId]
      : activeCand?.estimated_reach;

  const activeValidation = getValidationIssues(activeDec);
  const activeWordCount = activeDec
    ? activeDec.edited_pitch.trim().split(/\s+/).filter(Boolean).length
    : 0;

  const decisionOptions: Array<{ value: HumanDecision["decision"]; label: string }> = [
    { value: "approve", label: "Approve" },
    ...(activeFlagged || activeDec?.decision === "override_approve"
      ? [{ value: "override_approve" as const, label: "Override AI" }]
      : []),
    { value: "reject", label: "Reject" },
  ];

  return (
    <section className="editorial-card rounded-2xl p-5 sm:p-6 space-y-5 animate-enter">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap pb-4 border-b border-[#EAE2D4]">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-display text-xl font-bold text-[#0C2422]">
              {isCompleted ? "Human Judgment Audit Ledger" : "Human Judgment Checkpoint"}
            </h3>
            {isCompleted && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EEF8F2] border border-[#B8DFC9] text-[11px] font-bold text-[#0D4A31]">
                <Lock className="w-3 h-3" /> Checkpoint Committed · Read-Only Audit
              </span>
            )}
          </div>
          <p className="text-xs text-[#455956] mt-0.5">
            {isCompleted
              ? "Review the committed human verdicts, edited pitches, rationales, predicted outcomes, and per-partner Strategist ↔ Critic history."
              : "Deliberate partner-by-partner: inspect scoped Strategist ↔ Critic revisions, review Decision Briefs, calibrate focus minutes, and sign off."}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {runData?.state?.margin_limits && (
            <span className="px-3 py-1.5 rounded-xl bg-[#FCF6E8] border border-[#EAD29C] text-xs text-[#78490A] font-mono font-bold">
              CPA ≤ €{runData.state.margin_limits.max_safe_cpa_eur} · Rev ≤{" "}
              {runData.state.margin_limits.max_safe_rev_share_pct}%
            </span>
          )}
          <span
            className={`px-3 py-1.5 rounded-xl border text-xs font-mono font-bold ${
              overBudget
                ? "bg-[#FDF1F3] border-[#F5C2CC] text-[#881337]"
                : "bg-[#EEF8F2] border-[#B8DFC9] text-[#0D4A31]"
            }`}
          >
            Focus {effectiveUsedMinutes}/{budgetMins}m · {approvedCount} Approved
          </span>
        </div>
      </div>

      {/* Completed Banner */}
      {isCompleted && (
        <div className="p-3.5 rounded-xl bg-[#EEF8F2] border border-[#B8DFC9] text-xs text-[#0D4A31] flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <CheckCircle2 className="w-4 h-4 text-[#157A52] shrink-0" />
            <span className="font-bold">Checkpoint Committed · Read-Only Audit</span>
            <span className="text-[#455956] font-mono">
              ({approvedCount} approved{overrideCount > 0 ? ` incl. ${overrideCount} override` : ""},{" "}
              {rejectedCount} rejected · {effectiveUsedMinutes}m committed)
            </span>
          </div>
          <button
            type="button"
            onClick={onGoToKits}
            className="px-3 py-1.5 rounded-lg bg-[#0C2422] hover:bg-[#143633] text-white font-bold flex items-center gap-1.5 cursor-pointer"
          >
            Open Outreach Kits <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Empty State */}
      {queueIds.length === 0 ? (
        <div className="h-[300px] rounded-xl border border-dashed border-[#D3C9B8] bg-[#F8F5EE] flex flex-col items-center justify-center text-center p-6">
          <div className="w-12 h-12 rounded-2xl bg-[#FCF6E8] border border-[#EAD29C] flex items-center justify-center mb-3">
            <UserCheck className="w-5 h-5 text-[#C47D18]" />
          </div>
          <p className="font-display text-lg font-bold text-[#0C2422]">
            No Active Proposals Awaiting Sign-Off
          </p>
          <p className="text-xs text-[#455956] max-w-sm mt-1.5 leading-relaxed">
            Run a verification scan in Discovery &amp; Graph to pause at the Human Judgment Gate with per-partner decision briefs.
          </p>
        </div>
      ) : (
        <>
          {/* Master-Detail 4/8 Workbench */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT 4-COL: Partner Queue */}
            <div className="lg:col-span-4 space-y-3">
              <div className="flex items-center justify-between gap-2 bg-[#F8F5EE] border border-[#E5DDD0] rounded-xl px-3 py-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#0C2422]">
                  Partner Queue ({activeIndex + 1}/{queueIds.length})
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={activeIndex <= 0}
                    onClick={() => activeIndex > 0 && setActivePartnerId(queueIds[activeIndex - 1])}
                    className="px-2 py-1 rounded-lg border border-[#D7CEBF] bg-white text-[11px] font-bold text-[#0C2422] hover:bg-[#F2EDE3] disabled:opacity-40 cursor-pointer flex items-center gap-0.5"
                    title="Previous partner"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Prev
                  </button>
                  <button
                    type="button"
                    disabled={activeIndex < 0 || activeIndex >= queueIds.length - 1}
                    onClick={() =>
                      activeIndex < queueIds.length - 1 && setActivePartnerId(queueIds[activeIndex + 1])
                    }
                    className="px-2 py-1 rounded-lg border border-[#D7CEBF] bg-white text-[11px] font-bold text-[#0C2422] hover:bg-[#F2EDE3] disabled:opacity-40 cursor-pointer flex items-center gap-0.5"
                    title="Next partner"
                  >
                    Next <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {!isCompleted && criticPassedUnreviewedIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleBulkApproveCriticPassed}
                  className="w-full px-3 py-2 rounded-xl border border-[#B8DFC9] bg-[#EEF8F2] hover:bg-[#E1F3E8] text-xs font-bold text-[#0D4A31] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#157A52]" />
                  Bulk-Approve Critic-Passed ({criticPassedUnreviewedIds.length})
                </button>
              )}

              <div className="space-y-2">
                {queueIds.map((cid, idx) => {
                  const cand = candidateMap[cid];
                  const dec = getDecisionForPartner(cid);
                  if (!dec) return null;
                  const isActive = cid === activePartnerId;
                  const flagged = cand?.status === "killed_critic";
                  const isReviewed = isCompleted || Boolean(effectiveReviewedMap[cid]);
                  const v = getValidationIssues(dec);
                  const partnerDebates = activeDebates.filter((d) => d.partner_id === cid);
                  const latestCritic = partnerDebates[partnerDebates.length - 1];
                  const criticPassed = latestCritic ? latestCritic.passed : !flagged;

                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => setActivePartnerId(cid)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer space-y-2 ${
                        isActive
                          ? "bg-[#0C2422] text-white border-[#0C2422] shadow-sm"
                          : flagged
                          ? "bg-[#FDF1F3]/70 border-[#F5C2CC] hover:border-[#B91C3C] text-[#112220]"
                          : "bg-[#F8F5EE] border-[#E5DDD0] hover:border-[#BFB4A2] text-[#112220]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-[10px] font-mono font-bold ${
                                isActive ? "text-[#E29D38]" : "text-[#6B7C78]"
                              }`}
                            >
                              #{idx + 1}
                            </span>
                            <span className="font-bold text-xs truncate">{cand?.name || cid}</span>
                          </div>
                          <div
                            className={`text-[11px] font-mono mt-0.5 ${
                              isActive ? "text-[#CBD5D3]" : "text-[#6B7C78]"
                            }`}
                          >
                            {cand?.channel_type || "partner"} ·{" "}
                            {dec.decision === "reject" ? "0m active" : `${dec.allocated_minutes}m`}
                          </div>
                        </div>

                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded border shrink-0 ${
                            criticPassed
                              ? "bg-[#EEF8F2] border-[#B8DFC9] text-[#0D4A31]"
                              : "bg-[#FDF1F3] border-[#F5C2CC] text-[#881337]"
                          }`}
                        >
                          {criticPassed ? "CRITIC PASS" : "CRITIC FLAG"}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-1.5 flex-wrap">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded border ${decisionBadgeStyle(
                            dec.decision
                          )}`}
                        >
                          {decisionLabel(dec.decision)}
                        </span>

                        {isCompleted ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-[#EEF8F2] border-[#B8DFC9] text-[#0D4A31]">
                            Committed
                          </span>
                        ) : isReviewed ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-[#EEF8F2] border-[#B8DFC9] text-[#0D4A31]">
                            Reviewed
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-[#FCF6E8] border-[#EAD29C] text-[#78490A]">
                            Pending Sign-Off
                          </span>
                        )}
                      </div>

                      {!isCompleted && v.hasError && (
                        <div className="text-[10.5px] font-semibold text-[#B91C3C] bg-[#FDF1F3] border border-[#F5C2CC] rounded px-2 py-0.5">
                          Validation required ({v.rationaleError ? "rationale" : "minutes"})
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* RIGHT 8-COL: Detail Workbench */}
            <div className="lg:col-span-8">
              {activePartnerId && activeDec ? (
                <div
                  className={`p-5 rounded-2xl bg-[#F8F5EE] border ${
                    activeFlagged ? "border-[#F5C2CC]" : "border-[#DFD6C7]"
                  } space-y-4`}
                >
                  {/* Proposal Header */}
                  <div className="space-y-3 pb-3.5 border-b border-[#E5DDD0]">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-display text-xl font-bold text-[#0C2422]">
                            {activeCand?.name || activePartnerId}
                          </h4>
                          <span
                            className={`text-[10.5px] font-bold px-2 py-0.5 rounded-md border ${
                              activeFlagged
                                ? "bg-[#FDF1F3] border-[#F5C2CC] text-[#881337]"
                                : "bg-[#EEF8F2] border-[#B8DFC9] text-[#0D4A31]"
                            }`}
                          >
                            {activeFlagged ? "CRITIC FLAGGED" : "CRITIC PASS"}
                          </span>
                          {!isCompleted && (
                            <span
                              className={`text-[10.5px] font-bold px-2 py-0.5 rounded-md border ${
                                effectiveReviewedMap[activePartnerId]
                                  ? "bg-[#EEF8F2] border-[#B8DFC9] text-[#0D4A31]"
                                  : "bg-[#FCF6E8] border-[#EAD29C] text-[#78490A]"
                              }`}
                            >
                              {effectiveReviewedMap[activePartnerId] ? "Reviewed" : "Pending Sign-Off"}
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-mono text-[#455956] mt-1">
                          {activeCand?.channel_type || "channel"} ·{" "}
                          {activeCand?.competitor_overlap?.length || 0} competitor overlap ·{" "}
                          {activeCand?.days_inactive ?? "?"}d ago · Reach:{" "}
                          <strong className="text-[#0C2422]">
                            {effectiveReach != null && effectiveReach > 0
                              ? effectiveReach.toLocaleString()
                              : "unknown"}
                          </strong>
                        </div>
                      </div>

                      {!isCompleted && !effectiveReviewedMap[activePartnerId] && (
                        <button
                          type="button"
                          onClick={() => markReviewed(activePartnerId)}
                          className="px-3 py-1.5 rounded-lg bg-[#0C2422] hover:bg-[#143633] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399]" /> Confirm Review
                        </button>
                      )}
                    </div>

                    {/* Pitch Subject + Commercial Economics + Cited Episode */}
                    {activeProp && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                        <div className="sm:col-span-2 p-2.5 rounded-xl bg-white border border-[#E5DDD0]">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B7C78]">
                            Pitch Subject
                          </div>
                          <div className="font-semibold text-[#0C2422] mt-0.5 truncate" title={activeProp.pitch_subject}>
                            {activeProp.pitch_subject}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-white border border-[#E5DDD0]">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B7C78]">
                            Proposed Terms
                          </div>
                          <div className="font-mono font-bold text-[#0C2422] mt-0.5">
                            €{activeProp.proposed_cpa_eur} CPA · {activeProp.proposed_rev_share_pct}% Rev
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-white border border-[#E5DDD0]">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B7C78]">
                            Cited Episode
                          </div>
                          <div
                            className="font-medium text-[#0C2422] mt-0.5 truncate"
                            title={activeProp.cited_episode_title}
                          >
                            {activeProp.cited_episode_title}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Critic Kill Reason Warning */}
                  {activeFlagged && activeCand?.kill_reason && (
                    <div className="p-3 rounded-xl bg-[#FDF1F3] border border-[#F5C2CC] text-xs text-[#881337] flex items-center gap-2 font-medium">
                      <ShieldAlert className="w-4 h-4 shrink-0 text-[#B91C3C]" />
                      <span>{activeCand.kill_reason}</span>
                    </div>
                  )}

                  {/* 3-Band DecisionBrief */}
                  {activeBrief && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      <div className="p-3.5 rounded-xl bg-[#EEF8F2] border border-[#B8DFC9]">
                        <div className="font-bold uppercase text-[10.5px] tracking-wider text-[#0D4A31] mb-1.5">
                          Case For
                        </div>
                        <ul className="space-y-1 text-[#0D4A31]">
                          {(activeBrief.case_for || []).length > 0 ? (
                            activeBrief.case_for.map((item, idx) => <li key={idx}>• {item}</li>)
                          ) : (
                            <li>• Verified channel fit.</li>
                          )}
                        </ul>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#FDF1F3] border border-[#F5C2CC]">
                        <div className="font-bold uppercase text-[10.5px] tracking-wider text-[#881337] mb-1.5">
                          Case Against
                        </div>
                        <ul className="space-y-1 text-[#881337]">
                          {(activeBrief.case_against || []).length > 0 ? (
                            activeBrief.case_against.map((item, idx) => <li key={idx}>• {item}</li>)
                          ) : (
                            <li>• No deterministic or Critic flags raised.</li>
                          )}
                        </ul>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#FCF6E8] border border-[#EAD29C]">
                        <div className="font-bold uppercase text-[10.5px] tracking-wider text-[#78490A] mb-1.5">
                          Unverified Claims
                        </div>
                        <ul className="space-y-1 text-[#78490A]">
                          {(activeBrief.unverified_claims || []).length > 0 ? (
                            activeBrief.unverified_claims.map((item, idx) => <li key={idx}>• {item}</li>)
                          ) : (
                            <li>• All surfaced claims verified from HTTP 200 sources.</li>
                          )}
                        </ul>
                      </div>
                    </div>
                  )}

                  {/* Scoped Strategist <-> Critic Debate Accordion */}
                  <div className="rounded-xl bg-white border border-[#E5DDD0] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setDebateOpen((v) => !v)}
                      className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-bold text-[#0C2422] bg-[#F2EDE3]/70 hover:bg-[#F2EDE3] cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        <Flame className="w-3.5 h-3.5 text-[#D9482B]" />
                        Strategist ↔ Critic Revision Loop for {activeCand?.name || activePartnerId} (
                        {scopedDebates.length})
                      </span>
                      {debateOpen ? (
                        <ChevronUp className="w-4 h-4 text-[#455956]" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#455956]" />
                      )}
                    </button>

                    {debateOpen && (
                      <div className="p-3.5 space-y-2.5">
                        {scopedDebates.length === 0 ? (
                          <div className="text-xs text-[#6B7C78]">
                            No Critic revision loops recorded for this partner.
                          </div>
                        ) : (
                          scopedDebates.map((d, idx) => {
                            const issues = [
                              ...(d.deterministic_violations || []),
                              ...(d.critic_issues || []),
                            ];
                            return (
                              <div
                                key={`${d.partner_id}-${d.iteration}-${idx}`}
                                className="p-3 rounded-xl bg-[#F8F5EE] border border-[#E5DDD0] text-xs space-y-1.5"
                              >
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <span className="font-bold text-[#0C2422]">
                                    Round {d.iteration} · {d.strategist_model} ↔ {d.critic_model}
                                  </span>
                                  <span
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                                      d.passed
                                        ? "bg-[#EEF8F2] border-[#B8DFC9] text-[#0D4A31]"
                                        : "bg-[#FCF6E8] border-[#EAD29C] text-[#78490A]"
                                    }`}
                                  >
                                    {d.passed ? "PASSED" : "FLAGGED"}
                                  </span>
                                </div>
                                {issues.length > 0 && (
                                  <div className="p-2 rounded-lg bg-[#FDF1F3] border border-[#F5C2CC] text-[#881337] text-[11px]">
                                    <strong>Issues:</strong> {issues.join(" · ")}
                                  </div>
                                )}
                                {d.revision_instructions && (
                                  <div className="text-[11px] text-[#455956]">
                                    <strong className="text-[#0C2422]">Revision Directive:</strong>{" "}
                                    {d.revision_instructions}
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>

                  {/* Primary Evidence Quote */}
                  {activeCand?.claims && activeCand.claims.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-white border border-[#E5DDD0] text-xs space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#0C2422]">
                          Primary Evidence Quote ({activeCand.claims.filter((x) => x.verified).length}{" "}
                          verified · {activeCand.stripped_claims_count ?? 0} stripped)
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                            activeCand.claims[0].verified
                              ? "bg-[#EEF8F2] border-[#B8DFC9] text-[#0D4A31]"
                              : "bg-[#FDF1F3] border-[#F5C2CC] text-[#881337]"
                          }`}
                        >
                          {activeCand.claims[0].verified ? "VERIFIED" : "UNVERIFIED"}
                        </span>
                      </div>
                      <div className="text-[#112220] font-medium">“{activeCand.claims[0].quote}”</div>
                      <div className="text-[11px] font-mono text-[#6B7C78] flex flex-wrap gap-3">
                        <span>
                          pubDate:{" "}
                          {activeCand.claims[0].published_at
                            ? activeCand.claims[0].published_at.slice(0, 19)
                            : "Unavailable"}
                        </span>
                        <span>
                          fetched:{" "}
                          {activeCand.claims[0].fetched_at
                            ? activeCand.claims[0].fetched_at.slice(0, 19)
                            : "Unavailable"}
                        </span>
                        {activeCand.claims[0].source_url && (
                          <a
                            href={activeCand.claims[0].source_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#C0391E] font-semibold hover:underline"
                          >
                            Source ↗
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Decision & Terms Form (Read-Only when isCompleted) */}
                  <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                    <div className="md:col-span-2">
                      <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">
                        Human Verdict
                      </label>
                      <div className="flex rounded-lg border border-[#D7CEBF] bg-white p-0.5 gap-0.5">
                        {decisionOptions.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            disabled={isCompleted}
                            onClick={() => updateDecisionField(activePartnerId, "decision", opt.value)}
                            className={`flex-1 py-1.5 rounded-md text-[11px] font-bold transition-colors ${
                              isCompleted ? "cursor-default" : "cursor-pointer"
                            } ${
                              activeDec.decision === opt.value
                                ? opt.value === "reject"
                                  ? "bg-[#B91C3C] text-white"
                                  : opt.value === "override_approve"
                                  ? "bg-[#C47D18] text-white"
                                  : "bg-[#0C2422] text-white"
                                : "text-[#455956] hover:text-[#112220] disabled:opacity-60"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">
                        Deal Format
                      </label>
                      <select
                        disabled={isCompleted}
                        value={activeDec.deal_format}
                        onChange={(e) =>
                          updateDecisionField(activePartnerId, "deal_format", e.target.value)
                        }
                        className="w-full h-9 px-2 rounded-lg bg-white border border-[#D7CEBF] text-xs text-[#112220] outline-none disabled:bg-[#F2EDE3]"
                      >
                        {DEAL_FORMATS.map((fmt) => (
                          <option key={fmt} value={fmt}>
                            {fmt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">
                        Offer Structure
                      </label>
                      <select
                        disabled={isCompleted}
                        value={activeDec.offer_type}
                        onChange={(e) =>
                          updateDecisionField(
                            activePartnerId,
                            "offer_type",
                            e.target.value as HumanDecision["offer_type"]
                          )
                        }
                        className="w-full h-9 px-2 rounded-lg bg-white border border-[#D7CEBF] text-xs text-[#112220] outline-none disabled:bg-[#F2EDE3]"
                      >
                        {OFFER_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">
                        Focus Mins (5–180)
                      </label>
                      <input
                        type="number"
                        disabled={isCompleted}
                        min={5}
                        max={180}
                        value={activeDec.allocated_minutes}
                        onChange={(e) =>
                          updateDecisionField(
                            activePartnerId,
                            "allocated_minutes",
                            Number(e.target.value)
                          )
                        }
                        className={`w-full h-9 px-2.5 rounded-lg bg-white border text-xs font-mono text-[#112220] outline-none disabled:bg-[#F2EDE3] ${
                          activeValidation.minutesError ? "border-[#B91C3C]" : "border-[#D7CEBF]"
                        }`}
                      />
                      {activeValidation.minutesError && (
                        <p className="text-[10.5px] text-[#B91C3C] font-semibold mt-1">
                          {activeValidation.minutesError}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Offer Value / Terms */}
                  <div>
                    <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">
                      Committed Offer Terms
                    </label>
                    <input
                      disabled={isCompleted}
                      value={activeDec.offer_value}
                      onChange={(e) =>
                        updateDecisionField(activePartnerId, "offer_value", e.target.value)
                      }
                      className="w-full h-9 px-3 rounded-lg bg-white border border-[#D7CEBF] text-xs text-[#112220] outline-none disabled:bg-[#F2EDE3]"
                    />
                  </div>

                  {/* Edited Pitch */}
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#455956] mb-1 flex-wrap gap-2">
                      <span>
                        Outreach Email (
                        <strong
                          className={
                            activeWordCount > runParams.max_pitch_words
                              ? "text-[#B91C3C]"
                              : "text-[#0C2422]"
                          }
                        >
                          {activeWordCount}/{runParams.max_pitch_words} words
                        </strong>
                        {activeProp?.cited_episode_title && (
                          <>
                            {" "}
                            · Cites <em>{activeProp.cited_episode_title.slice(0, 52)}</em>
                          </>
                        )}
                        )
                      </span>
                      {!isCompleted && activeProp && (
                        <button
                          type="button"
                          onClick={() =>
                            updateDecisionField(activePartnerId, "edited_pitch", activeProp.pitch_body)
                          }
                          className="flex items-center gap-1 text-[#455956] hover:text-[#0C2422] font-semibold cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" /> Reset
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={4}
                      disabled={isCompleted}
                      value={activeDec.edited_pitch}
                      onChange={(e) =>
                        updateDecisionField(activePartnerId, "edited_pitch", e.target.value)
                      }
                      className="w-full px-3 py-2 rounded-lg bg-white border border-[#D7CEBF] text-xs text-[#112220] leading-relaxed outline-none focus:border-[#D9482B] disabled:bg-[#F2EDE3]"
                    />
                  </div>

                  {/* Predictions & Strategic Rationale */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">
                        Outcome Prediction
                      </label>
                      <select
                        disabled={isCompleted}
                        value={activeDec.predicted_outcome}
                        onChange={(e) =>
                          updateDecisionField(
                            activePartnerId,
                            "predicted_outcome",
                            e.target.value as HumanDecision["predicted_outcome"]
                          )
                        }
                        className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#D7CEBF] text-xs text-[#112220] outline-none disabled:bg-[#F2EDE3]"
                      >
                        <option value="replied">Expect Reply</option>
                        <option value="published">Expect Publish / Feature</option>
                        <option value="no_reply">Low Reply Odds</option>
                        <option value="declined">Likely Declined</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">
                        Predicted Paid Signups
                      </label>
                      <input
                        type="number"
                        disabled={isCompleted}
                        min={0}
                        max={10000}
                        value={activeDec.predicted_signups}
                        onChange={(e) =>
                          updateDecisionField(
                            activePartnerId,
                            "predicted_signups",
                            Number(e.target.value)
                          )
                        }
                        className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#D7CEBF] text-xs font-mono text-[#112220] outline-none disabled:bg-[#F2EDE3]"
                      />
                    </div>

                    <div className="md:col-span-1">
                      <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">
                        Strategic Rationale {activeDec.decision === "override_approve" && "· Override Audit"}
                      </label>
                      <input
                        disabled={isCompleted}
                        value={activeDec.rationale}
                        onChange={(e) =>
                          updateDecisionField(activePartnerId, "rationale", e.target.value)
                        }
                        placeholder="Why approve, override, or reject? (min 3 chars)"
                        className={`w-full h-9 px-3 rounded-lg bg-white border text-xs text-[#112220] outline-none disabled:bg-[#F2EDE3] ${
                          activeDec.decision === "override_approve"
                            ? "border-[#C47D18] ring-2 ring-[#C47D18]/40 bg-[#FCF6E8]/40"
                            : activeValidation.rationaleError
                            ? "border-[#B91C3C]"
                            : "border-[#D7CEBF]"
                        }`}
                      />
                      {activeDec.decision === "override_approve" && (
                        <p className="text-[10.5px] text-[#78490A] font-semibold mt-1">
                          Override Audit Ring: Explain why you are overriding the Critic flag (recorded in SQLite override ledger).
                        </p>
                      )}
                      {activeValidation.rationaleError && (
                        <p className="text-[10.5px] text-[#B91C3C] font-semibold mt-1">
                          {activeValidation.rationaleError}
                        </p>
                      )}
                    </div>
                  </div>

                  {isCompleted && activeDec.prediction_notes && (
                    <div className="p-2.5 rounded-lg bg-white border border-[#E5DDD0] text-xs text-[#455956]">
                      <strong className="text-[#0C2422]">Prediction Notes:</strong>{" "}
                      {activeDec.prediction_notes}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </div>

          {/* Weekly Focus Cap & Commit Bar */}
          <div className="rounded-2xl border border-[#D3C9B8] bg-white p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0C2422]">
                  <Clock className="w-4 h-4 text-[#D9482B]" />
                  Weekly Focus Cap:
                  <span className={`font-mono ${overBudget ? "text-[#B91C3C]" : "text-[#157A52]"}`}>
                    {effectiveUsedMinutes} / {budgetMins} min
                  </span>
                </span>
                {overBudget && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FDF1F3] border border-[#F5C2CC] text-[11px] font-bold text-[#881337]">
                    Over weekly focus budget by {effectiveUsedMinutes - budgetMins}m
                  </span>
                )}
                {!isCompleted && pendingCount > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FCF6E8] border border-[#EAD29C] text-[11px] font-bold text-[#78490A]">
                    {pendingCount} partner(s) still pending review
                  </span>
                )}
                {!isCompleted && invalidPartners.length > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FDF1F3] border border-[#F5C2CC] text-[11px] font-bold text-[#881337]">
                    {nonRejectedInvalidCount > 0
                      ? `${nonRejectedInvalidCount} active decision(s) fail validation (rationale ≥ 3 chars, 5–180m)`
                      : `${invalidPartners.length} proposal(s) fail schema validation (rationale ≥ 3 chars, 5–180m)`}
                  </span>
                )}
              </div>

              <span className="text-[11px] font-mono text-[#6B7C78]">
                {approvedCount} selected · {rejectedCount} rejected
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-[#F2EDE3] border border-[#E5DDD0] overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  overBudget ? "bg-[#B91C3C]" : "bg-[#157A52]"
                }`}
                style={{
                  width: `${Math.min(100, Math.round((effectiveUsedMinutes / Math.max(1, budgetMins)) * 100))}%`,
                }}
              />
            </div>

            {checkpointError && (
              <div className="p-2.5 rounded-xl bg-[#FDF1F3] border border-[#F5C2CC] text-xs text-[#881337] flex items-center gap-2 font-medium">
                <AlertTriangle className="w-4 h-4 shrink-0" /> {checkpointError}
              </div>
            )}

            {!isCompleted ? (
              <button
                type="button"
                onClick={onResumeGraph}
                disabled={!canCommit}
                className="cta-vermilion w-full py-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {resuming && <Loader2 className="w-4 h-4 animate-spin" />}
                {resuming
                  ? "Persisting Decisions & Generating Partner Kits..."
                  : pendingCount > 0
                  ? `Review All Proposals Before Committing (${pendingCount} Pending Sign-Off)`
                  : overBudget
                  ? `Reduce Focus Minutes to ≤ ${budgetMins}m to Commit`
                  : invalidPartners.length > 0
                  ? "Fix Validation Errors Before Committing"
                  : "Commit Human Decisions & Generate Partner Kits"}
              </button>
            ) : (
              <button
                type="button"
                onClick={onGoToKits}
                className="w-full py-2.5 rounded-xl bg-[#0C2422] hover:bg-[#143633] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                Open Committed Outreach Kits <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
};
