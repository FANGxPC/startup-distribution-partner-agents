import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Calculator,
  ClipboardCheck,
  Compass,
  History,
  KeyRound,
  LayoutDashboard,
  Mail,
  Menu,
  PanelLeft,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  X,
} from "lucide-react";
import type { ToolTab, WorkspaceId } from "../types";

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
  onOpenToolTab: (tab?: ToolTab) => void;
  onOpenGuardrails: () => void;
}

/** Minimal bridge mark — the connection at the centre of ReachBridge. */
const BrandMark: React.FC<{ size?: number }> = ({ size = 32 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    aria-hidden="true"
    className="shrink-0"
  >
    <rect x="1" y="1" width="30" height="30" rx="8" fill="#C8E0F4" />
    <path d="M7 21c3-6 6-9 9-9s6 3 9 9" stroke="#7B68EE" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M7 21h18" stroke="#3F3F46" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M11 21v-4.5M16 21v-6.5M21 21v-4.5" stroke="#3F3F46" strokeWidth="1.6" strokeLinecap="round" />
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
  onOpenToolTab,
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
      label: "Find channels",
      Icon: Compass,
      badge: activeCandidatesCount || undefined,
    },
    {
      id: "checkpoint",
      label: "Review offers",
      Icon: UserCheck,
      badge: proposalsCount || undefined,
      paused: awaitingHuman,
    },
    {
      id: "kits",
      label: "Outreach drafts",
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
      label: "Offer calculator",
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

  const noModelProvider = availableProviders.length === 0;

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
      className={`px-3 ${first ? "pt-1" : "pt-4"} pb-2 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#52525B]`}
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
        className={`group relative w-full h-10 rounded-full flex items-center ${opts.showLabel ? "justify-between px-3.5" : "justify-center"
          } text-[14px] font-medium transition-colors cursor-pointer ${active ? "text-[#3F3F46] font-semibold" : "text-[#52525B] hover:text-[#3F3F46]"
          }`}
      >
        {active &&
          (opts.animated ? (
            <motion.span
              layoutId="sidebar-active-pill"
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
              className="absolute inset-0 rounded-full bg-[#C8E0F4]"
              style={{ boxShadow: "var(--neu-control-pressed)" }}
              aria-hidden="true"
            />
          ) : (
            <span
              className="absolute inset-0 rounded-full bg-[#C8E0F4]"
              style={{ boxShadow: "var(--neu-control-pressed)" }}
              aria-hidden="true"
            />
          ))}
        {active && (
          <span
            className="absolute left-1.5 inset-y-2.5 w-[3px] rounded-full bg-[#7B68EE] z-10"
            aria-hidden="true"
          />
        )}

        {!active && (
          <span
            className="absolute inset-0 rounded-full bg-[#DFE9F1]/60 opacity-0 group-hover:opacity-100 transition-opacity"
            aria-hidden="true"
          />
        )}

        <span className="relative z-10 flex items-center gap-2.5 min-w-0">
          <Icon
            strokeWidth={1.75}
            className={`w-[18px] h-[18px] shrink-0 transition-colors ${paused
              ? "text-[#7A4814]"
              : active
                ? "text-[#5342BD]"
                : "text-[#52525B] group-hover:text-[#3F3F46]"
              }`}
          />
          {opts.showLabel && stepNo[id] && (
            <span
              aria-hidden="true"
              className={`tnum shrink-0 text-[10px] font-semibold w-3 text-center ${active ? "text-[#5342BD]" : "text-[#52525B]"
                }`}
            >
              {stepNo[id]}
            </span>
          )}
          {opts.showLabel && <span className="truncate">{label}</span>}
        </span>

        {opts.showLabel && badge !== undefined && badge > 0 && (
          <span
            className={`relative z-10 font-mono text-[11px] px-1.5 py-0.5 rounded-full border tnum ${paused
              ? "bg-[#F7EBDD] border-[#7A4814]/35 text-[#7A4814] font-semibold"
              : active
                ? "bg-[#E8E8E8] border-[rgba(63,63,70,0.14)] text-[#5342BD] font-semibold"
                : "bg-[#E8E8E8] border-[rgba(63,63,70,0.12)] text-[#52525B]"
              }`}
          >
            {badge}
          </span>
        )}

        {!opts.showLabel && badge !== undefined && badge > 0 && (
          <span className="z-10 absolute bottom-1 right-1 font-mono text-[9px] font-bold text-[#7A4814] tnum">
            {badge}
          </span>
        )}

        {!opts.showLabel && paused && (
          <span
            className="z-10 absolute top-1.5 right-1.5 flex h-2 w-2"
            aria-label="Awaiting human verdict"
          >
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#7A4814] opacity-50" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#7A4814]" />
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
        <div className="px-3 pt-1 pb-2 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#52525B]">
          Settings
        </div>
      )}
      <button
        type="button"
        onClick={() => {
          onOpenGuardrails();
          onNavigate?.();
        }}
        aria-label="Startup setup and offer limits"
        title={!showLabel ? "Startup setup" : undefined}
        className={`w-full h-10 rounded-full flex items-center ${showLabel ? "gap-2.5 px-3.5" : "justify-center"
          } text-[13.5px] font-medium text-[#52525B] hover:text-[#3F3F46] hover:bg-[#DFE9F1]/60 transition-colors cursor-pointer`}
      >
        <SlidersHorizontal strokeWidth={1.75} className="w-[18px] h-[18px] shrink-0 text-[#52525B]" />
        {showLabel && <span className="truncate">Startup setup</span>}
      </button>

      <button
        type="button"
        onClick={() => {
          onOpenToolTab("runs");
          onNavigate?.();
        }}
        aria-label="Saved scans"
        title={!showLabel ? "Saved scans" : undefined}
        className={`w-full h-10 rounded-full flex items-center ${showLabel ? "gap-2.5 px-3.5" : "justify-center"} text-[13.5px] font-medium text-[#52525B] hover:text-[#3F3F46] hover:bg-[#DFE9F1]/60 transition-colors cursor-pointer`}
      >
        <History strokeWidth={1.75} className="w-[18px] h-[18px] shrink-0 text-[#52525B]" />
        {showLabel && <span className="truncate">Saved scans</span>}
      </button>

      <button
        type="button"
        onClick={() => {
          onOpenToolTab("disclosure");
          onNavigate?.();
        }}
        aria-label="AI disclosure and data use"
        title={!showLabel ? "AI disclosure and data use" : undefined}
        className={`w-full h-10 rounded-full flex items-center ${showLabel ? "gap-2.5 px-3.5" : "justify-center"} text-[13.5px] font-medium text-[#52525B] hover:text-[#3F3F46] hover:bg-[#DFE9F1]/60 transition-colors cursor-pointer`}
      >
        <ShieldCheck strokeWidth={1.75} className="w-[18px] h-[18px] shrink-0 text-[#52525B]" />
        {showLabel && <span className="truncate">AI disclosure</span>}
      </button>

      <button
        type="button"
        onClick={() => {
          onOpenToolTab("model");
          onNavigate?.();
        }}
        aria-label={`Model setup — ${noModelProvider ? "no model connected" : `connected: ${availableProviders.join(", ")}`}`}
        title={!showLabel ? `Model setup (${noModelProvider ? "no model connected" : availableProviders.join(", ")})` : undefined}
        className={`relative w-full h-10 rounded-full flex items-center ${showLabel ? "justify-between px-3.5" : "justify-center"
          } text-[13.5px] font-medium text-[#52525B] hover:text-[#3F3F46] hover:bg-[#DFE9F1]/60 transition-colors cursor-pointer`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <KeyRound strokeWidth={1.75} className="w-[18px] h-[18px] shrink-0 text-[#52525B]" />
          {showLabel && <span className="truncate">Model setup</span>}
        </span>
        <span
          className={`w-2 h-2 rounded-full ${
            noModelProvider ? "bg-[#7A4814]" : "bg-[#066747]"
          } ${showLabel ? "" : "absolute top-2 right-2"}`}
        />
      </button>
    </div>
  );

  return (
    <>
      {/* Desktop Rail — 248px expanded / 72px collapsed */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-[#E8E8E8] h-screen sticky top-0 transition-[width] duration-200 ease-out z-20 border-r border-[rgba(63,63,70,0.12)] ${expanded ? "w-[248px]" : "w-[72px]"
          }`}
      >
        <div className="flex-1 min-h-0 overflow-y-auto px-3 pt-4 pb-2">
          <div className={`flex items-center h-11 ${expanded ? "justify-between px-1" : "justify-center"}`}>
            {expanded ? (
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandMark size={32} />
                <div className="flex flex-col leading-tight min-w-0">
                  <span className="font-display text-[16px] font-semibold tracking-tight text-[#3F3F46] truncate">
                    ReachBridge
                  </span>
                  <span className="text-[11px] text-[#52525B] truncate">Partner desk</span>
                </div>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              title={expanded ? "Collapse navigation rail" : "Expand navigation rail (ReachBridge)"}
              aria-label={expanded ? "Collapse navigation rail" : "Expand navigation rail"}
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#52525B] hover:text-[#3F3F46] hover:bg-[#DFE9F1]/60 transition-colors cursor-pointer shrink-0"
            >
              {expanded ? <PanelLeft strokeWidth={1.75} className="w-[18px] h-[18px]" /> : <BrandMark size={28} />}
            </button>
          </div>

          <div className="mt-2">{renderNav(expanded, true)}</div>
        </div>

        <div className="shrink-0 px-3 pb-3 pt-2 border-t border-[rgba(63,63,70,0.12)]">
          {renderSystemBlock(expanded)}
        </div>
      </aside>

      {/* Mobile top bar (< lg) */}
      <div className="lg:hidden bg-[#E8E8E8] sticky top-0 z-30 flex h-14 items-center justify-between gap-2 px-3 border-b border-[rgba(63,63,70,0.12)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandMark size={30} />
          <span className="font-display text-[15px] font-semibold tracking-tight text-[#3F3F46] truncate">
            ReachBridge
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenGuardrails}
            aria-label="Startup setup and offer limits"
            className="btn-secondary h-9 px-3 text-[11px] font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal strokeWidth={1.75} className="w-3.5 h-3.5 shrink-0" /> Setup
          </button>
          <button
            type="button"
            ref={menuButtonRef}
            onClick={() => setMobileOpen(true)}
            aria-expanded={mobileOpen}
            aria-controls="rb-mobile-nav"
            aria-label="Open navigation"
            className="btn-secondary w-9 h-9 flex items-center justify-center cursor-pointer"
          >
            <Menu strokeWidth={1.75} className="w-5 h-5 text-[#52525B]" aria-hidden="true" />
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
              className="absolute inset-0 bg-[#3F3F46]/20 cursor-default"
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
              className="absolute inset-y-0 left-0 w-[248px] max-w-[85vw] bg-[#E8E8E8] flex flex-col outline-none"
              style={{ boxShadow: "10px 10px 30px #D0D0D0" }}
            >
              <div className="flex items-center justify-between px-4 pt-4 pb-2 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <BrandMark size={30} />
                  <span className="font-display text-[15px] font-semibold tracking-tight text-[#3F3F46] truncate">
                    ReachBridge
                  </span>
                </div>
                <button
                  type="button"
                  onClick={closeMobile}
                  aria-label="Close navigation"
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[#52525B] hover:text-[#3F3F46] hover:bg-[#DFE9F1]/60 transition-colors cursor-pointer shrink-0"
                >
                  <X strokeWidth={1.75} className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

                            <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-2">
                              {renderNav(true, false, closeMobile)}
                            </div>

                            <div className="shrink-0 px-3 pb-3 pt-2 border-t border-[rgba(63,63,70,0.12)]">
                              {renderSystemBlock(true, closeMobile)}
                            </div>
                          </motion.div>
                        </div>
        )}
                      </AnimatePresence>
                    </>
                    );
};
