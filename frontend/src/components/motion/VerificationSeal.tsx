import React from "react";
import { AnimatedNumber } from "./AnimatedNumber";

interface VerificationSealProps {
  verified: number;
  total: number;
  tier: "green" | "amber" | "red";
  size?: number;
  className?: string;
}

const TIER_COLOR: Record<VerificationSealProps["tier"], string> = {
  green: "#2FBF71",
  amber: "#EFB44F",
  red: "#FF5A45",
};

/**
 * Instrument-style verification seal for a channel dossier. The arc encodes the
 * verified share of stored claims, the orbit turns slowly, and the centre stays
 * legible without colour: number + VERIFIED label carry the meaning.
 */
export const VerificationSeal: React.FC<VerificationSealProps> = ({
  verified,
  total,
  tier,
  size = 96,
  className = "",
}) => {
  const color = TIER_COLOR[tier];
  const ratio = total > 0 ? Math.min(1, verified / total) : 0;
  const radius = 43;
  const circumference = 2 * Math.PI * radius;
  const dash = ratio * circumference;

  return (
    <div
      className={`relative shrink-0 ${className}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${verified} of ${total} claims verified`}
      title={`${verified} of ${total} claims verified`}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full" aria-hidden="true">
        <circle cx="50" cy="50" r={radius} fill="#141518" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference}`}
          transform="rotate(-90 50 50)"
          className="seal-arc"
        />
        <circle
          cx="50"
          cy="50"
          r="35"
          fill="none"
          stroke={color}
          strokeOpacity="0.45"
          strokeWidth="1"
          strokeDasharray="1.5 5.5"
          className="seal-orbit"
        />
        <circle cx="50" cy="6.5" r="2" fill={color} className="seal-node" />
        <circle cx="50" cy="50" r="29" fill="#0C0C0E" stroke="rgba(255,255,255,0.08)" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <AnimatedNumber
          value={verified}
          className="font-display text-[29px] font-extrabold tracking-[-0.03em] text-[#F5F3EE]"
        />
        <span className="mt-1 text-[9px] font-medium text-[#A8A59C]">
          of {total} verified
        </span>
        <span className="sr-only" style={{ color }}>
          tier
        </span>
      </div>
    </div>
  );
};
