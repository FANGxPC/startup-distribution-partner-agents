import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import { ArrowRight, ExternalLink } from "lucide-react";
import { AnimatedNumber } from "../components/motion/AnimatedNumber";
import { SpotlightCard } from "../components/motion/SpotlightCard";
import type { PartnerCandidate, RunDataPayload } from "../types";

interface AuditWorkspaceProps {
  runId: string;
  startupName: string;
  outcomes: Array<Record<string, unknown>>;
  setOutcomes: (v: Array<Record<string, unknown>>) => void;
  channelLearning: Array<Record<string, unknown>>;
  setChannelLearning: (v: Array<Record<string, unknown>>) => void;
  overrideLogs: Array<Record<string, unknown>>;
  activeCandidates?: PartnerCandidate[];
  runData?: RunDataPayload | null;
}

interface OutcomeDraft {
  status: string;
  actual_outreach_minutes: number | null;
  actual_spend_eur: number | null;
  actual_signups: number | null;
  actual_clicks: number | null;
  actual_impressions: number | null;
  notes: string;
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

function optionalNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function renderDeltaPill(predicted: number | null, actual: number | null) {
  if (predicted === null || actual === null) {
    return (
      <span className="px-2 py-0.5 rounded-md text-[11px] font-mono text-[#5c6770] border border-slate-700/[0.14]">
        Comparison unknown
      </span>
    );
  }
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
    <span className="px-2 py-0.5 rounded-md text-[11.5px] font-mono bg-[#17243d]/14 text-[#5c6770] border border-[#17243d]/35">
      {diff}
    </span>
  );
}

export const AuditWorkspace: React.FC<AuditWorkspaceProps> = ({
  runId,
  outcomes,
  setOutcomes,
  channelLearning,
  setChannelLearning,
  overrideLogs,
  activeCandidates,
  runData,
}) => {
  const [outcomeDrafts, setOutcomeDrafts] = useState<
    Record<string, OutcomeDraft>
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

  const { totalPredicted, totalActual, comparableCount } = useMemo(() => {
    const comparable = outcomes.flatMap((o) => {
      const forecast = optionalNumber(o.predicted_signups);
      const actual = optionalNumber(o.actual_signups);
      return forecast !== null && actual !== null ? [{ forecast, actual }] : [];
    });
    return {
      totalPredicted: comparable.reduce((sum, pair) => sum + pair.forecast, 0),
      totalActual: comparable.reduce((sum, pair) => sum + pair.actual, 0),
      comparableCount: comparable.length,
    };
  }, [outcomes]);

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
            <h2 className="font-display text-[17px] font-bold tracking-tight text-[#17243d]">
              Outcome Calibration
            </h2>
            <p className="text-xs text-[#5c6770] mt-0.5">
              Compare live partner responses and conversions against your initial forecast.
            </p>
          </div>
          {comparableCount > 0 && (
            <div className="flex items-center gap-2 font-mono text-xs tnum">
              <span className="text-[#5c6770]">
                Forecast <AnimatedNumber value={totalPredicted} className="text-[#17243d]" /> vs{" "}
                <AnimatedNumber value={totalActual} className="text-[#0E7A52] font-semibold" /> actual
              </span>
              <span className="text-[#5c6770]">({comparableCount} comparable)</span>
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
              value: outcomes.filter((o) => o.status === "approved").length,
            },
            { label: "Pitched", value: outcomes.filter((o) => o.status !== "approved").length },
            { label: "Replied", value: outcomes.filter((o) => ["replied", "published", "declined"].includes(String(o.status))).length },
            { label: "Published", value: outcomes.filter((o) => o.status === "published").length },
            {
              label: "Known signups",
              value: outcomes.reduce((sum, o) => sum + (optionalNumber(o.actual_signups) ?? 0), 0),
            },
          ].map((stage, i, arr) => (
            <React.Fragment key={stage.label}>
              <span className="inline-flex items-baseline gap-1.5">
                <span className="font-display text-[17px] leading-none font-bold text-[#17243d] tnum">
                  <AnimatedNumber value={stage.value} />
                </span>
                <span className="text-[11.5px] text-[#5c6770]">{stage.label}</span>
              </span>
              {i < arr.length - 1 && <ArrowRight className="w-3.5 h-3.5 text-[#5c6770]" aria-hidden="true" />}
            </React.Fragment>
          ))}
        </div>

        {outcomes.length === 0 ? (
          <SpotlightCard className="p-6 border-dashed !border-slate-700/[0.23] text-xs text-[#5c6770]">
            <p className="text-[13.5px] font-semibold text-[#17243d]">No partner experiments yet</p>
            <p className="mt-1.5 leading-relaxed">
              Approval creates a plan only. Mark a partner as pitched after you send the kit yourself, then
              record observed results when they are available.
            </p>
          </SpotlightCard>
        ) : (
          <div className="space-y-2.5">
            {outcomes.map((o) => {
              const pid = String(o.partner_id);
              const outcomeKey = `${String(o.run_id || "legacy")}:${pid}`;
              const predOutcome = o.predicted_outcome ? String(o.predicted_outcome) : "Unknown";
              const predSignups = optionalNumber(o.predicted_signups);
              const draft = outcomeDrafts[outcomeKey] || {
                status: String(o.status || "approved"),
                actual_outreach_minutes: optionalNumber(o.actual_outreach_minutes),
                actual_spend_eur: optionalNumber(o.actual_spend_eur),
                actual_signups: optionalNumber(o.actual_signups),
                actual_clicks: optionalNumber(o.actual_clicks),
                actual_impressions: optionalNumber(o.actual_impressions),
                notes: String(o.notes || ""),
              };
              const actuals = o.outcome_metrics as Record<string, unknown> | undefined;
              const snapshot = o.experiment_snapshot as Record<string, unknown> | undefined;
              const recommendation = snapshot?.agent_recommendation as Record<string, unknown> | undefined;
              const humanDecision = snapshot?.human_decision as Record<string, unknown> | undefined;
              const marginLimits = snapshot?.margin_limits as Record<string, unknown> | undefined;
              const runAssumptions = snapshot?.run_assumptions as Record<string, unknown> | undefined;
              const partnerSnapshot = snapshot?.partner as Record<string, unknown> | undefined;
              const evidence = Array.isArray(snapshot?.evidence)
                ? (snapshot.evidence as Array<Record<string, unknown>>)
                : [];
              const actualSignupCount = optionalNumber(o.actual_signups);
              const statusLabel = draft.status === "approved" ? "Approved · not sent" : draft.status;

              return (
                <SpotlightCard key={outcomeKey} className="p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <span className="font-semibold text-[#17243d]">{String(o.partner_name)}</span>
                      <span className="ml-2 capitalize text-[10.5px] text-[#5c6770]">{String(o.channel_type)}</span>
                    </div>
                    <span className="rounded-full border border-slate-700/[0.14] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#5c6770]">
                      {statusLabel}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-y border-slate-700/[0.1] py-2 text-[11px]">
                    <span className="text-[#5c6770]">Forecast: {predOutcome}{predSignups === null ? "" : ` · ${predSignups} signups`}</span>
                    <span className="text-[#5c6770]">Observed signups: {actualSignupCount === null ? "unknown" : actualSignupCount}</span>
                    {predSignups !== null && actualSignupCount !== null && renderDeltaPill(predSignups, actualSignupCount)}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <label className="text-[10.5px] text-[#5c6770]">
                      Observed status
                      <select
                        aria-label={`Observed outcome status for ${String(o.partner_name)}`}
                        value={draft.status}
                        onChange={(e) => setOutcomeDrafts({ ...outcomeDrafts, [outcomeKey]: { ...draft, status: e.target.value } })}
                        className="input-clean mt-1 w-full h-8 px-2 text-xs outline-none"
                      >
                        <option value="approved">Approved · not sent</option>
                        <option value="pitched">Pitched</option>
                        <option value="replied">Replied</option>
                        <option value="published">Published</option>
                        <option value="declined">Declined</option>
                      </select>
                    </label>
                    {([
                      ["actual_outreach_minutes", "Actual outreach min", "number", "0.1"],
                      ["actual_spend_eur", "Actual spend (€)", "number", "0.01"],
                      ["actual_signups", "Actual signups", "number", "1"],
                      ["actual_clicks", "Clicks", "number", "1"],
                      ["actual_impressions", "Impressions", "number", "1"],
                    ] as const).map(([field, label, type, step]) => (
                      <label key={field} className="text-[10.5px] text-[#5c6770]">
                        {label}
                        <input
                          type={type}
                          min={0}
                          step={step}
                          aria-label={`${label} for ${String(o.partner_name)}`}
                          value={draft[field] ?? ""}
                          onChange={(e) => setOutcomeDrafts({
                            ...outcomeDrafts,
                            [outcomeKey]: { ...draft, [field]: e.target.value === "" ? null : Number(e.target.value) },
                          })}
                          className="input-clean mt-1 w-full h-8 px-2 text-xs font-mono outline-none"
                        />
                      </label>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 items-end">
                    <label className="text-[10.5px] text-[#5c6770]">
                      Notes
                      <input
                        aria-label={`Outcome notes for ${String(o.partner_name)}`}
                        value={draft.notes}
                        onChange={(e) => setOutcomeDrafts({ ...outcomeDrafts, [outcomeKey]: { ...draft, notes: e.target.value } })}
                        placeholder="Observed result or context…"
                        className="input-clean mt-1 w-full h-8 px-2.5 text-xs outline-none"
                      />
                    </label>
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
                              partner_key: String(o.partner_key || ""),
                              channel_type: String(o.channel_type),
                              utm_campaign: String(o.utm_campaign || ""),
                              status: draft.status,
                              actuals: {
                                actual_outreach_minutes: draft.actual_outreach_minutes,
                                actual_spend_eur: draft.actual_spend_eur,
                                actual_signups: draft.actual_signups,
                                actual_clicks: draft.actual_clicks,
                                actual_impressions: draft.actual_impressions,
                              },
                              notes: draft.notes,
                            }),
                          });
                          if (!resp.ok) {
                            setOutcomeError((prev) => ({ ...prev, [outcomeKey]: `Save failed (${resp.status}) — check the connection and try again.` }));
                            return;
                          }
                          const res = await resp.json();
                          setOutcomes(res.outcomes || []);
                          setChannelLearning(res.channel_learning || []);
                          setOutcomeError((prev) => { const next = { ...prev }; delete next[outcomeKey]; return next; });
                          setSavedPid(outcomeKey);
                          setTimeout(() => setSavedPid(""), 1500);
                        } catch {
                          setOutcomeError((prev) => ({ ...prev, [outcomeKey]: "Save failed — network error. Check the connection and try again." }));
                        }
                      }}
                      className={`btn-secondary h-8 px-4 text-xs font-semibold cursor-pointer ${savedPid === outcomeKey ? "!border-[#1FA36B]/40 text-[#0B7A55]" : "text-[#5c6770] hover:!border-[#17243d]/50"}`}
                    >
                      {savedPid === outcomeKey ? "Saved" : "Save result"}
                    </button>
                  </div>

                  {actuals && (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10.5px] text-[#5c6770]">
                      <span>Forecast error: {actuals.forecast_signups_error === null || actuals.forecast_signups_error === undefined ? "unknown" : `${Number(actuals.forecast_signups_error) > 0 ? "+" : ""}${actuals.forecast_signups_error} signups`}</span>
                      <span>CPA: {actuals.actual_cpa_eur === null || actuals.actual_cpa_eur === undefined ? "unknown" : `€${actuals.actual_cpa_eur}`}</span>
                      <span>Safe CPA at approval: {marginLimits?.max_safe_cpa_eur === undefined ? "unknown" : `€${String(marginLimits.max_safe_cpa_eur)}`}</span>
                      <span>Margin check: {actuals.within_safe_cpa_cap === true ? "within cap" : actuals.within_safe_cpa_cap === false ? "above cap" : "unknown"}</span>
                      <span>Click → signup: {actuals.click_to_signup_pct === null || actuals.click_to_signup_pct === undefined ? "unknown" : `${actuals.click_to_signup_pct}%`}</span>
                      <span>CTR: {actuals.click_through_pct === null || actuals.click_through_pct === undefined ? "unknown" : `${actuals.click_through_pct}%`}</span>
                      <span>Time vs plan: {actuals.outreach_minutes_vs_plan === null || actuals.outreach_minutes_vs_plan === undefined ? "unknown" : `${Number(actuals.outreach_minutes_vs_plan) > 0 ? "+" : ""}${actuals.outreach_minutes_vs_plan} min`}</span>
                    </div>
                  )}

                  <details className="rounded-lg border border-slate-700/[0.12] px-3 py-2">
                    <summary className="cursor-pointer text-[11px] font-semibold text-[#52525B]">Decision receipt</summary>
                    {snapshot ? (
                      <div className="mt-2 space-y-2 text-[11px] leading-relaxed text-[#52525B]">
                        <p><strong>Agent proposed:</strong> {String(recommendation?.offer_summary || "No recommendation snapshot")}</p>
                        <p><strong>Founder decided:</strong> {String(humanDecision?.decision || "unknown")} · {String(humanDecision?.rationale || "No rationale recorded")}</p>
                        <p><strong>Founder review:</strong> evidence {humanDecision?.evidence_reviewed ? "checked" : "not recorded"} · offer/margin {humanDecision?.offer_reviewed ? "checked" : "not recorded"} · pitch {humanDecision?.pitch_reviewed ? "checked" : "not recorded"}{humanDecision?.critic_flags_reviewed ? " · critic risks acknowledged" : ""}</p>
                        <p><strong>Approved offer:</strong> {String(humanDecision?.offer_type || "unknown")} · {String(humanDecision?.offer_value || "unknown")} · {String(humanDecision?.deal_format || "unknown")}</p>
                        <p><strong>Founder forecast:</strong> {String(humanDecision?.predicted_outcome || "unknown")} · {humanDecision?.predicted_signups === null || humanDecision?.predicted_signups === undefined ? "signups unknown" : `${String(humanDecision.predicted_signups)} signups`}</p>
                        <p><strong>Reach:</strong> {partnerSnapshot?.reach === null || partnerSnapshot?.reach === undefined ? "unknown" : `${String(partnerSnapshot.reach)} · ${String(partnerSnapshot.reach_status || "source unknown")}`}</p>
                        <p><strong>Margin guardrails at approval:</strong> safe CPA {marginLimits?.max_safe_cpa_eur === undefined ? "unknown" : `€${String(marginLimits.max_safe_cpa_eur)}`} · safe rev share {marginLimits?.max_safe_rev_share_pct === undefined ? "unknown" : `${String(marginLimits.max_safe_rev_share_pct)}%`}.</p>
                        <p className="text-[10px]">Profile economics are carried as entered/defaulted inputs and are not independently verified{runAssumptions?.economics_provenance ? ` (${String(runAssumptions.economics_provenance)})` : ""}.</p>
                        <p><strong>Critic:</strong> {recommendation?.critic_passed === true ? "passed" : recommendation?.critic_passed === false ? "flagged" : "unknown"}{Array.isArray(recommendation?.critic_issues) && recommendation.critic_issues.length > 0 ? ` · ${(recommendation.critic_issues as string[]).join("; ")}` : ""}</p>
                        {evidence.length > 0 ? (
                          <ul className="space-y-1">
                            {evidence.map((ev, index) => (
                              <li key={`${String(ev.source_url)}-${index}`}>
                                <a href={String(ev.source_url)} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                                  {String(ev.title || ev.source_url)}
                                </a>
                                {ev.quote_verified && ev.quote ? <span> · “{String(ev.quote)}”</span> : <span> · No verified quote captured</span>}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p>Evidence references were not retained for this older record.</p>
                        )}
                      </div>
                    ) : (
                      <p className="mt-2 text-[11px] text-[#5c6770]">This older outcome predates decision receipts; its approval snapshot is unavailable.</p>
                    )}
                  </details>
                  {outcomeError[outcomeKey] && (
                    <p role="alert" className="mt-2 text-[11px] text-[#C22E1E]">
                      {outcomeError[outcomeKey]}
                    </p>
                  )}
                </SpotlightCard>
              );
            })}
          </div>
        )}

        <section className="vault-panel p-4 space-y-3" aria-labelledby="channel-learning-heading">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 id="channel-learning-heading" className="text-[12px] font-semibold text-[#3F3F46]">Channel learning</h3>
              <p className="mt-0.5 text-[10.5px] text-[#5c6770]">Published vs declined outcomes only · directional, not causal</p>
            </div>
            <span className="text-[10px] font-mono text-[#5c6770]">min. 5 resolved</span>
          </div>
          {channelLearning.length === 0 ? (
            <p className="text-[11px] text-[#5c6770]">No completed partner outcomes yet. Historical data does not affect ranking.</p>
          ) : (
            <div className="space-y-2">
              {channelLearning.map((item) => {
                const channel = String(item.channel_type || "Unknown");
                const n = Number(item.resolved_outcome_count || 0);
                const rate = optionalNumber(item.published_rate_pct);
                const spend = optionalNumber(item.recorded_spend_eur);
                const spendCount = Number(item.spend_observation_count || 0);
                const published = Number(item.published_count || 0);
                const declined = Number(item.declined_count || 0);
                const signups = Number(item.recorded_signups || 0);
                const clicks = Number(item.measured_clicks || 0);
                const clickSignupRate = optionalNumber(item.click_to_signup_pct);
                const ctr = optionalNumber(item.click_through_pct);
                const impressions = Number(item.measured_impressions || 0);
                const measuredCpa = optionalNumber(item.measured_cpa_eur);
                return (
                  <div key={channel} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-slate-700/[0.1] pt-2 text-[10.5px]">
                    <span className="font-medium capitalize text-[#3F3F46]">{channel}</span>
                    <span className="text-[#5c6770]">{n} resolved · {published} published · {declined} declined</span>
                    <span className="font-mono text-[#52525B]">{rate === null ? "Rate unknown" : `${rate}% published`}</span>
                    <span className="w-full text-[#5c6770]">
                      Recorded: {signups} signups · {clicks} measured clicks · {impressions} impressions · spend {spendCount ? `€${spend}` : "unknown"} · CTR {ctr === null ? "unknown" : `${ctr}%`} · click → signup {clickSignupRate === null ? "unknown" : `${clickSignupRate}%`} · CPA {measuredCpa === null ? "unknown" : `€${measuredCpa}`}
                    </span>
                    <span className="w-full text-[#68727D]">{String(item.rank_explanation || "No ranking explanation available.")}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Human Override Log */}
        <div className="pt-4 border-t border-slate-700/[0.15] space-y-2.5">
          {effectiveOverrides.length > 0 && (
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5c6770]">
              Founder decisions ({effectiveOverrides.length})
            </div>
          )}
          {effectiveOverrides.length === 0 ? (
            <p className="sr-only">No AI overrides recorded in this run.</p>
          ) : (
            <div className="space-y-1.5">
              {effectiveOverrides.map((ol, i) => (
                <div
                  key={i}
                  className="p-3 rounded-lg bg-[#17243d]/10 border border-[#17243d]/30 text-xs text-[#5c6770]"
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
            <h2 className="font-display text-[17px] font-bold tracking-tight text-[#17243d]">
              HTTP Evidence Ledger
            </h2>
            <p className="text-xs text-[#5c6770]">Verbatim quotes tied to crawl response timestamps.</p>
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
                  className={`relative px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                    active ? "text-[#3F3F46] font-semibold" : "text-[#52525B] hover:text-[#3F3F46]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="audit-filter-pill"
                      transition={{ type: "spring", stiffness: 450, damping: 35 }}
                      className="absolute inset-0 rounded-full bg-[#C8E0F4]"
                      style={{ boxShadow: "var(--neu-control-pressed)" }}
                      aria-hidden="true"
                    />
                  )}
                  {!active && (
                    <span
                      className="absolute inset-0 rounded-full bg-[#E8E8E8] border border-[rgba(63,63,70,0.12)]"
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
            <div className="p-6 rounded-xl bg-slate-700/[0.04] border border-dashed border-slate-700/[0.23] text-xs text-[#5c6770] text-center">
              No claim records match this filter.
            </div>
          ) : (
            filteredClaims.map((cl) => (
              <SpotlightCard key={cl.id} className="lift-card p-3.5 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#17243d] truncate min-w-0" title={cl.partnerName}>
                    {cl.partnerName}
                  </span>
                  <span
                    className={`evidence-status font-mono text-[10px] px-2 py-1 rounded-full shrink-0 ${
                      cl.category === "verified" ? "evidence-status--verified" : "evidence-status--unverified"
                    }`}
                  >
                    {cl.category === "verified" && <span className="evidence-status__dot" aria-hidden="true" />}
                    <span>HTTP {cl.httpStatus || "?"} · {cl.category.toUpperCase()}</span>
                  </span>
                </div>
                <p className="text-[13px] font-normal text-[#101c30] leading-relaxed break-words">
                  “{cl.quote}”
                </p>
                <div className="flex items-center justify-between text-[11.5px] font-mono text-[#5c6770] pt-1 border-t border-slate-700/[0.11]">
                  <span>
                    pub {cl.publishedAt.slice(0, 16)} · fetched {cl.fetchedAt.slice(0, 16)}
                  </span>
                  {cl.sourceUrl && (
                    <a
                      href={cl.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="link-draw text-[#17243d] font-sans font-medium inline-flex items-center gap-0.5"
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
