import React, { useMemo, useState } from "react";
import { computeReachFrontier, roundTo } from "../utils/negotiationMath";

interface ProfitChartProps {
  reach: number;
  ctrPct: number;
  ltvEur: number;
  marginPct: number;
  askedFee: number;
  maxSafeFee: number;
  assumedConvPct?: number;
  askedRevPct?: number;
  maxSafeRevPct?: number;
  gpPerSignupEur?: number;
  riskBuffer?: number;
  reachKnown?: boolean;
}

const BASE_PALETTE = ["#B45309", "#2563EB", "#0D7A52", "#5E625D"];

export const ProfitChart: React.FC<ProfitChartProps> = ({
  reach,
  ctrPct,
  ltvEur,
  marginPct,
  askedFee,
  maxSafeFee,
  assumedConvPct,
  askedRevPct,
  maxSafeRevPct,
  gpPerSignupEur,
  riskBuffer = 0.35,
  reachKnown,
}) => {
  const [hoverFee, setHoverFee] = useState<number | null>(null);
  const [hoverReachIdx, setHoverReachIdx] = useState<number | null>(null);

  const safeReachKnown = reachKnown ?? (Number.isFinite(reach) && reach > 0);
  const effectiveGpPerSignup =
    gpPerSignupEur !== undefined && Number.isFinite(gpPerSignupEur)
      ? Math.max(0, gpPerSignupEur)
      : roundTo(Math.max(0, ltvEur) * (Math.min(100, Math.max(0, marginPct)) / 100), 2);

  const activeConv =
    assumedConvPct !== undefined && Number.isFinite(assumedConvPct) && assumedConvPct > 0
      ? roundTo(assumedConvPct, 2)
      : null;

  const revCap = maxSafeRevPct ?? 30;
  const showRevBadge = askedRevPct !== undefined && Number.isFinite(askedRevPct) && askedRevPct > 0;
  const revWithinCap = showRevBadge ? (askedRevPct as number) <= revCap : true;

  const convRates = useMemo(() => {
    const base = [1.0, 2.0, 3.5];
    if (activeConv !== null && !base.some((c) => Math.abs(c - activeConv) < 0.001)) {
      base.push(activeConv);
    }
    return base.sort((a, b) => a - b);
  }, [activeConv]);

  const frontier = useMemo(
    () =>
      computeReachFrontier({
        askedFlatFeeEur: askedFee,
        assumedCtrPct: ctrPct,
        assumedSignupConvPct: activeConv ?? 2.5,
        gpPerSignupEur: effectiveGpPerSignup,
        riskBuffer,
      }),
    [askedFee, ctrPct, activeConv, effectiveGpPerSignup, riskBuffer]
  );

  const renderRevBadge = () => {
    if (!showRevBadge) return null;
    return revWithinCap ? (
      <span className="inline-flex items-center px-2 py-0.5 font-mono text-[10px] font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
        REV-SHARE {askedRevPct}% &lt;= {revCap}%
      </span>
    ) : (
      <span className="inline-flex items-center px-2 py-0.5 font-mono text-[10px] font-bold bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
        BREACHES REV CAP ({askedRevPct}% &gt; {revCap}%)
      </span>
    );
  };

  // Unknown-Reach Mode: Render Minimum-Viable-Reach Frontier SVG
  if (!safeReachKnown || reach <= 0) {
    const points = frontier.points;
    const maxReach = Math.max(1000, points[points.length - 1]?.reach ?? 20000);
    const allVals = points.flatMap((p) => [p.netProfitEur, p.expectedGpEur, 0]);
    const minY = Math.min(-Math.max(150, askedFee * 1.15), ...allVals);
    const maxY = Math.max(250, ...allVals);

    const w = 580;
    const h = 236;
    const padL = 56;
    const padR = 24;
    const padT = 26;
    const padB = 34;

    const xScale = (r: number) => padL + (r / Math.max(1, maxReach)) * (w - padL - padR);
    const yScale = (val: number) => padT + ((maxY - val) / Math.max(1, maxY - minY)) * (h - padT - padB);
    const zeroY = yScale(0);

    const beReach = frontier.breakEvenReach;
    const sfReach = frontier.safeReach;
    const beX = beReach !== null && beReach <= maxReach ? xScale(beReach) : null;
    const sfX = sfReach !== null && sfReach <= maxReach ? xScale(sfReach) : null;
    const labelsClose = beX !== null && sfX !== null && Math.abs(sfX - beX) < 105;

    const netPts = points.map((p) => `${xScale(p.reach)},${yScale(p.netProfitEur)}`).join(" ");
    const gpPts = points.map((p) => `${xScale(p.reach)},${yScale(p.expectedGpEur)}`).join(" ");
    const hoveredPt = hoverReachIdx !== null ? points[hoverReachIdx] : null;

    return (
      <div className="rounded-lg border border-[#E6E4DF] bg-[#FAF9F7] p-4">
        <div className="flex items-center justify-between text-xs text-[#5E625D] mb-3 flex-wrap gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono font-bold uppercase tracking-wider text-[11px] text-[#161816]">
              Minimum-Viable-Reach Frontier (Unknown Reach Mode)
            </span>
            <span className="px-2 py-0.5 font-mono text-[10px] font-bold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
              CTR {ctrPct}% · Conv {activeConv ?? 2.5}%
            </span>
            {renderRevBadge()}
          </div>
          <div className="flex items-center gap-3 font-mono text-[10.5px] font-semibold text-[#161816]">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#14453D] inline-block" />
              Net Profit vs. Ask
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-[#2563EB] inline-block" />
              Gross Profit
            </span>
          </div>
        </div>

        <div className="relative">
          <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-56 select-none">
            <rect
              x={padL}
              y={zeroY}
              width={w - padL - padR}
              height={Math.max(0, h - padB - zeroY)}
              fill="rgba(158, 27, 50, 0.065)"
            />
            <rect
              x={padL}
              y={padT}
              width={w - padL - padR}
              height={Math.max(0, zeroY - padT)}
              fill="rgba(14, 90, 62, 0.045)"
            />

            <line
              x1={padL}
              y1={zeroY}
              x2={w - padR}
              y2={zeroY}
              stroke="#94A39F"
              strokeDasharray="4 4"
              strokeWidth="1.2"
            />
            <text
              x={padL - 8}
              y={zeroY + 3}
              textAnchor="end"
              fill="#47524E"
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
            >
              €0
            </text>
            <text
              x={padL - 8}
              y={padT + 8}
              textAnchor="end"
              fill="#47524E"
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
            >
              €{Math.round(maxY)}
            </text>
            <text
              x={padL - 8}
              y={h - padB}
              textAnchor="end"
              fill="#47524E"
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
            >
              €{Math.round(minY)}
            </text>

            {points.map((p, idx) =>
              idx % 2 === 0 ? (
                <g key={`rx-${p.reach}`}>
                  <line
                    x1={xScale(p.reach)}
                    y1={padT}
                    x2={xScale(p.reach)}
                    y2={h - padB}
                    stroke="#CFC8B8"
                    strokeWidth="0.8"
                  />
                  <text
                    x={xScale(p.reach)}
                    y={h - 10}
                    textAnchor="middle"
                    fill="#6B7571"
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {p.reach >= 1000 ? `${(p.reach / 1000).toFixed(1).replace(/\.0$/, "")}k` : p.reach}
                  </text>
                </g>
              ) : null
            )}

            <polyline
              fill="none"
              stroke="#2563EB"
              strokeWidth="1.9"
              strokeDasharray="4 3"
              strokeLinecap="round"
              points={gpPts}
            />
            <polyline
              fill="none"
              stroke="#14453D"
              strokeWidth="2.6"
              strokeLinecap="round"
              points={netPts}
            />

            {beX !== null && beReach !== null && (
              <>
                <line
                  x1={beX}
                  y1={padT}
                  x2={beX}
                  y2={h - padB}
                  stroke="#B45309"
                  strokeWidth="1.7"
                  strokeDasharray="3 3"
                />
                <text
                  x={beX + (beX > w - 135 ? -5 : 5)}
                  y={padT + 12}
                  textAnchor={beX > w - 135 ? "end" : "start"}
                  fill="#7C4706"
                  fontSize="9.5"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                  style={{ paintOrder: "stroke", stroke: "#FAF9F7", strokeWidth: 3.5 }}
                >
                  Break-Even {beReach.toLocaleString("en-US")}
                </text>
              </>
            )}

            {sfX !== null && sfReach !== null && (
              <>
                <line
                  x1={sfX}
                  y1={padT}
                  x2={sfX}
                  y2={h - padB}
                  stroke="#0D7A52"
                  strokeWidth="1.8"
                />
                <text
                  x={sfX + (sfX > w - 135 ? -5 : 5)}
                  y={labelsClose ? padT + 26 : padT + 12}
                  textAnchor={sfX > w - 135 ? "end" : "start"}
                  fill="#0D7A52"
                  fontSize="9.5"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                  style={{ paintOrder: "stroke", stroke: "#FAF9F7", strokeWidth: 3.5 }}
                >
                  Safe Reach {sfReach.toLocaleString("en-US")}
                </text>
              </>
            )}

            {points.map((p, idx) => (
              <g
                key={`rhit-${idx}`}
                onMouseEnter={() => setHoverReachIdx(idx)}
                onMouseLeave={() => setHoverReachIdx(null)}
                className="cursor-crosshair"
              >
                <rect
                  x={xScale(p.reach) - 18}
                  y={padT}
                  width={36}
                  height={h - padT - padB}
                  fill="transparent"
                />
                {hoverReachIdx === idx && (
                  <>
                    <line
                      x1={xScale(p.reach)}
                      y1={padT}
                      x2={xScale(p.reach)}
                      y2={h - padB}
                      stroke="#111816"
                      strokeWidth="1"
                      strokeDasharray="2 2"
                    />
                    <circle
                      cx={xScale(p.reach)}
                      cy={yScale(p.expectedGpEur)}
                      r={3.5}
                      fill="#2563EB"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={xScale(p.reach)}
                      cy={yScale(p.netProfitEur)}
                      r={4}
                      fill="#14453D"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                  </>
                )}
              </g>
            ))}
          </svg>

          <div className="mt-2 flex items-center justify-between gap-2 flex-wrap text-[11px] font-mono text-[#5E625D]">
            <span>
              Break-Even Threshold:{" "}
              <strong className="text-[#92400E]">
                {beReach !== null ? `${beReach.toLocaleString("en-US")} listeners/readers` : "N/A (0% yield)"}
              </strong>
            </span>
            <span>
              Safe-Buffer Threshold ({Math.round((1 - riskBuffer) * 100)}%):{" "}
              <strong className="text-[#065F46]">
                {sfReach !== null ? `${sfReach.toLocaleString("en-US")} reach` : "N/A"}
              </strong>
            </span>
          </div>

          {hoveredPt && (
            <div className="mt-2 px-3 py-1.5 bg-[#161816] text-white text-[11px] font-mono flex items-center justify-between gap-3 flex-wrap tnum">
              <span className="font-bold text-[#FCD34D]">
                At {hoveredPt.reach.toLocaleString("en-US")} reach:
              </span>
              <span>Signups: {hoveredPt.expectedSignups}</span>
              <span>GP: €{hoveredPt.expectedGpEur}</span>
              <span>Net vs Ask: €{hoveredPt.netProfitEur}</span>
              <span>Max Safe Fee: €{hoveredPt.maxSafeFlatFeeEur}</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Known-Reach Mode: Fee vs Net Profit across conversion curves including active assumedConvPct
  const maxAxisFee = Math.max(
    600,
    Math.ceil((Math.max(askedFee, maxSafeFee, 480) * 1.2) / 100) * 100
  );
  const step = Math.round(maxAxisFee / 6);
  const fees = Array.from({ length: 7 }, (_, i) => i * step);

  const calcProfit = (conv: number, fee: number) =>
    roundTo(reach * (ctrPct / 100) * (conv / 100) * effectiveGpPerSignup - fee, 2);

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

  const getColor = (conv: number, idx: number) => {
    if (activeConv !== null && Math.abs(conv - activeConv) < 0.001) {
      return "#14453D";
    }
    return BASE_PALETTE[idx % BASE_PALETTE.length];
  };

  const safeX = xScale(Math.min(maxAxisFee, Math.max(0, maxSafeFee)));
  const askX = xScale(Math.min(maxAxisFee, Math.max(0, askedFee)));
  const labelsClose = Math.abs(safeX - askX) < 88;

  return (
    <div className="rounded-lg border border-[#E6E4DF] bg-[#FAF9F7] p-4">
      <div className="flex items-center justify-between text-xs text-[#5E625D] mb-3 flex-wrap gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-mono font-bold uppercase tracking-wider text-[11px] text-[#161816]">
            Break-Even Margin Curve (Fee vs. Net Profit EUR)
          </span>
          {renderRevBadge()}
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {convRates.map((c, i) => {
            const isActive = activeConv !== null && Math.abs(c - activeConv) < 0.001;
            const color = getColor(c, i);
            return (
              <span
                key={c}
                className={`flex items-center gap-1.5 font-mono text-[10.5px] ${
                  isActive
                    ? "font-bold text-[#161816] px-1.5 py-0.5 bg-white border border-[#14453D]"
                    : "font-semibold text-[#5E625D]"
                }`}
              >
                <span className="w-2.5 h-2.5 inline-block" style={{ background: color }} />
                {c}% Conv{isActive ? " (Active)" : ""}
              </span>
            );
          })}
        </div>
      </div>

      <div className="relative">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-56 select-none">
          <rect
            x={padL}
            y={zeroY}
            width={w - padL - padR}
            height={Math.max(0, h - padB - zeroY)}
            fill="rgba(158, 27, 50, 0.065)"
          />
          <rect
            x={padL}
            y={padT}
            width={w - padL - padR}
            height={Math.max(0, zeroY - padT)}
            fill="rgba(14, 90, 62, 0.045)"
          />

          <line
            x1={padL}
            y1={zeroY}
            x2={w - padR}
            y2={zeroY}
            stroke="#94A39F"
            strokeDasharray="4 4"
            strokeWidth="1.2"
          />
          <text
            x={padL - 8}
            y={zeroY + 3}
            textAnchor="end"
            fill="#47524E"
            fontSize="9.5"
            fontFamily="JetBrains Mono, monospace"
          >
            €0
          </text>
          <text
            x={padL - 8}
            y={padT + 8}
            textAnchor="end"
            fill="#47524E"
            fontSize="9.5"
            fontFamily="JetBrains Mono, monospace"
          >
            €{Math.round(maxY)}
          </text>
          <text
            x={padL - 8}
            y={h - padB}
            textAnchor="end"
            fill="#47524E"
            fontSize="9.5"
            fontFamily="JetBrains Mono, monospace"
          >
            €{Math.round(minY)}
          </text>

          {fees.map((f) => (
            <g key={f}>
              <line x1={xScale(f)} y1={padT} x2={xScale(f)} y2={h - padB} stroke="#CFC8B8" strokeWidth="0.8" />
              <text
                x={xScale(f)}
                y={h - 10}
                textAnchor="middle"
                fill="#6B7571"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
              >
                €{f}
              </text>
            </g>
          ))}

          {convRates.map((conv, i) => {
            const isActive = activeConv !== null && Math.abs(conv - activeConv) < 0.001;
            const pts = fees.map((f) => `${xScale(f)},${yScale(calcProfit(conv, f))}`).join(" ");
            return (
              <polyline
                key={conv}
                fill="none"
                stroke={getColor(conv, i)}
                strokeWidth={isActive ? 3.2 : 2.1}
                strokeOpacity={activeConv !== null && !isActive ? 0.72 : 1}
                strokeLinecap="round"
                points={pts}
              />
            );
          })}

          {maxSafeFee >= 0 && maxSafeFee <= maxAxisFee && (
            <>
              <line
                x1={safeX}
                y1={padT}
                x2={safeX}
                y2={h - padB}
                stroke="#0D7A52"
                strokeWidth="1.7"
                strokeDasharray="3 3"
              />
              <text
                x={safeX + (safeX > w - 120 ? -5 : 5)}
                y={padT + 12}
                textAnchor={safeX > w - 120 ? "end" : "start"}
                fill="#0D7A52"
                fontSize="9.5"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
                style={{ paintOrder: "stroke", stroke: "#FAF9F7", strokeWidth: 3.5 }}
              >
                Safe Cap €{Math.round(maxSafeFee)}
              </text>
            </>
          )}

          {askedFee >= 0 && askedFee <= maxAxisFee && (
            <>
              <line x1={askX} y1={padT} x2={askX} y2={h - padB} stroke="#B91C3C" strokeWidth="1.8" />
              <text
                x={askX + (askX < 130 ? 5 : -5)}
                y={labelsClose ? padT + 26 : padT + 12}
                textAnchor={askX < 130 ? "start" : "end"}
                fill="#B91C3C"
                fontSize="9.5"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
                style={{ paintOrder: "stroke", stroke: "#FAF9F7", strokeWidth: 3.5 }}
              >
                Ask €{Math.round(askedFee)}
              </text>
            </>
          )}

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
                  <line
                    x1={xScale(f)}
                    y1={padT}
                    x2={xScale(f)}
                    y2={h - padB}
                    stroke="#111816"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />
                  {convRates.map((conv, i) => (
                    <circle
                      key={conv}
                      cx={xScale(f)}
                      cy={yScale(calcProfit(conv, f))}
                      r={activeConv !== null && Math.abs(conv - activeConv) < 0.001 ? 4.4 : 3.4}
                      fill={getColor(conv, i)}
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                  ))}
                </>
              )}
            </g>
          ))}
        </svg>

        {hoverFee !== null && (
          <div className="mt-2 px-3 py-1.5 bg-[#161816] text-white text-[11px] font-mono flex items-center justify-between gap-3 flex-wrap tnum">
            <span className="font-bold text-[#FCD34D]">At €{hoverFee} fee:</span>
            {convRates.map((conv) => (
              <span
                key={`hover-${conv}`}
                className={
                  activeConv !== null && Math.abs(conv - activeConv) < 0.001 ? "font-bold text-[#F5C7BA]" : ""
                }
              >
                {conv}% conv -&gt; €{Math.round(calcProfit(conv, hoverFee))}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
