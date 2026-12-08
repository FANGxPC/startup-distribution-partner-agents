import React from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Flame,
  Loader2,
  RotateCcw,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import type {
  CritiqueHistoryItem,
  HumanDecision,
  PartnerCandidate,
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
}) => {
  const proposals = runData?.state?.proposals || {};
  const overBudget = totalAllocatedMins > budgetMins;
  const approvedCount = Object.values(draftDecisions).filter((d) => d.decision !== "reject").length;

  return (
    <section className="editorial-card rounded-2xl p-6 space-y-5 animate-enter">
      <div className="flex items-center justify-between gap-3 flex-wrap pb-4 border-b border-[#EAE2D4]">
        <div>
          <h3 className="font-display text-xl font-bold text-[#0C2422]">Human Judgment Checkpoint</h3>
          <p className="text-xs text-[#455956] mt-0.5">
            Inspect Strategist vs. Critic findings, review Case For / Against / Unverified briefs, lock your prediction, and sign off.
          </p>
        </div>
        {runData?.state?.margin_limits && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-3 py-1.5 rounded-xl bg-[#FCF6E8] border border-[#EAD29C] text-xs text-[#78490A] font-mono font-bold">
              CPA ≤ €{runData.state.margin_limits.max_safe_cpa_eur} · Rev ≤ {runData.state.margin_limits.max_safe_rev_share_pct}%
            </span>
            <span
              className={`px-3 py-1.5 rounded-xl border text-xs font-mono font-bold ${
                overBudget
                  ? "bg-[#FDF1F3] border-[#F5C2CC] text-[#881337]"
                  : "bg-[#EEF8F2] border-[#B8DFC9] text-[#0D4A31]"
              }`}
            >
              Focus {totalAllocatedMins}/{budgetMins}m · {approvedCount} Selected
            </span>
          </div>
        )}
      </div>

      {Object.keys(draftDecisions).length > 0 && (
        <div className="w-full h-2 rounded-full bg-[#F2EDE3] border border-[#E5DDD0] overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${overBudget ? "bg-[#B91C3C]" : "bg-[#157A52]"}`}
            style={{ width: `${Math.min(100, Math.round((totalAllocatedMins / Math.max(1, budgetMins)) * 100))}%` }}
          />
        </div>
      )}

      {activeDebates.length > 0 && (
        <div className="space-y-2.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#455956] flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-[#D9482B]" />
            Strategist ↔ Critic Firewall Audit ({activeDebates.length})
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeDebates.map((d, idx) => {
              const c = activeCandidates.find((x) => x.id === d.partner_id);
              const issues = [...(d.deterministic_violations || []), ...(d.critic_issues || [])];
              return (
                <div key={idx} className="p-3.5 rounded-xl bg-[#F8F5EE] border border-[#E5DDD0] text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0C2422]">
                      Round {d.iteration} · {c?.name || d.partner_id}
                    </span>
                    <span
                      className={`text-[10.5px] font-bold px-2 py-0.5 rounded border ${
                        d.passed
                          ? "bg-[#EEF8F2] border-[#B8DFC9] text-[#0D4A31]"
                          : "bg-[#FCF6E8] border-[#EAD29C] text-[#78490A]"
                      }`}
                    >
                      {d.passed ? "PASSED" : "FLAGGED"}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[#6B7C78]">
                    {d.strategist_model} ↔ {d.critic_model}
                  </div>
                  {issues.length > 0 && (
                    <div className="p-2 rounded-lg bg-[#FDF1F3] border border-[#F5C2CC] text-[#881337] text-[11px]">
                      <strong>Issues:</strong> {issues.join(" · ")}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {status === "completed" ? (
        <div className="p-4 rounded-xl bg-[#EEF8F2] border border-[#B8DFC9] text-xs text-[#0D4A31] flex items-center justify-between flex-wrap gap-3">
          <span className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-[#157A52]" /> Human decisions committed in SQLite checkpoint ledger.
          </span>
          <button
            onClick={onGoToKits}
            className="font-bold text-[#0D4A31] hover:underline flex items-center gap-1 cursor-pointer"
          >
            Open Outreach Kits <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : Object.keys(draftDecisions).length === 0 ? (
        <div className="h-[300px] rounded-xl border border-dashed border-[#D3C9B8] bg-[#F8F5EE] flex flex-col items-center justify-center text-center p-6">
          <div className="w-12 h-12 rounded-2xl bg-[#FCF6E8] border border-[#EAD29C] flex items-center justify-center mb-3">
            <UserCheck className="w-5 h-5 text-[#C47D18]" />
          </div>
          <p className="font-display text-lg font-bold text-[#0C2422]">No Active Proposals Awaiting Sign-Off</p>
          <p className="text-xs text-[#455956] max-w-sm mt-1.5 leading-relaxed">
            Run a verification scan in Discovery &amp; Graph to pause at the Human Judgment Gate with per-partner decision briefs.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(proposals).map(([cid, prop]) => {
            const cand = activeCandidates.find((c) => c.id === cid);
            const dec = draftDecisions[cid];
            if (!dec) return null;
            const flagged = cand?.status === "killed_critic";
            const wc = dec.edited_pitch.trim().split(/\s+/).filter(Boolean).length;
            const brief = runData?.state?.decision_briefs?.[cid];
            const options: Array<{ value: HumanDecision["decision"]; label: string }> = [
              { value: "approve", label: "Approve" },
              ...(flagged ? [{ value: "override_approve" as const, label: "Override AI" }] : []),
              { value: "reject", label: "Reject" },
            ];

            return (
              <div
                key={cid}
                className={`p-5 rounded-2xl bg-[#F8F5EE] border ${
                  flagged ? "border-[#F5C2CC]" : "border-[#DFD6C7]"
                } space-y-4`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h4 className="font-display text-lg font-bold text-[#0C2422]">
                      {cand?.name || cid}{" "}
                      <span className="text-[#455956] font-mono font-normal text-xs ml-1">
                        ({cand?.channel_type}) · {cand?.competitor_overlap?.length || 0} overlap ·{" "}
                        {cand?.days_inactive ?? "?"}d ago · Reach:{" "}
                        {cand?.estimated_reach ? cand.estimated_reach.toLocaleString() : "unknown"}
                      </span>
                    </h4>
                  </div>
                  <span
                    className={`text-[10.5px] font-bold px-2.5 py-1 rounded-md border ${
                      flagged
                        ? "bg-[#FDF1F3] border-[#F5C2CC] text-[#881337]"
                        : "bg-[#EEF8F2] border-[#B8DFC9] text-[#0D4A31]"
                    }`}
                  >
                    {flagged ? "CRITIC FLAGGED" : "PASS"}
                  </span>
                </div>

                {flagged && cand?.kill_reason && (
                  <div className="p-3 rounded-xl bg-[#FDF1F3] border border-[#F5C2CC] text-xs text-[#881337] flex items-center gap-2 font-medium">
                    <ShieldAlert className="w-4 h-4 shrink-0 text-[#B91C3C]" /> {cand.kill_reason}
                  </div>
                )}

                {brief && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-[#EEF8F2] border border-[#B8DFC9]">
                      <div className="font-bold uppercase text-[10.5px] tracking-wider text-[#0D4A31] mb-1.5">
                        Case For
                      </div>
                      <ul className="space-y-1 text-[#0D4A31]">
                        {(brief.case_for || []).map((item, idx) => (
                          <li key={idx}>• {item}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#FDF1F3] border border-[#F5C2CC]">
                      <div className="font-bold uppercase text-[10.5px] tracking-wider text-[#881337] mb-1.5">
                        Case Against
                      </div>
                      <ul className="space-y-1 text-[#881337]">
                        {(brief.case_against || []).length > 0 ? (
                          brief.case_against.map((item, idx) => <li key={idx}>• {item}</li>)
                        ) : (
                          <li>• No deterministic or Critic flags raised.</li>
                        )}
                      </ul>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#FCF6E8] border border-[#EAD29C]">
                      <div className="font-bold uppercase text-[10.5px] tracking-wider text-[#78490A] mb-1.5">
                        Unverified / Unknown
                      </div>
                      <ul className="space-y-1 text-[#78490A]">
                        {(brief.unverified_claims || []).length > 0 ? (
                          brief.unverified_claims.map((item, idx) => <li key={idx}>• {item}</li>)
                        ) : (
                          <li>• All surfaced claims verified from HTTP 200 sources.</li>
                        )}
                      </ul>
                    </div>
                  </div>
                )}

                {cand?.claims && cand.claims.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-white border border-[#E5DDD0] text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0C2422]">
                        Primary Evidence Quote ({cand.claims.filter((x) => x.verified).length} verified ·{" "}
                        {cand.stripped_claims_count ?? 0} stripped)
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                          cand.claims[0].verified
                            ? "bg-[#EEF8F2] border-[#B8DFC9] text-[#0D4A31]"
                            : "bg-[#FDF1F3] border-[#F5C2CC] text-[#881337]"
                        }`}
                      >
                        {cand.claims[0].verified ? "VERIFIED" : "UNVERIFIED"}
                      </span>
                    </div>
                    <div className="text-[#112220] font-medium">“{cand.claims[0].quote}”</div>
                    <div className="text-[11px] font-mono text-[#6B7C78] flex flex-wrap gap-3">
                      <span>pubDate: {cand.claims[0].published_at ? cand.claims[0].published_at.slice(0, 19) : "Unavailable"}</span>
                      <span>fetched: {cand.claims[0].fetched_at ? cand.claims[0].fetched_at.slice(0, 19) : "Unavailable"}</span>
                      {cand.claims[0].source_url && (
                        <a
                          href={cand.claims[0].source_url}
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

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">Decision</label>
                    <div className="flex rounded-lg border border-[#D7CEBF] bg-white p-0.5 gap-0.5">
                      {options.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            setDraftDecisions({
                              ...draftDecisions,
                              [cid]: { ...dec, decision: opt.value },
                            })
                          }
                          className={`flex-1 py-1.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                            dec.decision === opt.value
                              ? opt.value === "reject"
                                ? "bg-[#B91C3C] text-white"
                                : "bg-[#0C2422] text-white"
                              : "text-[#455956] hover:text-[#112220]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">
                      Offer Structure
                    </label>
                    <select
                      value={dec.offer_type}
                      onChange={(e) =>
                        setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, offer_type: e.target.value } })
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#D7CEBF] text-xs text-[#112220] outline-none"
                    >
                      <option>Zero-Cash Swap</option>
                      <option>Capped Rev-Share</option>
                      <option>Performance Bounty</option>
                      <option>Free Community Accounts</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">Terms</label>
                    <input
                      value={dec.offer_value}
                      onChange={(e) =>
                        setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, offer_value: e.target.value } })
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#D7CEBF] text-xs text-[#112220] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">Focus Mins</label>
                    <input
                      type="number"
                      min={5}
                      max={180}
                      value={dec.allocated_minutes}
                      onChange={(e) =>
                        setDraftDecisions({
                          ...draftDecisions,
                          [cid]: { ...dec, allocated_minutes: Number(e.target.value) },
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#D7CEBF] text-xs font-mono text-[#112220] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs text-[#455956] mb-1">
                    <span>
                      Outreach Email (
                      <strong className={wc > runParams.max_pitch_words ? "text-[#B91C3C]" : "text-[#0C2422]"}>
                        {wc}/{runParams.max_pitch_words} words
                      </strong>{" "}
                      · Cites <em>{prop.cited_episode_title.slice(0, 50)}</em>)
                    </span>
                    <button
                      onClick={() =>
                        setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, edited_pitch: prop.pitch_body } })
                      }
                      className="flex items-center gap-1 text-[#455956] hover:text-[#0C2422] font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={dec.edited_pitch}
                    onChange={(e) =>
                      setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, edited_pitch: e.target.value } })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-white border border-[#D7CEBF] text-xs text-[#112220] leading-relaxed outline-none focus:border-[#D9482B]"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">
                      Outcome Prediction
                    </label>
                    <select
                      value={dec.predicted_outcome}
                      onChange={(e) =>
                        setDraftDecisions({
                          ...draftDecisions,
                          [cid]: { ...dec, predicted_outcome: e.target.value as HumanDecision["predicted_outcome"] },
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#D7CEBF] text-xs text-[#112220] outline-none"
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
                      min={0}
                      max={1000}
                      value={dec.predicted_signups}
                      onChange={(e) =>
                        setDraftDecisions({
                          ...draftDecisions,
                          [cid]: { ...dec, predicted_signups: Number(e.target.value) },
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#D7CEBF] text-xs font-mono text-[#112220] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">
                      Strategic Rationale
                    </label>
                    <input
                      value={dec.rationale}
                      onChange={(e) =>
                        setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, rationale: e.target.value } })
                      }
                      className="w-full h-9 px-3 rounded-lg bg-white border border-[#D7CEBF] text-xs text-[#112220] outline-none"
                    />
                  </div>
                </div>
              </div>
            );
          })}

          {checkpointError && (
            <div className="p-3 rounded-xl bg-[#FDF1F3] border border-[#F5C2CC] text-xs text-[#881337] flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0" /> {checkpointError}
            </div>
          )}

          <button
            onClick={onResumeGraph}
            disabled={resuming}
            className="cta-vermilion w-full py-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {resuming && <Loader2 className="w-4 h-4 animate-spin" />}
            {resuming ? "Persisting Decisions & Generating Partner Kits..." : "Commit Human Decisions & Generate Partner Kits"}
          </button>
        </div>
      )}
    </section>
  );
};

