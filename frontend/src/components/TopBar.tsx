import React from "react";
import { FlaskConical, Globe, Loader2, Play, Square } from "lucide-react";
import type { StartupProfile, WorkspaceId } from "../types";

export interface TopBarProps {
  profile: StartupProfile;
  setProfile: React.Dispatch<React.SetStateAction<StartupProfile>>;
  status: string;
  extracting: boolean;
  viableCount: number;
  totalCandidatesCount: number;
  maxSafeCpa: number;
  aiSpendUsd?: number;
  onAutoExtract: () => void;
  onLaunchScan: () => void;
  onStopStream: () => void;
  onOpenGuardrails: () => void;
  onOpenDemoEval: (tab?: "presets" | "trace" | "eval" | "keys") => void;
  onNavigateWorkspace: (w: WorkspaceId) => void;
  workspaceLabel?: string;
}

export const TopBar: React.FC<TopBarProps> = ({
  profile,
  setProfile,
  status,
  extracting,
  onAutoExtract,
  onLaunchScan,
  onStopStream,
  onOpenGuardrails,
  onOpenDemoEval,
  onNavigateWorkspace,
  workspaceLabel = "Discovery",
}) => {
  const statusChip =
    status === "running"
      ? {
          label: "Running Scan",
          cls: "bg-[#2FBF71]/12 text-[#34C98A] border-[#2FBF71]/35",
          dot: "bg-[#2FBF71]",
          pulse: true,
          target: null,
        }
      : status === "awaiting_human"
      ? {
          label: "Review Required",
          cls: "bg-[#F0B87E]/12 text-[#F6C79B] border-[#F0B87E]/35 hover:bg-[#F0B87E]/18",
          dot: "bg-[#F0B87E]",
          pulse: true,
          target: "checkpoint" as WorkspaceId,
        }
      : status === "completed"
      ? {
          label: "Committed",
          cls: "bg-[#2FBF71]/12 text-[#34C98A] border-[#2FBF71]/35 hover:bg-[#2FBF71]/18",
          dot: "bg-[#2FBF71]",
          pulse: false,
          target: "kits" as WorkspaceId,
        }
      : status === "failed"
      ? {
          label: "Failed",
          cls: "bg-[#FF5A45]/14 text-[#FF8A75] border-[#FF5A45]/35",
          dot: "bg-[#FF5A45]",
          pulse: false,
          target: null,
        }
      : {
          label: "Idle",
          cls: "bg-white/[0.05] text-[#A7BDB6] border-white/[0.12]",
          dot: "bg-[#7F9A92]",
          pulse: false,
          target: null,
        };

  return (
    <header className="paper-shell masthead-glow min-h-[60px] px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3 flex-wrap shrink-0 z-10">
      {/* Left: Breadcrumb + Target Title + Live Status Pill + Animated Telemetry */}
      <div className="flex flex-col gap-0.5 min-w-0">
        <div className="hidden sm:flex items-center gap-1.5 text-[10.5px] text-[#7F9A92] px-1" aria-hidden="true">
          <span>Partner desk</span>
          <span className="text-white/25">/</span>
          <span className="text-[#A7BDB6]">{workspaceLabel}</span>
        </div>
        <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenGuardrails}
          className="text-left group flex items-center gap-2 min-w-0 cursor-pointer rounded-md px-1 -ml-1 py-0.5 hover:bg-white/[0.035] transition-colors"
          aria-label={`${profile.name || "Untitled startup"} — edit startup profile, competitors and margin limits`}
          title="Edit startup profile, competitors & margin ceilings"
        >
          <span className="font-display text-[20px] font-bold tracking-tight text-[#EFF6F4] group-hover:text-[#5ED3CF] transition-colors truncate max-w-[240px]">
            {profile.name || "Untitled Startup"}
          </span>
        </button>

        {statusChip.target ? (
          <button
            type="button"
            onClick={() => onNavigateWorkspace(statusChip.target!)}
            className={`px-2.5 py-1 rounded-full border text-[11px] font-medium cursor-pointer shrink-0 inline-flex items-center gap-1.5 transition-colors ${statusChip.cls}`}
            title="Jump to active workflow step"
          >
            <span className="relative flex h-2 w-2" aria-hidden="true">
              {statusChip.pulse && (
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${statusChip.dot}`} />
              )}
              <span className={`relative inline-flex rounded-full h-2 w-2 ${statusChip.dot}`} />
            </span>
            {statusChip.label}
          </button>
        ) : (
          <span className={`px-2.5 py-1 rounded-full border text-[11px] font-medium shrink-0 inline-flex items-center gap-1.5 ${statusChip.cls}`}>
            <span className="relative flex h-2 w-2" aria-hidden="true">
              {statusChip.pulse && (
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${statusChip.dot}`} />
              )}
              <span className={`relative inline-flex rounded-full h-2 w-2 ${statusChip.dot}`} />
            </span>
            {statusChip.label}
          </span>
        )}

        </div>
      </div>

      {/* Center: Command URL Input + Audit Trigger */}
      <div className="order-3 sm:order-none w-full sm:w-auto flex flex-wrap sm:flex-nowrap items-center gap-2 sm:flex-1 sm:max-w-lg min-w-0">
        <div className="relative w-full sm:w-auto sm:flex-1 min-w-0">
          <Globe className="w-3.5 h-3.5 text-[#7F9A92] absolute left-3 top-2.5 pointer-events-none" />
          <input
            aria-label="Startup URL"
            value={profile.url}
            onChange={(e) => setProfile({ ...profile, url: e.target.value })}
            placeholder="https://cal.com"
            className="input-clean w-full h-9 sm:h-8.5 pl-8.5 pr-2.5 text-xs font-mono outline-none"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={onAutoExtract}
            disabled={extracting || !profile.url.trim()}
            className="btn-secondary h-9 sm:h-8.5 px-3 disabled:opacity-45 text-xs font-medium shrink-0 flex items-center justify-center gap-1.5 cursor-pointer"
            title="Auto-extract positioning & capabilities from URL"
          >
            {extracting && <Loader2 className="w-3 h-3 animate-spin text-[#5ED3CF]" />}
            Fetch URL
          </button>

          <button
            type="button"
            onClick={onLaunchScan}
            disabled={status === "running"}
            className="btn-primary flex-1 sm:flex-initial h-9 sm:h-8.5 px-3.5 disabled:opacity-50 text-xs font-bold shrink-0 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {status === "running" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3 h-3 fill-current" />
            )}
            <span>{status === "running" ? "Scanning" : "Find verified partners"}</span>
          </button>

          {status === "running" && (
            <button
              type="button"
              onClick={onStopStream}
              className="h-9 sm:h-8.5 px-2.5 rounded-full bg-[#FF5A45]/15 border border-[#FF5A45]/40 text-[#FF8A75] hover:bg-[#FF5A45]/25 cursor-pointer shrink-0 transition-colors"
              aria-label="Stop live scan"
              title="Stop live stream"
            >
              <Square className="w-3 h-3 fill-current" />
            </button>
          )}
        </div>
      </div>

      {/* Right: Judge Mode Trigger (Limits/Keys live in the rail's System group) */}
      <div className="hidden sm:flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          title="Pipeline trace, evaluation scores and AI disclosure"
          onClick={() => onOpenDemoEval("presets")}
          className="btn-secondary h-8.5 px-3 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
        >
          <FlaskConical className="w-3.5 h-3.5 text-[#7FE3DC]" />
          <span>Judge mode</span>
        </button>
      </div>
    </header>
  );
};
