import React from "react";
import { FlaskConical, Globe, KeyRound, Loader2, Play, SlidersHorizontal, Square } from "lucide-react";
import { AnimatedNumber } from "./motion/AnimatedNumber";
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
  viableCount,
  totalCandidatesCount,
  maxSafeCpa,
  aiSpendUsd = 0,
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
          cls: "bg-[#EFB44F]/12 text-[#F7C873] border-[#EFB44F]/35 hover:bg-[#EFB44F]/18",
          dot: "bg-[#EFB44F]",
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
          cls: "bg-white/[0.05] text-[#A8A59C] border-white/[0.12]",
          dot: "bg-[#8F8C85]",
          pulse: false,
          target: null,
        };

  return (
    <header className="paper-shell masthead-glow min-h-[60px] px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3 flex-wrap shrink-0 z-10">
      {/* Left: Breadcrumb + Target Title + Live Status Pill + Animated Telemetry */}
      <div className="flex flex-col gap-0.5 min-w-0">
        <div className="hidden sm:flex items-center gap-1.5 text-[10.5px] text-[#8F8C85] px-1" aria-hidden="true">
          <span>Partner desk</span>
          <span className="text-white/25">/</span>
          <span className="text-[#A8A59C]">{workspaceLabel}</span>
        </div>
        <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenGuardrails}
          className="text-left group flex items-center gap-2 min-w-0 cursor-pointer rounded-md px-1 -ml-1 py-0.5 hover:bg-white/[0.035] transition-colors"
          aria-label={`${profile.name || "Untitled startup"} — edit startup profile, competitors and margin limits`}
          title="Edit startup profile, competitors & margin ceilings"
        >
          <span className="font-display text-[20px] font-bold tracking-tight text-[#F5F3EE] group-hover:text-[#FF7A45] transition-colors truncate max-w-[240px]">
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

        {totalCandidatesCount > 0 && (
          <div className="hidden lg:inline-flex items-center gap-2 text-[11.5px] font-mono text-[#A8A59C] tnum ml-1 px-2.5 py-1 rounded-md bg-white/[0.035] border border-white/[0.08]">
            <span>
              <AnimatedNumber value={viableCount} className="text-[#F5F3EE] font-semibold" />
              <span className="text-[#8F8C85]">/{totalCandidatesCount} viable</span>
            </span>
            <span className="text-white/20">·</span>
            <span>
              Max CPA <AnimatedNumber value={maxSafeCpa} decimals={2} prefix="€" className="text-[#FF7A45] font-semibold" />
            </span>
            <span className="text-white/20">·</span>
            <span className="text-[#34C98A] font-semibold">
              <AnimatedNumber value={aiSpendUsd} decimals={2} prefix="$" /> AI
            </span>
          </div>
        )}
        </div>
      </div>

      {/* Center: Command URL Input + Audit Trigger */}
      <div className="order-3 sm:order-none w-full sm:w-auto flex flex-wrap sm:flex-nowrap items-center gap-2 sm:flex-1 sm:max-w-lg min-w-0">
        <div className="relative w-full sm:w-auto sm:flex-1 min-w-0">
          <Globe className="w-3.5 h-3.5 text-[#8F8C85] absolute left-3 top-2.5 pointer-events-none" />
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
            {extracting && <Loader2 className="w-3 h-3 animate-spin text-[#FF7A45]" />}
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

      {/* Right: Utility Icons + Judge Mode Trigger */}
      <div className="hidden sm:flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenGuardrails}
          aria-label="Target and Limits"
          title="Target & Limits"
          className="btn-secondary w-9 h-9 p-0 flex items-center justify-center cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4 text-[#A8A59C]" />
        </button>
        <button
          type="button"
          onClick={() => onOpenDemoEval("keys")}
          aria-label="Model Keys"
          title="Model Keys"
          className="btn-secondary w-9 h-9 p-0 flex items-center justify-center cursor-pointer"
        >
          <KeyRound className="w-4 h-4 text-[#A8A59C]" />
        </button>
        <button
          type="button"
          title="Pipeline trace, evaluation scores and AI disclosure"
          onClick={() => onOpenDemoEval("presets")}
          className="btn-secondary h-8.5 px-3 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
        >
          <FlaskConical className="w-3.5 h-3.5 text-[#FF8A5C]" />
          <span>Judge mode</span>
        </button>
      </div>
    </header>
  );
};
