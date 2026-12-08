import React from "react";
import { Calculator, Check, Copy, Loader2 } from "lucide-react";
import { ProfitChart } from "../components/ProfitChart";
import type { NegotiationResult, PartnerCandidate, RunParameters, StartupProfile } from "../types";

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
}) => {
  const parsedNegReach = negReach.trim() === "" ? null : Math.max(0, Number(negReach));

  return (
    <section className="editorial-card rounded-2xl p-6 space-y-5 animate-enter">
      <div className="flex items-start justify-between gap-3 flex-wrap pb-4 border-b border-[#EAE2D4]">
        <div>
          <h3 className="font-display text-xl font-bold text-[#0C2422]">Break-Even Negotiation Desk</h3>
          <p className="text-xs text-[#455956] mt-0.5">
            Stress-test sponsor quotes strictly against LTV gross margin. Audience reach stays “unknown” unless entered from verified partner numbers.
          </p>
        </div>

        {activeCandidates.length > 0 && (
          <select
            value=""
            onChange={(e) => {
              const cand = activeCandidates.find((c) => c.id === e.target.value);
              if (cand) {
                setNegPartner(cand.name);
                setNegReach(cand.estimated_reach ? String(cand.estimated_reach) : "");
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

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Controls Column */}
        <div className="xl:col-span-5 space-y-3.5">
          <div className="p-4 rounded-xl bg-[#F8F5EE] border border-[#E5DDD0] space-y-3">
            <div className="text-[10.5px] uppercase tracking-wider font-bold text-[#455956]">
              Sponsor Quote &amp; Funnel Assumptions
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="col-span-2">
                <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">Partner Channel</label>
                <input
                  value={negPartner}
                  onChange={(e) => setNegPartner(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-white border border-[#D7CEBF] text-xs text-[#112220] outline-none focus:border-[#D9482B]"
                />
              </div>
              <div>
                <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">Flat Fee Ask (€)</label>
                <input
                  type="number"
                  value={negFee}
                  onChange={(e) => setNegFee(Number(e.target.value))}
                  className="w-full h-9 px-3 rounded-lg bg-white border border-[#D7CEBF] text-xs font-mono text-[#112220] outline-none focus:border-[#D9482B]"
                />
              </div>
              <div>
                <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">Rev-Share (%)</label>
                <input
                  type="number"
                  value={negRev}
                  onChange={(e) => setNegRev(Number(e.target.value))}
                  className="w-full h-9 px-3 rounded-lg bg-white border border-[#D7CEBF] text-xs font-mono text-[#112220] outline-none focus:border-[#D9482B]"
                />
              </div>
              <div>
                <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">
                  Reach (blank = unknown)
                </label>
                <input
                  type="number"
                  step={500}
                  placeholder="unknown"
                  value={negReach}
                  onChange={(e) => setNegReach(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-white border border-[#D7CEBF] text-xs font-mono text-[#112220] outline-none focus:border-[#D9482B]"
                />
              </div>
              <div>
                <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">Assumed CTR (%)</label>
                <input
                  type="number"
                  step={0.2}
                  value={negCtr}
                  onChange={(e) => setNegCtr(Number(e.target.value))}
                  className="w-full h-9 px-3 rounded-lg bg-white border border-[#D7CEBF] text-xs font-mono text-[#112220] outline-none focus:border-[#D9482B]"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">
                  Assumed Click-to-Paid Conversion (%)
                </label>
                <input
                  type="number"
                  step={0.2}
                  value={negConv}
                  onChange={(e) => setNegConv(Number(e.target.value))}
                  className="w-full h-9 px-3 rounded-lg bg-white border border-[#D7CEBF] text-xs font-mono text-[#112220] outline-none focus:border-[#D9482B]"
                />
              </div>
            </div>
            <div>
              <label className="block text-[10.5px] uppercase font-bold text-[#455956] mb-1">Partner Reply Quote</label>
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
            {computing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Calculator className="w-3.5 h-3.5" />}
            Compute Break-Even &amp; Sensitivity Table
          </button>
        </div>

        {/* Visual Output Column */}
        <div className="xl:col-span-7 space-y-4">
          {parsedNegReach && parsedNegReach > 0 ? (
            <ProfitChart
              reach={parsedNegReach}
              ctrPct={negCtr}
              ltvEur={profile.ltv_eur}
              marginPct={profile.gross_margin_pct}
              askedFee={negFee}
              maxSafeFee={
                negResult?.max_safe_flat_fee_eur ??
                Math.round(
                  parsedNegReach *
                    (negCtr / 100) *
                    (negConv / 100) *
                    profile.ltv_eur *
                    (profile.gross_margin_pct / 100) *
                    (1 - runParams.risk_buffer)
                )
              }
            />
          ) : (
            <div className="p-5 rounded-xl border border-dashed border-[#EAD29C] bg-[#FCF6E8] text-xs text-[#78490A] leading-relaxed">
              <strong>Partner reach is currently “unknown”.</strong> ReachBridge never synthesizes audience counts. Enter verified partner reach on the left to plot the Break-Even Profit Curve and 16-cell sensitivity matrix, or click Compute to inspect required paid signups.
            </div>
          )}

          {negResult && (
            <div className="space-y-3.5 animate-enter">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-3.5 rounded-xl bg-[#F8F5EE] border border-[#DFD6C7]">
                  <div className="text-[10.5px] text-[#455956] uppercase font-bold">Break-Even Signups</div>
                  <div className="font-bold font-mono text-lg text-[#0C2422] mt-1">
                    {negResult.required_break_even_signups}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#FDF2EE] border border-[#F5C7BA]">
                  <div className="text-[10.5px] text-[#982510] uppercase font-bold">Required Conv %</div>
                  <div className="font-bold font-mono text-lg text-[#C0391E] mt-1">
                    {negResult.required_break_even_conv_pct !== null &&
                    negResult.required_break_even_conv_pct !== undefined
                      ? `${negResult.required_break_even_conv_pct}%`
                      : "unknown"}
                  </div>
                  {negResult.required_safe_conv_pct !== null && negResult.required_safe_conv_pct !== undefined && (
                    <div className="text-[10.5px] font-mono text-[#982510] mt-0.5">
                      Safe w/ buffer: {negResult.required_safe_conv_pct}%
                    </div>
                  )}
                </div>
                <div className="p-3.5 rounded-xl bg-[#EEF8F2] border border-[#B8DFC9]">
                  <div className="text-[10.5px] text-[#0D4A31] uppercase font-bold">Max Safe Flat Fee</div>
                  <div className="font-bold font-mono text-lg text-[#157A52] mt-1">
                    {negResult.max_safe_flat_fee_eur !== null && negResult.max_safe_flat_fee_eur !== undefined
                      ? `€${negResult.max_safe_flat_fee_eur}`
                      : "unknown"}
                  </div>
                </div>
              </div>

              <div
                className={`p-3.5 rounded-xl border text-xs font-medium ${
                  negResult.is_profitable_at_ask
                    ? "bg-[#EEF8F2] border-[#B8DFC9] text-[#0D4A31]"
                    : "bg-[#FDF1F3] border-[#F5C2CC] text-[#881337]"
                }`}
              >
                {negResult.recommendation}
              </div>

              {negResult.sensitivity_table && negResult.sensitivity_table.length > 0 && (
                <div className="rounded-xl border border-[#DFD6C7] bg-white overflow-x-auto">
                  <table className="w-full text-[11.5px] text-left">
                    <thead className="bg-[#0C2422] text-[#F8F5EE] uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="px-3 py-2.5">CTR</th>
                        <th className="px-3 py-2.5">Conv</th>
                        <th className="px-3 py-2.5">Clicks</th>
                        <th className="px-3 py-2.5">Signups</th>
                        <th className="px-3 py-2.5">Gross Profit</th>
                        <th className="px-3 py-2.5">Net vs Ask</th>
                        <th className="px-3 py-2.5">Safe ({Math.round((1 - runParams.risk_buffer) * 100)}%)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAE2D4] text-[#112220] font-mono">
                      {negResult.sensitivity_table.map((row, idx) => (
                        <tr key={idx} className={row.within_safe_buffer ? "bg-[#EEF8F2]/65" : ""}>
                          <td className="px-3 py-2">{row.ctr_pct}%</td>
                          <td className="px-3 py-2">{row.conv_pct}%</td>
                          <td className="px-3 py-2">{row.expected_clicks}</td>
                          <td className="px-3 py-2">{row.expected_paid_signups}</td>
                          <td className="px-3 py-2">€{row.expected_gross_profit_eur}</td>
                          <td className={`px-3 py-2 font-bold ${row.net_profit_eur >= 0 ? "text-[#157A52]" : "text-[#B91C3C]"}`}>
                            €{row.net_profit_eur}
                          </td>
                          <td className="px-3 py-2 font-sans font-bold">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] ${
                                row.within_safe_buffer
                                  ? "bg-[#EEF8F2] text-[#0D4A31] border border-[#B8DFC9]"
                                  : "bg-[#F8F5EE] text-[#6B7C78]"
                              }`}
                            >
                              {row.within_safe_buffer ? "PASS" : "NO"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {negResult.counter_draft && (
                <div className="p-4 rounded-xl bg-[#F8F5EE] border border-[#DFD6C7] text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-[#0C2422]">{negResult.counter_draft.reply_subject}</div>
                    <button
                      onClick={() =>
                        onCopy(
                          "counter-draft",
                          `Subject: ${negResult.counter_draft?.reply_subject}\n\n${negResult.counter_draft?.reply_body}`
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0C2422] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      {copiedId === "counter-draft" ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedId === "counter-draft" ? "Copied" : "Copy Counter"}
                    </button>
                  </div>
                  <p className="text-[#455956] leading-relaxed">{negResult.counter_draft.reply_body}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

