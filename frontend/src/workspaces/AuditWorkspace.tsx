import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import { ExternalLink, FlaskConical } from "lucide-react";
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
      <span className="px-2 py-0.5 rounded-md text-[10.5px] font-mono bg-[#2FBF71]/14 text-[#3ECF8E] border border-[#2FBF71]/35">
        Delta 0
      </span>
    );
  }
  if (diff > 0) {
    return (
      <span className="px-2 py-0.5 rounded-md text-[10.5px] font-mono bg-[#2FBF71]/14 text-[#3ECF8E] border border-[#2FBF71]/35">
        +{diff}
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded-md text-[10.5px] font-mono bg-[#0E7C86]/14 text-[#7FE3DC] border border-[#0E7C86]/35">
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
      <section className="paper-pane lg:col-span-6 border-b lg:border-b-0 lg:border-r border-white/[0.08] flex flex-col min-h-0 lg:h-full lg:overflow-y-auto p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-2 flex-wrap pb-3 border-b border-white/[0.08]">
          <div>
            <h2 className="font-display text-[20px] font-bold tracking-tight text-[#EFF6F4]">
              Outcome Calibration
            </h2>
            <p className="text-xs text-[#93ABA3] mt-0.5">
              Compare live partner responses and conversions against your initial forecast.
            </p>
          </div>
          {outcomes.length > 0 && (
            <div className="flex items-center gap-2 font-mono text-xs tnum">
              <span className="text-[#93ABA3]">
                Pred <AnimatedNumber value={totalPredicted} className="text-[#EFF6F4]" /> vs{" "}
                <AnimatedNumber value={totalActual} className="text-[#34C98A] font-semibold" /> actual
              </span>
              {renderDeltaPill(totalPredicted, totalActual)}
            </div>
          )}
        </div>

        {outcomes.length === 0 ? (
          <SpotlightCard className="p-6 border-dashed !border-white/[0.12] text-xs text-[#93ABA3]">
            <p className="text-[13.5px] font-semibold text-[#EFF6F4]">No outcomes logged yet</p>
            <p className="mt-1.5 leading-relaxed">
              Commit partner verdicts in Approvals to begin logging replies, live publications, and
              signups against your original predictions.
            </p>
            <p className="mt-3 font-mono text-[11px] tnum text-[#5ED3CF]">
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
                    <span className="font-semibold text-[#EFF6F4]">{String(o.partner_name)}</span>
                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      <span className="text-[#93ABA3]">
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
                          ? "!border-[#2FBF71]/40 text-[#3ECF8E]"
                          : "text-[#7FE3DC] hover:!border-[#0E7C86]/50"
                      }`}
                    >
                      {savedPid === pid ? "Saved" : "Save"}
                    </button>
                  </div>
                  {outcomeError[pid] && (
                    <p role="alert" className="mt-2 text-[11px] text-[#FF8A75]">
                      {outcomeError[pid]}
                    </p>
                  )}
                </SpotlightCard>
              );
            })}
          </div>
        )}

        {/* Human Override Log */}
        <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {effectiveOverrides.length > 0 && (
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#93ABA3]">
                AI Override Ledger ({effectiveOverrides.length})
              </span>
            )}
            <button
              type="button"
              onClick={onOpenEvalDrawer}
              className="text-xs font-medium text-[#5ED3CF] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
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
                  className="p-3 rounded-lg bg-[#0E7C86]/10 border border-[#0E7C86]/30 text-xs text-[#7FE3DC]"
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
            <h2 className="font-display text-[20px] font-bold tracking-tight text-[#EFF6F4]">
              HTTP Evidence Ledger
            </h2>
            <p className="text-xs text-[#93ABA3]">Verbatim quotes tied to crawl response timestamps.</p>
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
                    active ? "text-[#0D181D] font-semibold" : "text-[#93ABA3] hover:text-[#EFF6F4]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="audit-filter-pill"
                      transition={{ type: "spring", stiffness: 450, damping: 35 }}
                      className="absolute inset-0 rounded-md bg-[#EFF6F4]"
                      aria-hidden="true"
                    />
                  )}
                  {!active && (
                    <span
                      className="absolute inset-0 rounded-md bg-white/[0.035] border border-white/[0.06]"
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
            <div className="p-6 rounded-xl bg-white/[0.02] border border-dashed border-white/[0.12] text-xs text-[#93ABA3] text-center">
              No claim records match this filter.
            </div>
          ) : (
            filteredClaims.map((cl) => (
              <SpotlightCard key={cl.id} className="p-3.5 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#EFF6F4] truncate min-w-0" title={cl.partnerName}>
                    {cl.partnerName}
                  </span>
                  <span
                    className={`font-mono text-[10px] px-2 py-0.5 rounded-md border shrink-0 ${
                      cl.category === "verified"
                        ? "bg-[#2FBF71]/12 border-[#2FBF71]/35 text-[#3ECF8E]"
                        : "bg-[#0E7C86]/12 border-[#0E7C86]/35 text-[#7FE3DC]"
                    }`}
                  >
                    HTTP {cl.httpStatus || "?"} · {cl.category.toUpperCase()}
                  </span>
                </div>
                <p className="text-[13px] font-normal text-[#D3E0DC] leading-relaxed break-words">
                  “{cl.quote}”
                </p>
                <div className="flex items-center justify-between text-[10.5px] font-mono text-[#7F9A92] pt-1 border-t border-white/[0.06]">
                  <span>
                    pub {cl.publishedAt.slice(0, 16)} · fetched {cl.fetchedAt.slice(0, 16)}
                  </span>
                  {cl.sourceUrl && (
                    <a
                      href={cl.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="link-draw text-[#5ED3CF] font-sans font-medium inline-flex items-center gap-0.5"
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
