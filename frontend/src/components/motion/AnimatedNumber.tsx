import React, { useEffect, useRef, useState } from "react";

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  durationMs?: number;
  format?: (val: number) => string;
  className?: string;
}

/**
 * Smooth exponential ease-out counter for numeric KPIs and break-even readouts.
 * Respects prefers-reduced-motion by snapping directly to the target figure.
 */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  durationMs = 460,
  format,
  className = "",
}) => {
  const safeTarget = Number.isFinite(value) ? value : 0;
  const [display, setDisplay] = useState<number>(safeTarget);
  const prevRef = useRef<number>(safeTarget);

  useEffect(() => {
    const startVal = prevRef.current;
    if (Math.abs(startVal - safeTarget) < 1e-6) {
      setDisplay(safeTarget);
      return;
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || durationMs <= 0) {
      prevRef.current = safeTarget;
      setDisplay(safeTarget);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Exponential ease-out: fast take-off, crisp settle
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      const current = startVal + (safeTarget - startVal) * eased;
      setDisplay(current);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        prevRef.current = safeTarget;
        setDisplay(safeTarget);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      prevRef.current = safeTarget;
    };
  }, [safeTarget, durationMs]);

  const formatted = format
    ? format(display)
    : decimals > 0
    ? display.toFixed(decimals)
    : Math.round(display).toLocaleString("en-US");

  return (
    <span className={`tnum ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};
