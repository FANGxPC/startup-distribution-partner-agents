import React, { useState } from "react";

interface ProfitChartProps {
  reach: number;
  ctrPct: number;
  ltvEur: number;
  marginPct: number;
  askedFee: number;
  maxSafeFee: number;
}

export const ProfitChart: React.FC<ProfitChartProps> = ({
  reach,
  ctrPct,
  ltvEur,
  marginPct,
  askedFee,
  maxSafeFee,
}) => {
  const [hoverFee, setHoverFee] = useState<number | null>(null);
  const convRates = [1.0, 2.0, 3.5];
  const maxAxisFee = Math.max(600, Math.ceil((Math.max(askedFee, maxSafeFee, 480) * 1.2) / 100) * 100);
  const step = Math.round(maxAxisFee / 6);
  const fees = Array.from({ length: 7 }, (_, i) => i * step);
  const gpPerSignup = ltvEur * (marginPct / 100);

  const calcProfit = (conv: number, fee: number) =>
    reach * (ctrPct / 100) * (conv / 100) * gpPerSignup - fee;

  const allVals = convRates.flatMap((c) => fees.map((f) => calcProfit(c, f)));
  const minY = Math.min(-200, ...allVals);
  const maxY = Math.max(250, ...allVals);

  const w = 580;
  const h = 232;
  const padL = 56;
  const padR = 20;
  const padT = 24;
  const padB = 34;

  const xScale = (fee: number) => padL + (fee / Math.max(1, maxAxisFee)) * (w - padL - padR);
  const yScale = (val: number) => padT + ((maxY - val) / Math.max(1, maxY - minY)) * (h - padT - padB);
  const zeroY = yScale(0);

  // Cohesive analytical hues: Burnished Ochre (Conservative), Mineral Cobalt (Base), Botanical Emerald (Upside)
  const colors = ["#C47D18", "#24528A", "#157A52"];

  const safeX = xScale(Math.min(maxAxisFee, Math.max(0, maxSafeFee)));
  const askX = xScale(Math.min(maxAxisFee, Math.max(0, askedFee)));
  const labelsClose = Math.abs(safeX - askX) < 88;

  return (
    <div className="rounded-xl border border-[#DFD6C7] bg-[#F8F5EE] p-4">
      <div className="flex items-center justify-between text-xs text-[#455956] mb-3 flex-wrap gap-2">
        <span className="font-bold text-[#112220]">Break-Even Margin Curve (Sponsor Fee vs. Net Profit EUR)</span>
        <div className="flex items-center gap-3.5">
          {convRates.map((c, i) => (
            <span key={c} className="flex items-center gap-1.5 text-[11px] font-semibold text-[#112220]">
              <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: colors[i] }} />
              {c}% Conv
            </span>
          ))}
        </div>
      </div>

      <div className="relative">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-56 select-none">
          {/* Loss zone tint */}
          <rect
            x={padL}
            y={zeroY}
            width={w - padL - padR}
            height={Math.max(0, h - padB - zeroY)}
            fill="rgba(185, 28, 60, 0.065)"
          />
          {/* Profit zone tint */}
          <rect
            x={padL}
            y={padT}
            width={w - padL - padR}
            height={Math.max(0, zeroY - padT)}
            fill="rgba(21, 122, 82, 0.045)"
          />

          {/* Zero Break-Even Baseline */}
          <line x1={padL} y1={zeroY} x2={w - padR} y2={zeroY} stroke="#94A39F" strokeDasharray="4 4" strokeWidth="1.2" />
          <text x={padL - 8} y={zeroY + 3} textAnchor="end" fill="#455956" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
            €0
          </text>
          <text x={padL - 8} y={padT + 8} textAnchor="end" fill="#455956" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
            €{Math.round(maxY)}
          </text>
          <text x={padL - 8} y={h - padB} textAnchor="end" fill="#455956" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
            €{Math.round(minY)}
          </text>

          {/* Vertical faint gridlines */}
          {fees.map((f) => (
            <g key={f}>
              <line x1={xScale(f)} y1={padT} x2={xScale(f)} y2={h - padB} stroke="#E5DDD0" strokeWidth="0.8" />
              <text x={xScale(f)} y={h - 10} textAnchor="middle" fill="#6B7C78" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                €{f}
              </text>
            </g>
          ))}

          {/* Curves */}
          {convRates.map((conv, i) => {
            const pts = fees.map((f) => `${xScale(f)},${yScale(calcProfit(conv, f))}`).join(" ");
            return <polyline key={conv} fill="none" stroke={colors[i]} strokeWidth="2.4" strokeLinecap="round" points={pts} />;
          })}

          {/* Max Safe Fee Guardrail */}
          {maxSafeFee >= 0 && maxSafeFee <= maxAxisFee && (
            <>
              <line x1={safeX} y1={padT} x2={safeX} y2={h - padB} stroke="#157A52" strokeWidth="1.7" strokeDasharray="3 3" />
              <text
                x={safeX + (safeX > w - 120 ? -5 : 5)}
                y={padT + 12}
                textAnchor={safeX > w - 120 ? "end" : "start"}
                fill="#0D4A31"
                fontSize="9.5"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
                style={{ paintOrder: "stroke", stroke: "#F8F5EE", strokeWidth: 3.5 }}
              >
                Safe Cap €{Math.round(maxSafeFee)}
              </text>
            </>
          )}

          {/* Partner Asked Fee Line */}
          {askedFee >= 0 && askedFee <= maxAxisFee && (
            <>
              <line x1={askX} y1={padT} x2={askX} y2={h - padB} stroke="#B91C3C" strokeWidth="1.8" />
              <text
                x={askX + (askX < 130 ? 5 : -5)}
                y={labelsClose ? padT + 26 : padT + 12}
                textAnchor={askX < 130 ? "start" : "end"}
                fill="#881337"
                fontSize="9.5"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
                style={{ paintOrder: "stroke", stroke: "#F8F5EE", strokeWidth: 3.5 }}
              >
                Ask €{Math.round(askedFee)}
              </text>
            </>
          )}

          {/* Hover hit targets */}
          {fees.map((f) => (
            <g
              key={`hit-${f}`}
              onMouseEnter={() => setHoverFee(f)}
              onMouseLeave={() => setHoverFee(null)}
              className="cursor-crosshair"
            >
              <rect x={xScale(f) - 18} y={padT} width={36} height={h - padT - padB} fill="transparent" />
              {hoverFee === f && (
                <>
                  <line x1={xScale(f)} y1={padT} x2={xScale(f)} y2={h - padB} stroke="#0C2422" strokeWidth="1" strokeDasharray="2 2" />
                  {convRates.map((conv, i) => (
                    <circle key={conv} cx={xScale(f)} cy={yScale(calcProfit(conv, f))} r={3.6} fill={colors[i]} stroke="#FFFFFF" strokeWidth="1.5" />
                  ))}
                </>
              )}
            </g>
          ))}
        </svg>

        {hoverFee !== null && (
          <div className="mt-2 px-3 py-1.5 rounded-lg bg-[#0C2422] text-[#F8F5EE] text-[11px] font-mono flex items-center justify-between gap-3 flex-wrap">
            <span className="font-bold text-[#E29D38]">At €{hoverFee} fee:</span>
            <span>1% conv → €{Math.round(calcProfit(1.0, hoverFee))}</span>
            <span>2% conv → €{Math.round(calcProfit(2.0, hoverFee))}</span>
            <span>3.5% conv → €{Math.round(calcProfit(3.5, hoverFee))}</span>
          </div>
        )}
      </div>
    </div>
  );
};
