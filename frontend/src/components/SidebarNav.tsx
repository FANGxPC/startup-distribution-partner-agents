import React from "react";
import { motion } from "motion/react";
import {
  Calculator,
  ChevronRight,
  ClipboardCheck,
  Compass,
  FlaskConical,
  KeyRound,
  LayoutDashboard,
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
      id: "overview",
      label: "Overview",
      Icon: LayoutDashboard,
    },
    {
      id: "discovery",
      label: "Discovery",
      Icon: Compass,
      badge: activeCandidatesCount || undefined,
    },
    {
      id: "checkpoint",
      label: "Decision Desk",
      Icon: UserCheck,
      badge: proposalsCount || undefined,
      paused: awaitingHuman,
    },
    {
      id: "kits",
      label: "Partner Kits",
      Icon: Mail,
      badge: approvedCount || undefined,
    },
    {
      id: "audit",
      label: "Outcomes",
      Icon: ClipboardCheck,
      badge: auditCount || undefined,
    },
    {
      id: "breakeven",
      label: "Negotiation Calculator",
      Icon: Calculator,
    },
  ];

  // Workflow step numbers (1-5) for the main founder flow; tools are unnumbered.
  const stepNo: Partial<Record<WorkspaceId, number>> = {
    overview: 1,
    discovery: 2,
    checkpoint: 3,
    kits: 4,
    audit: 5,
  };

  const isZeroKey = availableProviders.length === 0;

  return (
    <>
      {/* Desktop Collapsible Obsidian Rail */}
      <aside
        className={`paper-shell hidden lg:flex flex-col justify-between shrink-0 border-r border-slate-700/[0.15] h-screen sticky top-0 transition-[width] duration-200 ease-out z-20 ${
          expanded ? "w-[216px]" : "w-[64px]"
        }`}
      >
        <div className="p-3 space-y-5">
          {/* Top Brand + Rail Toggle */}
          <div className={`flex items-center ${expanded ? "justify-between px-1" : "justify-center"}`}>
            {expanded ? (
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-7 h-7 rounded-[7px] font-mono text-[11px] font-bold flex items-center justify-center shrink-0 text-[#FFFFFF]"
                  style={{ background: "#17243d" }}
                >
                  RB
                </div>
                <div className="flex flex-col leading-tight min-w-0">
                  <span className="font-display text-[17px] font-bold tracking-tight text-[#17243d] truncate">
                    ReachBridge
                  </span>
                  <span className="text-[11px] text-[#5c6770] truncate">
                    Partner desk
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
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#5c6770] hover:text-[#17243d] hover:bg-slate-700/[0.1] transition-colors cursor-pointer"
            >
              {expanded ? (
                <PanelLeft className="w-4 h-4" />
              ) : (
                <div
                  className="w-7 h-7 rounded-[7px] font-mono text-[11.5px] font-bold flex items-center justify-center text-[#FFFFFF]"
                  style={{ background: "#17243d" }}
                >
                  RB
                </div>
              )}
            </button>
          </div>

          {/* Primary Navigation Items with Spring Shared Pill */}
          <nav className="space-y-1.5" aria-label="Primary workspaces">
            {items.map(({ id, label, Icon, badge, paused }, idx) => {
              const active = workspace === id;
              return (
                <React.Fragment key={id}>
                  {expanded && (id === "overview" || id === "breakeven") && (
                    <div className={`px-2.5 pb-1 text-[11.5px] font-medium text-[#5c6770] ${id === "overview" ? "pt-0" : "pt-3"}`}>
                      {id === "overview" ? "Workspace" : "Tools"}
                    </div>
                  )}
                <button
                  key={id}
                  type="button"
                  onClick={() => setWorkspace(id)}
                  aria-current={active || undefined}
                  aria-label={`${stepNo[id] ? `Step ${stepNo[id]}: ` : ""}${label}${badge ? `, ${badge}` : ""}${paused ? ", pending verdict" : ""}${active ? ", current workspace" : ""}`}
                  title={expanded ? `Go to ${label} (press ${stepNo[id] ?? 6})` : `${label}${badge ? ` (${badge})` : ""}${paused ? " · Pending verdict" : ""} — press ${stepNo[id] ?? 6}`}
                  className={`group relative w-full h-11 rounded-lg flex items-center ${
                    expanded ? "justify-between px-2.5" : "justify-center"
                  } text-[13px] font-medium transition-colors cursor-pointer ${
                    active ? "text-[#17243d]" : "text-[#5c6770] hover:text-[#17243d]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="sidebar-active-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-lg bg-white border border-[rgba(23,36,61,0.10)] shadow-[0_2px_12px_-4px_rgba(23,36,61,0.28),inset_0_1px_0_rgba(255,255,255,0.9)]"
                      aria-hidden="true"
                    />
                  )}

                  {!active && (
                    <span
                      className="absolute inset-0 rounded-lg bg-white/50 opacity-0 group-hover:opacity-100 transition-opacity"
                      aria-hidden="true"
                    />
                  )}

                  <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-colors ${
                        paused
                          ? "text-[#9A621F]"
                          : active
                          ? "text-[#17243d]"
                          : "text-[#5c6770] group-hover:text-[#17243d]"
                      }`}
                    />
                    {expanded && stepNo[id] && (
                      <span
                        aria-hidden="true"
                        className={`tnum shrink-0 text-[10px] font-semibold w-3 text-center ${
                          active ? "text-[#0f766e]" : "text-[#679436]"
                        }`}
                      >
                        {stepNo[id]}
                      </span>
                    )}
                    {expanded && <span className="truncate">{label}</span>}
                  </div>

                  {expanded && badge !== undefined && badge > 0 && (
                    <span
                      className={`relative z-10 font-mono text-[11.5px] px-1.5 py-0.5 rounded-md border tnum ${
                        paused
                          ? "bg-[#9A621F]/12 border-[#9A621F]/35 text-[#8A551C] font-semibold"
                          : active
                          ? "bg-[#f8f8f5] border-[#17243d]/30 text-[#17243d] font-semibold"
                          : "bg-slate-700/[0.06] border-slate-700/[0.11] text-[#5c6770]"
                      }`}
                    >
                      {badge}
                    </span>
                  )}

                  {!expanded && badge !== undefined && badge > 0 && (
                    <span className="z-10 absolute bottom-1 right-1 font-mono text-[9px] font-bold text-[#9A621F] tnum">
                      {badge}
                    </span>
                  )}

                  {!expanded && paused && (
                    <span
                      className="z-10 absolute top-1.5 right-1.5 flex h-2 w-2"
                      aria-label="Awaiting human verdict"
                    >
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#9A621F] opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-[#9A621F]" />
                    </span>
                  )}
                </button>
                </React.Fragment>
              );
            })}
          </nav>
        </div>

        {/* Bottom Secondary Utilities */}
        <div className="p-3 border-t border-slate-700/[0.15] space-y-1">
          {expanded && (
            <div className="px-2.5 pb-1 text-[11.5px] font-medium text-[#5c6770]">System</div>
          )}
          <button
            type="button"
            onClick={onOpenGuardrails}
            aria-label="Target and Limits"
            title={!expanded ? "Target & Guardrails" : undefined}
            className={`w-full h-9 rounded-lg flex items-center ${
              expanded ? "gap-2.5 px-2.5" : "justify-center"
            } text-[12.5px] font-medium text-[#5c6770] hover:text-[#17243d] hover:bg-slate-700/[0.08] transition-colors cursor-pointer`}
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0 text-[#5c6770]" />
            {expanded && <span className="truncate">Target &amp; Limits</span>}
          </button>

          {expanded ? (
            <button
              type="button"
              onClick={() => onOpenDemoEval("presets")}
              aria-label="AI Usage and Disclosure — demo snapshot, pipeline trace and evaluation"
              className="lift-card w-full text-left rounded-2xl border border-[rgba(23,36,61,0.12)] bg-white p-3 flex items-center gap-2.5 shadow-[0_4px_16px_-10px_rgba(23,36,61,0.3)] hover:border-[#17243d]/40 transition-colors cursor-pointer"
            >
              <span className="w-8 h-8 rounded-lg bg-[#17243d]/15 border border-[#17243d]/30 flex items-center justify-center shrink-0">
                <FlaskConical className="w-4 h-4 text-[#5c6770]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12.5px] font-semibold text-[#17243d]">AI Usage &amp; Disclosure</span>
                <span className="block text-[11.5px] leading-snug text-[#5c6770] mt-0.5">
                  Demo snapshot, pipeline trace, eval — $0.00 AI spend
                </span>
              </span>
              <ChevronRight className="w-4 h-4 shrink-0 text-[#5c6770]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenDemoEval("presets")}
              aria-label="Demo and Eval"
              title="Demo, Pipeline Trace & Evaluation"
              className="w-full h-9 rounded-lg flex items-center justify-center text-[#5c6770] hover:text-[#17243d] hover:bg-slate-700/[0.08] transition-colors cursor-pointer"
            >
              <FlaskConical className="w-4 h-4 shrink-0 text-[#5c6770]" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenDemoEval("keys")}
            aria-label={`Model Keys — ${isZeroKey ? "zero-key mode active" : `active: ${availableProviders.join(", ")}`}`}
            title={!expanded ? `Provider Keys (${isZeroKey ? "Zero-Key Mode" : availableProviders.join(", ")})` : undefined}
            className={`relative w-full h-9 rounded-lg flex items-center ${
              expanded ? "justify-between px-2.5" : "justify-center"
            } text-[12.5px] font-medium text-[#5c6770] hover:text-[#17243d] hover:bg-slate-700/[0.08] transition-colors cursor-pointer`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <KeyRound className="w-4 h-4 shrink-0 text-[#5c6770]" />
              {expanded && <span className="truncate">Model Keys</span>}
            </div>
            <span
              className={`w-2 h-2 rounded-full ${
                isZeroKey
                  ? "bg-[#9A621F] shadow-[0_0_8px_rgba(240, 184, 126,0.4)]"
                  : "bg-[#1FA36B] shadow-[0_0_8px_rgba(62, 207, 142,0.75)]"
              } ${expanded ? "" : "absolute top-2 right-2"}`}
            />
          </button>
        </div>
      </aside>

      {/* Mobile Compact Top Nav Strip (< lg) */}
      <div className="paper-shell lg:hidden border-b border-slate-700/[0.15] px-3 py-2.5 space-y-2.5 z-20">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div
              className="w-6 h-6 rounded-[6px] font-mono text-[11px] font-bold flex items-center justify-center text-[#FFFFFF]"
              style={{ background: "#17243d" }}
            >
              RB
            </div>
            <span className="font-display text-base font-bold tracking-tight text-[#17243d]">ReachBridge</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenGuardrails}
              className="btn-secondary px-2.5 py-1.5 text-[11px] font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3 h-3 shrink-0" /> Limits
            </button>
            <button
              type="button"
              onClick={() => onOpenDemoEval("presets")}
              className="btn-secondary px-2.5 py-1.5 text-[11px] font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <FlaskConical className="w-3 h-3 text-[#17243d] shrink-0" /> Usage &amp; Disclosure
            </button>
          </div>
        </div>

        <nav className="flex flex-nowrap gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-3 px-3 [mask-image:linear-gradient(to_right,black_85%,transparent_100%)]">
          {items.map(({ id, label, badge, paused }) => {
            const active = workspace === id;
            return (
              <button
                key={`mob-${id}`}
                type="button"
                aria-current={active || undefined}
                onClick={() => setWorkspace(id)}
                className={`relative shrink-0 whitespace-nowrap min-h-[36px] px-3 py-1.5 rounded-full text-[11.5px] font-medium cursor-pointer flex items-center gap-1.5 transition-colors ${
                  active ? "text-[#17243d] font-semibold" : "text-[#5c6770]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-white border border-[rgba(23,36,61,0.12)] shadow-[0_2px_10px_-4px_rgba(23,36,61,0.3)]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{label}</span>
                {badge !== undefined && badge > 0 && (
                  <span
                    className={`relative z-10 font-mono text-[11px] tnum ${
                      paused ? "text-[#9A621F] font-bold" : "text-[#5c6770]"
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
