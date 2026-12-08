import React from "react";
import { Clock, Coins, Radio, ShieldCheck } from "lucide-react";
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
      <section className="h-[34px] max-h-[34px] rounded-xl bg-white border border-[#E5DDD0] px-2.5 flex items-center justify-between gap-2 overflow-x-auto text-[11px] shadow-2xs">
        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#EEF8F2] border border-[#B8DFC9] text-[#0D4A31] font-mono font-semibold tnum">
            <Radio className="w-3 h-3 text-[#157A52]" />
            <span>
              {activeCandidatesCount > 0 ? `${viableCandidatesCount}/${activeCandidatesCount}` : "0"} viable
            </span>
            <span className="text-[#157A52]/70">· ≤{inactiveCutoffDays}d</span>
          </span>

          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#F8F5EE] border border-[#E5DDD0] text-[#0C2422] font-mono font-semibold tnum">
            <ShieldCheck className="w-3 h-3 text-[#0C2422]" />
            <span>{activeCandidatesCount > 0 ? `${verifiedClaimsTotal} claims` : "0 claims"}</span>
            {strippedQuotesCount > 0 && (
              <span className="text-[#B91C3C]">· {strippedQuotesCount} stripped</span>
            )}
          </span>

          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#FCF6E8] border border-[#EAD29C] text-[#78490A] font-mono font-semibold tnum">
            <Coins className="w-3 h-3 text-[#C47D18]" />
            <span>CPA ≤ €{computedMaxSafeCpa}</span>
            <span>· Rev ≤ {computedMaxSafeRev}%</span>
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#FDF2EE] border border-[#F5C7BA] text-[#982510] font-mono font-semibold tnum">
            <Clock className="w-3 h-3 text-[#D9482B]" />
            {hasDuration ? (
              <span>
                {baselineMins}m → {agentDurationSecs.toFixed(1)}s
                {compressionRatio ? ` (${compressionRatio}×)` : ""}
              </span>
            ) : (
              <span>{baselineMins}m manual baseline</span>
            )}
          </span>
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#0C2422] text-[#6EE7B7] font-mono font-bold tnum">
            ${aiSpend}
          </span>
        </div>
      </section>
    );
  }

  return (
    <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
      {/* 1. Active Channels (Emerald Semantic Strip) */}
      <div className="animate-enter editorial-card rounded-xl p-3 border-t-2 border-t-[#157A52] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] uppercase tracking-[0.11em] font-bold text-[#455956]">
            Active Verified Channels
          </span>
          <span className="w-6 h-6 rounded-lg bg-[#EEF8F2] border border-[#B8DFC9] text-[#157A52] flex items-center justify-center">
            <Radio className="w-3 h-3" />
          </span>
        </div>
        <div className="mt-1.5 flex items-baseline justify-between gap-2">
          <span className="font-mono text-xl font-bold text-[#0C2422] tnum">
            {activeCandidatesCount > 0 ? `${viableCandidatesCount} / ${activeCandidatesCount}` : "—"}
          </span>
          <span className="text-[10.5px] font-mono font-bold px-2 py-0.5 rounded-md bg-[#EEF8F2] text-[#0D4A31] border border-[#B8DFC9]">
            ≤ {inactiveCutoffDays}d active
          </span>
        </div>
        <div className="text-[10.5px] text-[#6B7C78] mt-1 truncate">
          {activeCandidatesCount > 0 ? "HTTP 200 RSS & editorial feeds verified" : "Run a scan to audit live feeds"}
        </div>
      </div>

      {/* 2. Grounding Integrity (Forest Spruce + Crimson Stripped Pill) */}
      <div className="animate-enter-delay-1 editorial-card rounded-xl p-3 border-t-2 border-t-[#0C2422] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] uppercase tracking-[0.11em] font-bold text-[#455956]">
            Evidence Grounding
          </span>
          <span className="w-6 h-6 rounded-lg bg-[#F2EDE3] border border-[#DED5C5] text-[#0C2422] flex items-center justify-center">
            <ShieldCheck className="w-3 h-3" />
          </span>
        </div>
        <div className="mt-1.5 flex items-baseline justify-between gap-2">
          <span className="font-mono text-xl font-bold text-[#0C2422] tnum">
            {activeCandidatesCount > 0 ? `${verifiedClaimsTotal}` : "—"}
          </span>
          <span
            className={`text-[10.5px] font-mono font-bold px-2 py-0.5 rounded-md border ${
              strippedQuotesCount > 0
                ? "bg-[#FDF1F3] text-[#881337] border-[#F5C2CC]"
                : "bg-[#F8F5EE] text-[#455956] border-[#DFD6C7]"
            }`}
          >
            {strippedQuotesCount} stripped
          </span>
        </div>
        <div className="text-[10.5px] text-[#6B7C78] mt-1 truncate">
          Verbatim quotes paired with HTTP timestamps
        </div>
      </div>

      {/* 3. Unit Economics Guardrail (Burnished Ochre Semantic Strip) */}
      <div className="animate-enter-delay-2 editorial-card rounded-xl p-3 border-t-2 border-t-[#C47D18] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] uppercase tracking-[0.11em] font-bold text-[#455956]">
            Safe Margin Ceiling
          </span>
          <span className="w-6 h-6 rounded-lg bg-[#FCF6E8] border border-[#EAD29C] text-[#C47D18] flex items-center justify-center">
            <Coins className="w-3 h-3" />
          </span>
        </div>
        <div className="mt-1.5 flex items-baseline justify-between gap-2">
          <span className="font-mono text-xl font-bold text-[#0C2422] tnum">€{computedMaxSafeCpa}</span>
          <span className="text-[10.5px] font-mono font-bold px-2 py-0.5 rounded-md bg-[#FCF6E8] text-[#78490A] border border-[#EAD29C]">
            Rev ≤ {computedMaxSafeRev}%
          </span>
        </div>
        <div className="text-[10.5px] text-[#6B7C78] mt-1 font-mono truncate">
          €{profile.ltv_eur} × {profile.gross_margin_pct}% × {(runParams.risk_buffer * 100).toFixed(0)}% buffer
        </div>
      </div>

      {/* 4. Time Compression & Zero Spend (Signal Terracotta Semantic Strip) */}
      <div className="animate-enter-delay-3 editorial-card rounded-xl p-3 border-t-2 border-t-[#D9482B] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] uppercase tracking-[0.11em] font-bold text-[#455956]">
            Time Compression &amp; Spend
          </span>
          <span className="w-6 h-6 rounded-lg bg-[#FDF2EE] border border-[#F5C7BA] text-[#D9482B] flex items-center justify-center">
            <Clock className="w-3 h-3" />
          </span>
        </div>
        <div className="mt-1.5 flex items-baseline justify-between gap-2">
          <span className="font-mono text-xl font-bold text-[#0C2422] tnum">
            {hasDuration ? `${agentDurationSecs.toFixed(1)}s` : `${baselineMins}m base`}
          </span>
          <div className="flex items-center gap-1">
            {compressionRatio && (
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-[#EEF8F2] text-[#0D4A31] border border-[#B8DFC9]">
                {compressionRatio}×
              </span>
            )}
            <span className="text-[10.5px] font-mono font-bold px-2 py-0.5 rounded-md bg-[#FDF2EE] text-[#982510] border border-[#F5C7BA]">
              ${aiSpend}
            </span>
          </div>
        </div>
        <div className="text-[10.5px] text-[#6B7C78] mt-1 font-mono truncate">
          {hasDuration
            ? `${baselineMins}m manual → ${agentDurationSecs.toFixed(1)}s (${activeUsage?.total_tokens ? `${activeUsage.total_tokens.toLocaleString()} tok` : "0-cost router"})`
            : `${baselineMins}m manual baseline · $0.00 open router`}
        </div>
      </div>
    </section>
  );
};
