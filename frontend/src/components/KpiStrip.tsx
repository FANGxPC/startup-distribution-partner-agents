import React from "react";
import { Clock, Coins, Radio, ShieldCheck } from "lucide-react";
import type { RunParameters, StartupProfile, UsageSummary } from "../types";

interface KpiStripProps {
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
}) => {
  return (
    <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {/* 1. Active Channels (Emerald Semantic Strip) */}
      <div className="animate-enter editorial-card rounded-2xl p-4 border-t-2 border-t-[#157A52] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] uppercase tracking-[0.11em] font-bold text-[#455956]">
            Active Verified Channels
          </span>
          <span className="w-7 h-7 rounded-lg bg-[#EEF8F2] border border-[#B8DFC9] text-[#157A52] flex items-center justify-center">
            <Radio className="w-3.5 h-3.5" />
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline justify-between gap-2">
          <span className="font-mono text-2xl font-bold text-[#0C2422] tabular-nums">
            {activeCandidatesCount > 0 ? `${viableCandidatesCount} / ${activeCandidatesCount}` : "—"}
          </span>
          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-[#EEF8F2] text-[#0D4A31] border border-[#B8DFC9]">
            ≤ {inactiveCutoffDays}d active
          </span>
        </div>
        <div className="text-[11px] text-[#6B7C78] mt-1.5">
          {activeCandidatesCount > 0 ? "HTTP 200 RSS & editorial feeds verified" : "Run a scan to audit live feeds"}
        </div>
      </div>

      {/* 2. Grounding Integrity (Forest Spruce + Crimson Stripped Pill) */}
      <div className="animate-enter-delay-1 editorial-card rounded-2xl p-4 border-t-2 border-t-[#0C2422] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] uppercase tracking-[0.11em] font-bold text-[#455956]">
            Evidence Grounding
          </span>
          <span className="w-7 h-7 rounded-lg bg-[#F2EDE3] border border-[#DED5C5] text-[#0C2422] flex items-center justify-center">
            <ShieldCheck className="w-3.5 h-3.5" />
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline justify-between gap-2">
          <span className="font-mono text-2xl font-bold text-[#0C2422] tabular-nums">
            {activeCandidatesCount > 0 ? `${verifiedClaimsTotal}` : "—"}
          </span>
          <span
            className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-md border ${
              strippedQuotesCount > 0
                ? "bg-[#FDF1F3] text-[#881337] border-[#F5C2CC]"
                : "bg-[#F8F5EE] text-[#455956] border-[#DFD6C7]"
            }`}
          >
            {strippedQuotesCount} stripped
          </span>
        </div>
        <div className="text-[11px] text-[#6B7C78] mt-1.5">
          Verbatim quotes paired with HTTP fetch timestamps
        </div>
      </div>

      {/* 3. Unit Economics Guardrail (Burnished Ochre Semantic Strip) */}
      <div className="animate-enter-delay-2 editorial-card rounded-2xl p-4 border-t-2 border-t-[#C47D18] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] uppercase tracking-[0.11em] font-bold text-[#455956]">
            Safe Margin Ceiling
          </span>
          <span className="w-7 h-7 rounded-lg bg-[#FCF6E8] border border-[#EAD29C] text-[#C47D18] flex items-center justify-center">
            <Coins className="w-3.5 h-3.5" />
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline justify-between gap-2">
          <span className="font-mono text-2xl font-bold text-[#0C2422] tabular-nums">€{computedMaxSafeCpa}</span>
          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-[#FCF6E8] text-[#78490A] border border-[#EAD29C]">
            Rev ≤ {computedMaxSafeRev}%
          </span>
        </div>
        <div className="text-[11px] text-[#6B7C78] mt-1.5 font-mono">
          €{profile.ltv_eur} × {profile.gross_margin_pct}% × {(runParams.risk_buffer * 100).toFixed(0)}% buffer
        </div>
      </div>

      {/* 4. Execution Time & Zero Spend (Signal Terracotta Semantic Strip) */}
      <div className="animate-enter-delay-3 editorial-card rounded-2xl p-4 border-t-2 border-t-[#D9482B] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] uppercase tracking-[0.11em] font-bold text-[#455956]">
            Runtime &amp; AI Cost
          </span>
          <span className="w-7 h-7 rounded-lg bg-[#FDF2EE] border border-[#F5C7BA] text-[#D9482B] flex items-center justify-center">
            <Clock className="w-3.5 h-3.5" />
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline justify-between gap-2">
          <span className="font-mono text-2xl font-bold text-[#0C2422] tabular-nums">
            {agentDurationSecs ? `${agentDurationSecs.toFixed(1)}s` : "—"}
          </span>
          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-[#FDF2EE] text-[#982510] border border-[#F5C7BA]">
            ${(activeUsage?.estimated_cost_usd || 0).toFixed(2)} spend
          </span>
        </div>
        <div className="text-[11px] text-[#6B7C78] mt-1.5">
          {activeUsage?.total_tokens
            ? `${activeUsage.total_tokens.toLocaleString()} tokens (${activeUsage.cache_hits} cached)`
            : "0-cost open/free router + cache"}
        </div>
      </div>
    </section>
  );
};

