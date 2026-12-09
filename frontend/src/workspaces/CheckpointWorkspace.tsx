import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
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
  "Podcast Guest",
  "Host-Read Spot",
  "Newsletter Blurb",
  "Newsletter Deep Dive",
  "Affiliate Rev-Share",
];

const OFFER_TYPES: Array<HumanDecision["offer_type"]> = [
  "Zero-Cash Swap",
  "Paid CPA",
  "Capped Rev-Share",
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
  reviewedMap,
  setReviewedMap,
  reachOverrides,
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
  const [localReviewedMap, setLocalReviewedMap] = useState<Record<string, boolean>>({});
  const [debateOpen, setDebateOpen] = useState<boolean>(false);
  const [commitAttempted, setCommitAttempted] = useState<boolean>(false);

  const effectiveReviewedMap = reviewedMap ?? localReviewedMap;
  const setEffectiveReviewedMap = setReviewedMap ?? setLocalReviewedMap;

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
    const map: Record<string, HumanDecision> = {};
    for (const d of committedDecisions) map[d.partner_id] = d;
    return map;
  }, [committedDecisions]);

  const getDecisionForPartner = (cid: string): HumanDecision | undefined => {
    if (isCompleted && committedMap[cid]) return committedMap[cid];
    return draftDecisions[cid];
  };

  const getValidationIssues = (dec?: HumanDecision) => {
    if (!dec) {
      return {
        decisionError: "Choose a verdict for this partner.",
        rationaleError: "",
        minutesError: "",
        hasError: true,
      };
    }
    const rationale = (dec.rationale || "").trim();
    const mins = Number(dec.allocated_minutes);
    const decisionError = ["approve", "override_approve", "reject"].includes(dec.decision)
      ? ""
      : "Choose a verdict for this partner.";
    const rationaleError = rationale.length < 3 ? "Add a short rationale (at least 3 characters)." : "";
    const minutesError =
      !Number.isFinite(mins) || mins < 5 || mins > 180 ? "Enter 5–180 minutes of focus time." : "";
    return {
      decisionError,
      rationaleError,
      minutesError,
      hasError: Boolean(decisionError || rationaleError || minutesError),
    };
  };

  const pendingCount = useMemo(() => {
    if (isCompleted) return 0;
    return queueIds.filter((cid) => !effectiveReviewedMap[cid]).length;
  }, [queueIds, effectiveReviewedMap, isCompleted]);

  const invalidPartners = useMemo(() => {
    if (isCompleted) return [];
    return queueIds.filter((cid) => getValidationIssues(draftDecisions[cid]).hasError);
  }, [queueIds, draftDecisions, isCompleted]);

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

  const criticPassedUnreviewedIds = useMemo(() => {
    if (isCompleted) return [];
    return queueIds.filter((cid) => {
      const cand = candidateMap[cid];
      const flagged = cand?.status === "killed_critic";
      const partnerDebates = activeDebates.filter((d) => d.partner_id === cid);
      const latestCritic = partnerDebates[partnerDebates.length - 1];
      const criticPassed = latestCritic ? latestCritic.passed : !flagged;
      return criticPassed && !effectiveReviewedMap[cid];
    });
  }, [queueIds, candidateMap, activeDebates, effectiveReviewedMap, isCompleted]);

  const handleBulkApproveCriticPassed = () => {
    if (isCompleted || criticPassedUnreviewedIds.length === 0) return;
    setDraftDecisions((prev) => {
      const next = { ...prev };
      for (const cid of criticPassedUnreviewedIds) {
        if (next[cid]) next[cid] = { ...next[cid], decision: "approve" };
      }
      return next;
    });
  };

  const markReviewed = (cid: string) => {
    if (isCompleted) return;
    setEffectiveReviewedMap((prev) => ({ ...prev, [cid]: true }));
  };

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

  const updateDecisionField = <K extends keyof HumanDecision>(
    cid: string,
    field: K,
    value: HumanDecision[K]
  ) => {
    if (isCompleted) return;
    setDraftDecisions((prev) => ({
      ...prev,
      [cid]: { ...prev[cid], [field]: value },
    }));
  };

  if (queueIds.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-[#111214]">
        <p className="font-display text-[20px] font-bold text-[#F5F3EE]">No Proposals Awaiting Approval</p>
        <p className="text-xs text-[#9D9A92] max-w-sm mt-1.5 leading-relaxed">
          Run a partner audit in Discovery to pause at the human Decision Gate with verified partner briefs and drafts.
        </p>
      </div>
    );
  }

  const activeCand = activePartnerId ? candidateMap[activePartnerId] : undefined;
  const activeProp = activePartnerId ? proposals[activePartnerId] : undefined;
  const activeBrief: DecisionBrief | undefined = activePartnerId ? briefs[activePartnerId] : undefined;
  const activeDec = activePartnerId ? getDecisionForPartner(activePartnerId) : undefined;
  const activeFlagged = activeCand?.status === "killed_critic";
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
  const activeValidation = getValidationIssues(activeDec);
  const rationaleNeedsAttention = Boolean(
    activeValidation.rationaleError &&
      (commitAttempted || (activeDec?.rationale || "").trim().length > 0)
  );
  const minutesNeedAttention = Boolean(activeValidation.minutesError && commitAttempted);

  const effectiveReach = activeCand
    ? reachOverrides && Object.prototype.hasOwnProperty.call(reachOverrides, activeCand.id)
      ? reachOverrides[activeCand.id]
      : activeCand.estimated_reach
    : null;

  const canCommit = !isCompleted && !resuming && !overBudget && pendingCount === 0 && invalidPartners.length === 0;
  const budgetPct = Math.min(100, Math.round((effectiveUsedMinutes / Math.max(1, budgetMins)) * 100));

  const handlePrimaryGateAction = () => {
    if (isCompleted || resuming || overBudget) return;
    if (pendingCount > 0) {
      const nextPending = queueIds.find((cid) => !effectiveReviewedMap[cid]);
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
  }> = [
    { value: "approve", label: "Approve", ariaLabel: "Approve this partnership" },
    ...(activeFlagged || activeDec?.decision === "override_approve"
      ? [
          {
            value: "override_approve" as const,
            label: "Override AI",
            ariaLabel: "Approve this partnership despite the AI critic flag",
          },
        ]
      : []),
    { value: "reject", label: "Reject", ariaLabel: "Reject this partnership" },
  ];

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
      {/* LEFT COLUMN (35%): Queue + Pinned Weekly Cap & Commit Footer */}
      <section ref={queueSectionRef} className="paper-pane lg:col-span-4 border-b lg:border-b-0 lg:border-r border-white/[0.08] flex flex-col min-h-0 lg:h-full">
        <div className="px-5 py-4 border-b border-white/[0.08] bg-[#121315]/90 flex items-center justify-between gap-2 shrink-0 flex-wrap">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-[20px] font-bold tracking-tight text-[#F5F3EE]">
              Approvals ({queueIds.length})
            </h2>
            {isCompleted && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#2FBF71]/14 border border-[#2FBF71]/35 text-[10.5px] font-medium text-[#3ECF8E]">
                <Lock className="w-3 h-3" /> Committed
              </span>
            )}
          </div>
          {!isCompleted && criticPassedUnreviewedIds.length > 0 && (
            <button
              type="button"
              onClick={handleBulkApproveCriticPassed}
              aria-label={`Pre-fill approve drafts for ${criticPassedUnreviewedIds.length} partners that passed the critic — each brief still needs your review`}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#DE4209]/25 bg-[#DE4209]/[0.05] text-[11px] font-semibold text-[#FF7A45] hover:bg-[#DE4209]/[0.1] transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Pre-fill drafts ({criticPassedUnreviewedIds.length})
            </button>
          )}
        </div>

        {!isCompleted && (
          <p className="px-4 py-2 border-b border-white/[0.08] bg-white/[0.02] font-mono text-[10.5px] tnum text-[#9D9A92] shrink-0">
            {queueIds.length - pendingCount}/{queueIds.length} reviewed
            {invalidPartners.length > 0 ? (
              <span className="text-[#F7C873]"> · {invalidPartners.length} awaiting verdict</span>
            ) : null}
            {overBudget ? (
              <span className="text-[#FF8A75]"> · {effectiveUsedMinutes - budgetMins}m over cap</span>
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
            const flagged = cand?.status === "killed_critic";
            const partnerDebates = activeDebates.filter((d) => d.partner_id === cid);
            const latestDebate = partnerDebates[partnerDebates.length - 1];
            const criticIssueCount = latestDebate ? (latestDebate.critic_issues?.length || 0) : 0;
            const isReviewed = isCompleted || Boolean(effectiveReviewedMap[cid]);
            const v = getValidationIssues(dec);

            return (
              <SpotlightCard
                key={cid}
                style={{ animationDelay: `${idx * 55}ms` }}
                className={`rise-in lift-card ${
                  isActive ? "!border-[#DE4209]/40 !bg-[#17181B] shadow-[inset_2px_0_0_#DE4209]" : "hover:!border-white/[0.18]"
                }`}
              >
                <button
                  type="button"
                  aria-current={isActive || undefined}
                  aria-label={`${cand?.name || cid}, ${flagged ? "flagged by critic" : "passed critic"}, ${isReviewed ? "reviewed" : "not reviewed yet"}`}
                  onClick={() => selectPartner(cid)}
                  className="w-full text-left p-3.5 cursor-pointer space-y-1.5 outline-none"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-[#F5F3EE] truncate">
                      #{idx + 1} {cand?.name || cid}
                    </span>
                    <span
                      className={`font-mono text-[10px] px-1.5 py-0.5 rounded-md border shrink-0 ${
                        flagged
                          ? "bg-[#FF5A45]/15 border-[#FF5A45]/35 text-[#FF8A75]"
                          : criticIssueCount > 0
                          ? "bg-[#EFB44F]/12 border-[#EFB44F]/35 text-[#F7C873]"
                          : "bg-[#2FBF71]/15 border-[#2FBF71]/35 text-[#3ECF8E]"
                      }`}
                    >
                      {flagged ? "FLAGGED" : criticIssueCount > 0 ? `${criticIssueCount} CRITIC FLAG${criticIssueCount === 1 ? "" : "S"}` : "PASS"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#9D9A92]">
                    <span>
                      {dec.decision === "reject"
                        ? "Reject · 0m"
                        : dec.decision === "override_approve"
                        ? `Override · ${dec.allocated_minutes}m`
                        : dec.decision === "approve"
                        ? `Approve · ${dec.allocated_minutes}m`
                        : "No verdict yet"}
                    </span>
                    <span className={isReviewed ? "text-[#34C98A]" : "text-[#FF7A45] font-semibold"}>
                      {isCompleted ? "Committed" : isReviewed ? "Reviewed" : "Not reviewed yet"}
                    </span>
                  </div>

                  {!isCompleted && v.hasError && (
                    <div
                      className={`text-[10.5px] ${
                        v.decisionError && !v.rationaleError && !v.minutesError
                          ? "text-[#F7C873]"
                          : "text-[#FF8A75]"
                      }`}
                    >
                      {v.decisionError || v.rationaleError || v.minutesError}
                    </div>
                  )}
                </button>
              </SpotlightCard>
            );
          })}
        </div>

        {/* Pinned Weekly Budget + Commit Footer */}
        <div className="p-4 border-t border-white/[0.08] bg-[#121315]/95 space-y-3 shrink-0">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#A8A59C]">Weekly Focus Cap</span>
            <span className={`font-mono font-semibold tnum ${overBudget ? "text-[#FF8A75]" : "text-[#F5F3EE]"}`}>
              {effectiveUsedMinutes} / {budgetMins}m ({approvedCount} approved)
            </span>
          </div>

          <div
            className="w-full h-2 rounded-full bg-white/[0.05] overflow-hidden"
            role="progressbar"
            aria-label={`Weekly focus time: ${effectiveUsedMinutes} of ${budgetMins} minutes allocated`}
            aria-valuemin={0}
            aria-valuemax={budgetMins}
            aria-valuenow={Math.min(effectiveUsedMinutes, budgetMins)}
            aria-valuetext={`${effectiveUsedMinutes} of ${budgetMins} minutes${overBudget ? ", over cap" : ""}`}
          >
            <motion.div
              className={`h-full rounded-full ${overBudget ? "bg-[#FF5A45]" : "bg-[#DE4209]"}`}
              initial={false}
              animate={{ width: `${budgetPct}%` }}
              transition={{ type: "spring", stiffness: 280, damping: 28 }}
            />
          </div>

          {checkpointError && (
            <div className="p-2.5 rounded-lg bg-[#FF5A45]/12 border border-[#FF5A45]/35 text-[11px] text-[#FF8A75] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#FF5A45]" /> {checkpointError}
            </div>
          )}

          {!isCompleted ? (
            <button
              type="button"
              onClick={handlePrimaryGateAction}
              disabled={resuming || overBudget}
              className="btn-primary w-full h-9 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-100 disabled:bg-[#26272A] disabled:border-[#333437] disabled:text-[#8A877F] disabled:shadow-none disabled:cursor-not-allowed"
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
          <div key={activePartnerId} className="max-w-5xl flex flex-col gap-5 dossier-in">
            <button
              type="button"
              onClick={backToQueue}
              className="lg:hidden self-start inline-flex items-center gap-1 text-[11px] font-semibold text-[#FF7A45] cursor-pointer"
            >
              ← Back to queue
            </button>
            <div className="order-1 flex items-start justify-between gap-3 flex-wrap pb-5 masthead-glow">
              <div>
                <h2 className="font-display text-[26px] leading-[1.08] font-bold tracking-tight text-[#F5F3EE]">
                  {activeCand?.name || activePartnerId}
                </h2>
                <div className="text-xs font-mono text-[#9D9A92] mt-1 tnum">
                  {activeCand?.channel_type || "channel"} · {activeCand?.competitor_overlap?.length || 0} overlap ·{" "}
                  {activeCand?.days_inactive ?? "?"}d ago · Reach:{" "}
                  <span className="text-[#D8D5CF]">
                    {effectiveReach && effectiveReach > 0 ? effectiveReach.toLocaleString() : "unknown"}
                  </span>
                </div>
                {!isCompleted && (
                  <p className="text-xs text-[#9D9A92] mt-1.5 max-w-xl leading-relaxed">
                    Your call — approve, reject, or override the critic. Partner kits are generated only after every decision is committed.
                  </p>
                )}
              </div>

              {!isCompleted && !effectiveReviewedMap[activePartnerId] && (
                <button
                  type="button"
                  onClick={() => markReviewed(activePartnerId)}
                  className="btn-secondary h-8.5 px-3 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 !border-[#DE4209]/40 text-[#FF8A5C]"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#DE4209]" /> Mark as Reviewed
                </button>
              )}
            </div>

            {activeFlagged && activeCand?.kill_reason && (
              <div className="order-2 p-3.5 rounded-xl bg-[#FF5A45]/10 border border-[#FF5A45]/30 text-xs text-[#FF8A75] flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 text-[#FF5A45]" />
                <span>{activeCand.kill_reason}</span>
              </div>
            )}

            {/* Decision Brief Triptych */}
            {activeBrief && (
              <div className="order-4 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8F8C85]">
                    Decision Brief
                  </span>
                  <span className="font-mono text-[10px] text-[#8F8C85]">Strategist / Critic</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs items-start">
                <SpotlightCard
                  spotColor="rgba(62, 207, 142, 0.16)"
                  className="p-3.5 !border-[#2FBF71]/30 !bg-[#2FBF71]/[0.07]"
                >
                  <div className="font-display text-[14px] font-bold text-[#3ECF8E] mb-1.5">
                    Case For ({(activeBrief.case_for || []).length})
                  </div>
                  <ul className="space-y-1.5 text-[#D8D5CF] break-words leading-relaxed">
                    {(activeBrief.case_for || []).slice(0, 3).map((item, i) => (
                      <li key={i}>• {displayBriefText(item)}</li>
                    ))}
                  </ul>
                </SpotlightCard>

                <SpotlightCard
                  spotColor="rgba(255, 90, 69, 0.16)"
                  className="p-3.5 !border-[#FF5A45]/30 !bg-[#FF5A45]/[0.07]"
                >
                  <div className="font-display text-[14px] font-bold text-[#FF8A75] mb-1.5">
                    Risks ({(activeBrief.case_against || []).length})
                  </div>
                  <div className="max-h-[320px] overflow-y-auto pr-1">
                    <ul className="space-y-1.5 text-[#FF7A63] break-words leading-relaxed">
                      {(activeBrief.case_against || []).length > 0 ? (
                        activeBrief.case_against.map((item, i) => <li key={i}>• {item}</li>)
                      ) : (
                        <li>• No Critic blockers raised.</li>
                      )}
                    </ul>
                  </div>
                </SpotlightCard>

                <SpotlightCard
                  spotColor="rgba(240, 178, 74, 0.16)"
                  className="p-3.5 !border-[#EFB44F]/30 !bg-[#EFB44F]/[0.06]"
                >
                  <div className="font-display text-[14px] font-bold text-[#F7C873] mb-1.5">
                    Gaps ({(activeBrief.unverified_claims || []).length})
                  </div>
                  <ul className="space-y-1.5 text-[#F7C873] break-words leading-relaxed">
                    {(activeBrief.unverified_claims || []).length > 0 ? (
                      activeBrief.unverified_claims.map((item, i) => <li key={i}>• {item}</li>)
                    ) : (
                      <li>• Claims verified from live HTTP feed.</li>
                    )}
                  </ul>
                </SpotlightCard>
                </div>
              </div>
            )}

            {/* Scoped Critic Debates Accordion */}
            <div className="order-6 rounded-xl border border-white/[0.10] bg-white/[0.03] overflow-hidden">
              <button
                type="button"
                aria-expanded={debateOpen}
                aria-controls="critic-debate-panel"
                onClick={() => setDebateOpen((v) => !v)}
                className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-medium text-[#D8D5CF] cursor-pointer hover:bg-white/[0.02] transition-colors"
              >
                <span>Strategist / Critic Audit ({scopedDebates.length})</span>
                <motion.span
                  animate={{ rotate: debateOpen ? 180 : 0 }}
                  transition={{ duration: 0.2 }}
                  className="inline-flex"
                >
                  <ChevronDown className="w-4 h-4 text-[#DE4209]" />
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
                    <div className="px-4 pb-3.5 space-y-2 border-t border-white/[0.08] pt-2.5 text-xs">
                      {scopedDebates.length === 0 ? (
                        <div className="text-[#8F8C85]">No Critic revision loops required.</div>
                      ) : (
                        scopedDebates.map((d, i) => (
                          <div key={i} className="p-3 rounded-lg bg-[#121315] border border-white/[0.08] space-y-1">
                            <div className="flex justify-between font-mono text-[11px]">
                              <span className="text-[#D8D5CF]">
                                Round {d.iteration} ({d.strategist_model})
                              </span>
                              <span className={d.passed ? "text-[#34C98A] font-semibold" : "text-[#FF7A45]"}>
                                {d.passed ? "PASS" : "REVISED"}
                              </span>
                            </div>
                            {d.revision_instructions && (
                              <div className="text-[#9D9A92]">{d.revision_instructions}</div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Editable Verdict & Outreach Controls */}
            <div className="order-3 grid grid-cols-1 md:grid-cols-5 gap-3 text-xs lg:sticky lg:top-0 z-10 paper-shell py-2.5 px-3 rounded-xl border border-white/[0.08]">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-[#A8A59C] mb-1">Verdict</label>
                <div
                  role="group"
                  aria-label="Verdict"
                  className="flex rounded-lg border border-white/[0.12] bg-[#17181B] p-0.5 gap-0.5"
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
                          : "text-[#9D9A92] hover:text-[#F5F3EE]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {activeValidation.decisionError && (
                  <p className="mt-1 text-[10.5px] text-[#F7C873]">{activeValidation.decisionError}</p>
                )}
              </div>

              <div>
                <label htmlFor="gate-deal-format" className="block text-[11px] font-medium text-[#A8A59C] mb-1">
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
                <label htmlFor="gate-offer-terms" className="block text-[11px] font-medium text-[#A8A59C] mb-1">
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
                <label htmlFor="gate-focus-mins" className="block text-[11px] font-medium text-[#A8A59C] mb-1">
                  Focus Minutes
                </label>
                <input
                  id="gate-focus-mins"
                  type="number"
                  disabled={isCompleted}
                  min={5}
                  max={180}
                  aria-invalid={minutesNeedAttention}
                  value={activeDec.allocated_minutes}
                  onChange={(e) =>
                    updateDecisionField(activePartnerId, "allocated_minutes", Number(e.target.value))
                  }
                  className={`input-clean w-full h-9 px-2.5 text-xs font-mono outline-none ${
                    minutesNeedAttention ? "!border-[#FF5A45]" : ""
                  }`}
                />
                {minutesNeedAttention && (
                  <p className="mt-1 text-[10.5px] text-[#FF8A75]">{activeValidation.minutesError}</p>
                )}
              </div>
            </div>

            <div className="order-5 space-y-3.5 text-xs">
              <div>
                <label htmlFor="gate-offer-summary" className="block text-[11px] font-medium text-[#A8A59C] mb-1">
                  Offer Summary
                </label>
                <input
                  id="gate-offer-summary"
                  disabled={isCompleted}
                  value={activeDec.offer_value}
                  onChange={(e) => updateDecisionField(activePartnerId, "offer_value", e.target.value)}
                  className="input-clean w-full h-9 px-3 text-xs outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1 text-[11px] text-[#A8A59C]">
                  <label htmlFor="gate-outreach-email">
                    Outreach Email ({activeWordCount}/{runParams.max_pitch_words} words
                    {activeProp?.cited_episode_title ? ` · cites "${activeProp.cited_episode_title.slice(0, 42)}"` : ""})
                  </label>
                  {!isCompleted && activeProp && (
                    <button
                      type="button"
                      onClick={() => updateDecisionField(activePartnerId, "edited_pitch", activeProp.pitch_body)}
                      className="inline-flex items-center gap-1 text-[#FF7A45] hover:underline cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset
                    </button>
                  )}
                </div>
                <textarea
                  id="gate-outreach-email"
                  rows={4}
                  disabled={isCompleted}
                  value={activeDec.edited_pitch}
                  onChange={(e) => updateDecisionField(activePartnerId, "edited_pitch", e.target.value)}
                  className="input-clean w-full px-3 py-2.5 text-[12.5px] leading-relaxed outline-none"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="gate-pred-outcome" className="block text-[11px] font-medium text-[#A8A59C] mb-1">
                    Predicted Outcome
                  </label>
                  <select
                    id="gate-pred-outcome"
                    disabled={isCompleted}
                    value={activeDec.predicted_outcome}
                    onChange={(e) =>
                      updateDecisionField(
                        activePartnerId,
                        "predicted_outcome",
                        e.target.value as HumanDecision["predicted_outcome"]
                      )
                    }
                    className="input-clean w-full h-9 px-2 text-xs outline-none"
                  >
                    <option value="replied">Expect Reply</option>
                    <option value="published">Expect Publish</option>
                    <option value="no_reply">Low Reply Odds</option>
                    <option value="declined">Likely Declined</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="gate-pred-signups" className="block text-[11px] font-medium text-[#A8A59C] mb-1">
                    Expected Signups
                  </label>
                  <input
                    id="gate-pred-signups"
                    type="number"
                    disabled={isCompleted}
                    min={0}
                    max={10000}
                    value={activeDec.predicted_signups}
                    onChange={(e) =>
                      updateDecisionField(activePartnerId, "predicted_signups", Number(e.target.value))
                    }
                    className="input-clean w-full h-9 px-2.5 text-xs font-mono outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="gate-rationale" className="block text-[11px] font-medium text-[#A8A59C] mb-1">
                    Rationale
                  </label>
                  <input
                    id="gate-rationale"
                    disabled={isCompleted}
                    aria-invalid={rationaleNeedsAttention}
                    value={activeDec.rationale}
                    onChange={(e) => updateDecisionField(activePartnerId, "rationale", e.target.value)}
                    placeholder="Why approve, override, or reject..."
                    className={`input-clean w-full h-9 px-2.5 text-xs outline-none ${
                      rationaleNeedsAttention ? "!border-[#FF5A45]" : ""
                    }`}
                  />
                  {rationaleNeedsAttention && (
                    <p className="mt-1 text-[10.5px] text-[#FF8A75]">{activeValidation.rationaleError}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
