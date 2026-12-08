import React from "react";
import { FlaskConical, Globe, Loader2, Play, SlidersHorizontal, Square } from "lucide-react";
import type { StartupProfile, WorkspaceId } from "../types";

export interface TopBarProps {
  profile: StartupProfile;
  setProfile: React.Dispatch<React.SetStateAction<StartupProfile>>;
  status: string;
  extracting: boolean;
  viableCount: number;
  totalCandidatesCount: number;
  maxSafeCpa: number;
  onAutoExtract: () => void;
  onLaunchScan: () => void;
  onStopStream: () => void;
  onOpenGuardrails: () => void;
  onOpenDemoEval: (tab?: "presets" | "trace" | "eval" | "keys") => void;
  onNavigateWorkspace: (w: WorkspaceId) => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  profile,
  setProfile,
  status,
  extracting,
  viableCount,
  totalCandidatesCount,
  maxSafeCpa,
  onAutoExtract,
  onLaunchScan,
  onStopStream,
  onOpenGuardrails,
  onOpenDemoEval,
  onNavigateWorkspace,
}) => {
  const statusChip =
    status === "running"
      ? { label: "Running Scan", cls: "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]", target: null }
      : status === "awaiting_human"
      ? {
          label: "Review Required",
          cls: "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]",
          target: "checkpoint" as WorkspaceId,
        }
      : status === "completed"
      ? { label: "Committed", cls: "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]", target: "kits" as WorkspaceId }
      : status === "failed"
      ? { label: "Failed", cls: "bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3]", target: null }
      : { label: "Idle", cls: "bg-[#F3F2EE] text-[#5E625D] border-[#E6E4DF]", target: null };

  return (
    <header className="min-h-[54px] bg-white border-b border-[#E6E4DF] px-4 sm:px-5 py-2 flex items-center justify-between gap-3 flex-wrap shrink-0">
      {/* Left: Target Title + Compact Status Pill */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenGuardrails}
          className="text-left group flex items-center gap-2 min-w-0 cursor-pointer"
          title="Edit startup profile, competitors & margin ceilings"
        >
          <span className="text-[15px] font-bold tracking-tight text-[#161816] group-hover:text-[#14453D] truncate max-w-[160px]">
            {profile.name || "Untitled Startup"}
          </span>
        </button>

        {statusChip.target ? (
          <button
            type="button"
            onClick={() => onNavigateWorkspace(statusChip.target!)}
            className={`px-2 py-0.5 rounded-md border text-[11px] font-medium cursor-pointer shrink-0 ${statusChip.cls}`}
            title="Jump to active workflow step"
          >
            {statusChip.label}
          </button>
        ) : (
          <span className={`px-2 py-0.5 rounded-md border text-[11px] font-medium shrink-0 ${statusChip.cls}`}>
            {statusChip.label}
          </span>
        )}

        {totalCandidatesCount > 0 && (
          <span className="hidden xl:inline-flex items-center gap-2 text-[11.5px] font-mono text-[#5E625D] tnum ml-1">
            <span>{viableCount}/{totalCandidatesCount} viable</span>
            <span className="text-[#D5D2CB]">·</span>
            <span>Max CPA €{maxSafeCpa}</span>
          </span>
        )}
      </div>

      {/* Center: Compact Target URL Input + Audit Trigger */}
      <div className="order-3 sm:order-none w-full sm:w-auto flex items-center gap-1.5 sm:flex-1 sm:max-w-md min-w-0">
        <div className="relative flex-1 min-w-0">
          <Globe className="w-3.5 h-3.5 text-[#8A8E88] absolute left-2.5 top-2.5" />
          <input
            aria-label="Startup URL"
            value={profile.url}
            onChange={(e) => setProfile({ ...profile, url: e.target.value })}
            placeholder="https://cal.com"
            className="input-clean w-full h-8 pl-8 pr-2 text-xs font-mono outline-none"
          />
        </div>

        <button
          type="button"
          onClick={onAutoExtract}
          disabled={extracting || !profile.url.trim()}
          className="h-8 px-2.5 rounded-md bg-[#F3F2EE] hover:bg-[#E8E6E0] disabled:opacity-50 border border-[#D5D2CB] text-xs font-medium text-[#161816] shrink-0 flex items-center gap-1 cursor-pointer"
          title="Auto-extract positioning & capabilities from URL"
        >
          {extracting && <Loader2 className="w-3 h-3 animate-spin" />}
          Fetch URL
        </button>

        <button
          type="button"
          onClick={onLaunchScan}
          disabled={status === "running"}
          className="btn-primary h-8 px-3 disabled:opacity-50 text-xs font-semibold shrink-0 flex items-center gap-1.5 cursor-pointer"
        >
          {status === "running" ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Play className="w-3 h-3 fill-current" />
          )}
          <span>{status === "running" ? "Scanning" : "Run Audit"}</span>
        </button>

        {status === "running" && (
          <button
            type="button"
            onClick={onStopStream}
            className="h-8 px-2 rounded-md bg-[#FFF1F2] border border-[#FECDD3] text-[#9F1239] cursor-pointer shrink-0"
            title="Stop live stream"
          >
            <Square className="w-3 h-3 fill-current" />
          </button>
        )}
      </div>

      {/* Right: Quiet Utilities (Guardrails & Demo/Eval Drawer) */}
      <div className="hidden sm:flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenGuardrails}
          className="h-8 px-2.5 rounded-md bg-white hover:bg-[#F3F2EE] border border-[#E6E4DF] text-xs font-medium text-[#5E625D] hover:text-[#161816] flex items-center gap-1.5 cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Limits</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenDemoEval("presets")}
          className="h-8 px-2.5 rounded-md bg-[#FAF9F7] hover:bg-[#F3F2EE] border border-[#E6E4DF] text-xs font-medium text-[#5E625D] hover:text-[#161816] flex items-center gap-1.5 cursor-pointer"
        >
          <FlaskConical className="w-3.5 h-3.5 text-[#14453D]" />
          <span>Demo &amp; Eval</span>
        </button>
      </div>
    </header>
  );
};
