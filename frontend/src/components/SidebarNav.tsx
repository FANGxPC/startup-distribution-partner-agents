import React from "react";
import { KeyRound } from "lucide-react";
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
      badge?: number;
      paused?: boolean;
    }>;
  }> = [
    {
      heading: "Sequential Verification",
      items: [
        {
          id: "discovery",
          step: "01",
          label: "Discovery",
          subtitle: "RSS & claim verification",
          badge: activeCandidatesCount || undefined,
        },
        {
          id: "checkpoint",
          step: "02",
          label: "Decision Gate",
          subtitle: awaitingHuman ? "Paused for founder verdict" : "Briefs & budget sign-off",
          badge: proposalsCount || undefined,
          paused: awaitingHuman,
        },
        {
          id: "kits",
          step: "03",
          label: "Outreach Kits",
          subtitle: "Pitches, UTM & exports",
          badge: approvedCount || undefined,
        },
      ],
    },
    {
      heading: "Analytical Desk",
      items: [
        {
          id: "breakeven",
          step: "04",
          label: "Break-Even Desk",
          subtitle: "Margin math & reach floor",
        },
        {
          id: "audit",
          step: "05",
          label: "Audit & Outcomes",
          subtitle: "HTTP log & calibration",
          badge: auditCount || undefined,
        },
      ],
    },
  ];

  return (
    <aside className="lg:w-[258px] shrink-0 bg-[#111816] text-[#F4F0E8] border-b lg:border-b-0 lg:border-r border-[#24302C] flex flex-col justify-between p-4 lg:sticky lg:top-0 lg:h-screen">
      <div className="space-y-5">
        {/* Typographic Editorial Index Header (No gradient icon boxes) */}
        <div className="flex items-start justify-between gap-2 pb-4 border-b border-[#24302C]">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-block w-2.5 h-2.5 bg-[#C83214]" aria-hidden="true" />
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9BA6A2]">
                Field Dossier
              </span>
            </div>
            <div className="font-display text-[22px] leading-none font-bold tracking-tight text-[#F4F0E8]">
              ReachBridge
            </div>
            <div className="font-mono text-[10.5px] text-[#7D8A85]">
              Podcast &amp; Newsletter Audit
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[2px] bg-[#1C2623] border border-[#34443F] text-[11px] font-mono text-[#F4F0E8] cursor-pointer"
            title="Provider keys"
          >
            <KeyRound className="w-3.5 h-3.5 text-[#E09B32]" />
            Keys
          </button>
        </div>

        {/* Grouped Navigation */}
        <div className="space-y-5">
          {/* Mobile horizontal tabs */}
          <nav className="flex flex-wrap lg:hidden items-center gap-1.5">
            {navGroups.flatMap((g) => g.items).map(({ id, step, label, badge, paused }) => {
              const active = workspace === id;
              return (
                <button
                  key={`m-${id}`}
                  type="button"
                  onClick={() => setWorkspace(id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[2px] border text-[11px] font-semibold cursor-pointer ${
                    active
                      ? "bg-[#F4F0E8] border-[#F4F0E8] text-[#111816]"
                      : paused
                      ? "bg-[#1C2623] border-[#E09B32] text-[#F4F0E8]"
                      : "bg-[#17201E] border-[#2C3A36] text-[#B8C2BE]"
                  }`}
                >
                  <span className="font-mono text-[10px] opacity-75">[{step}]</span>
                  <span>{label}</span>
                  {badge !== undefined && badge > 0 && (
                    <span className="font-mono text-[10px] font-bold opacity-85">({badge})</span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Desktop sharp index navigation */}
          {navGroups.map((group) => (
            <div key={group.heading} className="hidden lg:block space-y-1.5">
              <div className="px-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#7D8A85]">
                {group.heading}
              </div>
              <nav className="divide-y divide-[#202B28] border-y border-[#202B28]">
                {group.items.map(({ id, step, label, subtitle, badge, paused }) => {
                  const active = workspace === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setWorkspace(id)}
                      className={`w-full flex flex-col gap-0.5 px-2.5 py-2.5 text-left border-l-[3px] transition-colors cursor-pointer ${
                        active
                          ? "bg-[#1B2623] border-l-[#C83214] text-[#FFFFFF]"
                          : paused
                          ? "bg-[#151E1B] border-l-[#E09B32] text-[#F4F0E8] hover:bg-[#1B2623]"
                          : "bg-transparent border-l-transparent text-[#B8C2BE] hover:bg-[#17201E] hover:text-[#F4F0E8]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`font-mono text-[10.5px] font-bold ${
                              active ? "text-[#C83214]" : paused ? "text-[#E09B32]" : "text-[#7D8A85]"
                            }`}
                          >
                            {step}
                          </span>
                          <span className="text-[12.5px] font-semibold tracking-tight truncate">
                            {label}
                          </span>
                        </div>
                        {badge !== undefined && badge > 0 && (
                          <span
                            className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] border tnum ${
                              active
                                ? "bg-[#F4F0E8] text-[#111816] border-[#F4F0E8]"
                                : "bg-[#111816] text-[#D0D7D4] border-[#2E3C38]"
                            }`}
                          >
                            {badge}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 pl-6">
                        <span className="text-[10.5px] text-[#83908B] truncate">{subtitle}</span>
                        {paused && (
                          <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#E09B32] shrink-0">
                            HALTED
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

      {/* Bottom Telemetry & Thread Archive Dock */}
      <div className="hidden lg:flex flex-col gap-2.5 pt-4 border-t border-[#24302C]">
        <div className="border border-[#2A3733] bg-[#0C1210] p-3 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#83908B]">
              Runtime Ledger
            </span>
            <span className="font-mono text-[11px] font-bold text-[#6FD1A3] tnum">
              ${(activeUsage?.estimated_cost_usd || 0).toFixed(2)}
            </span>
          </div>

          <div className="flex flex-wrap gap-1">
            {!isZeroKey && availableProviders.length > 0 ? (
              availableProviders.map((p) => (
                <span
                  key={p}
                  className="inline-flex items-center gap-1.5 px-1.5 py-0.5 border border-[#245A46] bg-[#102920] text-[#9EE2C3] font-mono text-[10px] font-semibold"
                >
                  {p === "ollama" && ollamaModels[0] ? `OLLAMA:${ollamaModels[0]}` : p.toUpperCase()}
                </span>
              ))
            ) : (
              <div className="w-full border border-[#245A46] bg-[#102920] px-2 py-1.5 space-y-0.5">
                <div className="flex items-center justify-between font-mono text-[10px] font-bold text-[#9EE2C3]">
                  <span>EXTRACTIVE NLP MODE</span>
                  <span>$0.00</span>
                </div>
                <div className="text-[10px] text-[#7DA995]">Deterministic fallback · 0 paid keys</div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-[10.5px] text-[#83908B] font-mono pt-1.5 border-t border-[#1D2824] tnum">
            <span>Tok {(activeUsage?.total_tokens || 0).toLocaleString()}</span>
            <span>
              Cache {activeUsage?.cache_hits || 0}/{activeUsage?.total_calls || 0}
            </span>
          </div>
        </div>

        <div className="flex gap-1.5">
          <select
            value={selectedRunThread}
            onChange={(e) => setSelectedRunThread(e.target.value)}
            className="flex-1 min-w-0 px-2 py-1.5 rounded-[2px] bg-[#0C1210] border border-[#2E3C38] text-[11px] font-mono text-[#F4F0E8] outline-none"
          >
            <option value="">Saved runs ({pastRuns.length})</option>
            {pastRuns.map((r) => (
              <option key={String(r.thread_id)} value={String(r.thread_id)}>
                {String(r.startup_name)} ({String(r.status)})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onLoadThread}
            disabled={!selectedRunThread}
            className="px-2.5 py-1.5 rounded-[2px] bg-[#1C2623] hover:bg-[#273531] disabled:opacity-40 border border-[#34443F] text-[11px] font-mono font-semibold text-[#F4F0E8] cursor-pointer"
          >
            Load
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-[2px] bg-[#18221F] hover:bg-[#212E2A] border border-[#34443F] text-[11px] font-mono font-semibold text-[#F4F0E8] transition-colors cursor-pointer"
        >
          <KeyRound className="w-3.5 h-3.5 text-[#E09B32]" />
          Configure Free Keys
        </button>
      </div>
    </aside>
  );
};
