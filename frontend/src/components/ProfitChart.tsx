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

  const w = 560;
  const h = 210;
  const padL = 52;
  const padR = 18;
  const padT = 18;
  const padB = 30;

  const xScale = (fee: number) => padL + (fee / 600) * (w - padL - padR);
  const yScale = (val: number) => padT + ((maxY - val) / Math.max(1, maxY - minY)) * (h - padT - padB);
  const zeroY = yScale(0);

  const colors = ["#D49B38", "#D97757", "#63C184"];

  return (
    <div className="rounded-xl border border-[#242C27] bg-[#0B0E0C] p-4">
      <div className="flex items-center justify-between text-xs text-[#8E968F] mb-3 flex-wrap gap-2">
        <span className="font-semibold text-[#ECE9E2]">Break-Even Margin Curve (Asked Fee vs. Net Profit EUR)</span>
        <div className="flex items-center gap-3.5">
          {convRates.map((c, i) => (
            <span key={c} className="flex items-center gap-1.5 font-medium text-[#C5CAC3]">
              <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: colors[i] }} />
              {c}% Conv
            </span>
          ))}
        </div>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-52">
        <rect x={padL} y={zeroY} width={w - padL - padR} height={Math.max(0, h - padB - zeroY)} fill="rgba(220, 88, 92, 0.08)" />
        <line x1={padL} y1={zeroY} x2={w - padR} y2={zeroY} stroke="rgba(236, 233, 226, 0.24)" strokeDasharray="4 4" />
        <text x={padL - 8} y={zeroY + 3} textAnchor="end" fill="#8E968F" fontSize="9.5">€0</text>
        <text x={padL - 8} y={padT + 8} textAnchor="end" fill="#8E968F" fontSize="9.5">€{Math.round(maxY)}</text>
        <text x={padL - 8} y={h - padB} textAnchor="end" fill="#8E968F" fontSize="9.5">€{Math.round(minY)}</text>

        {fees.map((f) => (
          <text key={f} x={xScale(f)} y={h - 8} textAnchor="middle" fill="#6D756E" fontSize="9.5">
            €{f}
          </text>
        ))}

        {convRates.map((conv, i) => {
          const pts = fees.map((f) => `${xScale(f)},${yScale(calcProfit(conv, f))}`).join(" ");
          return <polyline key={conv} fill="none" stroke={colors[i]} strokeWidth="2.2" points={pts} />;
        })}

        {maxSafeFee <= 600 && (
          <>
            <line x1={xScale(maxSafeFee)} y1={padT} x2={xScale(maxSafeFee)} y2={h - padB} stroke="#63C184" strokeWidth="1.5" strokeDasharray="3 3" />
            <text x={xScale(maxSafeFee) + 5} y={padT + 10} fill="#84D8A0" fontSize="9.5" fontWeight="600">
              Safe Cap €{Math.round(maxSafeFee)}
            </text>
          </>
        )}

        {askedFee <= 600 && (
          <>
            <line x1={xScale(askedFee)} y1={padT} x2={xScale(askedFee)} y2={h - padB} stroke="#E26D70" strokeWidth="1.5" />
            <text x={xScale(askedFee) - 5} y={padT + 22} textAnchor="end" fill="#F09496" fontSize="9.5" fontWeight="600">
              Ask €{Math.round(askedFee)}
            </text>
          </>
        )}
      </svg>
    </div>
  );
};
