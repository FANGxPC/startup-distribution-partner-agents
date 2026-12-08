import React from "react";
import {
  Calculator,
  ClipboardList,
  Compass,
  KeyRound,
  Mail,
  PauseCircle,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import type { UsageSummary, WorkspaceId } from "../types";

export interface SidebarNavProps {
  workspace: WorkspaceId;
  setWorkspace: (w: WorkspaceId) => void;
  status: string;
  activeCandidatesCount: number;
  proposalsCount: number;
  approvedCount: number;
  auditCount: number;
  activeUsage?: UsageSummary;
  availableProviders: string[];
  ollamaModels: string[];
  pastRuns: Array<Record<string, unknown>>;
  selectedRunThread: string;
  setSelectedRunThread: (t: string) => void;
  onLoadThread: () => void;
  onOpenSettings: () => void;
  zeroKeyActive?: boolean;
}

export const SidebarNav: React.FC<SidebarNavProps> = ({
  workspace,
  setWorkspace,
  status,
  activeCandidatesCount,
  proposalsCount,
  approvedCount,
  auditCount,
  activeUsage,
  availableProviders,
  ollamaModels,
  pastRuns,
  selectedRunThread,
  setSelectedRunThread,
  onLoadThread,
  onOpenSettings,
  zeroKeyActive,
}) => {
  const isZeroKey = zeroKeyActive ?? availableProviders.length === 0;
  const awaitingHuman = status === "awaiting_human";

  const navGroups: Array<{
    heading: string;
    items: Array<{
      id: WorkspaceId;
      step: string;
      label: string;
      subtitle: string;
      Icon: React.ElementType;
      badge?: number;
      paused?: boolean;
    }>;
  }> = [
    {
      heading: "Sequential Pipeline",
      items: [
        {
          id: "discovery",
          step: "01",
          label: "Discovery",
          subtitle: "Live RSS & claim audit",
          Icon: Compass,
          badge: activeCandidatesCount || undefined,
        },
        {
          id: "checkpoint",
          step: "02",
          label: "Decision Gate",
          subtitle: awaitingHuman ? "Awaiting founder sign-off" : "Briefs & sign-off",
          Icon: UserCheck,
          badge: proposalsCount || undefined,
          paused: awaitingHuman,
        },
        {
          id: "kits",
          step: "03",
          label: "Outreach Kits",
          subtitle: "Copy, UTM & exports",
          Icon: Mail,
          badge: approvedCount || undefined,
        },
      ],
    },
    {
      heading: "Analytical Tools",
      items: [
        {
          id: "breakeven",
          step: "04",
          label: "Break-Even Desk",
          subtitle: "Unit economics & frontier",
          Icon: Calculator,
        },
        {
          id: "audit",
          step: "05",
          label: "Audit & Outcomes",
          subtitle: "HTTP ledger & calibration",
          Icon: ClipboardList,
          badge: auditCount || undefined,
        },
      ],
    },
  ];

  return (
    <aside className="lg:w-[272px] shrink-0 bg-[#0C2422] text-[#F8F5EE] border-b lg:border-b-0 lg:border-r border-[#173A37] flex flex-col justify-between p-4 lg:sticky lg:top-0 lg:h-screen shadow-xl">
      <div className="space-y-4">
        {/* Brand Lockup */}
        <div className="flex items-center justify-between gap-2 px-1.5 pt-0.5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#DF4E31] to-[#B83218] text-white flex items-center justify-center shadow-lg shadow-[#D9482B]/25">
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.1">
                <circle cx="5.5" cy="12" r="2.4" />
                <circle cx="18.5" cy="6.5" r="2.4" />
                <circle cx="18.5" cy="17.5" r="2.4" />
                <path d="M8 11l8-3.8M8 13l8 3.8" />
              </svg>
            </div>
            <div>
              <div className="font-display text-[19px] leading-tight font-bold tracking-tight text-[#F8F5EE]">
                ReachBridge
              </div>
              <div className="text-[11px] text-[#9BC0BC] font-medium">Partner Intelligence</div>
            </div>
          </div>

          <button
            onClick={onOpenSettings}
            className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#143633] border border-[#24534F] text-[11px] font-semibold text-[#F8F5EE] cursor-pointer"
            title="Free provider configuration"
          >
            <KeyRound className="w-3.5 h-3.5 text-[#E29D38]" />
            Providers
          </button>
        </div>

        {/* Grouped Navigation (Mobile pill wrap / Desktop grouped vertical rail) */}
        <div className="lg:space-y-4">
          <nav className="flex flex-wrap lg:hidden items-center gap-1.5">
            {navGroups.flatMap((g) => g.items).map(({ id, step, label, Icon, badge, paused }) => {
              const active = workspace === id;
              return (
                <button
                  key={`m-${id}`}
                  onClick={() => setWorkspace(id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11.5px] font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-[#143633] border-[#E29D38]/60 text-white shadow-xs"
                      : "bg-[#081917] border-[#183E3A] text-[#B4D0CD]"
                  }`}
                >
                  <span className="font-mono text-[10px] text-[#7AA39E]">{step}</span>
                  <Icon className={`w-3.5 h-3.5 ${active ? "text-[#E29D38]" : "text-[#7AA39E]"}`} />
                  <span>{label}</span>
                  {paused && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#C47D18] text-[#0C2422] font-mono text-[9px] font-extrabold uppercase">
                      Paused
                    </span>
                  )}
                  {badge !== undefined && badge > 0 && (
                    <span className="px-1.5 py-0.2 rounded bg-[#E29D38] text-[#0C2422] font-mono text-[10px] font-bold">
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {navGroups.map((group) => (
            <div key={group.heading} className="hidden lg:block space-y-1.5">
              <div className="px-2 text-[10px] uppercase tracking-[0.14em] font-bold text-[#6E9691]">
                {group.heading}
              </div>
              <nav className="grid grid-cols-1 gap-1">
                {group.items.map(({ id, step, label, subtitle, Icon, badge, paused }) => {
                  const active = workspace === id;
                  return (
                    <button
                      key={id}
                      onClick={() => setWorkspace(id)}
                      className={`group flex flex-col gap-1.5 px-3 py-2.5 rounded-xl border text-left transition-all duration-150 cursor-pointer ${
                        active
                          ? "bg-[#143633] border-[#E29D38]/55 text-white shadow-sm"
                          : paused
                          ? "bg-[#122D2A] border-[#C47D18]/45 text-[#F8F5EE] hover:bg-[#163633]"
                          : "bg-transparent border-transparent text-[#B4D0CD] hover:bg-[#112E2B] hover:text-white"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              active
                                ? "bg-[#E29D38] text-[#0C2422]"
                                : paused
                                ? "bg-[#C47D18]/25 text-[#FCD34D]"
                                : "bg-[#081A18] text-[#8BB3AE]"
                            }`}
                          >
                            {step}
                          </span>
                          <Icon
                            className={`w-3.5 h-3.5 shrink-0 transition-colors ${
                              active
                                ? "text-[#E29D38]"
                                : paused
                                ? "text-[#FBBF24]"
                                : "text-[#7AA39E] group-hover:text-[#B4D0CD]"
                            }`}
                          />
                          <span className="text-xs font-semibold truncate">{label}</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {paused && (
                            <span className="relative flex h-2 w-2">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FBBF24] opacity-75" />
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#E29D38]" />
                            </span>
                          )}
                          {badge !== undefined && badge > 0 && (
                            <span
                              className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold ${
                                active
                                  ? "bg-[#E29D38] text-[#0C2422]"
                                  : "bg-[#081A18] text-[#CDE1DF] border border-[#1E4743]"
                              }`}
                            >
                              {badge}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 pl-7">
                        <span className="text-[10.5px] text-[#83ABA6] truncate">{subtitle}</span>
                        {paused && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#3A270B] border border-[#C47D18]/60 text-[#FDE68A] font-mono text-[9px] font-extrabold tracking-wider uppercase shrink-0">
                            <PauseCircle className="w-2.5 h-2.5 text-[#FBBF24]" />
                            INTERRUPT PAUSED
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Provider & Session Dock */}
      <div className="hidden lg:flex flex-col gap-3 pt-4 border-t border-[#183E3A]">
        <div className="rounded-xl bg-[#081917] border border-[#193F3C] p-3.5 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-[0.12em] font-bold text-[#88AFA9]">
              Inference Stack
            </span>
            <span className="font-mono text-[11px] font-bold text-[#6EE7B7]">
              ${(activeUsage?.estimated_cost_usd || 0).toFixed(2)}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {!isZeroKey && availableProviders.length > 0 ? (
              availableProviders.map((p) => (
                <span
                  key={p}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#0F3126] border border-[#24664D] text-[#A7F3D0] text-[10px] font-semibold"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#34D399]" />
                  {p === "ollama" && ollamaModels[0] ? `OLLAMA:${ollamaModels[0]}` : p.toUpperCase()}
                </span>
              ))
            ) : (
              <div className="w-full rounded-lg bg-[#0D2E25] border border-[#1E6B4B] px-2.5 py-2 space-y-0.5">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1.5 text-[#A7F3D0] text-[10.5px] font-bold tracking-wide">
                    <span className="w-2 h-2 rounded-full bg-[#34D399]" />
                    Zero-Key Extractive NLP
                  </span>
                  <span className="font-mono text-[10px] font-bold text-[#6EE7B7]">$0.00</span>
                </div>
                <div className="flex items-center gap-1 text-[10px] text-[#83C5AD]">
                  <ShieldCheck className="w-3 h-3 text-[#34D399] shrink-0" />
                  <span>Deterministic fallback active · 0 paid keys</span>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#88AFA9] font-mono pt-1.5 border-t border-[#143330]">
            <span>Tok: {(activeUsage?.total_tokens || 0).toLocaleString()}</span>
            <span>
              Cache: {activeUsage?.cache_hits || 0}/{activeUsage?.total_calls || 0}
            </span>
          </div>
        </div>

        <div className="flex gap-1.5">
          <select
            value={selectedRunThread}
            onChange={(e) => setSelectedRunThread(e.target.value)}
            className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-[#081917] border border-[#1C4542] text-[11px] text-[#EAE4D8] outline-none"
          >
            <option value="">Saved runs ({pastRuns.length})</option>
            {pastRuns.map((r) => (
              <option key={String(r.thread_id)} value={String(r.thread_id)}>
                {String(r.startup_name)} ({String(r.status)})
              </option>
            ))}
          </select>
          <button
            onClick={onLoadThread}
            disabled={!selectedRunThread}
            className="px-3 py-2 rounded-lg bg-[#16413D] hover:bg-[#1E534E] disabled:opacity-40 border border-[#285E59] text-[11px] font-semibold text-white transition-colors cursor-pointer"
          >
            Load
          </button>
        </div>

        <button
          onClick={onOpenSettings}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#113330] hover:bg-[#17423F] border border-[#235652] text-xs font-semibold text-[#F8F5EE] transition-colors cursor-pointer"
        >
          <KeyRound className="w-3.5 h-3.5 text-[#E29D38]" />
          Configure Free Providers
        </button>
      </div>
    </aside>
  );
};
