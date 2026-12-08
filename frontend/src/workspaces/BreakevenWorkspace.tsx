import React, { useEffect, useMemo, useState } from "react";
import { Calculator, Check, Copy, Loader2 } from "lucide-react";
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

const DEMO_SCENARIOS = [
  {
    id: "unknown-podcast",
    label: "Unknown-Reach Podcast Ask (€450)",
    partner: "DevTools Unfiltered Podcast",
    fee: 450,
    rev: 0,
    reach: "",
    ctr: 2.0,
    conv: 2.5,
    reply: "We don't share verified download counts publicly, but our flat host-read spot is €450/episode.",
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
    reply: "Our newsletter goes to 5,000 B2B operators. A primary sponsored slot is €1,200 flat.",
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
    reply: "Happy to run a performance partnership at 18% rev-share with zero upfront flat fee.",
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

  const parsedNegReach = parseReachValue(negReach);

  const marginLimits = useMemo(() => computeMarginLimits(profile, runParams), [profile, runParams]);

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
    return samePartner && sameFee && sameRev && serverReach === parsedNegReach;
  }, [negResult, negPartner, negFee, negRev, parsedNegReach]);

  const activeResult: NegotiationResult = useMemo(() => {
    if (serverMatchesCurrent && negResult) {
      return { ...clientResult, counter_draft: negResult.counter_draft ?? null };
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
      ? `€0 upfront + €${bounty.toFixed(0)}/paid signup (or <=${maxRev.toFixed(1)}% rev-share)`
      : `€${baseFee} base + €${bounty.toFixed(0)}/paid signup (or <=${maxRev.toFixed(1)}% rev-share)`;

    const subject = `Re: ${activeResult.partner_name} x ${profile.name} | Performance-Aligned Offer`;
    const body = !activeResult.reach_known
      ? `Thanks for sharing your €${activeResult.asked_flat_fee_eur.toFixed(0)} rate. Because verified reach isn't published yet, €${activeResult.asked_flat_fee_eur.toFixed(0)} upfront would require ${activeResult.required_break_even_signups.toFixed(2)} paid signups just to break even on our €${activeResult.gp_per_signup_eur.toFixed(2)} gross profit/signup. We can start immediately with €${bounty.toFixed(0)} per paid signup (or ${maxRev.toFixed(1)}% rev-share) with tracked UTMs.`
      : `Thanks for sending your €${activeResult.asked_flat_fee_eur.toFixed(0)} flat rate. At ${(activeResult.estimated_reach ?? 0).toLocaleString("en-US")} reach, our risk-adjusted ceiling is €${(safeCap ?? 0).toFixed(0)}. We'd like to propose €${baseFee} base + €${bounty.toFixed(0)} per paid signup (or <=${maxRev.toFixed(1)}% rev-share), giving you higher upside above ${negConv}% conversion.`;

    return { counter_offer_summary: summary, reply_subject: subject, reply_body: body };
  }, [activeResult, marginLimits.max_safe_rev_share_pct, negConv, profile.name, runParams.counter_base_fee_ratio]);

  const displayedCounter =
    activeResult.counter_draft || (!activeResult.is_profitable_at_ask ? fallbackCounterDraft : null);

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
      <section className="lg:col-span-4 bg-[#FAF9F7] border-b lg:border-b-0 lg:border-r border-[#E6E4DF] flex flex-col min-h-0 lg:h-full lg:overflow-y-auto p-5 space-y-4">
        <div>
          <h2 className="text-[15px] font-bold text-[#161816]">Deal Break-Even Calculator</h2>
          <p className="text-xs text-[#5E625D] mt-0.5">
            €{marginLimits.gp_per_signup_eur.toFixed(2)} GP/signup · Max CPA €{marginLimits.max_safe_cpa_eur.toFixed(2)}
          </p>
        </div>

        {/* Clean compact selectors instead of giant demo pill bars */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
          {activeCandidates.length > 0 && (
            <select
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
              className="input-clean h-8 px-2.5 text-xs outline-none"
            >
              <option value="">Import scanned channel...</option>
              {activeCandidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}

          <select
            value=""
            onChange={(e) => {
              const s = DEMO_SCENARIOS.find((x) => x.id === e.target.value);
              if (s) {
                setLocalCandidateId(null);
                setNegPartner(s.partner);
                setNegFee(s.fee);
                setNegRev(s.rev);
                setNegReach(s.reach);
                setNegCtr(s.ctr);
                setNegConv(s.conv);
                setNegReply(s.reply);
              }
            }}
            className="input-clean h-8 px-2.5 text-xs text-[#5E625D] outline-none"
          >
            <option value="">Load example quote...</option>
            {DEMO_SCENARIOS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-3 text-xs pt-2 border-t border-[#E6E4DF]">
          <div>
            <label className="block text-[11px] font-medium text-[#5E625D] mb-1">Partner Channel</label>
            <input
              value={negPartner}
              onChange={(e) => setNegPartner(e.target.value)}
              className="input-clean w-full h-8.5 px-3 text-xs outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-[#5E625D] mb-1">Flat Fee Ask (€)</label>
              <input
                type="number"
                min={0}
                value={negFee}
                onChange={(e) => setNegFee(Math.max(0, Number(e.target.value) || 0))}
                className="input-clean w-full h-8.5 px-2.5 text-xs font-mono outline-none"
              />
              <input
                type="range"
                min={0}
                max={2500}
                step={50}
                value={Math.min(2500, Math.max(0, negFee))}
                onChange={(e) => setNegFee(Number(e.target.value))}
                className="w-full mt-1.5 accent-[#14453D] cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#5E625D] mb-1">Rev-Share (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={negRev}
                onChange={(e) => setNegRev(Math.max(0, Number(e.target.value) || 0))}
                className="input-clean w-full h-8.5 px-2.5 text-xs font-mono outline-none"
              />
              <input
                type="range"
                min={0}
                max={50}
                step={1}
                value={Math.min(50, Math.max(0, negRev))}
                onChange={(e) => setNegRev(Number(e.target.value))}
                className="w-full mt-1.5 accent-[#14453D] cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-[#5E625D] mb-1">
                Reach (blank = unknown)
              </label>
              <input
                type="number"
                min={0}
                step={500}
                placeholder="unknown"
                value={negReach}
                onChange={(e) => handleReachChange(e.target.value)}
                className="input-clean w-full h-8.5 px-2.5 text-xs font-mono outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#5E625D] mb-1">CTR ({negCtr}%)</label>
              <input
                type="number"
                min={0}
                step={0.2}
                value={negCtr}
                onChange={(e) => setNegCtr(Math.max(0, Number(e.target.value) || 0))}
                className="input-clean w-full h-8.5 px-2.5 text-xs font-mono outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-[#5E625D] mb-1">
              <span>Click-to-Paid Conv (%)</span>
              <span className="font-mono font-semibold text-[#161816]">{negConv}%</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={0.5}
                max={8}
                step={0.25}
                value={Math.min(8, Math.max(0.5, negConv))}
                onChange={(e) => setNegConv(Number(e.target.value))}
                className="flex-1 accent-[#14453D] cursor-pointer"
              />
              <input
                type="number"
                min={0}
                step={0.2}
                value={negConv}
                onChange={(e) => setNegConv(Math.max(0, Number(e.target.value) || 0))}
                className="input-clean w-18 h-8 px-2 text-xs font-mono outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#5E625D] mb-1">Partner Quote Note</label>
            <textarea
              rows={2}
              value={negReply}
              onChange={(e) => setNegReply(e.target.value)}
              className="input-clean w-full px-3 py-2 text-xs outline-none"
            />
          </div>

          {negError && (
            <div className="p-2 rounded bg-[#FFF1F2] border border-[#FECDD3] text-xs text-[#9F1239]">
              {negError}
            </div>
          )}

          <button
            type="button"
            onClick={onNegotiate}
            disabled={computing}
            className="btn-primary w-full h-9 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {computing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Calculator className="w-3.5 h-3.5" />}
            Verify &amp; Draft Counter-Offer
          </button>
        </div>
      </section>

      {/* RIGHT COLUMN (64%): Profit Curves, Sensitivity Grid & Counter-Offer */}
      <section className="lg:col-span-8 bg-white flex flex-col min-h-0 lg:h-full lg:overflow-y-auto p-5 sm:p-6">
        <div className="max-w-3xl space-y-5">
          {/* 3-Metric Verdict Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-lg bg-[#FAF9F7] border border-[#E6E4DF]">
              <div className="text-[11px] text-[#5E625D]">Break-Even Signups</div>
              <div className="font-mono text-lg font-bold text-[#161816] mt-0.5 tnum">
                {activeResult.required_break_even_signups.toFixed(2)}
              </div>
              <div className="font-mono text-[10.5px] text-[#8A8E88]">
                GP €{activeResult.gp_per_signup_eur.toFixed(2)} / signup
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-[#FAF9F7] border border-[#E6E4DF]">
              <div className="text-[11px] text-[#5E625D]">Required Conv %</div>
              <div className="font-mono text-lg font-bold text-[#161816] mt-0.5 tnum">
                {activeResult.required_break_even_conv_pct !== null &&
                activeResult.required_break_even_conv_pct !== undefined
                  ? `${activeResult.required_break_even_conv_pct}%`
                  : "unknown"}
              </div>
              <div className="font-mono text-[10.5px] text-[#8A8E88]">
                {activeResult.required_safe_conv_pct
                  ? `Safe w/ buffer: ${activeResult.required_safe_conv_pct}%`
                  : `Rev cap <= ${marginLimits.max_safe_rev_share_pct}%`}
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-[#ECFDF5]/60 border border-[#A7F3D0]">
              <div className="text-[11px] text-[#065F46]">Max Safe Flat Fee</div>
              <div className="font-mono text-lg font-bold text-[#065F46] mt-0.5 tnum">
                {activeResult.max_safe_flat_fee_eur !== null &&
                activeResult.max_safe_flat_fee_eur !== undefined
                  ? `€${activeResult.max_safe_flat_fee_eur}`
                  : "unknown"}
              </div>
              <div className="font-mono text-[10.5px] text-[#065F46]">
                Max Bounty: €{activeResult.max_safe_bounty_per_signup_eur.toFixed(2)}/signup
              </div>
            </div>
          </div>

          <div
            className={`p-3.5 rounded-lg border text-xs leading-relaxed ${
              activeResult.is_profitable_at_ask
                ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]"
                : "bg-[#FFF1F2] border-[#FECDD3] text-[#9F1239]"
            }`}
          >
            {activeResult.recommendation}
          </div>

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

          {activeResult.sensitivity_table && activeResult.sensitivity_table.length > 0 && (
            <div className="rounded-lg border border-[#E6E4DF] bg-white p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-xs font-semibold text-[#161816]">
                  CTR x Conversion Sensitivity
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllRows((v) => !v)}
                  className="px-2.5 py-1 rounded bg-[#FAF9F7] border border-[#E6E4DF] text-[11px] font-medium text-[#161816] cursor-pointer"
                >
                  {showAllRows ? "Hide Table" : "16-Row Table"}
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-separate border-spacing-1 text-[11px]">
                  <thead>
                    <tr className="text-[#5E625D] font-mono">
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
                        <td className="px-2 py-1 font-mono font-semibold text-[#161816] whitespace-nowrap">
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
                          const isNear = Math.abs(ctr - negCtr) <= 0.3 && Math.abs(conv - negConv) <= 0.55;
                          return (
                            <td
                              key={conv}
                              className={`rounded border px-2 py-1.5 text-center font-mono tnum ${cls} ${
                                isNear ? "ring-2 ring-[#161816]" : ""
                              }`}
                            >
                              <div className="font-semibold">
                                {cell.net_profit_eur >= 0 ? "+" : "-"}€{Math.abs(cell.net_profit_eur).toFixed(0)}
                              </div>
                              <div className="text-[10px] opacity-80">{cell.expected_paid_signups} signups</div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {showAllRows && (
                <div className="rounded border border-[#E6E4DF] overflow-x-auto">
                  <table className="w-full text-[11px] text-left font-mono">
                    <thead className="bg-[#FAF9F7] border-b border-[#E6E4DF] text-[#5E625D]">
                      <tr>
                        <th className="px-2.5 py-1.5">CTR</th>
                        <th className="px-2.5 py-1.5">Conv</th>
                        <th className="px-2.5 py-1.5">Clicks</th>
                        <th className="px-2.5 py-1.5">Signups</th>
                        <th className="px-2.5 py-1.5">GP</th>
                        <th className="px-2.5 py-1.5">Net</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6E4DF]">
                      {activeResult.sensitivity_table.map((r, i) => (
                        <tr key={i}>
                          <td className="px-2.5 py-1">{r.ctr_pct}%</td>
                          <td className="px-2.5 py-1">{r.conv_pct}%</td>
                          <td className="px-2.5 py-1">{r.expected_clicks}</td>
                          <td className="px-2.5 py-1">{r.expected_paid_signups}</td>
                          <td className="px-2.5 py-1">€{r.expected_gross_profit_eur}</td>
                          <td className={`px-2.5 py-1 font-semibold ${r.net_profit_eur >= 0 ? "text-[#065F46]" : "text-[#9F1239]"}`}>
                            €{r.net_profit_eur}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {displayedCounter && (
            <div className="p-4 rounded-lg bg-[#161816] text-white space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-mono text-[11px] text-[#6EE7B7] font-semibold">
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
                  className="px-2.5 py-1 rounded bg-[#2B2F2B] hover:bg-[#3A3F3A] text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedId === "counter-draft" ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedId === "counter-draft" ? "Copied" : "Copy Counter"}
                </button>
              </div>
              <div className="font-semibold">{displayedCounter.reply_subject}</div>
              <p className="text-[#D5D7D2] leading-relaxed">{displayedCounter.reply_body}</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
