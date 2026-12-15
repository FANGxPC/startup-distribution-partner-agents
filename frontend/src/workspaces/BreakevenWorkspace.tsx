import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BarChart3, Calculator, Check, ChevronDown, Copy, Euro, Loader2, Percent, Users, X } from "lucide-react";
import { ProfitChart } from "../components/ProfitChart";
import { AnimatedNumber } from "../components/motion/AnimatedNumber";
import { SpotlightCard } from "../components/motion/SpotlightCard";
import type {
  NegotiationResult,
  PartnerCandidate,
  ReachOverrides,
  RunParameters,
  SensitivityRow,
  StartupProfile,
} from "../types";
import { computeMarginLimits, evaluatePartnerQuoteClient } from "../utils/negotiationMath";

interface BreakevenWorkspaceProps {
  activeCandidates: PartnerCandidate[];
  profile: StartupProfile;
  runParams: RunParameters;
  negPartner: string;
  setNegPartner: (v: string) => void;
  negFee: number | null;
  setNegFee: (v: number | null) => void;
  negRev: number | null;
  setNegRev: (v: number | null) => void;
  negReach: string;
  setNegReach: (v: string) => void;
  negCtr: number | null;
  setNegCtr: (v: number | null) => void;
  negConv: number | null;
  setNegConv: (v: number | null) => void;
  negReply: string;
  setNegReply: (v: string) => void;
  negResult: NegotiationResult | null;
  negError: string;
  computing: boolean;
  onNegotiate: () => void;
  copiedId: string;
  onCopy: (id: string, text: string) => void;
  reachOverrides?: ReachOverrides;
  onUpdateReachOverride?: (partnerId: string, reach: number | null) => void;
  selectedCandidateId?: string | null;
}

const CTR_AXES = [0.5, 1.0, 2.0, 3.5];
const CONV_AXES = [1.0, 2.0, 3.0, 5.0];

function parseReachValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num);
}

export const BreakevenWorkspace: React.FC<BreakevenWorkspaceProps> = ({
  activeCandidates,
  profile,
  runParams,
  negPartner,
  setNegPartner,
  negFee,
  setNegFee,
  negRev,
  setNegRev,
  negReach,
  setNegReach,
  negCtr,
  setNegCtr,
  negConv,
  setNegConv,
  negReply,
  setNegReply,
  negResult,
  negError,
  computing,
  onNegotiate,
  copiedId,
  onCopy,
  reachOverrides,
  onUpdateReachOverride,
  selectedCandidateId,
}) => {
  const [localCandidateId, setLocalCandidateId] = useState<string | null>(selectedCandidateId ?? null);
  const [showAllRows, setShowAllRows] = useState(false);

  useEffect(() => {
    if (selectedCandidateId !== undefined) setLocalCandidateId(selectedCandidateId);
  }, [selectedCandidateId]);

  const parsedNegReach = parseReachValue(negReach);

  const marginLimits = useMemo(() => computeMarginLimits(profile, runParams), [profile, runParams]);

  const clientResult = useMemo(
    () =>
      evaluatePartnerQuoteClient({
        partnerName: negPartner || "Partner Channel",
        askedFlatFeeEur: negFee ?? 0,
        askedRevSharePct: negRev ?? 0,
        estimatedReach: parsedNegReach,
        assumedCtrPct: negCtr,
        assumedSignupConvPct: negConv,
        profile,
        params: runParams,
      }),
    [negPartner, negFee, negRev, parsedNegReach, negCtr, negConv, profile, runParams]
  );

  const serverMatchesCurrent = useMemo(() => {
    if (!negResult) return false;
    const samePartner = negResult.partner_name.trim() === (negPartner || "Partner Channel").trim();
    if (negFee === null || negRev === null) return false;
    const sameFee = Math.abs(negResult.asked_flat_fee_eur - Math.max(0, negFee)) < 0.01;
    const sameRev = Math.abs(negResult.asked_rev_share_pct - Math.max(0, negRev)) < 0.01;
    const serverReach = negResult.reach_known && negResult.estimated_reach ? negResult.estimated_reach : null;
    const sameCtr = (negResult.assumed_ctr_pct ?? null) === negCtr;
    const sameConv = (negResult.assumed_signup_conv_pct ?? null) === negConv;
    return samePartner && sameFee && sameRev && serverReach === parsedNegReach && sameCtr && sameConv;
  }, [negResult, negPartner, negFee, negRev, negCtr, negConv, parsedNegReach]);

  const activeResult: NegotiationResult = useMemo(() => {
    if (serverMatchesCurrent && negResult) {
      return { ...clientResult, counter_draft: negResult.counter_draft ?? null };
    }
    return clientResult;
  }, [clientResult, serverMatchesCurrent, negResult]);

  const displayedCounter = serverMatchesCurrent ? activeResult.counter_draft ?? null : null;

  const matrixLookup = useMemo(() => {
    const map = new Map<string, SensitivityRow>();
    for (const row of activeResult.sensitivity_table || []) {
      map.set(`${row.ctr_pct}-${row.conv_pct}`, row);
    }
    return map;
  }, [activeResult.sensitivity_table]);

  // Paired bar panel: per-conversion bars beside the frontier curve.
  // Known reach -> net EUR from the sensitivity matrix at the nearest CTR axis.
  // Unknown reach -> break-even reach required at each conversion (current CTR).
  const assumedCtr = negCtr ?? 0;
  const assumedConv = negConv ?? 0;
  const assumptionsProvided = negCtr !== null && negConv !== null;
  const profileEconomicsProvided = profile.ltv_eur > 0 && profile.gross_margin_pct > 0;
  const quoteProvided = negPartner.trim().length > 0 && negFee !== null && negRev !== null;
  const canEvaluate = profileEconomicsProvided && quoteProvided;

  const nearestCtrAxis = CTR_AXES.reduce(
    (best, c) => (Math.abs(c - assumedCtr) < Math.abs(best - assumedCtr) ? c : best),
    CTR_AXES[0]
  );
  const pairedBars = CONV_AXES.map((conv) => ({
    conv,
    net: matrixLookup.get(`${nearestCtrAxis}-${conv}`)?.net_profit_eur ?? 0,
    reqReach:
      assumedCtr > 0 && conv > 0
        ? activeResult.required_break_even_signups / ((assumedCtr / 100) * (conv / 100))
        : 0,
  }));
  const pairedActiveIdx = CONV_AXES.reduce(
    (bestIdx, conv, i) => (Math.abs(conv - assumedConv) < Math.abs(CONV_AXES[bestIdx] - assumedConv) ? i : bestIdx),
    0
  );
  const pairedMax = Math.max(
    1,
    ...pairedBars.map((b) => (activeResult.reach_known ? Math.abs(b.net) : b.reqReach))
  );
  const formatReach = (v: number) =>
    v >= 1000 ? `${(v / 1000).toFixed(1).replace(/\.0$/, "")}k` : `${Math.round(v)}`;

  const handleReachChange = (rawVal: string) => {
    setNegReach(rawVal);
    const nextReach = parseReachValue(rawVal);
    if (localCandidateId) {
      const matched = activeCandidates.find((c) => c.id === localCandidateId);
      if (!matched || matched.name === negPartner) {
        onUpdateReachOverride?.(localCandidateId, nextReach);
      }
    }
  };

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
      {/* LEFT COLUMN (36%): Quote Controls */}
      <section className="paper-pane lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-700/[0.15] flex flex-col min-h-0 lg:h-full lg:overflow-y-auto p-6 space-y-5">
        <div className="pb-3 border-b border-slate-700/[0.15]">
          <h2 className="font-display text-[22px] font-bold tracking-tight text-[#17243d]">
            Offer calculator
          </h2>
          {profileEconomicsProvided ? (
            <p className="font-mono text-[11px] text-[#5c6770] mt-1 tnum">
              €{marginLimits.gp_per_signup_eur.toFixed(2)} gross profit / signup · Safe CPA{" "}
              <span className="text-[#17243d] font-semibold">€{marginLimits.max_safe_cpa_eur.toFixed(2)}</span>
            </p>
          ) : (
            <p className="text-[11px] text-[#68727D] mt-1">Add customer value and gross margin in Startup setup to calculate safe offer limits.</p>
          )}
          <p className="text-[12px] leading-relaxed text-[#5c6770] mt-2">
            Enter the partner's ask — the verdict updates as you type.
          </p>
        </div>

        {/* Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
          {activeCandidates.length > 0 && (
            <select
              aria-label="Import a scanned channel"
              value={localCandidateId && activeCandidates.some((c) => c.id === localCandidateId) ? localCandidateId : ""}
              onChange={(e) => {
                const cand = activeCandidates.find((c) => c.id === e.target.value);
                if (cand) {
                  setLocalCandidateId(cand.id);
                  setNegPartner(cand.name);
                  const overrideReach =
                    reachOverrides && cand.id in reachOverrides
                      ? reachOverrides[cand.id]
                      : cand.estimated_reach ?? null;
                  setNegReach(overrideReach && overrideReach > 0 ? String(overrideReach) : "");
                }
              }}
              className="input-clean h-8.5 px-2.5 text-xs outline-none"
            >
              <option value="">Import scanned channel...</option>
              {activeCandidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}

        </div>

        <div className="space-y-3.5 text-xs pt-2 border-t border-slate-700/[0.15]">
          <div>
            <label htmlFor="calc-partner" className="block text-[11px] font-medium text-[#5c6770] mb-1">
              Partner Channel
            </label>
            <input
              id="calc-partner"
              aria-label="Partner channel"
              value={negPartner}
              onChange={(e) => setNegPartner(e.target.value)}
              placeholder="Partner or channel name"
              className="input-clean w-full h-8.5 px-3 text-xs outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="calc-fee" className="block text-[11px] font-medium text-[#5c6770] mb-1">
                Flat Fee Ask (€)
              </label>
              <input
                id="calc-fee"
                type="number"
                aria-label="Flat fee ask in euros"
                min={0}
                value={negFee ?? ""}
                onChange={(e) => setNegFee(e.target.value === "" ? null : Math.max(0, Number(e.target.value)))}
                className="input-clean w-full h-8.5 px-2.5 text-xs font-mono outline-none"
              />
            </div>

            <div>
              <label htmlFor="calc-rev" className="block text-[11px] font-medium text-[#5c6770] mb-1">
                Rev-Share (%)
              </label>
              <input
                id="calc-rev"
                type="number"
                aria-label="Revenue share percentage"
                min={0}
                max={100}
                step={0.5}
                value={negRev ?? ""}
                onChange={(e) => setNegRev(e.target.value === "" ? null : Math.max(0, Number(e.target.value)))}
                className="input-clean w-full h-8.5 px-2.5 text-xs font-mono outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="calc-reach" className="block text-[11px] font-medium text-[#5c6770] mb-1">
                Reach (blank = unknown)
              </label>
              <input
                id="calc-reach"
                type="number"
                aria-label="Audience reach, blank means unknown"
                min={0}
                step={500}
                placeholder="unknown"
                value={negReach}
                onChange={(e) => handleReachChange(e.target.value)}
                className="input-clean w-full h-8.5 px-2.5 text-xs font-mono outline-none"
              />
              {parsedNegReach !== null && localCandidateId && (
                <p className="mt-1.5 flex items-center gap-1.5 font-mono text-[11.5px] text-[#0E7A52]">
                  Reach entered · {parsedNegReach.toLocaleString()}
                  <button
                    type="button"
                    onClick={() => handleReachChange("")}
                    aria-label="Clear reach"
                    className="inline-flex items-center gap-0.5 text-[#17243d] hover:underline cursor-pointer"
                  >
                    <X className="w-3 h-3" /> Clear
                  </button>
                </p>
              )}
            </div>

            <div>
              <label htmlFor="calc-ctr" className="block text-[11px] font-medium text-[#5c6770] mb-1">
                CTR assumption (%)
              </label>
              <input
                id="calc-ctr"
                type="number"
                aria-label="Click-through rate percent"
                min={0}
                step={0.2}
                value={negCtr ?? ""}
                placeholder="unknown"
                onChange={(e) => setNegCtr(e.target.value === "" ? null : Math.max(0, Number(e.target.value)))}
                className="input-clean w-full h-8.5 px-2.5 text-xs font-mono outline-none"
              />
            </div>
          </div>

          <div>
            <div>
              <label htmlFor="calc-conv" className="block text-[11px] font-medium text-[#5c6770] mb-1">
                Click-to-paid conversion assumption (%)
              </label>
              <input
                id="calc-conv"
                type="number"
                aria-label="Click-to-paid conversion percent"
                min={0}
                step={0.2}
                value={negConv ?? ""}
                placeholder="unknown"
                onChange={(e) => setNegConv(e.target.value === "" ? null : Math.max(0, Number(e.target.value)))}
                className="input-clean w-full h-8.5 px-2.5 text-xs font-mono outline-none"
              />
            </div>
            <p className="-mt-2 text-[10.5px] leading-relaxed text-[#68727D]">
              Leave unknown unless you have a defensible estimate. These are planning assumptions, not observed results.
            </p>
          </div>

          <div>
            <label htmlFor="calc-reply" className="block text-[11px] font-medium text-[#5c6770] mb-1">
              Partner quote notes (optional)
            </label>
            <textarea
              id="calc-reply"
              aria-label="Partner quote note"
              rows={2}
              value={negReply}
              onChange={(e) => setNegReply(e.target.value)}
              placeholder="Record the actual terms the partner shared."
              className="input-clean w-full px-3 py-2 text-xs outline-none"
            />
          </div>

          {negError && (
            <div role="alert" className="p-2.5 rounded-lg bg-[#D63A2A]/12 border border-[#D63A2A]/35 text-xs text-[#C22E1E]">
              {negError}
            </div>
          )}

          <button
            type="button"
            onClick={onNegotiate}
            disabled={computing || !quoteProvided || !profileEconomicsProvided}
            className="btn-primary w-full h-9 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {computing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Calculator className="w-3.5 h-3.5" />}
            Check offer &amp; draft a reply
          </button>
        </div>
      </section>

      {/* RIGHT COLUMN (64%): Profit Curves, Sensitivity Grid & Counter-Offer */}
      <section className="lg:col-span-8 flex flex-col min-h-0 lg:h-full lg:overflow-y-auto p-6 sm:p-8">
        {!canEvaluate ? (
          <div className="max-w-xl my-auto rounded-xl border border-slate-700/[0.15] bg-white/60 p-5">
            <h3 className="font-display text-[16px] font-semibold text-[#17243d]">Add the real quote to calculate.</h3>
            <p className="mt-2 text-[12px] leading-relaxed text-[#5c6770]">
              Enter the partner, flat fee, and revenue share. Use 0 for a term they did not include. Your customer value and gross margin are also needed for a safe offer check.
            </p>
          </div>
        ) : parsedNegReach !== null && !assumptionsProvided ? (
          <div className="max-w-2xl my-auto space-y-4">
            <div>
              <h3 className="font-display text-[18px] font-semibold text-[#17243d]">Quote and margin check</h3>
              <p className="mt-1 text-[12px] leading-relaxed text-[#5c6770]">
                The break-even signup count uses the entered fee and your gross profit per signup. A return forecast is unavailable until both rate assumptions are provided.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <SpotlightCard className="p-4">
                <p className="text-[11px] font-medium text-[#5c6770]">Paid signups to break even</p>
                <p className="stat-number text-[#17243d] mt-1.5"><AnimatedNumber value={activeResult.required_break_even_signups} decimals={2} /></p>
                <p className="mt-1 text-[11px] text-[#5c6770]">€{activeResult.gp_per_signup_eur.toFixed(2)} gross profit per signup</p>
              </SpotlightCard>
              <SpotlightCard className="p-4">
                <p className="text-[11px] font-medium text-[#5c6770]">Safe cost per paid signup</p>
                <p className="stat-number text-[#17243d] mt-1.5">€{activeResult.max_safe_bounty_per_signup_eur.toFixed(2)}</p>
                <p className="mt-1 text-[11px] text-[#5c6770]">Based on your margin limit</p>
              </SpotlightCard>
            </div>
            <p role="status" className="rounded-xl border border-[#DED9CC] bg-[#F7F4EC] px-4 py-3 text-[12px] leading-relaxed text-[#716343]">
              Reach is recorded, but click-through and signup conversion are unknown. Add defensible assumptions to calculate a projection; otherwise keep the outcome unknown.
            </p>
          </div>
        ) : (
        <div className="max-w-5xl space-y-6">
          {/* 3-Metric Animated Verdict Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <SpotlightCard className="p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#5c6770]">
                <Users className="w-3.5 h-3.5" aria-hidden="true" /> Break-even signups
              </div>
              <div className="stat-number text-[#17243d] mt-1.5">
                <AnimatedNumber value={activeResult.required_break_even_signups} decimals={2} />
              </div>
              <div className="font-mono text-[11.5px] text-[#5c6770] mt-0.5">
                GP €{activeResult.gp_per_signup_eur.toFixed(2)} / signup
              </div>
            </SpotlightCard>

            <SpotlightCard className="p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#5c6770]">
                <Percent className="w-3.5 h-3.5" aria-hidden="true" /> Required conversion
              </div>
              <div className="stat-number text-[#17243d] mt-1.5 tnum">
                {activeResult.required_break_even_conv_pct !== null &&
                activeResult.required_break_even_conv_pct !== undefined ? (
                  <AnimatedNumber value={activeResult.required_break_even_conv_pct} decimals={2} suffix="%" />
                ) : (
                  <span className="font-display text-[17px] font-semibold tracking-tight text-[#5c6770]">
                    Needs reach
                  </span>
                )}
              </div>
              <div className="font-mono text-[11.5px] text-[#5c6770] mt-0.5">
                {activeResult.required_safe_conv_pct
                  ? `Safe w/ buffer: ${activeResult.required_safe_conv_pct}%`
                  : `Rev cap <= ${marginLimits.max_safe_rev_share_pct}%`}
              </div>
            </SpotlightCard>

            <SpotlightCard
              spotColor="rgba(62, 207, 142, 0.18)"
              className="p-4 !border-[#1FA36B]/30 !bg-[#1FA36B]/[0.06]"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#0B7A55]">
                <Euro className="w-3.5 h-3.5" aria-hidden="true" /> Max safe flat fee
              </div>
              <div className="stat-number text-[#0E7A52] mt-1.5 tnum">
                {activeResult.max_safe_flat_fee_eur !== null &&
                activeResult.max_safe_flat_fee_eur !== undefined ? (
                  <AnimatedNumber value={activeResult.max_safe_flat_fee_eur} prefix="€" />
                ) : (
                  <span className="font-display text-[17px] font-semibold tracking-tight text-[#5c6770]">
                    Needs reach
                  </span>
                )}
              </div>
              <div className="font-mono text-[11.5px] text-[#0B7A55]/85 mt-0.5">
                Max Bounty: €{activeResult.max_safe_bounty_per_signup_eur.toFixed(2)}/signup
              </div>
            </SpotlightCard>
          </div>

          <div
            className={`p-3.5 rounded-xl border text-[12.5px] font-medium leading-relaxed ${
              !activeResult.reach_known
                ? "bg-[#9A621F]/[0.07] border-[#9A621F]/30 text-[#8A551C]"
                : activeResult.is_profitable_at_ask
                ? "bg-[#1FA36B]/10 border-[#1FA36B]/35 text-[#0B7A55]"
                : "bg-[#D63A2A]/10 border-[#D63A2A]/35 text-[#C22E1E]"
            }`}
          >
            <p className="max-w-[88ch]">{activeResult.recommendation}</p>
          </div>

          {assumptionsProvided && (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-stretch">
            <div className="xl:col-span-2 min-w-0">
              <ProfitChart
                reach={parsedNegReach ?? 0}
                ctrPct={assumedCtr}
                ltvEur={profile.ltv_eur}
                marginPct={profile.gross_margin_pct}
                askedFee={negFee ?? 0}
                maxSafeFee={activeResult.max_safe_flat_fee_eur ?? 0}
                assumedConvPct={assumedConv}
                askedRevPct={negRev ?? 0}
                maxSafeRevPct={marginLimits.max_safe_rev_share_pct}
                gpPerSignupEur={activeResult.gp_per_signup_eur}
                riskBuffer={runParams.risk_buffer}
                reachKnown={activeResult.reach_known}
              />
            </div>

            <SpotlightCard className="p-4 flex flex-col">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#5c6770]">
                <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                {activeResult.reach_known ? "Net profit by conversion" : "Break-even reach by conversion"}
              </div>
              <div className="mt-1.5 flex items-baseline flex-wrap gap-x-2">
                <span className="font-display text-[24px] leading-none font-bold text-[#17243d] tnum">
                  {activeResult.reach_known
                    ? `${pairedBars[pairedActiveIdx].net < 0 ? "-" : ""}€${Math.abs(pairedBars[pairedActiveIdx].net).toFixed(0)}`
                    : formatReach(pairedBars[pairedActiveIdx].reqReach)}
                </span>
                <span className="text-[11px] text-[#5c6770]">
                  {activeResult.reach_known
                    ? `at ${CONV_AXES[pairedActiveIdx]}% conv · ${nearestCtrAxis}% CTR`
                    : `reach needed at ${CONV_AXES[pairedActiveIdx]}% conv`}
                </span>
              </div>

              <div
                className="mt-4 flex flex-1 items-end gap-3"
                role="img"
                aria-label={
                  activeResult.reach_known
                    ? `Net profit at the asked fee across conversion rates 1, 2, 3 and 5 percent, at ${nearestCtrAxis}% CTR.`
                    : `Break-even reach needed at conversion rates 1, 2, 3 and 5 percent, at your current ${assumedCtr}% CTR.`
                }
              >
                {pairedBars.map((b, i) => {
                  const known = activeResult.reach_known;
                  const val = known ? Math.abs(b.net) : b.reqReach;
                  const hPct = Math.max(6, Math.round((val / pairedMax) * 100));
                  const isActive = i === pairedActiveIdx;
                  const color = known
                    ? b.net >= 0
                      ? "#1FA36B"
                      : "#D63A2A"
                    : isActive
                    ? "#5342BD"
                    : "#066747";
                  return (
                    <div key={b.conv} className="flex flex-1 flex-col items-center gap-1.5 min-w-0">
                      <span
                        className={`font-mono text-[11px] tnum ${
                          isActive ? "text-[#17243d] font-semibold" : "text-[#5c6770]"
                        }`}
                      >
                        {known
                          ? `${b.net < 0 ? "-" : ""}€${Math.abs(b.net).toFixed(0)}`
                          : formatReach(b.reqReach)}
                      </span>
                      <div className="relative flex h-[124px] w-full items-end justify-center border-b border-slate-700/20 border-t border-slate-700/20 py-2">
                        <hr className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-px bg-slate-700/[0.3] border-0" />
                        <div
                          className={`w-full max-w-[30px] rounded-t-md ${isActive ? "ring-1 ring-white/50" : ""}`}
                          style={{ height: `${hPct}%`, background: color, opacity: isActive ? 1 : 0.65 }}
                        />
                        <hr className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full h-px bg-slate-700/[0.3] border-0" />
                      </div>
                      <span
                        className={`text-[11.5px] ${
                          isActive ? "text-[#17243d] font-semibold" : "text-[#5c6770]"
                        }`}
                      >
                        {b.conv}%
                      </span>
                    </div>
                  );
                })}
              </div>

              <p className="mt-3 text-[11.5px] leading-snug text-[#5c6770]">
                {activeResult.reach_known
                  ? "Net EUR at the asked fee across conversion rates (nearest CTR axis)."
                  : "Reach needed to break even at each conversion rate, at your current CTR. Higher conversion lowers the bar."}
              </p>
            </SpotlightCard>
          </div>
          )}

          {activeResult.sensitivity_table && activeResult.sensitivity_table.length > 0 && (
            <SpotlightCard className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-xs font-semibold text-[#17243d]">
                  CTR x Conversion Sensitivity
                </div>
                <button
                  type="button"
                  aria-expanded={showAllRows}
                  onClick={() => setShowAllRows((v) => !v)}
                  className="btn-secondary px-2.5 py-1 text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <motion.span
                    animate={{ rotate: showAllRows ? 180 : 0 }}
                    transition={{ duration: 0.2 }}
                    className="inline-flex"
                  >
                    <ChevronDown className="w-3 h-3 text-[#17243d]" />
                  </motion.span>
                  {showAllRows ? "Hide 16-Row Table" : "16-Row Table"}
                </button>
              </div>

              <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="CTR by conversion sensitivity table">
                <table className="w-full border-separate border-spacing-1.5 text-[12px]">
                  <thead>
                    <tr className="text-[#5c6770] font-mono">
                      <th className="text-left px-2 py-1">CTR \ Conv</th>
                      {CONV_AXES.map((conv) => (
                        <th key={conv} className="text-center px-2 py-1">
                          {conv}%
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {CTR_AXES.map((ctr) => (
                      <tr key={ctr}>
                        <td className="px-2 py-1 font-mono font-semibold text-[#101c30] whitespace-nowrap">
                          {ctr}% CTR
                        </td>
                        {CONV_AXES.map((conv) => {
                          const cell = matrixLookup.get(`${ctr}-${conv}`);
                          if (!cell) return <td key={conv} />;
                          const cls = cell.within_safe_buffer
                            ? "heatmap-cell-safe"
                            : cell.net_profit_eur >= 0
                            ? "heatmap-cell-warn"
                            : "heatmap-cell-danger";
                          const isNear = Math.abs(ctr - assumedCtr) <= 0.3 && Math.abs(conv - assumedConv) <= 0.55;
                          return (
                            <td
                              key={conv}
                              className={`rounded-lg border px-2 py-1.5 text-center font-mono tnum transition-transform ${cls} ${
                                isNear ? "ring-2 ring-[#17243d] shadow-[0_0_12px_rgba(23, 36, 61, 0.3)]" : ""
                              }`}
                            >
                              <div className="font-semibold">
                                {cell.net_profit_eur >= 0 ? "+" : "-"}€{Math.abs(cell.net_profit_eur).toFixed(0)}
                              </div>
                              <div className="text-[11px] opacity-80">{cell.expected_paid_signups} signups</div>
                              <span className="sr-only">
                                {cell.within_safe_buffer
                                  ? "Within safe buffer"
                                  : cell.net_profit_eur >= 0
                                  ? "Profitable but outside safe buffer"
                                  : "Loss"}
                                {isNear ? ", near current assumptions" : ""}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <AnimatePresence initial={false}>
                {showAllRows && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="rounded-lg border border-slate-700/[0.19] overflow-x-auto bg-[#f8f8f5]" tabIndex={0} role="region" aria-label="Sensitivity details table">
                      <table className="w-full text-[12px] text-left font-mono">
                        <thead className="bg-slate-700/[0.07] border-b border-slate-700/[0.15] text-[#5c6770]">
                          <tr>
                            <th className="px-2.5 py-2">CTR</th>
                            <th className="px-2.5 py-2">Conv</th>
                            <th className="px-2.5 py-2">Clicks</th>
                            <th className="px-2.5 py-2">Signups</th>
                            <th className="px-2.5 py-2">GP</th>
                            <th className="px-2.5 py-2">Net</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-700/[0.11] text-[#101c30]">
                          {activeResult.sensitivity_table.map((r, i) => (
                            <tr key={i} className="hover:bg-slate-700/[0.06]">
                              <td className="px-2.5 py-1.5">{r.ctr_pct}%</td>
                              <td className="px-2.5 py-1.5">{r.conv_pct}%</td>
                              <td className="px-2.5 py-1.5">{r.expected_clicks}</td>
                              <td className="px-2.5 py-1.5">{r.expected_paid_signups}</td>
                              <td className="px-2.5 py-1.5">€{r.expected_gross_profit_eur}</td>
                              <td className={`px-2.5 py-1.5 font-semibold ${r.net_profit_eur >= 0 ? "text-[#0E7A52]" : "text-[#C22E1E]"}`}>
                                €{r.net_profit_eur}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </SpotlightCard>
          )}

          {displayedCounter ? (
            <SpotlightCard
              spotColor="rgba(23, 36, 61, 0.2)"
              className="p-4 !border-[#17243d]/35 space-y-2.5 text-xs"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-mono text-[11px] text-[#17243d] font-semibold">
                  {displayedCounter.counter_offer_summary}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onCopy(
                      "counter-draft",
                      `Subject: ${displayedCounter.reply_subject}\n\n${displayedCounter.reply_body}`
                    )
                  }
                  className="btn-secondary px-2.5 py-1 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedId === "counter-draft" ? <Check className="w-3 h-3 text-[#0E7A52]" /> : <Copy className="w-3 h-3" />}
                  {copiedId === "counter-draft" ? "Copied" : "Copy Counter"}
                </button>
              </div>
              <div className="font-semibold text-[#3F3F46] max-w-[80ch]">{displayedCounter.reply_subject}</div>
              <p className="text-[#52525B] leading-relaxed max-w-[74ch]">{displayedCounter.reply_body}</p>
            </SpotlightCard>
          ) : activeResult.is_profitable_at_ask === false ? (
            <SpotlightCard className="p-4 text-xs text-[#52525B] leading-relaxed">
              Click <strong className="text-[#3F3F46]">Check offer &amp; draft a reply</strong> with a connected model in <strong className="text-[#3F3F46]">Model setup</strong> to generate a custom counter-offer reply based on these exact break-even caps.
            </SpotlightCard>
          ) : null}
        </div>
        )}
      </section>
    </div>
  );
};
