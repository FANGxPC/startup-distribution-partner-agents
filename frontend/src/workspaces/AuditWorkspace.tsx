import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import { ArrowRight, ExternalLink, FlaskConical } from "lucide-react";
import { AnimatedNumber } from "../components/motion/AnimatedNumber";
import { SpotlightCard } from "../components/motion/SpotlightCard";
import type { PartnerCandidate, RunDataPayload } from "../types";

interface AuditWorkspaceProps {
  runId: string;
  startupName: string;
  outcomes: Array<Record<string, unknown>>;
  setOutcomes: (v: Array<Record<string, unknown>>) => void;
  overrideLogs: Array<Record<string, unknown>>;
  activeCandidates?: PartnerCandidate[];
  runData?: RunDataPayload | null;
  onOpenEvalDrawer: () => void;
}

type ClaimFilterTab = "all" | "verified" | "unverified" | "stripped";

interface LedgerClaimRow {
  id: string;
  partnerName: string;
  channelType: string;
  quote: string;
  sourceUrl: string;
  publishedAt: string;
  fetchedAt: string;
  httpStatus: number;
  category: "verified" | "unverified" | "stripped";
}

function renderDeltaPill(predicted: number, actual: number) {
  const diff = actual - predicted;
  if (diff === 0) {
    return (
      <span className="px-2 py-0.5 rounded-md text-[11.5px] font-mono bg-[#1FA36B]/14 text-[#0B7A55] border border-[#1FA36B]/35">
        Delta 0
      </span>
    );
  }
  if (diff > 0) {
    return (
      <span className="px-2 py-0.5 rounded-md text-[11.5px] font-mono bg-[#1FA36B]/14 text-[#0B7A55] border border-[#1FA36B]/35">
        +{diff}
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded-md text-[11.5px] font-mono bg-[#14213d]/14 text-[#565049] border border-[#14213d]/35">
      {diff}
    </span>
  );
}

export const AuditWorkspace: React.FC<AuditWorkspaceProps> = ({
  runId,
  outcomes,
  setOutcomes,
  overrideLogs,
  activeCandidates,
  runData,
  onOpenEvalDrawer,
}) => {
  const [outcomeDrafts, setOutcomeDrafts] = useState<
    Record<string, { status: string; signups_driven: number; notes: string }>
  >({});
  const [savedPid, setSavedPid] = useState<string>("");
  const [outcomeError, setOutcomeError] = useState<Record<string, string>>({});
  const [claimFilter, setClaimFilter] = useState<ClaimFilterTab>("all");

  const effectiveCandidates = useMemo(
    () => activeCandidates ?? runData?.state?.candidates ?? [],
    [activeCandidates, runData]
  );

  const effectiveOverrides = useMemo(
    () => (overrideLogs.length > 0 ? overrideLogs : runData?.override_logs ?? []),
    [overrideLogs, runData]
  );

  const { totalPredicted, totalActual } = useMemo(() => {
    let pred = 0;
    let act = 0;
    for (const o of outcomes) {
      const pid = String(o.partner_id);
      const draft = outcomeDrafts[pid];
      pred += Number(o.predicted_signups ?? 0);
      act += draft ? Number(draft.signups_driven ?? 0) : Number(o.signups_driven ?? 0);
    }
    return { totalPredicted: pred, totalActual: act };
  }, [outcomes, outcomeDrafts]);

  const ledgerClaims: LedgerClaimRow[] = useMemo(() => {
    const rows: LedgerClaimRow[] = [];
    effectiveCandidates.forEach((cand) => {
      const evidenceByUrl = new Map(
        (cand.evidence_items || []).map((ev) => [ev.source_url, ev])
      );
      if (cand.claims && cand.claims.length > 0) {
        cand.claims.forEach((cl, idx) => {
          const matchedEv = evidenceByUrl.get(cl.source_url);
          const httpStatus = Number(cl.http_status ?? matchedEv?.http_status ?? cand.http_status ?? 0);
          rows.push({
            id: `${cand.id}-cl-${idx}`,
            partnerName: cand.name,
            channelType: cand.channel_type,
            quote: cl.quote,
            sourceUrl: cl.source_url || matchedEv?.source_url || cand.feed_url,
            publishedAt: cl.published_at || matchedEv?.published_at || "n/a",
            fetchedAt: cl.fetched_at || matchedEv?.fetched_at || "n/a",
            httpStatus,
            category: cl.verified ? "verified" : "unverified",
          });
        });
      } else {
        (cand.evidence_items || []).forEach((ev, idx) => {
          const ok = Boolean(ev.quote_verified) && ev.http_status >= 200 && ev.http_status < 400;
          rows.push({
            id: `${cand.id}-ev-${idx}`,
            partnerName: cand.name,
            channelType: cand.channel_type,
            quote: ev.verified_quote || ev.raw_excerpt || "(Feed excerpt)",
            sourceUrl: ev.source_url || cand.feed_url,
            publishedAt: ev.published_at || "n/a",
            fetchedAt: ev.fetched_at || "n/a",
            httpStatus: Number(ev.http_status ?? cand.http_status ?? 0),
            category: ok ? "verified" : "unverified",
          });
        });
      }
    });
    return rows;
  }, [effectiveCandidates]);

  const claimCounts = useMemo(() => {
    const verified = ledgerClaims.filter((c) => c.category === "verified").length;
    const unverified = ledgerClaims.filter((c) => c.category === "unverified").length;
    const stripped = ledgerClaims.filter((c) => c.category === "stripped").length;
    return { all: ledgerClaims.length, verified, unverified, stripped };
  }, [ledgerClaims]);

  const filteredClaims = useMemo(() => {
    if (claimFilter === "all") return ledgerClaims;
    return ledgerClaims.filter((c) => c.category === claimFilter);
  }, [ledgerClaims, claimFilter]);

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
      {/* LEFT COLUMN (50%): Partner Outcomes & Override History */}
      <section className="paper-pane lg:col-span-6 border-b lg:border-b-0 lg:border-r border-slate-700/[0.15] flex flex-col min-h-0 lg:h-full lg:overflow-y-auto p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-2 flex-wrap pb-3 border-b border-slate-700/[0.15]">
          <div>
            <h2 className="font-display text-[20px] font-bold tracking-tight text-[#14213d]">
              Outcome Calibration
            </h2>
            <p className="text-xs text-[#565049] mt-0.5">
              Compare live partner responses and conversions against your initial forecast.
            </p>
          </div>
          {outcomes.length > 0 && (
            <div className="flex items-center gap-2 font-mono text-xs tnum">
              <span className="text-[#565049]">
                Pred <AnimatedNumber value={totalPredicted} className="text-[#14213d]" /> vs{" "}
                <AnimatedNumber value={totalActual} className="text-[#0E7A52] font-semibold" /> actual
              </span>
              {renderDeltaPill(totalPredicted, totalActual)}
            </div>
          )}
        </div>

        {/* Distribution pipeline — real counts only, no manufactured stages */}
        <div
          aria-label="Distribution pipeline"
          className="vault-panel px-5 py-4 flex flex-wrap items-center gap-x-3 gap-y-2"
        >
          {[
            { label: "Discovered", value: activeCandidates?.length ?? 0 },
            {
              label: "Approved",
              value: (runData?.state?.human_decisions || []).filter((d) => d.decision !== "reject").length,
            },
            { label: "Pitched", value: outcomes.length },
            { label: "Replied", value: outcomes.filter((o) => o.status === "replied" || o.status === "published").length },
            { label: "Published", value: outcomes.filter((o) => o.status === "published").length },
            {
              label: "Signups driven",
              value: outcomes.reduce((sum, o) => sum + Number(o.signups_driven ?? 0), 0),
            },
          ].map((stage, i, arr) => (
            <React.Fragment key={stage.label}>
              <span className="inline-flex items-baseline gap-1.5">
                <span className="font-display text-[17px] leading-none font-bold text-[#14213d] tnum">
                  <AnimatedNumber value={stage.value} />
                </span>
                <span className="text-[11.5px] text-[#565049]">{stage.label}</span>
              </span>
              {i < arr.length - 1 && <ArrowRight className="w-3.5 h-3.5 text-[#565049]" aria-hidden="true" />}
            </React.Fragment>
          ))}
        </div>

        {outcomes.length === 0 ? (
          <SpotlightCard className="p-6 border-dashed !border-slate-700/[0.23] text-xs text-[#565049]">
            <p className="text-[13.5px] font-semibold text-[#14213d]">No outcomes logged yet</p>
            <p className="mt-1.5 leading-relaxed">
              Commit partner verdicts in the Decision Desk to begin logging replies, live publications, and
              signups against your original predictions.
            </p>
            <p className="mt-3 font-mono text-[11px] tnum text-[#14213d]">
              Manual baseline 390 min/week · Measured snapshot 41.5s
            </p>
          </SpotlightCard>
        ) : (
          <div className="space-y-2.5">
            {outcomes.map((o) => {
              const pid = String(o.partner_id);
              const predOutcome = String(o.predicted_outcome || "replied");
              const predSignups = Number(o.predicted_signups ?? 0);
              const draft = outcomeDrafts[pid] || {
                status: String(o.status || "pitched"),
                signups_driven: Number(o.signups_driven || 0),
                notes: String(o.notes || ""),
              };

              return (
                <SpotlightCard key={pid} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-semibold text-[#14213d]">{String(o.partner_name)}</span>
                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      <span className="text-[#565049]">
                        Pred: {predOutcome} ({predSignups})
                      </span>
                      {renderDeltaPill(predSignups, draft.signups_driven)}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-center">
                    <select
                      aria-label={`Outcome status for ${String(o.partner_name)}`}
                      value={draft.status}
                      onChange={(e) =>
                        setOutcomeDrafts({
                          ...outcomeDrafts,
                          [pid]: { ...draft, status: e.target.value },
                        })
                      }
                      className="input-clean sm:col-span-3 h-8 px-2 text-xs outline-none"
                    >
                      <option value="pitched">pitched</option>
                      <option value="replied">replied</option>
                      <option value="published">published</option>
                      <option value="declined">declined</option>
                    </select>
                    <input
                      type="number"
                      aria-label={`Actual paid signups for ${String(o.partner_name)}`}
                      min={0}
                      value={draft.signups_driven}
                      onChange={(e) =>
                        setOutcomeDrafts({
                          ...outcomeDrafts,
                          [pid]: { ...draft, signups_driven: Number(e.target.value) },
                        })
                      }
                      title="Actual paid signups"
                      className="input-clean sm:col-span-2 h-8 px-2 text-xs font-mono outline-none"
                    />
                    <input
                      aria-label={`Outcome notes for ${String(o.partner_name)}`}
                      value={draft.notes}
                      onChange={(e) =>
                        setOutcomeDrafts({
                          ...outcomeDrafts,
                          [pid]: { ...draft, notes: e.target.value },
                        })
                      }
                      placeholder="Outcome notes..."
                      className="input-clean col-span-2 sm:col-span-5 h-8 px-2.5 text-xs outline-none"
                    />
                    <button
                      type="button"
                      aria-label={`Save outcome for ${String(o.partner_name)}`}
                      onClick={async () => {
                        try {
                          const resp = await fetch("/api/outcomes", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              run_id: String(o.run_id || runId || "manual"),
                              partner_id: pid,
                              partner_name: String(o.partner_name),
                              partner_key: String(o.partner_key),
                              channel_type: String(o.channel_type),
                              utm_campaign: String(o.utm_campaign || ""),
                              status: draft.status,
                              signups_driven: draft.signups_driven,
                              notes: draft.notes,
                            }),
                          });
                          if (!resp.ok) {
                            setOutcomeError((prev) => ({
                              ...prev,
                              [pid]: `Save failed (${resp.status}) — check the connection and try again.`,
                            }));
                            return;
                          }
                          const res = await resp.json();
                          setOutcomes(res.outcomes || []);
                          setOutcomeError((prev) => {
                            const next = { ...prev };
                            delete next[pid];
                            return next;
                          });
                          setSavedPid(pid);
                          setTimeout(() => setSavedPid(""), 1500);
                        } catch {
                          setOutcomeError((prev) => ({
                            ...prev,
                            [pid]: "Save failed — network error. Check the connection and try again.",
                          }));
                        }
                      }}
                      className={`btn-secondary col-span-2 sm:col-span-2 h-8 text-xs font-semibold cursor-pointer ${
                        savedPid === pid
                          ? "!border-[#1FA36B]/40 text-[#0B7A55]"
                          : "text-[#565049] hover:!border-[#14213d]/50"
                      }`}
                    >
                      {savedPid === pid ? "Saved" : "Save"}
                    </button>
                  </div>
                  {outcomeError[pid] && (
                    <p role="alert" className="mt-2 text-[11px] text-[#C22E1E]">
                      {outcomeError[pid]}
                    </p>
                  )}
                </SpotlightCard>
              );
            })}
          </div>
        )}

        {/* Human Override Log */}
        <div className="pt-4 border-t border-slate-700/[0.15] space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {effectiveOverrides.length > 0 && (
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#565049]">
                AI Override Ledger ({effectiveOverrides.length})
              </span>
            )}
            <button
              type="button"
              onClick={onOpenEvalDrawer}
              className="text-xs font-medium text-[#14213d] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FlaskConical className="w-3.5 h-3.5" /> Open Telemetry &amp; AI Disclosure
            </button>
          </div>
          {effectiveOverrides.length === 0 ? (
            <p className="sr-only">No AI overrides recorded in this run.</p>
          ) : (
            <div className="space-y-1.5">
              {effectiveOverrides.map((ol, i) => (
                <div
                  key={i}
                  className="p-3 rounded-lg bg-[#14213d]/10 border border-[#14213d]/30 text-xs text-[#565049]"
                >
                  <strong>{String(ol.partner_name)}:</strong> {String(ol.ai_verdict)} -&gt;{" "}
                  {String(ol.founder_action)} · {String(ol.rationale)}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* RIGHT COLUMN (50%): Full Verifiable Claims Ledger */}
      <section className="lg:col-span-6 flex flex-col min-h-0 lg:h-full lg:overflow-y-auto p-6 sm:p-8 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap pb-3 masthead-glow">
          <div>
            <h2 className="font-display text-[20px] font-bold tracking-tight text-[#14213d]">
              HTTP Evidence Ledger
            </h2>
            <p className="text-xs text-[#565049]">Verbatim quotes tied to crawl response timestamps.</p>
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            {(
              [
                ["all", `All (${claimCounts.all})`],
                ["verified", `Verified (${claimCounts.verified})`],
                ["unverified", `Unverified (${claimCounts.unverified})`],
              ] as const
            ).map(([id, label]) => {
              const active = claimFilter === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setClaimFilter(id)}
                  className={`relative px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                    active ? "text-[#FFFFFF] font-semibold" : "text-[#565049] hover:text-[#14213d]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="audit-filter-pill"
                      transition={{ type: "spring", stiffness: 450, damping: 35 }}
                      className="absolute inset-0 rounded-md bg-[#14213d]"
                      aria-hidden="true"
                    />
                  )}
                  {!active && (
                    <span
                      className="absolute inset-0 rounded-md bg-slate-700/[0.07] border border-slate-700/[0.11]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5">
          {filteredClaims.length === 0 ? (
            <div className="p-6 rounded-xl bg-slate-700/[0.04] border border-dashed border-slate-700/[0.23] text-xs text-[#565049] text-center">
              No claim records match this filter.
            </div>
          ) : (
            filteredClaims.map((cl) => (
              <SpotlightCard key={cl.id} className="p-3.5 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#14213d] truncate min-w-0" title={cl.partnerName}>
                    {cl.partnerName}
                  </span>
                  <span
                    className={`font-mono text-[11px] px-2 py-0.5 rounded-md border shrink-0 ${
                      cl.category === "verified"
                        ? "bg-[#1FA36B]/12 border-[#1FA36B]/35 text-[#0B7A55]"
                        : "bg-[#14213d]/12 border-[#14213d]/35 text-[#565049]"
                    }`}
                  >
                    HTTP {cl.httpStatus || "?"} · {cl.category.toUpperCase()}
                  </span>
                </div>
                <p className="text-[13px] font-normal text-[#0d1830] leading-relaxed break-words">
                  “{cl.quote}”
                </p>
                <div className="flex items-center justify-between text-[11.5px] font-mono text-[#565049] pt-1 border-t border-slate-700/[0.11]">
                  <span>
                    pub {cl.publishedAt.slice(0, 16)} · fetched {cl.fetchedAt.slice(0, 16)}
                  </span>
                  {cl.sourceUrl && (
                    <a
                      href={cl.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="link-draw text-[#14213d] font-sans font-medium inline-flex items-center gap-0.5"
                    >
                      Source <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </SpotlightCard>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
