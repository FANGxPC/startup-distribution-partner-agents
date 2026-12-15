import React from "react";
import { Globe, Loader2, Play, Plus, Square } from "lucide-react";
import type { StartupProfile, WorkspaceId } from "../types";

export interface TopBarProps {
  profile: StartupProfile;
  setProfile: React.Dispatch<React.SetStateAction<StartupProfile>>;
  status: string;
  extracting: boolean;
  onAutoExtract: () => void;
  onNewSession: () => void;
  newSessionDisabled?: boolean;
  onLaunchScan: () => void;
  onStopStream: () => void;
  onOpenGuardrails: () => void;
  onNavigateWorkspace: (w: WorkspaceId) => void;
  workspaceLabel?: string;
  showLaunchScan?: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  profile,
  setProfile,
  status,
  extracting,
  onAutoExtract,
  onNewSession,
  newSessionDisabled = false,
  onLaunchScan,
  onStopStream,
  onOpenGuardrails,
  onNavigateWorkspace,
  workspaceLabel = "Overview",
  showLaunchScan = true,
}) => {
  const statusChip =
    status === "running"
      ? {
          label: "Scanning",
          cls: "bg-[#EDF7F2] text-[#066747] border-[#066747]/30",
          dot: "bg-[#066747]",
          pulse: true,
          target: null,
        }
      : status === "awaiting_human"
      ? {
          label: "Review required",
          cls: "bg-[#F7EBDD] text-[#7A4814] border-[#7A4814]/35 hover:bg-[#F2DFC7]",
          dot: "bg-[#7A4814]",
          pulse: true,
          target: "checkpoint" as WorkspaceId,
        }
      : status === "completed"
      ? {
          label: "Approved",
          cls: "bg-[#EDF7F2] text-[#066747] border-[#066747]/30 hover:bg-[#DFF1E8]",
          dot: "bg-[#066747]",
          pulse: false,
          target: "kits" as WorkspaceId,
        }
      : status === "failed"
      ? {
          label: "Stopped",
          cls: "bg-[#FDF0EE] text-[#A61F15] border-[#A61F15]/30",
          dot: "bg-[#A61F15]",
          pulse: false,
          target: null,
        }
      : {
          label: "Ready",
          cls: "bg-[#E8E8E8] text-[#52525B] border-[rgba(63,63,70,0.16)]",
          dot: "bg-[#52525B]",
          pulse: false,
          target: null,
        };

  return (
    <header className="paper-shell masthead-glow min-h-[60px] px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3 flex-wrap shrink-0 z-10">
      <div className="flex flex-col gap-0.5 min-w-0">
        <div className="hidden sm:flex items-center gap-1.5 text-[11.5px] text-[#52525B] px-1" aria-hidden="true">
          <span>Partner desk</span>
          <span className="text-[#3F3F46]/35">/</span>
          <span className="text-[#3F3F46] font-medium">{workspaceLabel}</span>
        </div>

        <div className="flex items-center flex-wrap gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenGuardrails}
            className="text-left group flex items-center gap-2 min-w-0 cursor-pointer rounded-full px-2 -ml-2 py-0.5 hover:bg-[#DFE9F1]/70 transition-colors"
            aria-label={`${profile.name || "Your startup"} — edit startup profile, competitors and margin limits`}
            title="Edit your startup profile and offer limits"
          >
            <span className="font-display text-[20px] font-bold tracking-tight text-[#3F3F46] group-hover:text-[#5342BD] transition-colors truncate max-w-[240px]">
              {profile.name || "Your startup"}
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
                  <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-60 ${statusChip.dot}`} />
                )}
                <span className={`relative inline-flex rounded-full h-2 w-2 ${statusChip.dot}`} />
              </span>
              {statusChip.label}
            </button>
          ) : (
            <span className={`px-2.5 py-1 rounded-full border text-[11px] font-medium shrink-0 inline-flex items-center gap-1.5 ${statusChip.cls}`}>
              <span className="relative flex h-2 w-2" aria-hidden="true">
                {statusChip.pulse && (
                  <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-60 ${statusChip.dot}`} />
                )}
                <span className={`relative inline-flex rounded-full h-2 w-2 ${statusChip.dot}`} />
              </span>
              {statusChip.label}
            </span>
          )}

          <button
            type="button"
            onClick={onNewSession}
            disabled={newSessionDisabled}
            className="btn-secondary h-8.5 px-3 text-xs font-semibold shrink-0 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            title={
              newSessionDisabled
                ? "Wait for the current task to finish before starting a new session"
                : "Start a blank session. Saved scans stay in history."
            }
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>New session</span>
          </button>
        </div>
      </div>

      <div className="order-3 sm:order-none w-full sm:w-auto flex flex-wrap sm:flex-nowrap items-center gap-2 sm:flex-1 sm:max-w-lg min-w-0 justify-end">
        <div className="relative w-full sm:w-auto sm:flex-1 min-w-0">
          <Globe className="w-3.5 h-3.5 text-[#52525B] absolute left-3 top-2.5 pointer-events-none" aria-hidden="true" />
          <input
            aria-label="Startup website URL"
            value={profile.url}
            onChange={(e) => setProfile({ ...profile, url: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter" && profile.url.trim() && !extracting) {
                e.preventDefault();
                onAutoExtract();
              }
            }}
            placeholder="https://yourcompany.com"
            className="input-clean w-full h-9 sm:h-8.5 pl-8.5 pr-2.5 text-xs font-mono outline-none"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={onAutoExtract}
            disabled={extracting || !profile.url.trim()}
            className="btn-secondary h-9 sm:h-8.5 px-3 disabled:opacity-45 text-xs font-medium shrink-0 flex items-center justify-center gap-1.5 cursor-pointer"
            title="Fetch startup profile details from your live homepage"
          >
            {extracting && <Loader2 className="w-3 h-3 animate-spin text-[#5342BD]" aria-hidden="true" />}
            Fetch URL
          </button>

          {showLaunchScan && (
            <button
              type="button"
              onClick={onLaunchScan}
              disabled={status === "running"}
              className="btn-primary flex-1 sm:flex-initial h-9 sm:h-8.5 px-3.5 disabled:opacity-50 text-xs font-semibold shrink-0 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {status === "running" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#5342BD]" aria-hidden="true" />
              ) : (
                <Play className="w-3 h-3 fill-current text-[#5342BD]" aria-hidden="true" />
              )}
              <span>{status === "running" ? "Scanning…" : "Find partners"}</span>
            </button>
          )}

          {status === "running" && (
            <button
              type="button"
              onClick={onStopStream}
              className="btn-secondary h-9 sm:h-8.5 px-2.5 text-[#A61F15] hover:bg-[#FDF0EE] cursor-pointer shrink-0 transition-colors"
              aria-label="Stop watching scan updates"
              title="Stop watching scan updates"
            >
              <Square className="w-3 h-3 fill-current" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
