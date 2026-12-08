import React from "react";
import type { RunParameters, StartupProfile, UsageSummary } from "../types";

export interface KpiStripProps {
  activeCandidatesCount: number;
  viableCandidatesCount: number;
  inactiveCutoffDays: number;
  verifiedClaimsTotal: number;
  strippedQuotesCount: number;
  computedMaxSafeCpa: number;
  computedMaxSafeRev: number;
  profile: StartupProfile;
  runParams: RunParameters;
  agentDurationSecs?: number;
  activeUsage?: UsageSummary;
  compact?: boolean;
  manualBaselineMins?: number | null;
}

export const KpiStrip: React.FC<KpiStripProps> = ({
  activeCandidatesCount,
  viableCandidatesCount,
  inactiveCutoffDays,
  verifiedClaimsTotal,
  strippedQuotesCount,
  computedMaxSafeCpa,
  computedMaxSafeRev,
  profile,
  runParams,
  agentDurationSecs,
  activeUsage,
  compact = false,
  manualBaselineMins,
}) => {
  const baselineMins =
    manualBaselineMins !== undefined && manualBaselineMins !== null
      ? manualBaselineMins
      : runParams.manual_baseline_mins ?? 390;

  const hasDuration = typeof agentDurationSecs === "number" && agentDurationSecs > 0;
  const compressionRatio =
    hasDuration && baselineMins > 0 ? Math.max(1, Math.round((baselineMins * 60) / agentDurationSecs)) : null;
  const aiSpend = (activeUsage?.estimated_cost_usd || 0).toFixed(2);

  if (compact) {
    return (
      <section className="border border-[#CFC8B8] bg-white px-3 py-1.5 flex items-center justify-between gap-3 overflow-x-auto font-mono text-[11px] tnum">
        <div className="flex items-center gap-3 shrink-0 text-[#111816]">
          <span>
            <strong className="text-[#0E5A3E]">
              {activeCandidatesCount > 0 ? `${viableCandidatesCount}/${activeCandidatesCount}` : "0"}
            </strong>{" "}
            viable (&lt;={inactiveCutoffDays}d)
          </span>
          <span className="text-[#CFC8B8]">|</span>
          <span>
            <strong>{activeCandidatesCount > 0 ? verifiedClaimsTotal : 0}</strong> claims
            {strippedQuotesCount > 0 && (
              <span className="text-[#9E1B32] ml-1">({strippedQuotesCount} stripped)</span>
            )}
          </span>
          <span className="text-[#CFC8B8]">|</span>
          <span>
            CPA &lt;= <strong className="text-[#8F5105]">€{computedMaxSafeCpa}</strong> · Rev &lt;={" "}
            <strong className="text-[#8F5105]">{computedMaxSafeRev}%</strong>
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-[#47524E]">
            {hasDuration ? (
              <>
                {baselineMins}m -&gt; <strong className="text-[#C83214]">{agentDurationSecs.toFixed(1)}s</strong>
                {compressionRatio ? ` (${compressionRatio}x)` : ""}
              </>
            ) : (
              `${baselineMins}m manual base`
            )}
          </span>
          <span className="px-1.5 py-0.5 bg-[#111816] text-[#6FD1A3] font-bold">${aiSpend}</span>
        </div>
      </section>
    );
  }

  return (
    <section className="grid grid-cols-2 xl:grid-cols-4 border-t border-l border-[#CFC8B8] bg-white [&>div]:border-r [&>div]:border-b [&>div]:border-[#CFC8B8]">
      {/* 1. Viable Channels */}
      <div className="px-4 py-2.5 border-t-[3px] border-t-[#0E5A3E]">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#47524E] font-semibold">
            Viable Channels
          </span>
          <span className="font-mono text-[10px] font-bold text-[#0E5A3E]">
            &lt;= {inactiveCutoffDays}d active
          </span>
        </div>
        <div className="mt-1 flex items-baseline justify-between gap-2">
          <span className="font-display text-2xl font-bold text-[#111816] tnum">
            {activeCandidatesCount > 0 ? `${viableCandidatesCount} / ${activeCandidatesCount}` : "--"}
          </span>
          <span className="font-mono text-[10.5px] text-[#6B7571]">HTTP 200 RSS</span>
        </div>
      </div>

      {/* 2. Grounding Integrity */}
      <div className="px-4 py-2.5 border-t-[3px] border-t-[#111816]">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#47524E] font-semibold">
            Verified Claims
          </span>
          <span
            className={`font-mono text-[10px] font-bold ${
              strippedQuotesCount > 0 ? "text-[#9E1B32]" : "text-[#6B7571]"
            }`}
          >
            {strippedQuotesCount} stripped
          </span>
        </div>
        <div className="mt-1 flex items-baseline justify-between gap-2">
          <span className="font-display text-2xl font-bold text-[#111816] tnum">
            {activeCandidatesCount > 0 ? `${verifiedClaimsTotal}` : "--"}
          </span>
          <span className="font-mono text-[10.5px] text-[#6B7571]">Verbatim dated quotes</span>
        </div>
      </div>

      {/* 3. Unit Economics Ceiling */}
      <div className="px-4 py-2.5 border-t-[3px] border-t-[#8F5105]">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#47524E] font-semibold">
            Margin Ceiling
          </span>
          <span className="font-mono text-[10px] font-bold text-[#8F5105]">
            Rev &lt;= {computedMaxSafeRev}%
          </span>
        </div>
        <div className="mt-1 flex items-baseline justify-between gap-2">
          <span className="font-display text-2xl font-bold text-[#111816] tnum">
            €{computedMaxSafeCpa}
          </span>
          <span className="font-mono text-[10.5px] text-[#6B7571] tnum truncate">
            €{profile.ltv_eur} × {profile.gross_margin_pct}% × {(runParams.risk_buffer * 100).toFixed(0)}%
          </span>
        </div>
      </div>

      {/* 4. Compression & Cost */}
      <div className="px-4 py-2.5 border-t-[3px] border-t-[#C83214]">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#47524E] font-semibold">
            Audit Speed &amp; Spend
          </span>
          <span className="font-mono text-[10px] font-bold text-[#0E5A3E] tnum">${aiSpend}</span>
        </div>
        <div className="mt-1 flex items-baseline justify-between gap-2">
          <span className="font-display text-2xl font-bold text-[#111816] tnum">
            {hasDuration ? `${agentDurationSecs.toFixed(1)}s` : `${baselineMins}m base`}
          </span>
          <span className="font-mono text-[10.5px] text-[#47524E] tnum">
            {hasDuration && compressionRatio ? `${compressionRatio}x vs ${baselineMins}m` : "0-cost router"}
          </span>
        </div>
      </div>
    </section>
  );
};
