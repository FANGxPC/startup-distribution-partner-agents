import React from "react";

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
  const convRates = [1.0, 2.0, 3.5];
  const fees = [0, 100, 200, 300, 400, 500, 600];
  const gpPerSignup = ltvEur * (marginPct / 100);

  const calcProfit = (conv: number, fee: number) =>
    reach * (ctrPct / 100) * (conv / 100) * gpPerSignup - fee;

  const allVals = convRates.flatMap((c) => fees.map((f) => calcProfit(c, f)));
  const minY = Math.min(-250, ...allVals);
  const maxY = Math.max(300, ...allVals);

  const w = 540;
  const h = 190;
  const padL = 48;
  const padR = 16;
  const padT = 16;
  const padB = 28;

  const xScale = (fee: number) => padL + (fee / 600) * (w - padL - padR);
  const yScale = (val: number) => padT + ((maxY - val) / Math.max(1, maxY - minY)) * (h - padT - padB);
  const zeroY = yScale(0);

  const colors = ["#f59e0b", "#38bdf8", "#22c55e"];

  return (
    <div className="rounded-xl border border-white/10 bg-[#070b14] p-3">
      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-2">
        <span className="font-semibold text-slate-200">Break-Even Sensitivity Curve (Asked Fee vs. Net Profit €)</span>
        <div className="flex items-center gap-3">
          {convRates.map((c, i) => (
            <span key={c} className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: colors[i] }} />
              {c}% Conv
            </span>
          ))}
        </div>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-44">
        {/* Loss zone shading */}
        <rect x={padL} y={zeroY} width={w - padL - padR} height={Math.max(0, h - padB - zeroY)} fill="rgba(239,68,68,0.08)" />
        {/* Zero break-even line */}
        <line x1={padL} y1={zeroY} x2={w - padR} y2={zeroY} stroke="rgba(255,255,255,0.28)" strokeDasharray="4 4" />
        <text x={padL - 6} y={zeroY + 3} textAnchor="end" fill="#94a3b8" fontSize="9">€0</text>
        <text x={padL - 6} y={padT + 8} textAnchor="end" fill="#94a3b8" fontSize="9">€{Math.round(maxY)}</text>
        <text x={padL - 6} y={h - padB} textAnchor="end" fill="#94a3b8" fontSize="9">€{Math.round(minY)}</text>

        {fees.map((f) => (
          <text key={f} x={xScale(f)} y={h - 8} textAnchor="middle" fill="#64748b" fontSize="9">
            €{f}
          </text>
        ))}

        {/* Profit lines */}
        {convRates.map((conv, i) => {
          const pts = fees.map((f) => `${xScale(f)},${yScale(calcProfit(conv, f))}`).join(" ");
          return <polyline key={conv} fill="none" stroke={colors[i]} strokeWidth="2" points={pts} />;
        })}

        {/* Max Safe Cap marker */}
        {maxSafeFee <= 600 && (
          <>
            <line x1={xScale(maxSafeFee)} y1={padT} x2={xScale(maxSafeFee)} y2={h - padB} stroke="#22c55e" strokeWidth="1.5" strokeDasharray="3 3" />
            <text x={xScale(maxSafeFee) + 4} y={padT + 10} fill="#4ade80" fontSize="9.5" fontWeight="600">
              Safe Cap €{Math.round(maxSafeFee)}
            </text>
          </>
        )}

        {/* Asked fee marker */}
        {askedFee <= 600 && (
          <>
            <line x1={xScale(askedFee)} y1={padT} x2={xScale(askedFee)} y2={h - padB} stroke="#ef4444" strokeWidth="1.5" />
            <text x={xScale(askedFee) - 4} y={padT + 22} textAnchor="end" fill="#f87171" fontSize="9.5" fontWeight="600">
              Ask €{Math.round(askedFee)}
            </text>
          </>
        )}
      </svg>
    </div>
  );
};
