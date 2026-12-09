import React from "react";
import { motion } from "motion/react";
import {
  Calculator,
  ClipboardCheck,
  Compass,
  FlaskConical,
  KeyRound,
  Mail,
  PanelLeft,
  SlidersHorizontal,
  UserCheck,
} from "lucide-react";
import type { WorkspaceId } from "../types";

export interface SidebarNavProps {
  workspace: WorkspaceId;
  setWorkspace: (w: WorkspaceId) => void;
  expanded: boolean;
  setExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  status: string;
  activeCandidatesCount: number;
  proposalsCount: number;
  approvedCount: number;
  auditCount: number;
  availableProviders: string[];
  onOpenDemoEval: (tab?: "presets" | "trace" | "eval" | "keys") => void;
  onOpenGuardrails: () => void;
}

export const SidebarNav: React.FC<SidebarNavProps> = ({
  workspace,
  setWorkspace,
  expanded,
  setExpanded,
  status,
  activeCandidatesCount,
  proposalsCount,
  approvedCount,
  auditCount,
  availableProviders,
  onOpenDemoEval,
  onOpenGuardrails,
}) => {
  const awaitingHuman = status === "awaiting_human";

  const items: Array<{
    id: WorkspaceId;
    label: string;
    Icon: React.ElementType;
    badge?: number;
    paused?: boolean;
  }> = [
    {
      id: "discovery",
      label: "Discovery",
      Icon: Compass,
      badge: activeCandidatesCount || undefined,
    },
    {
      id: "breakeven",
      label: "Calculator",
      Icon: Calculator,
    },
    {
      id: "checkpoint",
      label: "Approvals",
      Icon: UserCheck,
      badge: proposalsCount || undefined,
      paused: awaitingHuman,
    },
    {
      id: "kits",
      label: "Outreach",
      Icon: Mail,
      badge: approvedCount || undefined,
    },
    {
      id: "audit",
      label: "Outcomes",
      Icon: ClipboardCheck,
      badge: auditCount || undefined,
    },
  ];

  const isZeroKey = availableProviders.length === 0;

  return (
    <>
      {/* Desktop Collapsible Obsidian Rail */}
      <aside
        className={`paper-shell hidden lg:flex flex-col justify-between shrink-0 border-r border-black/[0.08] h-screen sticky top-0 transition-[width] duration-200 ease-out z-20 ${
          expanded ? "w-[224px]" : "w-[64px]"
        }`}
      >
        <div className="p-3 space-y-5">
          {/* Top Brand + Rail Toggle */}
          <div className={`flex items-center ${expanded ? "justify-between px-1" : "justify-center"}`}>
            {expanded ? (
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-7 h-7 rounded-[7px] font-mono text-[11px] font-bold flex items-center justify-center shrink-0 text-[#FFFFFF]"
                  style={{ background: "#1C3F7C" }}
                >
                  RB
                </div>
                <div className="flex flex-col leading-tight min-w-0">
                  <span className="font-display text-[17px] font-bold tracking-tight text-[#18160F] truncate">
                    ReachBridge
                  </span>
                  <span className="font-mono text-[9.5px] uppercase tracking-widest text-[#1C3F7C] truncate">
                    Partner Desk
                  </span>
                </div>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              title={expanded ? "Collapse navigation rail" : "Expand navigation rail (ReachBridge)"}
              aria-label={expanded ? "Collapse navigation rail" : "Expand navigation rail"}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6F695B] hover:text-[#18160F] hover:bg-black/[0.05] transition-colors cursor-pointer"
            >
              {expanded ? (
                <PanelLeft className="w-4 h-4" />
              ) : (
                <div
                  className="w-7 h-7 rounded-[7px] font-mono text-[10.5px] font-bold flex items-center justify-center text-[#FFFFFF]"
                  style={{ background: "#1C3F7C" }}
                >
                  RB
                </div>
              )}
            </button>
          </div>

          {/* Primary Navigation Items with Spring Shared Pill */}
          <nav className="space-y-1" aria-label="Primary workspaces">
            {items.map(({ id, label, Icon, badge, paused }, idx) => {
              const active = workspace === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setWorkspace(id)}
                  aria-current={active || undefined}
                  aria-label={`${label}${badge ? `, ${badge}` : ""}${paused ? ", pending verdict" : ""}${active ? ", current workspace" : ""}`}
                  title={!expanded ? `${label}${badge ? ` (${badge})` : ""}${paused ? " · Pending verdict" : ""} [${idx + 1}]` : undefined}
                  className={`group relative w-full h-10 rounded-lg flex items-center ${
                    expanded ? "justify-between px-2.5" : "justify-center"
                  } text-[13px] font-medium transition-colors cursor-pointer ${
                    active ? "text-[#18160F]" : "text-[#625C4F] hover:text-[#18160F]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="sidebar-active-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-lg bg-white border border-black/[0.09] shadow-[0_1px_2px_rgba(24,22,15,0.06)]"
                      aria-hidden="true"
                    >
                      <span className="absolute left-0 top-2.5 bottom-2.5 w-[2px] rounded-r-full bg-[#1C3F7C]" />
                    </motion.span>
                  )}

                  {!active && (
                    <span
                      className="absolute inset-0 rounded-lg bg-black/[0.035] opacity-0 group-hover:opacity-100 transition-opacity"
                      aria-hidden="true"
                    />
                  )}

                  <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-colors ${
                        active
                          ? "text-[#1C3F7C]"
                          : paused
                          ? "text-[#9A5B00]"
                          : "text-[#6F695B] group-hover:text-[#18160F]"
                      }`}
                    />
                    {expanded && (
                      <span className="truncate font-medium">
                        <span className="font-mono text-[10px] text-[#6F695B] mr-1.5 tnum">0{idx + 1}</span>
                        {label}
                      </span>
                    )}
                  </div>

                  {expanded && badge !== undefined && badge > 0 && (
                    <span
                      className={`relative z-10 font-mono text-[10.5px] px-1.5 py-0.5 rounded-md border tnum ${
                        paused
                          ? "bg-[#B45309]/12 border-[#B45309]/35 text-[#7A4700] font-semibold"
                          : active
                          ? "bg-black/[0.06] border-black/[0.14] text-[#18160F] font-semibold"
                          : "bg-black/[0.03] border-black/[0.06] text-[#6F695B]"
                      }`}
                    >
                      {badge}
                    </span>
                  )}

                  {!expanded && badge !== undefined && badge > 0 && (
                    <span className="z-10 absolute bottom-1 right-1 font-mono text-[9px] font-bold text-[#9A5B00] tnum">
                      {badge}
                    </span>
                  )}

                  {!expanded && paused && (
                    <span
                      className="z-10 absolute top-1.5 right-1.5 flex h-2 w-2"
                      aria-label="Awaiting human verdict"
                    >
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#B45309] opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-[#B45309]" />
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Secondary Utilities */}
        <div className="p-3 border-t border-black/[0.08] space-y-1">
          <button
            type="button"
            onClick={onOpenGuardrails}
            aria-label="Target and Limits"
            title={!expanded ? "Target & Guardrails" : undefined}
            className={`w-full h-9 rounded-lg flex items-center ${
              expanded ? "gap-2.5 px-2.5" : "justify-center"
            } text-[12.5px] font-medium text-[#625C4F] hover:text-[#18160F] hover:bg-black/[0.04] transition-colors cursor-pointer`}
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0 text-[#6F695B]" />
            {expanded && <span className="truncate">Target &amp; Limits</span>}
          </button>

          <button
            type="button"
            onClick={() => onOpenDemoEval("presets")}
            aria-label="Demo and Eval"
            title={!expanded ? "Demo, Pipeline Trace & Evaluation" : undefined}
            className={`w-full h-9 rounded-lg flex items-center ${
              expanded ? "gap-2.5 px-2.5" : "justify-center"
            } text-[12.5px] font-medium text-[#625C4F] hover:text-[#18160F] hover:bg-black/[0.04] transition-colors cursor-pointer`}
          >
            <FlaskConical className="w-4 h-4 shrink-0 text-[#1C3F7C]" />
            {expanded && <span className="truncate">Judge mode</span>}
          </button>

          <button
            type="button"
            onClick={() => onOpenDemoEval("keys")}
            aria-label={`Model Keys — ${isZeroKey ? "zero-key mode active" : `active: ${availableProviders.join(", ")}`}`}
            title={!expanded ? `Provider Keys (${isZeroKey ? "Zero-Key Mode" : availableProviders.join(", ")})` : undefined}
            className={`relative w-full h-9 rounded-lg flex items-center ${
              expanded ? "justify-between px-2.5" : "justify-center"
            } text-[12.5px] font-medium text-[#625C4F] hover:text-[#18160F] hover:bg-black/[0.04] transition-colors cursor-pointer`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <KeyRound className="w-4 h-4 shrink-0 text-[#6F695B]" />
              {expanded && <span className="truncate">Model Keys</span>}
            </div>
            <span
              className={`w-2 h-2 rounded-full ${
                isZeroKey
                  ? "bg-[#B45309] shadow-[0_0_8px_rgba(180,83,9,0.4)]"
                  : "bg-[#0E7A5A] shadow-[0_0_8px_rgba(14,122,90,0.75)]"
              } ${expanded ? "" : "absolute top-2 right-2"}`}
            />
          </button>
        </div>
      </aside>

      {/* Mobile Compact Top Nav Strip (< lg) */}
      <div className="paper-shell lg:hidden border-b border-black/[0.08] px-3 py-2.5 space-y-2.5 z-20">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div
              className="w-6 h-6 rounded-[6px] font-mono text-[10px] font-bold flex items-center justify-center text-[#FFFFFF]"
              style={{ background: "#1C3F7C" }}
            >
              RB
            </div>
            <span className="font-display text-base font-bold tracking-tight text-[#18160F]">ReachBridge</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenGuardrails}
              className="btn-secondary px-2.5 py-1.5 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
            >
              <SlidersHorizontal className="w-3 h-3" /> Limits
            </button>
            <button
              type="button"
              onClick={() => onOpenDemoEval("presets")}
              className="btn-secondary px-2.5 py-1.5 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
            >
              <FlaskConical className="w-3 h-3 text-[#1C3F7C]" /> Judge mode
            </button>
          </div>
        </div>

        <nav className="flex flex-wrap gap-1">
          {items.map(({ id, label, badge, paused }) => {
            const active = workspace === id;
            return (
              <button
                key={`mob-${id}`}
                type="button"
                aria-current={active || undefined}
                onClick={() => setWorkspace(id)}
                className={`relative px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium cursor-pointer flex items-center gap-1.5 transition-colors ${
                  active ? "text-[#18160F] font-semibold" : "text-[#625C4F]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-black/[0.06] border border-black/[0.14]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{label}</span>
                {badge !== undefined && badge > 0 && (
                  <span
                    className={`relative z-10 font-mono text-[10px] tnum ${
                      paused ? "text-[#9A5B00] font-bold" : "text-[#6F695B]"
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </>
  );
};
