import React, { useMemo, useState } from "react";
import { ExternalLink, FlaskConical } from "lucide-react";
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
      <span className="px-2 py-0.5 rounded text-[10.5px] font-mono bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
        Delta 0
      </span>
    );
  }
  if (diff > 0) {
    return (
      <span className="px-2 py-0.5 rounded text-[10.5px] font-mono bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
        +{diff}
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded text-[10.5px] font-mono bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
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
      {/* LEFT COLUMN (54%): Partner Outcomes & Override History */}
      <section className="lg:col-span-6 bg-[#FAF9F7] border-b lg:border-b-0 lg:border-r border-[#E6E4DF] flex flex-col min-h-0 lg:h-full lg:overflow-y-auto p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h2 className="text-[15px] font-bold text-[#161816]">Outcome Calibration</h2>
            <p className="text-xs text-[#5E625D] mt-0.5">
              Compare live partner responses and conversions against your initial forecast.
            </p>
          </div>
          {outcomes.length > 0 && (
            <div className="flex items-center gap-2 font-mono text-xs tnum">
              <span className="text-[#5E625D]">
                Pred {totalPredicted} vs {totalActual} actual
              </span>
              {renderDeltaPill(totalPredicted, totalActual)}
            </div>
          )}
        </div>

        {outcomes.length === 0 ? (
          <div className="p-6 rounded-lg bg-white border border-dashed border-[#D5D2CB] text-xs text-[#5E625D]">
            Commit partner verdicts in Approvals to begin logging replies, live publications, and signups.
          </div>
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
                <div key={pid} className="p-3.5 rounded-lg bg-white border border-[#E6E4DF] space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-semibold text-[#161816]">{String(o.partner_name)}</span>
                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      <span className="text-[#5E625D]">
                        Pred: {predOutcome} ({predSignups})
                      </span>
                      {renderDeltaPill(predSignups, draft.signups_driven)}
                    </div>
                  </div>

                  <div className="grid grid-cols-12 gap-1.5 items-center">
                    <select
                      value={draft.status}
                      onChange={(e) =>
                        setOutcomeDrafts({
                          ...outcomeDrafts,
                          [pid]: { ...draft, status: e.target.value },
                        })
                      }
                      className="input-clean col-span-3 h-8 px-2 text-xs outline-none"
                    >
                      <option value="pitched">pitched</option>
                      <option value="replied">replied</option>
                      <option value="published">published</option>
                      <option value="declined">declined</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      value={draft.signups_driven}
                      onChange={(e) =>
                        setOutcomeDrafts({
                          ...outcomeDrafts,
                          [pid]: { ...draft, signups_driven: Number(e.target.value) },
                        })
                      }
                      title="Actual paid signups"
                      className="input-clean col-span-2 h-8 px-2 text-xs font-mono outline-none"
                    />
                    <input
                      value={draft.notes}
                      onChange={(e) =>
                        setOutcomeDrafts({
                          ...outcomeDrafts,
                          [pid]: { ...draft, notes: e.target.value },
                        })
                      }
                      placeholder="Outcome notes..."
                      className="input-clean col-span-5 h-8 px-2.5 text-xs outline-none"
                    />
                    <button
                      type="button"
                      onClick={async () => {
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
                        if (resp.ok) {
                          const res = await resp.json();
                          setOutcomes(res.outcomes || []);
                          setSavedPid(pid);
                          setTimeout(() => setSavedPid(""), 1500);
                        }
                      }}
                      className="btn-primary col-span-2 h-8 text-xs font-semibold cursor-pointer"
                    >
                      {savedPid === pid ? "Saved" : "Save"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Human Override Log */}
        <div className="pt-3 border-t border-[#E6E4DF] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5E625D]">
              AI Override Ledger ({effectiveOverrides.length})
            </span>
            <button
              type="button"
              onClick={onOpenEvalDrawer}
              className="text-xs font-medium text-[#14453D] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <FlaskConical className="w-3.5 h-3.5" /> Open Telemetry &amp; AI Disclosure
            </button>
          </div>
          {effectiveOverrides.length === 0 ? (
            <p className="text-xs text-[#8A8E88]">No AI overrides recorded in this run.</p>
          ) : (
            <div className="space-y-1.5">
              {effectiveOverrides.map((ol, i) => (
                <div key={i} className="p-2.5 rounded-md bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E]">
                  <strong>{String(ol.partner_name)}:</strong> {String(ol.ai_verdict)} -&gt;{" "}
                  {String(ol.founder_action)} · {String(ol.rationale)}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* RIGHT COLUMN (46%): Full Verifiable Claims Ledger */}
      <section className="lg:col-span-6 bg-white flex flex-col min-h-0 lg:h-full lg:overflow-y-auto p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap pb-3 border-b border-[#E6E4DF]">
          <div>
            <h2 className="text-[15px] font-bold text-[#161816]">HTTP Evidence Ledger</h2>
            <p className="text-xs text-[#5E625D]">Verbatim quotes tied to crawl response timestamps.</p>
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            {(
              [
                ["all", `All (${claimCounts.all})`],
                ["verified", `Verified (${claimCounts.verified})`],
                ["unverified", `Unverified (${claimCounts.unverified})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setClaimFilter(id)}
                className={`px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer ${
                  claimFilter === id
                    ? "bg-[#161816] text-white"
                    : "bg-[#F3F2EE] text-[#5E625D] hover:text-[#161816]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          {filteredClaims.length === 0 ? (
            <div className="p-6 rounded-md bg-[#FAF9F7] border border-dashed border-[#D5D2CB] text-xs text-[#5E625D] text-center">
              No claim records match this filter.
            </div>
          ) : (
            filteredClaims.map((cl) => (
              <div key={cl.id} className="p-3 rounded-md bg-[#FAF9F7] border border-[#E6E4DF] text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#161816] truncate">{cl.partnerName}</span>
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded border ${
                      cl.category === "verified"
                        ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]"
                        : "bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]"
                    }`}
                  >
                    HTTP {cl.httpStatus || "?"} · {cl.category.toUpperCase()}
                  </span>
                </div>
                <p className="text-[#161816] leading-relaxed">“{cl.quote}”</p>
                <div className="flex items-center justify-between text-[10.5px] font-mono text-[#5E625D]">
                  <span>pub {cl.publishedAt.slice(0, 16)} · fetched {cl.fetchedAt.slice(0, 16)}</span>
                  {cl.sourceUrl && (
                    <a
                      href={cl.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#14453D] font-sans hover:underline inline-flex items-center gap-0.5"
                    >
                      Source <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
