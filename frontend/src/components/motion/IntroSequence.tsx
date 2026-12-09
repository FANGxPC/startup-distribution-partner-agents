import React, { useEffect } from "react";
import { motion } from "motion/react";

interface IntroSequenceProps {
  onDone: () => void;
}

const TELEMETRY = [
  { k: "EVIDENCE", v: "HTTP-VERIFIED" },
  { k: "VERDICT", v: "HUMAN-GATED" },
  { k: "SENDS", v: "ZERO LEAKS" },
];

/**
 * One authored entry moment: the masthead sets, the signal scans, the desk opens.
 * Auto-dismisses after ~2.1s, skippable by click or Escape, never rendered for
 * reduced-motion visitors (App decides before mount).
 */
export const IntroSequence: React.FC<IntroSequenceProps> = ({ onDone }) => {
  useEffect(() => {
    const timer = window.setTimeout(onDone, 2150);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") onDone();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [onDone]);

  const letters = "REACHBRIDGE".split("");

  return (
    <motion.div
      role="dialog"
      aria-label="ReachBridge — verified distribution intelligence"
      className="fixed inset-0 z-[200] overflow-hidden bg-[#F6F2E8] flex items-center justify-center cursor-pointer"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, filter: "blur(8px)", scale: 1.015 }}
      transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
      onClick={onDone}
    >
      {/* Atmosphere */}
      <div aria-hidden="true" className="absolute inset-0 intro-grid opacity-70" />
      <div aria-hidden="true" className="intro-aurora absolute inset-0" />
      <div aria-hidden="true" className="intro-scanline" />

      <div className="relative w-full max-w-6xl px-6 sm:px-10">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.05 }}
          className="flex items-center gap-3 font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.32em] text-[#1C3F7C]"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#1C3F7C] shadow-[0_0_10px_#1C3F7C]" />
          HETIC 2026 · AI Agents for Founders
          <span className="hidden sm:inline text-[#4B5563]">/</span>
          <span className="hidden sm:inline text-[#6F695B]">Human-in-the-loop desk</span>
        </motion.div>

        <h1 className="mt-5 font-display font-extrabold leading-[0.8] tracking-[-0.055em] text-[clamp(58px,10.4vw,164px)] select-none">
          {letters.map((ch, i) => (
            <motion.span
              key={`${ch}-${i}`}
              className={i > 4 ? "intro-outline" : "text-[#18160F]"}
              initial={{ opacity: 0, y: 40, rotate: 2 }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              transition={{
                type: "spring",
                stiffness: 260,
                damping: 28,
                delay: 0.08 + i * 0.032,
              }}
            >
              {ch}
            </motion.span>
          ))}
          <motion.span
            aria-hidden="true"
            className="inline-block w-[0.14em] h-[0.14em] rounded-full bg-[#1C3F7C] ml-[0.06em]"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 400, damping: 18, delay: 0.65 }}
          />
        </h1>

        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.42 }}
          className="mt-6 max-w-xl text-[13px] sm:text-sm leading-relaxed text-[#484337]"
        >
          Distribution intelligence that proves every claim before it asks for your
          judgment. Verified partners, cited evidence, human verdicts.
        </motion.p>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.55 }}
          className="mt-8 sm:mt-10 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-black/[0.10] pt-4 max-w-2xl"
        >
          {TELEMETRY.map((t) => (
            <div key={t.k} className="flex items-baseline gap-2 font-mono text-[9.5px] sm:text-[10px] tracking-[0.18em]">
              <span className="text-[#6F695B]">{t.k}</span>
              <span className="text-[#2C2922]">{t.v}</span>
            </div>
          ))}
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4, delay: 0.6 }}
          className="mt-7 max-w-xs"
        >
          <div className="h-[2px] w-full bg-black/[0.05] overflow-hidden rounded-full">
            <motion.div
              className="h-full bg-gradient-to-r from-[#1C3F7C] to-[#0E7A5A]"
              initial={{ width: "0%" }}
              animate={{ width: "100%" }}
              transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.24em] text-[#6F695B]">
            <span>Calibrating evidence desk</span>
            <span className="text-[#0B6B4F]">Signal strong</span>
          </div>
        </motion.div>
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDone();
        }}
        className="absolute bottom-5 right-5 sm:bottom-7 sm:right-7 font-mono text-[10px] uppercase tracking-[0.22em] text-[#6F695B] hover:text-[#18160F] transition-colors cursor-pointer"
      >
        Skip intro ↵
      </button>
    </motion.div>
  );
};
