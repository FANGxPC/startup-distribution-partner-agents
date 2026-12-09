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

const BASE_PALETTE = ["#05668d", "#9A621F", "#679436", "#33586e"];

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
      <span className="inline-flex items-center px-2 py-0.5 rounded-md font-mono text-[11px] font-bold bg-[#679436]/14 text-[#034a68] border border-[#679436]/35">
        REV-SHARE {askedRevPct}% &lt;= {revCap}%
      </span>
    ) : (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md font-mono text-[11px] font-bold bg-[#D63A2A]/14 text-[#C22E1E] border border-[#D63A2A]/35">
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
    const h = 240;
    const padL = 58;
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
    const labelsClose = beX !== null && sfX !== null && Math.abs(sfX - beX) < 108;

    const netPts = points.map((p) => `${xScale(p.reach)},${yScale(p.netProfitEur)}`).join(" ");
    const gpPts = points.map((p) => `${xScale(p.reach)},${yScale(p.expectedGpEur)}`).join(" ");
    const areaNetPath = points.length
      ? `M ${xScale(points[0].reach)},${zeroY} ` +
        points.map((p) => `L ${xScale(p.reach)},${yScale(p.netProfitEur)}`).join(" ") +
        ` L ${xScale(points[points.length - 1].reach)},${zeroY} Z`
      : "";
    const hoveredPt = hoverReachIdx !== null ? points[hoverReachIdx] : null;

    return (
      <div className="paper-card p-4">
        <div className="flex items-center justify-between text-xs text-[#33586e] mb-3 flex-wrap gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono font-bold uppercase tracking-wider text-[11px] text-[#05668d]">
              Minimum-Viable-Reach Frontier (Unknown Reach)
            </span>
            <span className="px-2 py-0.5 rounded-md font-mono text-[11px] font-bold bg-[#05668d]/15 text-[#33586e] border border-[#05668d]/30">
              CTR {ctrPct}% · Conv {activeConv ?? 2.5}%
            </span>
            {renderRevBadge()}
          </div>
          <div className="flex items-center gap-3 font-mono text-[11.5px] font-semibold text-[#054a68]">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#679436] inline-block" />
              Net Profit vs. Ask
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-[#05668d] inline-block" />
              Gross Profit
            </span>
          </div>
        </div>

        <div className="relative">
          <svg
            viewBox={`0 0 ${w} ${h}`}
            className="w-full h-auto select-none"
            role="img"
            aria-label={`Minimum viable reach frontier at ${ctrPct}% click-through and ${activeConv ?? 2.5}% conversion. ${
              beReach !== null
                ? `Net profit breaks even at ${beReach.toLocaleString("en-US")} reach.`
                : "Net profit does not break even within the plotted reach range."
            }${
              sfReach !== null
                ? ` Safe-buffer threshold is ${sfReach.toLocaleString("en-US")} reach.`
                : ""
            }`}
          >
            <defs>
              <linearGradient id="obsidianProfitFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#679436" stopOpacity="0.07" />
                <stop offset="100%" stopColor="#679436" stopOpacity="0.01" />
              </linearGradient>
              <linearGradient id="obsidianLossFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#D63A2A" stopOpacity="0.02" />
                <stop offset="100%" stopColor="#D63A2A" stopOpacity="0.06" />
              </linearGradient>
              <linearGradient id="netAmberArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#679436" stopOpacity="0.09" />
                <stop offset="100%" stopColor="#679436" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            <rect
              x={padL}
              y={zeroY}
              width={w - padL - padR}
              height={Math.max(0, h - padB - zeroY)}
              fill="url(#obsidianLossFill)"
            />
            <rect
              x={padL}
              y={padT}
              width={w - padL - padR}
              height={Math.max(0, zeroY - padT)}
              fill="url(#obsidianProfitFill)"
            />

            {areaNetPath && <path d={areaNetPath} fill="url(#netAmberArea)" />}

            {/* Fine horizontal grid at quarter ticks (Vaulto chart discipline) */}
            {[0.2, 0.4, 0.6, 0.8].map((f) => {
              const y = padT + f * (h - padT - padB);
              return Math.abs(y - zeroY) < 8 ? null : (
                <line
                  key={`hy-${f}`}
                  x1={padL}
                  y1={y}
                  x2={w - padR}
                  y2={y}
                  stroke="rgba(5, 102, 141, 0.07)"
                  strokeWidth="0.9"
                />
              );
            })}

            {[0.2, 0.4, 0.6, 0.8].map((f) => {
              const y = padT + f * (h - padT - padB);
              const val = maxY - f * (maxY - minY);
              return Math.abs(y - zeroY) < 8 ? null : (
                <text
                  key={`hyl-${f}`}
                  x={padL - 8}
                  y={y + 3}
                  textAnchor="end"
                  fill="#427aa1"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  €{Math.round(val).toLocaleString("en-US")}
                </text>
              );
            })}

            <line
              x1={padL}
              y1={zeroY}
              x2={w - padR}
              y2={zeroY}
              stroke="rgba(5, 102, 141, 0.28)"
              strokeDasharray="4 4"
              strokeWidth="1.2"
            />
            <text
              x={padL - 8}
              y={zeroY + 3}
              textAnchor="end"
              fill="#427aa1"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              €0
            </text>
            <text
              x={padL - 8}
              y={padT + 8}
              textAnchor="end"
              fill="#427aa1"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              €{Math.round(maxY).toLocaleString("en-US")}
            </text>
            <text
              x={padL - 8}
              y={h - padB}
              textAnchor="end"
              fill="#427aa1"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {minY < 0 ? "-" : ""}€{Math.abs(Math.round(minY)).toLocaleString("en-US")}
            </text>

            {points.map((p, idx) =>
              idx % 2 === 0 ? (
                <g key={`rx-${p.reach}`}>
                  <line
                    x1={xScale(p.reach)}
                    y1={padT}
                    x2={xScale(p.reach)}
                    y2={h - padB}
                    stroke="rgba(5, 102, 141, 0.1)"
                    strokeWidth="0.9"
                  />
                  <text
                    x={xScale(p.reach)}
                    y={h - 10}
                    textAnchor="middle"
                    fill="#427aa1"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {p.reach >= 1000 ? `${(p.reach / 1000).toFixed(1).replace(/\.0$/, "")}k` : p.reach}
                  </text>
                </g>
              ) : null
            )}

            <polyline
              fill="none"
              stroke="#05668d"
              strokeWidth="1.9"
              strokeDasharray="4 3"
              strokeLinecap="round"
              points={gpPts}
            />
            <polyline
              fill="none"
              pathLength={100}
              className="chart-line"
              stroke="#679436"
              strokeWidth="2.8"
              strokeLinecap="round"
              points={netPts}
            />

            {points.length > 0 && (
              <>
                <circle
                  cx={xScale(points[points.length - 1].reach)}
                  cy={yScale(points[points.length - 1].expectedGpEur)}
                  r={3.5}
                  fill="#05668d"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
                <circle
                  cx={xScale(points[points.length - 1].reach)}
                  cy={yScale(points[points.length - 1].netProfitEur)}
                  r={4}
                  fill="#679436"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
              </>
            )}

            {beX !== null && beReach !== null && (
              <>
                <line
                  x1={beX}
                  y1={padT}
                  x2={beX}
                  y2={h - padB}
                  stroke="#9A621F"
                  strokeWidth="1.6"
                  strokeDasharray="3 3"
                />
                <circle cx={beX} cy={zeroY} r={4} fill="#9A621F" stroke="#FFFFFF" strokeWidth="1.5" />
                <text
                  x={beX + (beX > w - 135 ? -6 : 6)}
                  y={padT + 12}
                  textAnchor={beX > w - 135 ? "end" : "start"}
                  fill="#8A551C"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                  style={{ paintOrder: "stroke", stroke: "#FFFFFF", strokeWidth: 3.5 }}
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
                  stroke="#679436"
                  strokeWidth="1.8"
                />
                <circle cx={sfX} cy={zeroY} r={4} fill="#679436" stroke="#FFFFFF" strokeWidth="1.5" />
                <text
                  x={sfX + (sfX > w - 135 ? -6 : 6)}
                  y={labelsClose ? padT + 26 : padT + 12}
                  textAnchor={sfX > w - 135 ? "end" : "start"}
                  fill="#4a6b26"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                  style={{ paintOrder: "stroke", stroke: "#FFFFFF", strokeWidth: 3.5 }}
                >
                  Safe Reach {sfReach.toLocaleString("en-US")}
                </text>
              </>
            )}

            {points.map((p, idx) => (
              <g
                key={`rhit-${idx}`}
                tabIndex={0}
                onMouseEnter={() => setHoverReachIdx(idx)}
                onMouseLeave={() => setHoverReachIdx(null)}
                onFocus={() => setHoverReachIdx(idx)}
                onBlur={() => setHoverReachIdx(null)}
                className="cursor-crosshair outline-none"
                aria-label={`At ${p.reach} reach: €${p.netProfitEur} net profit`}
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
                      stroke="rgba(5, 102, 141, 0.32)"
                      strokeWidth="1"
                      strokeDasharray="2 2"
                    />
                    <circle
                      cx={xScale(p.reach)}
                      cy={yScale(p.expectedGpEur)}
                      r={4}
                      fill="#05668d"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={xScale(p.reach)}
                      cy={yScale(p.netProfitEur)}
                      r={4.5}
                      fill="#679436"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                  </>
                )}
              </g>
            ))}
          </svg>

          <div className="mt-2 flex items-center justify-between gap-2 flex-wrap text-[11px] font-mono text-[#33586e]">
            <span>
              Break-Even Threshold:{" "}
              <strong className="text-[#8A551C]">
                {beReach !== null ? `${beReach.toLocaleString("en-US")} listeners/readers` : "N/A (0% yield)"}
              </strong>
            </span>
            <span>
              Safe-Buffer Threshold ({Math.round((1 - riskBuffer) * 100)}%):{" "}
              <strong className="text-[#0E7A52]">
                {sfReach !== null ? `${sfReach.toLocaleString("en-US")} reach` : "N/A"}
              </strong>
            </span>
          </div>

          {hoveredPt && (
            <div className="mt-2.5 px-3.5 py-2 rounded-lg bg-[#ebf2fa] border border-[#05668d]/35 text-[#05668d] text-[11px] font-mono flex items-center justify-between gap-3 flex-wrap tnum">
              <span className="font-bold text-[#05668d]">
                At {hoveredPt.reach.toLocaleString("en-US")} reach:
              </span>
              <span>Signups: {hoveredPt.expectedSignups}</span>
              <span className="text-[#05668d]">GP: €{hoveredPt.expectedGpEur}</span>
              <span className={hoveredPt.netProfitEur >= 0 ? "text-[#0E7A52]" : "text-[#C22E1E]"}>
                Net vs Ask: €{hoveredPt.netProfitEur}
              </span>
              <span>Max Safe Fee: €{hoveredPt.maxSafeFlatFeeEur}</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Known-Reach Mode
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
  const h = 236;
  const padL = 58;
  const padR = 20;
  const padT = 24;
  const padB = 34;

  const xScale = (fee: number) => padL + (fee / Math.max(1, maxAxisFee)) * (w - padL - padR);
  const yScale = (val: number) => padT + ((maxY - val) / Math.max(1, maxY - minY)) * (h - padT - padB);
  const zeroY = yScale(0);

  const getColor = (conv: number, idx: number) => {
    if (activeConv !== null && Math.abs(conv - activeConv) < 0.001) {
      return "#05668d";
    }
    return BASE_PALETTE[idx % BASE_PALETTE.length];
  };

  const safeX = xScale(Math.min(maxAxisFee, Math.max(0, maxSafeFee)));
  const askX = xScale(Math.min(maxAxisFee, Math.max(0, askedFee)));
  const labelsClose = Math.abs(safeX - askX) < 92;

  return (
    <div className="paper-card p-4">
      <div className="flex items-center justify-between text-xs text-[#33586e] mb-3 flex-wrap gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-mono font-bold uppercase tracking-wider text-[11px] text-[#05668d]">
            Break-Even Margin Curve (Fee vs. Net Profit EUR)
          </span>
          {renderRevBadge()}
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          {convRates.map((c, i) => {
            const isActive = activeConv !== null && Math.abs(c - activeConv) < 0.001;
            const color = getColor(c, i);
            return (
              <span
                key={c}
                className={`flex items-center gap-1.5 font-mono text-[11.5px] rounded px-1.5 py-0.5 ${
                  isActive
                    ? "font-bold text-[#33586e] bg-[#05668d]/15 border border-[#05668d]/40"
                    : "font-medium text-[#33586e]"
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: color }} />
                {c}% Conv{isActive ? " (Active)" : ""}
              </span>
            );
          })}
        </div>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="w-full h-auto select-none"
          role="img"
          aria-label={`Break-even margin curve: net profit versus flat fee across conversion rates. Asked fee €${askedFee.toLocaleString("en-US")}, max safe fee €${Math.round(maxSafeFee).toLocaleString("en-US")}, curves plotted for ${convRates.join(", ")}% conversion${activeConv !== null ? `, with ${activeConv}% highlighted as active` : ""}.`}
        >
          <defs>
            <linearGradient id="knownProfitFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#679436" stopOpacity="0.07" />
              <stop offset="100%" stopColor="#679436" stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id="knownLossFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#D63A2A" stopOpacity="0.02" />
              <stop offset="100%" stopColor="#D63A2A" stopOpacity="0.06" />
            </linearGradient>
          </defs>

          <rect
            x={padL}
            y={zeroY}
            width={w - padL - padR}
            height={Math.max(0, h - padB - zeroY)}
            fill="url(#knownLossFill)"
          />
          <rect
            x={padL}
            y={padT}
            width={w - padL - padR}
            height={Math.max(0, zeroY - padT)}
            fill="url(#knownProfitFill)"
          />

          {/* Fine horizontal grid at quarter ticks (Vaulto chart discipline) */}
          {[0.2, 0.4, 0.6, 0.8].map((f) => {
            const y = padT + f * (h - padT - padB);
            return Math.abs(y - zeroY) < 8 ? null : (
              <line
                key={`hy2-${f}`}
                x1={padL}
                y1={y}
                x2={w - padR}
                y2={y}
                stroke="rgba(5, 102, 141, 0.07)"
                strokeWidth="0.9"
              />
            );
          })}

          {[0.2, 0.4, 0.6, 0.8].map((f) => {
            const y = padT + f * (h - padT - padB);
            const val = maxY - f * (maxY - minY);
            return Math.abs(y - zeroY) < 8 ? null : (
              <text
                key={`hyl2-${f}`}
                x={padL - 8}
                y={y + 3}
                textAnchor="end"
                fill="#427aa1"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                €{Math.round(val).toLocaleString("en-US")}
              </text>
            );
          })}

          <line
            x1={padL}
            y1={zeroY}
            x2={w - padR}
            y2={zeroY}
            stroke="rgba(5, 102, 141, 0.28)"
            strokeDasharray="4 4"
            strokeWidth="1.2"
          />
          <text
            x={padL - 8}
            y={zeroY + 3}
            textAnchor="end"
            fill="#427aa1"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
          >
            €0
          </text>
          <text
            x={padL - 8}
            y={padT + 8}
            textAnchor="end"
            fill="#427aa1"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
          >
            €{Math.round(maxY).toLocaleString("en-US")}
          </text>
          <text
            x={padL - 8}
            y={h - padB}
            textAnchor="end"
            fill="#427aa1"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
          >
            {minY < 0 ? "-" : ""}€{Math.abs(Math.round(minY)).toLocaleString("en-US")}
          </text>

          {fees.map((f) => (
            <g key={f}>
              <line x1={xScale(f)} y1={padT} x2={xScale(f)} y2={h - padB} stroke="rgba(5, 102, 141, 0.1)" strokeWidth="0.9" />
              <text
                x={xScale(f)}
                y={h - 10}
                textAnchor="middle"
                fill="#427aa1"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                €{f.toLocaleString("en-US")}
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
                pathLength={100}
                className="chart-line"
                style={{ animationDelay: `${i * 110}ms` }}
                stroke={getColor(conv, i)}
                strokeWidth={isActive ? 3.2 : 2.0}
                strokeOpacity={activeConv !== null && !isActive ? 0.65 : 1}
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
                stroke="#679436"
                strokeWidth="1.7"
                strokeDasharray="3 3"
              />
              <circle cx={safeX} cy={zeroY} r={3.5} fill="#679436" stroke="#FFFFFF" strokeWidth="1.4" />
              <text
                x={safeX + (safeX > w - 120 ? -6 : 6)}
                y={padT + 12}
                textAnchor={safeX > w - 120 ? "end" : "start"}
                fill="#4a6b26"
                fontSize="10"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
                style={{ paintOrder: "stroke", stroke: "#FFFFFF", strokeWidth: 3.5 }}
              >
                Safe Cap €{Math.round(maxSafeFee)}
              </text>
            </>
          )}

          {askedFee >= 0 && askedFee <= maxAxisFee && (
            <>
              <line x1={askX} y1={padT} x2={askX} y2={h - padB} stroke="#D63A2A" strokeWidth="1.8" />
              <circle cx={askX} cy={zeroY} r={3.5} fill="#D63A2A" stroke="#FFFFFF" strokeWidth="1.4" />
              <text
                x={askX + (askX < 130 ? 6 : -6)}
                y={labelsClose ? padT + 26 : padT + 12}
                textAnchor={askX < 130 ? "start" : "end"}
                fill="#C22E1E"
                fontSize="10"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
                style={{ paintOrder: "stroke", stroke: "#FFFFFF", strokeWidth: 3.5 }}
              >
                Ask €{Math.round(askedFee)}
              </text>
            </>
          )}

          {fees.map((f) => (
            <g
              key={`hit-${f}`}
              tabIndex={0}
              onMouseEnter={() => setHoverFee(f)}
              onMouseLeave={() => setHoverFee(null)}
              onFocus={() => setHoverFee(f)}
              onBlur={() => setHoverFee(null)}
              className="cursor-crosshair outline-none"
              aria-label={`At €${f} fee`}
            >
              <rect x={xScale(f) - 18} y={padT} width={36} height={h - padT - padB} fill="transparent" />
              {hoverFee === f && (
                <>
                  <line
                    x1={xScale(f)}
                    y1={padT}
                    x2={xScale(f)}
                    y2={h - padB}
                    stroke="rgba(5, 102, 141, 0.32)"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />
                  {convRates.map((conv, i) => (
                    <circle
                      key={conv}
                      cx={xScale(f)}
                      cy={yScale(calcProfit(conv, f))}
                      r={activeConv !== null && Math.abs(conv - activeConv) < 0.001 ? 4.8 : 3.6}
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
          <div className="mt-2.5 px-3.5 py-2 rounded-lg bg-[#ebf2fa] border border-[#05668d]/35 text-[#05668d] text-[11px] font-mono flex items-center justify-between gap-3 flex-wrap tnum">
            <span className="font-bold text-[#05668d]">At €{hoverFee} fee:</span>
            {convRates.map((conv) => (
              <span
                key={`hover-${conv}`}
                className={
                  activeConv !== null && Math.abs(conv - activeConv) < 0.001
                    ? "font-bold text-[#33586e]"
                    : "text-[#33586e]"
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
