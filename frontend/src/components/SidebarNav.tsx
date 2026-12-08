import React from "react";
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
      id: "breakeven",
      label: "Calculator",
      Icon: Calculator,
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
      {/* Desktop Collapsible Icon Rail (56px default, 208px expanded) */}
      <aside
        className={`hidden lg:flex flex-col justify-between shrink-0 bg-[#F3F2EE] border-r border-[#E6E4DF] h-screen sticky top-0 transition-[width] duration-150 ${
          expanded ? "w-[208px]" : "w-[56px]"
        }`}
      >
        <div className="p-2.5 space-y-4">
          {/* Top Brand + Rail Toggle */}
          <div className={`flex items-center ${expanded ? "justify-between px-1" : "justify-center"}`}>
            {expanded ? (
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-[5px] bg-[#161816] text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                  RB
                </div>
                <span className="text-[14px] font-bold tracking-tight text-[#161816] truncate">
                  ReachBridge
                </span>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              title={expanded ? "Collapse navigation rail" : "Expand navigation rail (ReachBridge)"}
              aria-label={expanded ? "Collapse navigation rail" : "Expand navigation rail"}
              className="w-8 h-8 rounded-md flex items-center justify-center text-[#5E625D] hover:text-[#161816] hover:bg-[#E8E6E0] cursor-pointer"
            >
              {expanded ? (
                <PanelLeft className="w-4 h-4" />
              ) : (
                <div className="w-6 h-6 rounded-[5px] bg-[#161816] text-white font-mono text-[10px] font-bold flex items-center justify-center">
                  RB
                </div>
              )}
            </button>
          </div>

          {/* Primary Navigation Items */}
          <nav className="space-y-1" aria-label="Primary workspaces">
            {items.map(({ id, label, Icon, badge, paused }) => {
              const active = workspace === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setWorkspace(id)}
                  title={!expanded ? `${label}${badge ? ` (${badge})` : ""}${paused ? " · Pending verdict" : ""}` : undefined}
                  className={`relative w-full h-9 rounded-md flex items-center ${
                    expanded ? "justify-between px-2.5" : "justify-center"
                  } text-[13px] font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-[#FFFFFF] text-[#161816] border border-[#D5D2CB]"
                      : "text-[#5E625D] border border-transparent hover:bg-[#E8E6E0]/75 hover:text-[#161816]"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? "text-[#14453D]" : paused ? "text-[#B45309]" : "text-[#5E625D]"
                      }`}
                    />
                    {expanded && <span className="truncate">{label}</span>}
                  </div>

                  {expanded && badge !== undefined && badge > 0 && (
                    <span
                      className={`font-mono text-[10.5px] px-1.5 py-0.5 rounded tnum ${
                        paused
                          ? "bg-[#FEF3C7] text-[#92400E] font-semibold"
                          : active
                          ? "bg-[#F3F2EE] text-[#161816] font-semibold"
                          : "text-[#8A8E88]"
                      }`}
                    >
                      {badge}
                    </span>
                  )}

                  {!expanded && paused && (
                    <span
                      className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#D97706]"
                      aria-label="Awaiting human verdict"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Secondary Utilities (Guardrails & Demo/Eval Drawer) */}
        <div className="p-2.5 border-t border-[#E6E4DF] space-y-1">
          <button
            type="button"
            onClick={onOpenGuardrails}
            title={!expanded ? "Target & Guardrails" : undefined}
            className={`w-full h-9 rounded-md flex items-center ${
              expanded ? "gap-2.5 px-2.5" : "justify-center"
            } text-[12.5px] font-medium text-[#5E625D] hover:text-[#161816] hover:bg-[#E8E6E0]/75 cursor-pointer`}
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" />
            {expanded && <span className="truncate">Target &amp; Limits</span>}
          </button>

          <button
            type="button"
            onClick={() => onOpenDemoEval("presets")}
            title={!expanded ? "Demo, Pipeline Trace & Evaluation" : undefined}
            className={`w-full h-9 rounded-md flex items-center ${
              expanded ? "gap-2.5 px-2.5" : "justify-center"
            } text-[12.5px] font-medium text-[#5E625D] hover:text-[#161816] hover:bg-[#E8E6E0]/75 cursor-pointer`}
          >
            <FlaskConical className="w-4 h-4 shrink-0" />
            {expanded && <span className="truncate">Demo &amp; Eval</span>}
          </button>

          <button
            type="button"
            onClick={() => onOpenDemoEval("keys")}
            title={!expanded ? `Provider Keys (${isZeroKey ? "Zero-Key Mode" : availableProviders.join(", ")})` : undefined}
            className={`relative w-full h-9 rounded-md flex items-center ${
              expanded ? "justify-between px-2.5" : "justify-center"
            } text-[12.5px] font-medium text-[#5E625D] hover:text-[#161816] hover:bg-[#E8E6E0]/75 cursor-pointer`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <KeyRound className="w-4 h-4 shrink-0" />
              {expanded && <span className="truncate">Model Keys</span>}
            </div>
            <span
              className={`w-2 h-2 rounded-full ${
                isZeroKey ? "bg-[#D97706]" : "bg-[#0D7A52]"
              } ${expanded ? "" : "absolute top-2 right-2"}`}
            />
          </button>
        </div>
      </aside>

      {/* Mobile Compact Top Nav Strip (< lg) */}
      <div className="lg:hidden bg-[#F3F2EE] border-b border-[#E6E4DF] px-3 py-2 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-[5px] bg-[#161816] text-white font-mono text-[10px] font-bold flex items-center justify-center">
              RB
            </div>
            <span className="text-sm font-bold tracking-tight text-[#161816]">ReachBridge</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenGuardrails}
              className="px-2 py-1 rounded-md bg-white border border-[#D5D2CB] text-[11px] font-medium text-[#161816] flex items-center gap-1 cursor-pointer"
            >
              <SlidersHorizontal className="w-3 h-3" /> Limits
            </button>
            <button
              type="button"
              onClick={() => onOpenDemoEval("presets")}
              className="px-2 py-1 rounded-md bg-white border border-[#D5D2CB] text-[11px] font-medium text-[#161816] flex items-center gap-1 cursor-pointer"
            >
              <FlaskConical className="w-3 h-3" /> Demo &amp; Eval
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
                onClick={() => setWorkspace(id)}
                className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium border cursor-pointer flex items-center gap-1 ${
                  active
                    ? "bg-[#FFFFFF] border-[#D5D2CB] text-[#161816] font-semibold"
                    : "bg-transparent border-transparent text-[#5E625D]"
                }`}
              >
                <span>{label}</span>
                {badge !== undefined && badge > 0 && (
                  <span className={`font-mono text-[10px] ${paused ? "text-[#B45309] font-bold" : "text-[#8A8E88]"}`}>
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
