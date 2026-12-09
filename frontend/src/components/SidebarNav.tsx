import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Calculator,
  ChevronRight,
  ClipboardCheck,
  Compass,
  FlaskConical,
  KeyRound,
  LayoutDashboard,
  Mail,
  Menu,
  PanelLeft,
  SlidersHorizontal,
  UserCheck,
  X,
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

/** Minimal geometric bridge mark — arc deck with hangers on a deep emerald tile. */
const BrandMark: React.FC<{ size?: number }> = ({ size = 32 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    aria-hidden="true"
    className="shrink-0"
  >
    <rect x="1" y="1" width="30" height="30" rx="8" fill="#24483C" />
    <path d="M7 21c3-6 6-9 9-9s6 3 9 9" stroke="#54A88A" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M7 21h18" stroke="#EAF5F0" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M11 21v-4.5M16 21v-6.5M21 21v-4.5" stroke="#A7B4AC" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

type NavItem = {
  id: WorkspaceId;
  label: string;
  Icon: React.ElementType;
  badge?: number;
  paused?: boolean;
};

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
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);

  const items: NavItem[] = [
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

  const closeMobile = () => {
    setMobileOpen(false);
    menuButtonRef.current?.focus();
  };

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMobile();
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    drawerRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mobileOpen]);

  const sectionHeading = (text: string, first: boolean) => (
    <div
      className={`px-3 ${first ? "pt-1" : "pt-4"} pb-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#8FA398]`}
    >
      {text}
    </div>
  );

  const renderNavItem = (
    { id, label, Icon, badge, paused }: NavItem,
    opts: { showLabel: boolean; animated: boolean; onNavigate?: () => void }
  ) => {
    const active = workspace === id;
    return (
      <button
        type="button"
        onClick={() => {
          setWorkspace(id);
          opts.onNavigate?.();
        }}
        aria-current={active || undefined}
        aria-label={`${stepNo[id] ? `Step ${stepNo[id]}: ` : ""}${label}${badge ? `, ${badge}` : ""}${paused ? ", pending verdict" : ""}${active ? ", current workspace" : ""}`}
        title={
          opts.showLabel
            ? `Go to ${label} (press ${stepNo[id] ?? 6})`
            : `${label}${badge ? ` (${badge})` : ""}${paused ? " · Pending verdict" : ""} — press ${stepNo[id] ?? 6}`
        }
        className={`group relative w-full h-10 rounded-lg flex items-center ${
          opts.showLabel ? "justify-between px-3" : "justify-center"
        } text-[14px] font-medium transition-colors cursor-pointer ${
          active ? "text-[#FFFFFF]" : "text-[#A7B4AC] hover:text-white"
        }`}
      >
        {active &&
          (opts.animated ? (
            <motion.span
              layoutId="sidebar-active-pill"
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
              className="absolute inset-0 rounded-lg bg-[#24483C]"
              aria-hidden="true"
            />
          ) : (
            <span className="absolute inset-0 rounded-lg bg-[#24483C]" aria-hidden="true" />
          ))}
        {active && (
          <span
            className="absolute left-0 inset-y-2 w-[2.5px] rounded-full bg-[#54A88A] z-10"
            aria-hidden="true"
          />
        )}

        {!active && (
          <span
            className="absolute inset-0 rounded-lg bg-white/[0.06] opacity-0 group-hover:opacity-100 transition-opacity"
            aria-hidden="true"
          />
        )}

        <span className="relative z-10 flex items-center gap-2.5 min-w-0">
          <Icon
            strokeWidth={1.75}
            className={`w-[18px] h-[18px] shrink-0 transition-colors ${
              paused
                ? "text-[#E8B25A]"
                : active
                ? "text-[#54A88A]"
                : "text-[#A7B4AC] group-hover:text-white"
            }`}
          />
          {opts.showLabel && stepNo[id] && (
            <span
              aria-hidden="true"
              className={`tnum shrink-0 text-[10px] font-semibold w-3 text-center ${
                active ? "text-[#54A88A]" : "text-[#5F7166]"
              }`}
            >
              {stepNo[id]}
            </span>
          )}
          {opts.showLabel && <span className="truncate">{label}</span>}
        </span>

        {opts.showLabel && badge !== undefined && badge > 0 && (
          <span
            className={`relative z-10 font-mono text-[11px] px-1.5 py-0.5 rounded-md border tnum ${
              paused
                ? "bg-[#9A621F]/20 border-[#E8B25A]/40 text-[#E8B25A] font-semibold"
                : active
                ? "bg-[#54A88A]/15 border-[#54A88A]/35 text-[#9FD8C0] font-semibold"
                : "bg-white/[0.04] border-white/[0.12] text-[#A7B4AC]"
            }`}
          >
            {badge}
          </span>
        )}

        {!opts.showLabel && badge !== undefined && badge > 0 && (
          <span className="z-10 absolute bottom-1 right-1 font-mono text-[9px] font-bold text-[#E8B25A] tnum">
            {badge}
          </span>
        )}

        {!opts.showLabel && paused && (
          <span
            className="z-10 absolute top-1.5 right-1.5 flex h-2 w-2"
            aria-label="Awaiting human verdict"
          >
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E8B25A] opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#E8B25A]" />
          </span>
        )}
      </button>
    );
  };

  const renderNav = (showLabel: boolean, animated: boolean, onNavigate?: () => void) => (
    <nav className="space-y-1" aria-label="Primary workspaces">
      {items.map((item) => (
        <React.Fragment key={item.id}>
          {showLabel && item.id === "overview" && sectionHeading("Workspace", true)}
          {showLabel && item.id === "breakeven" && sectionHeading("Tools", false)}
          {renderNavItem(item, { showLabel, animated, onNavigate })}
        </React.Fragment>
      ))}
    </nav>
  );

  const renderSystemBlock = (showLabel: boolean, onNavigate?: () => void) => (
    <div className="space-y-1">
      {showLabel && (
        <div className="px-3 pt-1 pb-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#8FA398]">
          System
        </div>
      )}
      <button
        type="button"
        onClick={() => {
          onOpenGuardrails();
          onNavigate?.();
        }}
        aria-label="Target and Limits"
        title={!showLabel ? "Target & Guardrails" : undefined}
        className={`w-full h-10 rounded-lg flex items-center ${
          showLabel ? "gap-2.5 px-3" : "justify-center"
        } text-[13.5px] font-medium text-[#A7B4AC] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer`}
      >
        <SlidersHorizontal strokeWidth={1.75} className="w-[18px] h-[18px] shrink-0 text-[#A7B4AC]" />
        {showLabel && <span className="truncate">Target &amp; Limits</span>}
      </button>

      {showLabel ? (
        <button
          type="button"
          onClick={() => {
            onOpenDemoEval("presets");
            onNavigate?.();
          }}
          aria-label="AI Usage and Disclosure — demo snapshot, pipeline trace and evaluation"
          className="w-full text-left rounded-xl border border-white/[0.08] bg-[#1E2F28] p-3 flex items-center gap-2.5 hover:border-[#54A88A]/40 transition-colors cursor-pointer"
        >
          <span className="w-8 h-8 rounded-lg bg-[#24483C] border border-white/[0.06] flex items-center justify-center shrink-0">
            <FlaskConical strokeWidth={1.75} className="w-4 h-4 text-[#54A88A]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-semibold text-white">AI Usage &amp; Disclosure</span>
            <span className="block text-[11.5px] leading-snug text-[#A7B4AC] mt-0.5">
              Demo snapshot, pipeline trace, eval — $0.00 AI spend
            </span>
          </span>
          <ChevronRight className="w-4 h-4 shrink-0 text-[#A7B4AC]" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => {
            onOpenDemoEval("presets");
            onNavigate?.();
          }}
          aria-label="Demo and Eval"
          title="Demo, Pipeline Trace & Evaluation"
          className="w-full h-10 rounded-lg flex items-center justify-center text-[#A7B4AC] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
        >
          <FlaskConical strokeWidth={1.75} className="w-[18px] h-[18px] shrink-0 text-[#A7B4AC]" />
        </button>
      )}

      <button
        type="button"
        onClick={() => {
          onOpenDemoEval("keys");
          onNavigate?.();
        }}
        aria-label={`Model Keys — ${isZeroKey ? "zero-key mode active" : `active: ${availableProviders.join(", ")}`}`}
        title={!showLabel ? `Provider Keys (${isZeroKey ? "Zero-Key Mode" : availableProviders.join(", ")})` : undefined}
        className={`relative w-full h-10 rounded-lg flex items-center ${
          showLabel ? "justify-between px-3" : "justify-center"
        } text-[13.5px] font-medium text-[#A7B4AC] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <KeyRound strokeWidth={1.75} className="w-[18px] h-[18px] shrink-0 text-[#A7B4AC]" />
          {showLabel && <span className="truncate">Model Keys</span>}
        </span>
        <span
          className={`w-2 h-2 rounded-full ${
            isZeroKey
              ? "bg-[#E8B25A] shadow-[0_0_8px_rgba(232,178,90,0.5)]"
              : "bg-[#54A88A] shadow-[0_0_8px_rgba(84,168,138,0.6)]"
          } ${showLabel ? "" : "absolute top-2 right-2"}`}
        />
      </button>
    </div>
  );

  return (
    <>
      {/* Desktop Rail — fixed 248px expanded / 72px collapsed */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-[#17231F] h-screen sticky top-0 transition-[width] duration-200 ease-out z-20 ${
          expanded ? "w-[248px]" : "w-[72px]"
        }`}
      >
        <div className="flex-1 min-h-0 overflow-y-auto px-3 pt-4 pb-2">
          {/* Brand + collapse toggle */}
          <div className={`flex items-center h-11 ${expanded ? "justify-between px-1" : "justify-center"}`}>
            {expanded ? (
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandMark size={32} />
                <div className="flex flex-col leading-tight min-w-0">
                  <span className="font-display text-[16px] font-semibold tracking-tight text-white truncate">
                    ReachBridge
                  </span>
                  <span className="text-[11px] text-[#A7B4AC] truncate">Partner desk</span>
                </div>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              title={expanded ? "Collapse navigation rail" : "Expand navigation rail (ReachBridge)"}
              aria-label={expanded ? "Collapse navigation rail" : "Expand navigation rail"}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#A7B4AC] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
            >
              {expanded ? <PanelLeft strokeWidth={1.75} className="w-[18px] h-[18px]" /> : <BrandMark size={28} />}
            </button>
          </div>

          <div className="mt-2">{renderNav(expanded, true)}</div>
        </div>

        {/* Bottom-anchored system block */}
        <div className="shrink-0 px-3 pb-3 pt-2 border-t border-white/[0.07]">
          {renderSystemBlock(expanded)}
        </div>
      </aside>

      {/* Mobile top bar (< lg) — brand, utilities, drawer trigger */}
      <div className="lg:hidden bg-[#17231F] sticky top-0 z-30 flex h-14 items-center justify-between gap-2 px-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandMark size={30} />
          <span className="font-display text-[15px] font-semibold tracking-tight text-white truncate">ReachBridge</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenGuardrails}
            aria-label="Target and Limits"
            className="px-2.5 py-1.5 rounded-lg border border-white/[0.14] text-[11px] font-medium text-[#A7B4AC] hover:text-white flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
          >
            <SlidersHorizontal strokeWidth={1.75} className="w-3.5 h-3.5 shrink-0" /> Limits
          </button>
          <button
            type="button"
            ref={menuButtonRef}
            onClick={() => setMobileOpen(true)}
            aria-expanded={mobileOpen}
            aria-controls="rb-mobile-nav"
            aria-label="Open navigation"
            className="w-9 h-9 rounded-lg border border-white/[0.14] flex items-center justify-center text-[#A7B4AC] hover:text-white cursor-pointer transition-colors"
          >
            <Menu strokeWidth={1.75} className="w-5 h-5 text-[#A7B4AC]" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Mobile slide-out drawer (< lg) */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.button
              type="button"
              aria-label="Close navigation"
              onClick={closeMobile}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="absolute inset-0 bg-black/55 cursor-default"
            />
            <motion.div
              id="rb-mobile-nav"
              role="dialog"
              aria-modal="true"
              aria-label="Navigation"
              ref={drawerRef}
              tabIndex={-1}
              initial={{ x: -284 }}
              animate={{ x: 0 }}
              exit={{ x: -284 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-y-0 left-0 w-[248px] max-w-[85vw] bg-[#17231F] flex flex-col outline-none"
            >
              <div className="flex items-center justify-between px-4 pt-4 pb-2 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <BrandMark size={30} />
                  <span className="font-display text-[15px] font-semibold tracking-tight text-white truncate">
                    ReachBridge
                  </span>
                </div>
                <button
                  type="button"
                  onClick={closeMobile}
                  aria-label="Close navigation"
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-[#A7B4AC] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
                >
                  <X strokeWidth={1.75} className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-2">
                {renderNav(true, false, closeMobile)}
              </div>

              <div className="shrink-0 px-3 pb-3 pt-2 border-t border-white/[0.07]">
                {renderSystemBlock(true, closeMobile)}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
