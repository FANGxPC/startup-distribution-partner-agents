import React from "react";
import { Globe, Loader2, Play, RotateCcw, SlidersHorizontal, Square } from "lucide-react";
import { DEFAULT_PARAMETERS, type RunParameters, type StartupProfile } from "../types";

export interface CommandHeroProps {
  presets: Record<string, StartupProfile>;
  activePreset: string;
  onApplyPreset: (key: string, p: StartupProfile) => void;
  profile: StartupProfile;
  setProfile: React.Dispatch<React.SetStateAction<StartupProfile>>;
  competitorsText: string;
  setCompetitorsText: (v: string) => void;
  keywordsText: string;
  setKeywordsText: (v: string) => void;
  capsText: string;
  setCapsText: (v: string) => void;
  status: string;
  missionMsg: string;
  extracting: boolean;
  showParameters?: boolean;
  setShowParameters?: (b: boolean) => void;
  runParams?: RunParameters;
  setRunParams?: (p: RunParameters) => void;
  paramDocs?: Record<string, { default: number; unit: string; description: string }>;
  onAutoExtract: () => void;
  onLaunchScan: () => void;
  onStopStream: () => void;
  compact?: boolean;
  onOpenGuardrails?: () => void;
}

export const CommandHero: React.FC<CommandHeroProps> = ({
  presets,
  activePreset,
  onApplyPreset,
  profile,
  setProfile,
  competitorsText,
  setCompetitorsText,
  keywordsText,
  setKeywordsText,
  capsText,
  setCapsText,
  status,
  missionMsg,
  extracting,
  showParameters = false,
  setShowParameters,
  runParams = DEFAULT_PARAMETERS,
  setRunParams,
  paramDocs = {},
  onAutoExtract,
  onLaunchScan,
  onStopStream,
  compact = false,
  onOpenGuardrails,
}) => {
  const presetKeys = Object.keys(presets);

  const statusBadge =
    status === "running"
      ? "border-[#C83214] bg-[#FCF0EE] text-[#9C230C]"
      : status === "awaiting_human"
      ? "border-[#DEC07D] bg-[#FCF5E6] text-[#7C4706]"
      : status === "completed"
      ? "border-[#9BCBB7] bg-[#EEF6F2] text-[#0E5A3E]"
      : status === "failed"
      ? "border-[#E2A3AF] bg-[#FCF0F2] text-[#9E1B32]"
      : "border-[#CFC8B8] bg-[#EAE4D7] text-[#47524E]";

  const parsedComps = competitorsText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const handleGuardrailsClick = () => {
    if (onOpenGuardrails) {
      onOpenGuardrails();
    } else {
      setShowParameters?.(!showParameters);
    }
  };

  if (compact) {
    return (
      <section className="editorial-hero px-3.5 py-2 flex items-center justify-between gap-3 overflow-hidden">
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <span className="font-display text-base font-bold text-[#111816] truncate max-w-[160px]">
            {profile.name || "ReachBridge"}
          </span>
          <span className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-[2px] border shrink-0 ${statusBadge}`}>
            {status === "awaiting_human" ? "AWAITING SIGN-OFF" : status.toUpperCase()}
          </span>
          <span className="hidden xl:inline font-mono text-[11px] text-[#47524E] tnum">
            LTV €{profile.ltv_eur} | {profile.gross_margin_pct}% | {profile.weekly_hours}h/wk
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-1 max-w-md min-w-0">
          <div className="relative flex-1 min-w-0">
            <Globe className="w-3.5 h-3.5 text-[#6B7571] absolute left-2.5 top-2" />
            <input
              value={profile.url}
              onChange={(e) => setProfile({ ...profile, url: e.target.value })}
              placeholder="https://cal.com"
              className="input-editorial w-full h-7.5 pl-8 pr-2.5 text-[11.5px] font-mono outline-none"
            />
          </div>
          <button
            type="button"
            onClick={onAutoExtract}
            disabled={extracting || !profile.url.trim()}
            className="h-7.5 px-2.5 rounded-[2px] bg-[#EAE4D7] hover:bg-[#DFD7C6] disabled:opacity-50 border border-[#BFB7A6] text-[11px] font-mono font-bold text-[#111816] shrink-0 flex items-center gap-1 cursor-pointer"
          >
            {extracting && <Loader2 className="w-3 h-3 animate-spin" />}
            Fetch URL
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleGuardrailsClick}
            className="h-7.5 flex items-center gap-1.5 px-2.5 rounded-[2px] border bg-white border-[#CFC8B8] text-[#111816] hover:border-[#111816] text-[11px] font-semibold cursor-pointer"
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span className="hidden sm:inline">Guardrails</span>
          </button>

          <button
            type="button"
            onClick={onLaunchScan}
            disabled={status === "running"}
            className="cta-vermilion h-7.5 flex items-center justify-center gap-1.5 px-3 disabled:opacity-50 text-[11px] font-bold cursor-pointer"
          >
            {status === "running" ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Play className="w-3 h-3 fill-current" />
            )}
            <span>{status === "running" ? "Auditing..." : "Run Audit"}</span>
          </button>

          {status === "running" && (
            <button
              type="button"
              onClick={onStopStream}
              className="h-7.5 px-2 rounded-[2px] bg-[#FCF0F2] border border-[#E2A3AF] text-[#9E1B32] cursor-pointer"
              title="Stop live stream"
            >
              <Square className="w-3 h-3 fill-current" />
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="editorial-hero p-4 sm:px-5 sm:py-4 space-y-3">
      {/* Row 1: Editorial Dossier Heading + Presets + Guardrails */}
      <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-3 pb-3 border-b border-[#EAE4D7]">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#C83214]">
              HTTP / RSS Dossier
            </span>
            <span className="text-[#CFC8B8]">|</span>
            <span className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-[2px] border ${statusBadge}`}>
              {status === "awaiting_human" ? "AWAITING SIGN-OFF" : status.toUpperCase()}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="font-display text-2xl sm:text-[26px] leading-tight font-bold tracking-tight text-[#111816]">
              Distribution Audit:{" "}
              <span className="italic font-semibold text-[#C83214]">
                {profile.name || "Target Startup"}
              </span>
            </h1>

            <div className="font-mono text-[11px] text-[#47524E] flex items-center gap-2 flex-wrap tnum">
              <span>LTV €{profile.ltv_eur}</span>
              <span className="text-[#CFC8B8]">/</span>
              <span>{profile.gross_margin_pct}% margin</span>
              <span className="text-[#CFC8B8]">/</span>
              <span>{profile.weekly_hours}h weekly cap</span>
              <span className="text-[#CFC8B8]">/</span>
              <span>{runParams.inactive_cutoff_days}d cutoff</span>
              <span className="text-[#CFC8B8]">/</span>
              <span>{parsedComps.length} competitors</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {presetKeys.length > 0 && (
            <div className="inline-flex items-center border border-[#CFC8B8] bg-[#F4F0E8] divide-x divide-[#CFC8B8]">
              {presetKeys.map((key) => {
                const active = activePreset === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onApplyPreset(key, presets[key])}
                    className={`px-2.5 py-1.5 text-[11px] font-mono font-semibold cursor-pointer ${
                      active
                        ? "bg-[#111816] text-[#F4F0E8]"
                        : "text-[#47524E] hover:bg-[#EAE4D7] hover:text-[#111816]"
                    }`}
                  >
                    {key.split("—")[0].split("-")[0].trim()}
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={handleGuardrailsClick}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] border text-[11px] font-mono font-semibold cursor-pointer ${
              !onOpenGuardrails && showParameters
                ? "bg-[#FCF0EE] border-[#C83214] text-[#9C230C]"
                : "bg-white border-[#CFC8B8] text-[#111816] hover:border-[#111816]"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Truth-Base &amp; Guardrails
          </button>
        </div>
      </div>

      {/* Row 2: Flat 3-Column Audit Target Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-end">
        <div className="lg:col-span-4 space-y-1">
          <label className="block font-mono text-[10px] uppercase tracking-wider text-[#47524E] font-semibold">
            Startup Homepage URL
          </label>
          <div className="flex gap-1.5">
            <div className="relative flex-1">
              <Globe className="w-3.5 h-3.5 text-[#6B7571] absolute left-2.5 top-2.5" />
              <input
                aria-label="Startup URL"
                value={profile.url}
                onChange={(e) => setProfile({ ...profile, url: e.target.value })}
                placeholder="https://cal.com"
                className="input-editorial w-full h-9 pl-8 pr-2.5 text-xs font-mono outline-none"
              />
            </div>
            <button
              type="button"
              onClick={onAutoExtract}
              disabled={extracting || !profile.url.trim()}
              className="h-9 px-3 rounded-[2px] bg-[#EAE4D7] hover:bg-[#DFD7C6] disabled:opacity-50 border border-[#BFB7A6] text-[11px] font-mono font-bold text-[#111816] shrink-0 flex items-center gap-1.5 cursor-pointer"
            >
              {extracting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Extract
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-1">
          <label className="block font-mono text-[10px] uppercase tracking-wider text-[#47524E] font-semibold">
            Competitors to Reverse-Engineer
          </label>
          <input
            aria-label="Competitors to Reverse-Engineer"
            value={competitorsText}
            onChange={(e) => setCompetitorsText(e.target.value)}
            placeholder="Calendly, SavvyCal"
            className="input-editorial w-full h-9 px-3 text-xs font-medium outline-none"
          />
        </div>

        <div className="lg:col-span-3 flex gap-1.5">
          <button
            type="button"
            onClick={onLaunchScan}
            disabled={status === "running"}
            className="cta-vermilion flex-1 h-9 flex items-center justify-center gap-2 px-3.5 disabled:opacity-50 text-xs font-bold tracking-tight cursor-pointer"
          >
            {status === "running" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" />
            )}
            {status === "running" ? "Auditing Feeds..." : "Run Live Audit"}
          </button>
          {status === "running" && (
            <button
              type="button"
              onClick={onStopStream}
              className="h-9 px-3 rounded-[2px] bg-[#FCF0F2] border border-[#E2A3AF] text-[#9E1B32] cursor-pointer"
              title="Stop live stream"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
            </button>
          )}
        </div>
      </div>

      {missionMsg && (
        <div className="border-l-[3px] border-l-[#C83214] bg-[#F4F0E8] border border-[#CFC8B8] px-3 py-1.5 text-[11.5px] font-mono text-[#111816] flex items-center justify-between gap-2">
          <span className="truncate">{missionMsg}</span>
        </div>
      )}

      {/* Legacy fallback inline accordion ONLY when onOpenGuardrails is omitted */}
      {!onOpenGuardrails && showParameters && (
        <div className="pt-3 border-t border-[#CFC8B8] grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2.5">
            <div>
              <label className="block font-mono text-[10.5px] uppercase text-[#47524E] font-bold mb-1">
                Startup Name
              </label>
              <input
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                className="input-editorial w-full px-3 py-2 text-xs outline-none"
              />
            </div>
            <div>
              <label className="block font-mono text-[10.5px] uppercase text-[#47524E] font-bold mb-1">
                One-Liner Value Proposition
              </label>
              <textarea
                rows={2}
                value={profile.one_liner}
                onChange={(e) => setProfile({ ...profile, one_liner: e.target.value })}
                className="input-editorial w-full px-3 py-2 text-xs outline-none"
              />
            </div>
            <div>
              <label className="block font-mono text-[10.5px] uppercase text-[#47524E] font-bold mb-1">
                Target ICP
              </label>
              <input
                value={profile.target_icp}
                onChange={(e) => setProfile({ ...profile, target_icp: e.target.value })}
                className="input-editorial w-full px-3 py-2 text-xs outline-none"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div>
              <label className="block font-mono text-[10.5px] uppercase text-[#47524E] font-bold mb-1">
                Niche Keywords
              </label>
              <input
                value={keywordsText}
                onChange={(e) => setKeywordsText(e.target.value)}
                className="input-editorial w-full px-3 py-2 text-xs outline-none"
              />
            </div>
            <div>
              <label className="block font-mono text-[10.5px] uppercase text-[#47524E] font-bold mb-1">
                Verified Capabilities ONLY (Truth-Base)
              </label>
              <textarea
                rows={2}
                value={capsText}
                onChange={(e) => setCapsText(e.target.value)}
                className="input-editorial w-full px-3 py-2 text-xs outline-none"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#47524E] font-bold mb-1">LTV (€)</label>
                <input
                  type="number"
                  value={profile.ltv_eur}
                  onChange={(e) => setProfile({ ...profile, ltv_eur: Number(e.target.value) })}
                  className="input-editorial w-full px-2.5 py-2 text-xs font-mono outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#47524E] font-bold mb-1">Margin (%)</label>
                <input
                  type="number"
                  value={profile.gross_margin_pct}
                  onChange={(e) => setProfile({ ...profile, gross_margin_pct: Number(e.target.value) })}
                  className="input-editorial w-full px-2.5 py-2 text-xs font-mono outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#47524E] font-bold mb-1">Weekly Hrs</label>
                <input
                  type="number"
                  step="0.5"
                  value={profile.weekly_hours}
                  onChange={(e) => setProfile({ ...profile, weekly_hours: Number(e.target.value) })}
                  className="input-editorial w-full px-2.5 py-2 text-xs font-mono outline-none"
                />
              </div>
            </div>
          </div>

          {setRunParams && (
            <div className="md:col-span-2 pt-3 border-t border-[#CFC8B8]">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#47524E] font-bold">
                  Editable Guardrail Constants
                </span>
                <button
                  type="button"
                  onClick={() => setRunParams({ ...DEFAULT_PARAMETERS })}
                  className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[#111816] hover:text-[#C83214] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> Reset defaults
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(
                  [
                    ["inactive_cutoff_days", "Inactive Cutoff (days)", 1],
                    ["risk_buffer", "Risk Buffer (0-0.8)", 0.05],
                    ["max_rev_share_cap_pct", "Rev-Share Cap (%)", 1],
                    ["margin_rev_share_fraction", "Margin Rev Fraction", 0.05],
                    ["max_pitch_words", "Max Pitch Words", 5],
                    ["max_critic_revisions", "Critic Rounds", 1],
                    ["counter_base_fee_ratio", "Counter Base Ratio", 0.05],
                    ["manual_baseline_mins", "Manual Baseline (mins)", 15],
                  ] as const
                ).map(([key, label, step]) => (
                  <div key={key} className="p-2.5 bg-[#F4F0E8] border border-[#CFC8B8]">
                    <label className="block font-mono text-[10px] uppercase text-[#111816] font-bold">{label}</label>
                    <input
                      type="number"
                      step={step}
                      value={Number(runParams[key] ?? 0)}
                      onChange={(e) => setRunParams({ ...runParams, [key]: Number(e.target.value) })}
                      className="w-full mt-1 px-2 py-1 bg-white border border-[#BFB7A6] text-xs text-[#111816] font-mono outline-none focus:border-[#C83214]"
                    />
                    {paramDocs[key] && (
                      <div className="text-[10px] text-[#6B7571] mt-1 leading-snug">
                        Default: {paramDocs[key].default} {paramDocs[key].unit}.
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
