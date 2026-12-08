import React from "react";
import {
  Calculator,
  ClipboardList,
  Compass,
  KeyRound,
  Mail,
  UserCheck,
} from "lucide-react";
import type { UsageSummary, WorkspaceId } from "../types";

interface SidebarNavProps {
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
}) => {
  const navGroups: Array<{
    heading: string;
    items: Array<{
      id: WorkspaceId;
      label: string;
      subtitle: string;
      Icon: React.ElementType;
      badge?: number;
      pulse?: boolean;
    }>;
  }> = [
    {
      heading: "Verification Pipeline",
      items: [
        {
          id: "discovery",
          label: "Discovery & Graph",
          subtitle: "Live RSS & claim audit",
          Icon: Compass,
          badge: activeCandidatesCount || undefined,
        },
        {
          id: "checkpoint",
          label: "Decision Gate",
          subtitle: "Briefs & sign-off",
          Icon: UserCheck,
          badge: proposalsCount || undefined,
          pulse: status === "awaiting_human",
        },
        {
          id: "kits",
          label: "Outreach Kits",
          subtitle: "Copy, UTM & exports",
          Icon: Mail,
          badge: approvedCount || undefined,
        },
      ],
    },
    {
      heading: "Economics & Calibration",
      items: [
        {
          id: "breakeven",
          label: "Break-Even Desk",
          subtitle: "ROI & sensitivity",
          Icon: Calculator,
        },
        {
          id: "audit",
          label: "Audit & Outcomes",
          subtitle: "Calibration & traces",
          Icon: ClipboardList,
          badge: auditCount || undefined,
        },
      ],
    },
  ];

  return (
    <aside className="lg:w-[272px] shrink-0 bg-[#0C2422] text-[#F8F5EE] border-b lg:border-b-0 lg:border-r border-[#173A37] flex flex-col justify-between p-4 lg:sticky lg:top-0 lg:h-screen shadow-xl">
      <div className="space-y-5">
        {/* Brand Lockup */}
        <div className="flex items-center justify-between gap-2 px-1.5 pt-0.5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#DF4E31] to-[#B83218] text-white flex items-center justify-center shadow-lg shadow-[#D9482B]/25">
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
            className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#143633] border border-[#24534F] text-[11px] font-semibold text-[#F8F5EE]"
            title="Free provider configuration"
          >
            <KeyRound className="w-3.5 h-3.5 text-[#E29D38]" />
            Keys
          </button>
        </div>

        {/* Grouped Navigation (Desktop rail / Mobile clean wrap strip) */}
        <div className="lg:space-y-4">
          <nav className="flex flex-wrap lg:hidden items-center gap-1.5">
            {navGroups.flatMap((g) => g.items).map(({ id, label, Icon, badge, pulse }) => {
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
                  <Icon className={`w-3.5 h-3.5 ${active ? "text-[#E29D38]" : "text-[#7AA39E]"}`} />
                  <span>{label}</span>
                  {pulse && <span className="w-1.5 h-1.5 rounded-full bg-[#E29D38] animate-ping" />}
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
                {group.items.map(({ id, label, subtitle, Icon, badge, pulse }) => {
                  const active = workspace === id;
                  return (
                    <button
                      key={id}
                      onClick={() => setWorkspace(id)}
                      className={`group flex items-center justify-between px-3 py-2.5 rounded-xl border text-left transition-all duration-150 cursor-pointer ${
                        active
                          ? "bg-[#143633] border-[#E29D38]/55 text-white shadow-sm"
                          : "bg-transparent border-transparent text-[#B4D0CD] hover:bg-[#112E2B] hover:text-white"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 transition-colors ${
                            active ? "text-[#E29D38]" : "text-[#7AA39E] group-hover:text-[#B4D0CD]"
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{label}</div>
                          <div className="text-[10.5px] text-[#83ABA6] truncate hidden lg:block">{subtitle}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {pulse && <span className="w-2 h-2 rounded-full bg-[#E29D38] animate-ping" />}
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
            {availableProviders.length > 0 ? (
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
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#2E210D] border border-[#6E4D1B] text-[#FDE68A] text-[10px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E29D38]" />
                ZERO-KEY EXTRACTIVE MODE
              </span>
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
