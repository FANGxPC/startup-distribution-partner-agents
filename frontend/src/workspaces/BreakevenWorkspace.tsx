import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { ProfitChart } from "../components/ProfitChart";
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
  negFee: number;
  setNegFee: (v: number) => void;
  negRev: number;
  setNegRev: (v: number) => void;
  negReach: string;
  setNegReach: (v: string) => void;
  negCtr: number;
  setNegCtr: (v: number) => void;
  negConv: number;
  setNegConv: (v: number) => void;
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

interface DemoScenario {
  id: string;
  label: string;
  partner: string;
  fee: number;
  rev: number;
  reach: string;
  ctr: number;
  conv: number;
  reply: string;
}

const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: "unknown-podcast",
    label: "Unknown-Reach Podcast Ask (€450)",
    partner: "DevTools Unfiltered Podcast",
    fee: 450,
    rev: 0,
    reach: "",
    ctr: 2.0,
    conv: 2.5,
    reply:
      "We don't share verified download counts publicly, but our flat host-read spot is €450/episode.",
  },
  {
    id: "overpriced-newsletter",
    label: "Overpriced Newsletter (€1,200 @ 5k)",
    partner: "SaaS Growth Weekly",
    fee: 1200,
    rev: 0,
    reach: "5000",
    ctr: 2.0,
    conv: 2.5,
    reply:
      "Our newsletter goes to 5,000 B2B operators. A primary sponsored slot is €1,200 flat.",
  },
  {
    id: "safe-rev-share",
    label: "Safe Rev-Share Swap (€0 + 18%)",
    partner: "OpenSource Dispatch",
    fee: 0,
    rev: 18,
    reach: "6500",
    ctr: 2.0,
    conv: 2.5,
    reply:
      "Happy to run a performance partnership at 18% rev-share with zero upfront flat fee.",
  },
];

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

  const effectiveCandidateId = localCandidateId;
  const parsedNegReach = parseReachValue(negReach);

  const marginLimits = useMemo(
    () => computeMarginLimits(profile, runParams),
    [profile, runParams]
  );

  const clientResult = useMemo(
    () =>
      evaluatePartnerQuoteClient({
        partnerName: negPartner || "Partner Channel",
        askedFlatFeeEur: negFee,
        askedRevSharePct: negRev,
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
    const sameFee = Math.abs(negResult.asked_flat_fee_eur - (Number.isFinite(negFee) ? Math.max(0, negFee) : 0)) < 0.01;
    const sameRev = Math.abs(negResult.asked_rev_share_pct - (Number.isFinite(negRev) ? Math.max(0, negRev) : 0)) < 0.01;
    const serverReach = negResult.reach_known && negResult.estimated_reach ? negResult.estimated_reach : null;
    const sameReach = serverReach === parsedNegReach;
    const sameCtr = Math.abs((negResult.assumed_ctr_pct ?? 0) - negCtr) < 0.01;
    const sameConv = Math.abs((negResult.assumed_signup_conv_pct ?? 0) - negConv) < 0.01;
    return samePartner && sameFee && sameRev && sameReach && sameCtr && sameConv;
  }, [negResult, negPartner, negFee, negRev, parsedNegReach, negCtr, negConv]);

  const activeResult: NegotiationResult = useMemo(() => {
    if (serverMatchesCurrent && negResult) {
      return {
        ...clientResult,
        counter_draft: negResult.counter_draft ?? null,
      };
    }
    return clientResult;
  }, [clientResult, serverMatchesCurrent, negResult]);

  const fallbackCounterDraft = useMemo(() => {
    const safeCap = activeResult.max_safe_flat_fee_eur;
    const baseFee =
      safeCap !== null && safeCap !== undefined
        ? Math.round(safeCap * (runParams.counter_base_fee_ratio ?? 0.7))
        : 0;
    const bounty = activeResult.max_safe_bounty_per_signup_eur;
    const maxRev = marginLimits.max_safe_rev_share_pct;

    const summary = !activeResult.reach_known
      ? `€0 upfront + €${bounty.toFixed(0)}/paid signup (or ≤${maxRev.toFixed(1)}% rev-share)`
      : `€${baseFee} base + €${bounty.toFixed(0)}/paid signup (or ≤${maxRev.toFixed(1)}% rev-share)`;

    const subject = `Re: ${activeResult.partner_name} × ${profile.name} — Performance-Aligned Counter-Offer`;
    const body = !activeResult.reach_known
      ? `Thanks for sharing your flat rate of €${activeResult.asked_flat_fee_eur.toFixed(0)}. Because verified episode/issue reach isn't available yet, €${activeResult.asked_flat_fee_eur.toFixed(0)} upfront would require ${activeResult.required_break_even_signups.toFixed(2)} paid signups just to break even on our €${activeResult.gp_per_signup_eur.toFixed(2)} gross profit/signup. We'd love to start immediately with a €${bounty.toFixed(0)} performance bounty per paid signup (or ${maxRev.toFixed(1)}% capped rev-share) with full UTM tracking.`
      : `Thanks for sending your rate (€${activeResult.asked_flat_fee_eur.toFixed(0)} flat). At ${(activeResult.estimated_reach ?? 0).toLocaleString("en-US")} reach, our margin guardrail caps risk-adjusted flat spend at €${(safeCap ?? 0).toFixed(0)}. Instead of declining, we'd love to propose €${baseFee} guaranteed base + €${bounty.toFixed(0)} per verified paid signup (or ≤${maxRev.toFixed(1)}% rev-share), giving you higher upside if conversion beats ${negConv}%.`;

    return {
      counter_offer_summary: summary,
      reply_subject: subject,
      reply_body: body,
      isDeterministicPreview: true,
    };
  }, [activeResult, marginLimits.max_safe_rev_share_pct, negConv, profile.name, runParams.counter_base_fee_ratio]);

  const displayedCounter = activeResult.counter_draft
    ? { ...activeResult.counter_draft, isDeterministicPreview: false }
    : !activeResult.is_profitable_at_ask
    ? fallbackCounterDraft
    : null;

  const matrixLookup = useMemo(() => {
    const map = new Map<string, SensitivityRow>();
    for (const row of activeResult.sensitivity_table || []) {
      map.set(`${row.ctr_pct}-${row.conv_pct}`, row);
    }
    return map;
  }, [activeResult.sensitivity_table]);

  const handleReachChange = (rawVal: string) => {
    setNegReach(rawVal);
    const nextReach = parseReachValue(rawVal);
    if (effectiveCandidateId) {
      const matched = activeCandidates.find((c) => c.id === effectiveCandidateId);
      if (!matched || matched.name === negPartner) {
        onUpdateReachOverride?.(effectiveCandidateId, nextReach);
      }
    }
  };

  const applyScenario = (s: DemoScenario) => {
    setLocalCandidateId(null);
    setNegPartner(s.partner);
    setNegFee(s.fee);
    setNegRev(s.rev);
    setNegReach(s.reach);
    setNegCtr(s.ctr);
    setNegConv(s.conv);
    setNegReply(s.reply);
  };

  return (
    <section className="editorial-card rounded-2xl p-6 space-y-5 animate-enter">
      {/* Header + Candidate Import + Demo Scenario Chips */}
      <div className="space-y-3 pb-4 border-b border-[#EAE2D4]">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-display text-xl font-bold text-[#0C2422]">
                Break-Even Negotiation Desk
              </h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${
                  serverMatchesCurrent
                    ? "bg-[#EEF8F2] text-[#0D4A31] border-[#B8DFC9]"
                    : "bg-[#F8F5EE] text-[#455956] border-[#DFD6C7]"
                }`}
              >
                {serverMatchesCurrent ? "Server Verified (/api/negotiate)" : "Live 60fps Parity Math"}
              </span>
            </div>
            <p className="text-xs text-[#455956] mt-0.5">
              Stress-test sponsor quotes strictly against LTV gross margin (€
              {marginLimits.gp_per_signup_eur.toFixed(2)} GP/signup ·{" "}
              {Math.round(runParams.risk_buffer * 100)}% risk buffer). Reach stays “unknown” unless
              entered from verified partner data.
            </p>
          </div>

          {activeCandidates.length > 0 && (
            <select
              value={effectiveCandidateId && activeCandidates.some((c) => c.id === effectiveCandidateId) ? effectiveCandidateId : ""}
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
              className="h-9 px-3 rounded-xl bg-[#F8F5EE] border border-[#D7CEBF] text-xs font-semibold text-[#0C2422] outline-none"
            >
              <option value="">Import channel from live scan...</option>
              {activeCandidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.channel_type})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* 1-Click Demo Scenario Chips */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10.5px] uppercase tracking-wider font-bold text-[#6B7C78]">
            Demo Scenarios:
          </span>
          {DEMO_SCENARIOS.map((s) => {
            const isSelected =
              negPartner === s.partner &&
              negFee === s.fee &&
              negRev === s.rev &&
              negReach === s.reach;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => applyScenario(s)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                  isSelected
                    ? "bg-[#0C2422] text-[#F8F5EE] border-[#0C2422]"
                    : "bg-[#F8F5EE] text-[#112220] border-[#D7CEBF] hover:border-[#D9482B]"
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Controls Column */}
        <div className="xl:col-span-5 space-y-3.5">
          <div className="p-4 rounded-xl bg-[#F8F5EE] border border-[#E5DDD0] space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-[10.5px] uppercase tracking-wider font-bold text-[#455956]">
                Sponsor Quote &amp; Funnel Assumptions
              </div>
              <span className="text-[10.5px] font-mono text-[#6B7C78]">
                Max Rev Cap: {marginLimits.max_safe_rev_share_pct}%
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="col-span-2">
                <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">
                  Partner Channel
                </label>
                <input
                  value={negPartner}
                  onChange={(e) => setNegPartner(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-white border border-[#D7CEBF] text-xs text-[#112220] outline-none focus:border-[#D9482B]"
                />
              </div>

              <div>
                <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">
                  Flat Fee Ask (€)
                </label>
                <input
                  type="number"
                  min={0}
                  value={negFee}
                  onChange={(e) => setNegFee(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full h-9 px-3 rounded-lg bg-white border border-[#D7CEBF] text-xs font-mono text-[#112220] outline-none focus:border-[#D9482B]"
                />
                <input
                  type="range"
                  min={0}
                  max={2500}
                  step={50}
                  value={Math.min(2500, Math.max(0, negFee))}
                  onChange={(e) => setNegFee(Number(e.target.value))}
                  className="w-full mt-1.5 accent-[#D9482B] cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">
                  Rev-Share (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={negRev}
                  onChange={(e) => setNegRev(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full h-9 px-3 rounded-lg bg-white border border-[#D7CEBF] text-xs font-mono text-[#112220] outline-none focus:border-[#D9482B]"
                />
                <input
                  type="range"
                  min={0}
                  max={50}
                  step={1}
                  value={Math.min(50, Math.max(0, negRev))}
                  onChange={(e) => setNegRev(Number(e.target.value))}
                  className="w-full mt-1.5 accent-[#D9482B] cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">
                  Reach (blank = unknown)
                </label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  placeholder="unknown"
                  value={negReach}
                  onChange={(e) => handleReachChange(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-white border border-[#D7CEBF] text-xs font-mono text-[#112220] outline-none focus:border-[#D9482B]"
                />
              </div>

              <div>
                <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">
                  Assumed CTR ({negCtr}%)
                </label>
                <input
                  type="number"
                  min={0}
                  step={0.2}
                  value={negCtr}
                  onChange={(e) => setNegCtr(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full h-9 px-3 rounded-lg bg-white border border-[#D7CEBF] text-xs font-mono text-[#112220] outline-none focus:border-[#D9482B]"
                />
              </div>

              <div className="col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10.5px] uppercase font-bold text-[#455956]">
                    Assumed Click-to-Paid Conversion (%)
                  </label>
                  <span className="text-[11px] font-mono font-bold text-[#0C2422]">{negConv}%</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <input
                    type="range"
                    min={0.5}
                    max={8}
                    step={0.25}
                    value={Math.min(8, Math.max(0.5, negConv))}
                    onChange={(e) => setNegConv(Number(e.target.value))}
                    className="flex-1 accent-[#0C2422] cursor-pointer"
                  />
                  <input
                    type="number"
                    min={0}
                    step={0.2}
                    value={negConv}
                    onChange={(e) => setNegConv(Math.max(0, Number(e.target.value) || 0))}
                    className="w-20 h-9 px-2.5 rounded-lg bg-white border border-[#D7CEBF] text-xs font-mono text-[#112220] outline-none focus:border-[#D9482B]"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">
                Partner Reply Quote
              </label>
              <textarea
                rows={3}
                value={negReply}
                onChange={(e) => setNegReply(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white border border-[#D7CEBF] text-xs text-[#112220] outline-none focus:border-[#D9482B]"
              />
            </div>
          </div>

          {negError && (
            <div className="p-2.5 rounded-lg bg-[#FDF1F3] border border-[#F5C2CC] text-xs text-[#881337]">
              {negError}
            </div>
          )}

          <button
            onClick={onNegotiate}
            disabled={computing}
            className="cta-vermilion w-full h-10 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {computing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Calculator className="w-3.5 h-3.5" />
            )}
            Verify &amp; Draft Counter (/api/negotiate)
          </button>
        </div>

        {/* Visual Output Column */}
        <div className="xl:col-span-7 space-y-4">
          {/* Unknown-Reach Unit-Economics Floor Card */}
          {!activeResult.reach_known && (
            <div className="rounded-xl border border-[#EAD29C] bg-[#FCF6E8] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#C47D18] shrink-0" />
                  <span className="text-xs font-bold uppercase tracking-wider text-[#78490A]">
                    Unknown-Reach Unit-Economics Floor
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white border border-[#EAD29C] text-[#78490A]">
                  Zero Synthetic Reach Policy
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="p-2.5 rounded-lg bg-white border border-[#EAD29C]">
                  <div className="text-[10px] uppercase font-bold text-[#6B7C78]">GP / Signup</div>
                  <div className="font-mono font-bold text-base text-[#0C2422] mt-0.5 tnum">
                    €{activeResult.gp_per_signup_eur.toFixed(2)}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-[#B8DFC9]">
                  <div className="text-[10px] uppercase font-bold text-[#0D4A31]">Max Safe CPA</div>
                  <div className="font-mono font-bold text-base text-[#157A52] mt-0.5 tnum">
                    €{activeResult.max_safe_bounty_per_signup_eur.toFixed(2)}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-[#EAD29C]">
                  <div className="text-[10px] uppercase font-bold text-[#78490A]">Break-Even Signups</div>
                  <div className="font-mono font-bold text-base text-[#78490A] mt-0.5 tnum">
                    {activeResult.required_break_even_signups.toFixed(2)}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-[#DFD6C7]">
                  <div className="text-[10px] uppercase font-bold text-[#455956]">Safe Rev-Share Cap</div>
                  <div className="font-mono font-bold text-base text-[#0C2422] mt-0.5 tnum">
                    ≤{marginLimits.max_safe_rev_share_pct.toFixed(1)}%
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-lg bg-[#FDF1F3] border border-[#F5C2CC] text-[#881337]">
                  <div className="text-[10px] uppercase font-bold">Flat Fee Exposure</div>
                  <div className="font-semibold mt-0.5">
                    €{activeResult.asked_flat_fee_eur.toFixed(0)} upfront risk — requires{" "}
                    <span className="font-mono font-bold">
                      {activeResult.required_break_even_signups.toFixed(2)}
                    </span>{" "}
                    paid signups just to reach €0 margin.
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#EEF8F2] border border-[#B8DFC9] text-[#0D4A31]">
                  <div className="text-[10px] uppercase font-bold">Safe Bounty Alternative</div>
                  <div className="font-semibold mt-0.5">
                    €0 upfront +{" "}
                    <span className="font-mono font-bold">
                      €{activeResult.max_safe_bounty_per_signup_eur.toFixed(2)}
                    </span>
                    /paid signup preserves {Math.round((1 - runParams.risk_buffer) * 100)}% safety buffer on every conversion.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ProfitChart: Handles both Known-Reach Curves and Unknown-Reach Frontier SVG */}
          <ProfitChart
            reach={parsedNegReach ?? 0}
            ctrPct={negCtr}
            ltvEur={profile.ltv_eur}
            marginPct={profile.gross_margin_pct}
            askedFee={negFee}
            maxSafeFee={activeResult.max_safe_flat_fee_eur ?? 0}
            assumedConvPct={negConv}
            askedRevPct={negRev}
            maxSafeRevPct={marginLimits.max_safe_rev_share_pct}
            gpPerSignupEur={activeResult.gp_per_signup_eur}
            riskBuffer={runParams.risk_buffer}
            reachKnown={activeResult.reach_known}
          />

          {/* Live Summary Cards */}
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-3.5 rounded-xl bg-[#F8F5EE] border border-[#DFD6C7]">
                <div className="text-[10.5px] text-[#455956] uppercase font-bold">
                  Break-Even Signups
                </div>
                <div className="font-bold font-mono text-lg text-[#0C2422] mt-1 tnum">
                  {activeResult.required_break_even_signups.toFixed(2)}
                </div>
                <div className="text-[10.5px] font-mono text-[#6B7C78] mt-0.5">
                  GP €{activeResult.gp_per_signup_eur.toFixed(2)} / signup
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#FDF2EE] border border-[#F5C7BA]">
                <div className="text-[10.5px] text-[#982510] uppercase font-bold">
                  Required Conv %
                </div>
                <div className="font-bold font-mono text-lg text-[#C0391E] mt-1 tnum">
                  {activeResult.required_break_even_conv_pct !== null &&
                  activeResult.required_break_even_conv_pct !== undefined
                    ? `${activeResult.required_break_even_conv_pct}%`
                    : "unknown"}
                </div>
                {activeResult.required_safe_conv_pct !== null &&
                  activeResult.required_safe_conv_pct !== undefined && (
                    <div className="text-[10.5px] font-mono text-[#982510] mt-0.5">
                      Safe w/ buffer: {activeResult.required_safe_conv_pct}%
                    </div>
                  )}
              </div>

              <div className="p-3.5 rounded-xl bg-[#EEF8F2] border border-[#B8DFC9]">
                <div className="text-[10.5px] text-[#0D4A31] uppercase font-bold">
                  Max Safe Flat Fee
                </div>
                <div className="font-bold font-mono text-lg text-[#157A52] mt-1 tnum">
                  {activeResult.max_safe_flat_fee_eur !== null &&
                  activeResult.max_safe_flat_fee_eur !== undefined
                    ? `€${activeResult.max_safe_flat_fee_eur}`
                    : "unknown"}
                </div>
                <div className="text-[10.5px] font-mono text-[#0D4A31] mt-0.5">
                  Max Bounty: €{activeResult.max_safe_bounty_per_signup_eur.toFixed(2)}/signup
                </div>
              </div>
            </div>

            {/* Profitability Verdict Banner */}
            <div
              className={`p-3.5 rounded-xl border text-xs font-medium flex items-start gap-2.5 ${
                activeResult.is_profitable_at_ask
                  ? "bg-[#EEF8F2] border-[#B8DFC9] text-[#0D4A31]"
                  : "bg-[#FDF1F3] border-[#F5C2CC] text-[#881337]"
              }`}
            >
              {activeResult.is_profitable_at_ask ? (
                <CheckCircle2 className="w-4 h-4 text-[#157A52] shrink-0 mt-0.5" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-[#B91C3C] shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{activeResult.recommendation}</span>
            </div>

            {/* Color-Coded 4x4 Sensitivity Matrix */}
            {activeResult.sensitivity_table && activeResult.sensitivity_table.length > 0 && (
              <div className="rounded-xl border border-[#DFD6C7] bg-white p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <div className="text-xs font-bold text-[#0C2422]">
                      4×4 Sensitivity Matrix (CTR × Click-to-Paid Conversion)
                    </div>
                    <div className="text-[11px] text-[#6B7C78]">
                      Emerald = Within {Math.round((1 - runParams.risk_buffer) * 100)}% safe buffer · Ochre = Profitable inside risk buffer · Crimson = Net negative
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAllRows((v) => !v)}
                    className="px-2.5 py-1 rounded-lg bg-[#F8F5EE] border border-[#D7CEBF] text-[11px] font-semibold text-[#0C2422] hover:border-[#D9482B] cursor-pointer"
                  >
                    {showAllRows ? "Hide 16-Row Ledger" : "View 16-Row Ledger"}
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-separate border-spacing-1.5 text-[11px]">
                    <thead>
                      <tr>
                        <th className="text-left px-2 py-1 text-[10px] uppercase tracking-wider font-bold text-[#455956]">
                          CTR \ Conv
                        </th>
                        {CONV_AXES.map((conv) => (
                          <th
                            key={`col-${conv}`}
                            className="text-center px-2 py-1 text-[10.5px] font-mono font-bold text-[#0C2422]"
                          >
                            {conv}% Conv
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {CTR_AXES.map((ctr) => (
                        <tr key={`row-${ctr}`}>
                          <td className="px-2 py-1.5 font-mono font-bold text-[#0C2422] whitespace-nowrap">
                            {ctr}% CTR
                          </td>
                          {CONV_AXES.map((conv) => {
                            const cell = matrixLookup.get(`${ctr}-${conv}`);
                            if (!cell) return <td key={`empty-${ctr}-${conv}`} />;
                            const cellClass = cell.within_safe_buffer
                              ? "heatmap-cell-safe"
                              : cell.net_profit_eur >= 0
                              ? "heatmap-cell-warn"
                              : "heatmap-cell-danger";
                            const isNearestAssumed =
                              Math.abs(ctr - negCtr) <= 0.3 && Math.abs(conv - negConv) <= 0.55;
                            return (
                              <td
                                key={`cell-${ctr}-${conv}`}
                                className={`rounded-lg border px-2.5 py-2 text-center font-mono transition ${cellClass} ${
                                  isNearestAssumed ? "ring-2 ring-[#0C2422]/60" : ""
                                }`}
                              >
                                <div className="font-bold text-xs tnum">
                                  {cell.net_profit_eur >= 0 ? "+" : "-"}€
                                  {Math.abs(cell.net_profit_eur).toFixed(0)}
                                </div>
                                <div className="text-[10px] opacity-85 tnum">
                                  {cell.expected_paid_signups} signups
                                </div>
                                <div className="text-[9.5px] font-sans font-bold uppercase tracking-wide mt-0.5">
                                  {cell.within_safe_buffer
                                    ? "SAFE"
                                    : cell.net_profit_eur >= 0
                                    ? "BUFFER"
                                    : "LOSS"}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {showAllRows && (
                  <div className="rounded-lg border border-[#EAE2D4] overflow-x-auto">
                    <table className="w-full text-[11px] text-left">
                      <thead className="bg-[#0C2422] text-[#F8F5EE] uppercase text-[10px] tracking-wider">
                        <tr>
                          <th className="px-3 py-2">CTR</th>
                          <th className="px-3 py-2">Conv</th>
                          <th className="px-3 py-2">Clicks</th>
                          <th className="px-3 py-2">Signups</th>
                          <th className="px-3 py-2">Gross Profit</th>
                          <th className="px-3 py-2">Net vs Ask</th>
                          <th className="px-3 py-2">Verdict</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EAE2D4] text-[#112220] font-mono">
                        {activeResult.sensitivity_table.map((row, idx) => (
                          <tr
                            key={idx}
                            className={
                              row.within_safe_buffer
                                ? "bg-[#EEF8F2]/60"
                                : row.net_profit_eur >= 0
                                ? "bg-[#FCF6E8]/60"
                                : "bg-[#FDF1F3]/40"
                            }
                          >
                            <td className="px-3 py-1.5">{row.ctr_pct}%</td>
                            <td className="px-3 py-1.5">{row.conv_pct}%</td>
                            <td className="px-3 py-1.5">{row.expected_clicks}</td>
                            <td className="px-3 py-1.5">{row.expected_paid_signups}</td>
                            <td className="px-3 py-1.5">€{row.expected_gross_profit_eur}</td>
                            <td
                              className={`px-3 py-1.5 font-bold ${
                                row.net_profit_eur >= 0 ? "text-[#157A52]" : "text-[#B91C3C]"
                              }`}
                            >
                              €{row.net_profit_eur}
                            </td>
                            <td className="px-3 py-1.5 font-sans font-bold">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] border ${
                                  row.within_safe_buffer
                                    ? "bg-[#EEF8F2] text-[#0D4A31] border-[#B8DFC9]"
                                    : row.net_profit_eur >= 0
                                    ? "bg-[#FCF6E8] text-[#78490A] border-[#EAD29C]"
                                    : "bg-[#FDF1F3] text-[#881337] border-[#F5C2CC]"
                                }`}
                              >
                                {row.within_safe_buffer
                                  ? "SAFE"
                                  : row.net_profit_eur >= 0
                                  ? "THIN"
                                  : "LOSS"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Deep Forest Spruce Counter-Offer Draft Card */}
            {displayedCounter && (
              <div className="p-4 rounded-xl bg-[#0C2422] text-[#F8F5EE] border border-[#143633] text-xs space-y-2.5 shadow-sm">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Sparkles className="w-3.5 h-3.5 text-[#E29D38]" />
                    <span className="px-2 py-0.5 rounded-full bg-[#143633] border border-[#2B5954] text-[#E29D38] text-[10.5px] font-bold">
                      {displayedCounter.counter_offer_summary}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider text-[#9BB2AE] font-semibold">
                      {displayedCounter.isDeterministicPreview
                        ? "Deterministic Zero-Key Counter"
                        : "Verified Server Counter Draft"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onCopy(
                        "counter-draft",
                        `Subject: ${displayedCounter.reply_subject}\n\n${displayedCounter.reply_body}`
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#D9482B] hover:bg-[#C0391E] text-white text-[11px] font-semibold cursor-pointer"
                  >
                    {copiedId === "counter-draft" ? (
                      <Check className="w-3 h-3" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    {copiedId === "counter-draft" ? "Copied" : "Copy Counter"}
                  </button>
                </div>

                <div className="font-bold text-white">{displayedCounter.reply_subject}</div>
                <p className="text-[#D4E2DF] leading-relaxed">{displayedCounter.reply_body}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
