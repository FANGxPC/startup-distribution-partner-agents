import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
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
    if (!dec) return { rationaleError: "Missing record", minutesError: "", hasError: true };
    const rationale = (dec.rationale || "").trim();
    const mins = Number(dec.allocated_minutes);
    const rationaleError = rationale.length < 3 ? "Rationale must be at least 3 chars." : "";
    const minutesError = !Number.isFinite(mins) || mins < 5 || mins > 180 ? "5 to 180 mins." : "";
    return { rationaleError, minutesError, hasError: Boolean(rationaleError || minutesError) };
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
    setEffectiveReviewedMap((prev) => {
      const next = { ...prev };
      for (const cid of criticPassedUnreviewedIds) next[cid] = true;
      return next;
    });
  };

  const markReviewed = (cid: string) => {
    if (isCompleted) return;
    setEffectiveReviewedMap((prev) => ({ ...prev, [cid]: true }));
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
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-white">
        <p className="text-sm font-semibold text-[#161816]">No Proposals Awaiting Approval</p>
        <p className="text-xs text-[#5E625D] max-w-sm mt-1.5 leading-relaxed">
          Run an audit in Discovery to pause at the approval checkpoint with partner decision briefs and drafts.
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
  const activeValidation = getValidationIssues(activeDec);

  const effectiveReach = activeCand
    ? reachOverrides && Object.prototype.hasOwnProperty.call(reachOverrides, activeCand.id)
      ? reachOverrides[activeCand.id]
      : activeCand.estimated_reach
    : null;

  const canCommit = !isCompleted && !resuming && !overBudget && pendingCount === 0 && invalidPartners.length === 0;

  const decisionOptions: Array<{ value: HumanDecision["decision"]; label: string }> = [
    { value: "approve", label: "Approve" },
    ...(activeFlagged || activeDec?.decision === "override_approve"
      ? [{ value: "override_approve" as const, label: "Override AI" }]
      : []),
    { value: "reject", label: "Reject" },
  ];

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
      {/* LEFT COLUMN (35%): Queue + Pinned Weekly Cap & Commit Footer */}
      <section className="lg:col-span-4 bg-[#FAF9F7] border-b lg:border-b-0 lg:border-r border-[#E6E4DF] flex flex-col min-h-0 lg:h-full">
        <div className="px-4 py-3 bg-white border-b border-[#E6E4DF] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <h2 className="text-[14px] font-bold text-[#161816]">Approvals ({queueIds.length})</h2>
            {isCompleted && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#ECFDF5] border border-[#A7F3D0] text-[10.5px] font-medium text-[#065F46]">
                <Lock className="w-3 h-3" /> Committed
              </span>
            )}
          </div>
          {!isCompleted && criticPassedUnreviewedIds.length > 0 && (
            <button
              type="button"
              onClick={handleBulkApproveCriticPassed}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#14453D] hover:underline cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Bulk-Approve ({criticPassedUnreviewedIds.length})
            </button>
          )}
        </div>

        {/* Queue Cards */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
          {queueIds.map((cid, idx) => {
            const cand = candidateMap[cid];
            const dec = getDecisionForPartner(cid);
            if (!dec) return null;
            const isActive = cid === activePartnerId;
            const flagged = cand?.status === "killed_critic";
            const isReviewed = isCompleted || Boolean(effectiveReviewedMap[cid]);
            const v = getValidationIssues(dec);

            return (
              <button
                key={cid}
                type="button"
                onClick={() => setActivePartnerId(cid)}
                className={`w-full text-left p-3 rounded-lg border cursor-pointer space-y-1.5 transition-colors ${
                  isActive
                    ? "bg-white border-[#14453D] ring-1 ring-[#14453D]"
                    : "bg-white border-[#E6E4DF] hover:border-[#D5D2CB]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[#161816] truncate">
                    #{idx + 1} {cand?.name || cid}
                  </span>
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded border shrink-0 ${
                      flagged
                        ? "bg-[#FFF1F2] border-[#FECDD3] text-[#9F1239]"
                        : "bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]"
                    }`}
                  >
                    {flagged ? "FLAGGED" : "PASS"}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#5E625D]">
                  <span>
                    {dec.decision === "reject" ? "Reject · 0m" : `${dec.decision === "override_approve" ? "Override" : "Approve"} · ${dec.allocated_minutes}m`}
                  </span>
                  <span className={isReviewed ? "text-[#065F46]" : "text-[#92400E] font-semibold"}>
                    {isCompleted ? "Committed" : isReviewed ? "Reviewed" : "Pending Sign-Off"}
                  </span>
                </div>

                {!isCompleted && v.hasError && (
                  <div className="text-[10.5px] text-[#9F1239]">Validation required</div>
                )}
              </button>
            );
          })}
        </div>

        {/* Pinned Weekly Budget + Commit Footer */}
        <div className="p-4 bg-white border-t border-[#E6E4DF] space-y-2.5 shrink-0">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#5E625D]">Weekly Focus Cap</span>
            <span className={`font-mono font-semibold tnum ${overBudget ? "text-[#9F1239]" : "text-[#161816]"}`}>
              {effectiveUsedMinutes} / {budgetMins}m ({approvedCount} approved)
            </span>
          </div>

          <div className="w-full h-1.5 rounded-full bg-[#F3F2EE] overflow-hidden">
            <div
              className={`h-full ${overBudget ? "bg-[#B91C3C]" : "bg-[#14453D]"}`}
              style={{ width: `${Math.min(100, Math.round((effectiveUsedMinutes / Math.max(1, budgetMins)) * 100))}%` }}
            />
          </div>

          {checkpointError && (
            <div className="p-2 rounded bg-[#FFF1F2] border border-[#FECDD3] text-[11px] text-[#9F1239] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {checkpointError}
            </div>
          )}

          {!isCompleted ? (
            <button
              type="button"
              onClick={onResumeGraph}
              disabled={!canCommit}
              className="btn-primary w-full h-9 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {resuming && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {resuming
                ? "Committing Decisions..."
                : pendingCount > 0
                ? `Review Remaining (${pendingCount} Pending)`
                : overBudget
                ? `Reduce Time Below ${budgetMins}m`
                : "Commit Decisions & Generate Kits"}
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoToKits}
              className="btn-primary w-full h-9 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              Open Outreach Kits <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </section>

      {/* RIGHT COLUMN (65%): Active Partner Brief & Form */}
      <section className="lg:col-span-8 bg-white flex flex-col min-h-0 lg:h-full lg:overflow-y-auto p-5 sm:p-6">
        {activePartnerId && activeDec && (
          <div className="max-w-3xl space-y-5">
            <div className="flex items-start justify-between gap-3 flex-wrap pb-4 border-b border-[#E6E4DF]">
              <div>
                <h1 className="text-lg font-bold tracking-tight text-[#161816]">
                  {activeCand?.name || activePartnerId}
                </h1>
                <div className="text-xs font-mono text-[#5E625D] mt-0.5">
                  {activeCand?.channel_type || "channel"} · {activeCand?.competitor_overlap?.length || 0} overlap ·{" "}
                  {activeCand?.days_inactive ?? "?"}d ago · Reach:{" "}
                  {effectiveReach && effectiveReach > 0 ? effectiveReach.toLocaleString() : "unknown"}
                </div>
              </div>

              {!isCompleted && !effectiveReviewedMap[activePartnerId] && (
                <button
                  type="button"
                  onClick={() => markReviewed(activePartnerId)}
                  className="btn-primary h-8 px-3 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Confirm Sign-Off
                </button>
              )}
            </div>

            {activeFlagged && activeCand?.kill_reason && (
              <div className="p-3 rounded-md bg-[#FFF1F2] border border-[#FECDD3] text-xs text-[#9F1239] flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{activeCand.kill_reason}</span>
              </div>
            )}

            {/* Decision Brief */}
            {activeBrief && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-md bg-[#ECFDF5]/60 border border-[#A7F3D0]">
                  <div className="font-semibold text-[#065F46] mb-1">Case For</div>
                  <ul className="space-y-1 text-[#161816]">
                    {(activeBrief.case_for || []).slice(0, 3).map((item, i) => (
                      <li key={i}>• {item}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3 rounded-md bg-[#FFF1F2]/60 border border-[#FECDD3]">
                  <div className="font-semibold text-[#9F1239] mb-1">Risks</div>
                  <ul className="space-y-1 text-[#9F1239]">
                    {(activeBrief.case_against || []).length > 0 ? (
                      activeBrief.case_against.map((item, i) => <li key={i}>• {item}</li>)
                    ) : (
                      <li>• No Critic blockers raised.</li>
                    )}
                  </ul>
                </div>
                <div className="p-3 rounded-md bg-[#FFFBEB]/70 border border-[#FDE68A]">
                  <div className="font-semibold text-[#92400E] mb-1">Gaps</div>
                  <ul className="space-y-1 text-[#92400E]">
                    {(activeBrief.unverified_claims || []).length > 0 ? (
                      activeBrief.unverified_claims.map((item, i) => <li key={i}>• {item}</li>)
                    ) : (
                      <li>• Claims verified from live HTTP feed.</li>
                    )}
                  </ul>
                </div>
              </div>
            )}

            {/* Scoped Critic Debates Accordion */}
            <div className="rounded-md border border-[#E6E4DF] bg-[#FAF9F7] overflow-hidden">
              <button
                type="button"
                onClick={() => setDebateOpen((v) => !v)}
                className="w-full px-3.5 py-2 flex items-center justify-between text-xs font-medium text-[#161816] cursor-pointer"
              >
                <span>Strategist / Critic Audit ({scopedDebates.length})</span>
                {debateOpen ? <ChevronUp className="w-4 h-4 text-[#5E625D]" /> : <ChevronDown className="w-4 h-4 text-[#5E625D]" />}
              </button>
              {debateOpen && (
                <div className="px-3.5 pb-3 space-y-2 border-t border-[#E6E4DF] pt-2 text-xs">
                  {scopedDebates.length === 0 ? (
                    <div className="text-[#8A8E88]">No Critic revision loops required.</div>
                  ) : (
                    scopedDebates.map((d, i) => (
                      <div key={i} className="p-2.5 rounded bg-white border border-[#E6E4DF] space-y-1">
                        <div className="flex justify-between font-mono text-[11px]">
                          <span>Round {d.iteration} ({d.strategist_model})</span>
                          <span className={d.passed ? "text-[#065F46] font-semibold" : "text-[#92400E]"}>
                            {d.passed ? "PASS" : "REVISED"}
                          </span>
                        </div>
                        {d.revision_instructions && <div className="text-[#5E625D]">{d.revision_instructions}</div>}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Editable Verdict & Outreach Controls */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 text-xs">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-[#5E625D] mb-1">Verdict</label>
                <div className="flex rounded-md border border-[#D5D2CB] bg-[#FAF9F7] p-0.5 gap-0.5">
                  {decisionOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={isCompleted}
                      onClick={() => updateDecisionField(activePartnerId, "decision", opt.value)}
                      className={`flex-1 py-1.5 rounded text-[11px] font-semibold cursor-pointer ${
                        activeDec.decision === opt.value
                          ? opt.value === "reject"
                            ? "bg-[#B91C3C] text-white"
                            : opt.value === "override_approve"
                            ? "bg-[#B45309] text-white"
                            : "bg-[#14453D] text-white"
                          : "text-[#5E625D]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#5E625D] mb-1">Format</label>
                <select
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
                <label className="block text-[11px] font-medium text-[#5E625D] mb-1">Terms</label>
                <select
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
                <label className="block text-[11px] font-medium text-[#5E625D] mb-1">Focus Mins</label>
                <input
                  type="number"
                  disabled={isCompleted}
                  min={5}
                  max={180}
                  value={activeDec.allocated_minutes}
                  onChange={(e) =>
                    updateDecisionField(activePartnerId, "allocated_minutes", Number(e.target.value))
                  }
                  className={`input-clean w-full h-9 px-2.5 text-xs font-mono outline-none ${
                    activeValidation.minutesError ? "border-[#B91C3C]" : ""
                  }`}
                />
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-medium text-[#5E625D] mb-1">Offer Summary</label>
                <input
                  disabled={isCompleted}
                  value={activeDec.offer_value}
                  onChange={(e) => updateDecisionField(activePartnerId, "offer_value", e.target.value)}
                  className="input-clean w-full h-9 px-3 text-xs outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1 text-[11px] text-[#5E625D]">
                  <span>
                    Outreach Email ({activeWordCount}/{runParams.max_pitch_words} words
                    {activeProp?.cited_episode_title ? ` · cites "${activeProp.cited_episode_title.slice(0, 42)}"` : ""})
                  </span>
                  {!isCompleted && activeProp && (
                    <button
                      type="button"
                      onClick={() => updateDecisionField(activePartnerId, "edited_pitch", activeProp.pitch_body)}
                      className="inline-flex items-center gap-1 hover:text-[#161816] cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset
                    </button>
                  )}
                </div>
                <textarea
                  rows={4}
                  disabled={isCompleted}
                  value={activeDec.edited_pitch}
                  onChange={(e) => updateDecisionField(activePartnerId, "edited_pitch", e.target.value)}
                  className="input-clean w-full px-3 py-2 text-[12.5px] leading-relaxed outline-none"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-[#5E625D] mb-1">Prediction</label>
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
                    className="input-clean w-full h-9 px-2 text-xs outline-none"
                  >
                    <option value="replied">Expect Reply</option>
                    <option value="published">Expect Publish</option>
                    <option value="no_reply">Low Reply Odds</option>
                    <option value="declined">Likely Declined</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#5E625D] mb-1">Expected Signups</label>
                  <input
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
                  <label className="block text-[11px] font-medium text-[#5E625D] mb-1">Rationale</label>
                  <input
                    disabled={isCompleted}
                    value={activeDec.rationale}
                    onChange={(e) => updateDecisionField(activePartnerId, "rationale", e.target.value)}
                    className={`input-clean w-full h-9 px-2.5 text-xs outline-none ${
                      activeValidation.rationaleError ? "border-[#B91C3C]" : ""
                    }`}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
