import React from "react";
import {
  Activity,
  Globe,
  Loader2,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Square,
} from "lucide-react";
import { DEFAULT_PARAMETERS, type RunParameters, type StartupProfile } from "../types";

interface CommandHeroProps {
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
  showParameters: boolean;
  setShowParameters: (b: boolean) => void;
  runParams: RunParameters;
  setRunParams: (p: RunParameters) => void;
  paramDocs: Record<string, { default: number; unit: string; description: string }>;
  onAutoExtract: () => void;
  onLaunchScan: () => void;
  onStopStream: () => void;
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
  showParameters,
  setShowParameters,
  runParams,
  setRunParams,
  paramDocs,
  onAutoExtract,
  onLaunchScan,
  onStopStream,
}) => {
  const presetKeys = Object.keys(presets);

  const statusPill =
    status === "running"
      ? "bg-[#FDF2EE] border-[#F5C7BA] text-[#B83218] animate-pulse"
      : status === "awaiting_human"
      ? "bg-[#FCF6E8] border-[#EAD29C] text-[#78490A]"
      : status === "completed"
      ? "bg-[#EEF8F2] border-[#B8DFC9] text-[#0D4A31]"
      : status === "failed"
      ? "bg-[#FDF1F3] border-[#F5C2CC] text-[#881337]"
      : "bg-[#F2EDE3] border-[#DED5C5] text-[#455956]";

  const parsedComps = competitorsText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <section className="editorial-hero rounded-2xl p-5 sm:p-6 space-y-5 animate-enter">
      {/* Top Bar: Kicker + Preset Switcher + Guardrails Toggle */}
      <div className="flex flex-col xl:flex-row items-start justify-between gap-4">
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#C0391E]">
              Podcast &amp; Newsletter Verification
            </span>
            <span className="hidden sm:inline text-[#CBC1B1]">•</span>
            <span className={`text-[10.5px] font-bold px-2.5 py-0.5 rounded-full border ${statusPill}`}>
              {status === "awaiting_human" ? "AWAITING SIGN-OFF" : status.toUpperCase()}
            </span>
          </div>

          <h2 className="font-display text-2xl sm:text-[31px] leading-[1.15] font-bold tracking-tight text-[#0C2422]">
            Distribution Intelligence{" "}
            {profile.name && <span className="italic font-semibold text-[#C0391E]">for {profile.name}</span>}
          </h2>

          <p className="text-xs sm:text-[13.5px] text-[#455956] max-w-2xl leading-relaxed">
            Channels are audited strictly against HTTP status, {runParams.inactive_cutoff_days}-day publishing recency, word-boundary competitor citations, and LTV margin limits.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {presetKeys.length > 0 && (
            <div className="inline-flex items-center p-1 rounded-xl bg-[#F2EDE3] border border-[#DFD6C7]">
              {presetKeys.map((key) => {
                const active = activePreset === key;
                return (
                  <button
                    key={key}
                    onClick={() => onApplyPreset(key, presets[key])}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 cursor-pointer ${
                      active
                        ? "bg-[#0C2422] text-[#F8F5EE] shadow-xs"
                        : "text-[#455956] hover:text-[#112220]"
                    }`}
                  >
                    {key.split("—")[0].trim()}
                  </button>
                );
              })}
            </div>
          )}

          <button
            onClick={() => setShowParameters(!showParameters)}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
              showParameters
                ? "bg-[#FDF2EE] border-[#D9482B] text-[#982510]"
                : "bg-white border-[#DED5C5] text-[#455956] hover:text-[#0C2422] hover:border-[#B9AE9A]"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Guardrails &amp; Truth-Base
          </button>
        </div>
      </div>

      {/* Compact Active Truth-Base Summary Chips */}
      <div className="flex items-center gap-2 flex-wrap text-[11px] font-medium text-[#455956]">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8F5EE] border border-[#E5DDD0]">
          <span className="text-[#6B7C78]">LTV</span>
          <strong className="font-mono text-[#112220]">€{profile.ltv_eur}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8F5EE] border border-[#E5DDD0]">
          <span className="text-[#6B7C78]">Gross Margin</span>
          <strong className="font-mono text-[#112220]">{profile.gross_margin_pct}%</strong>
        </span>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8F5EE] border border-[#E5DDD0]">
          <span className="text-[#6B7C78]">Founder Budget</span>
          <strong className="font-mono text-[#112220]">{profile.weekly_hours} hrs/wk</strong>
        </span>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8F5EE] border border-[#E5DDD0]">
          <span className="text-[#6B7C78]">Tracked Competitors</span>
          <strong className="font-mono text-[#112220]">{parsedComps.length}</strong>
        </span>
      </div>

      {/* 3-Column Command Input Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
        <div className="lg:col-span-4">
          <label className="block text-[10.5px] uppercase tracking-[0.12em] font-bold text-[#455956] mb-1.5">
            Startup URL (Live Auto-Ingest)
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Globe className="w-3.5 h-3.5 text-[#6B7C78] absolute left-3 top-3" />
              <input
                value={profile.url}
                onChange={(e) => setProfile({ ...profile, url: e.target.value })}
                placeholder="https://cal.com"
                className="input-editorial w-full h-10 pl-9 pr-3 rounded-xl text-xs font-medium outline-none"
              />
            </div>
            <button
              onClick={onAutoExtract}
              disabled={extracting || !profile.url.trim()}
              className="h-10 px-3.5 rounded-xl bg-[#F2EDE3] hover:bg-[#E7E0D2] disabled:opacity-50 border border-[#D7CEBF] text-xs font-bold text-[#0C2422] shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              {extracting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Extract
            </button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <label className="block text-[10.5px] uppercase tracking-[0.12em] font-bold text-[#455956] mb-1.5">
            Competitors to Reverse-Engineer
          </label>
          <input
            value={competitorsText}
            onChange={(e) => setCompetitorsText(e.target.value)}
            placeholder="Calendly, SavvyCal"
            className="input-editorial w-full h-10 px-3.5 rounded-xl text-xs font-medium outline-none"
          />
        </div>

        <div className="lg:col-span-3 flex gap-2">
          <button
            onClick={onLaunchScan}
            disabled={status === "running"}
            className="cta-vermilion flex-1 h-10 flex items-center justify-center gap-2 px-4 rounded-xl disabled:opacity-50 text-xs font-bold cursor-pointer"
          >
            {status === "running" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" />
            )}
            {status === "running" ? "Verifying Live..." : "Run Verification Scan"}
          </button>
          {status === "running" && (
            <button
              onClick={onStopStream}
              className="h-10 px-3.5 rounded-xl bg-[#FDF1F3] border border-[#F5C2CC] text-[#881337] hover:bg-[#FBE4E8] cursor-pointer"
              title="Stop live stream"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
            </button>
          )}
        </div>
      </div>

      {missionMsg && (
        <div className="text-xs text-[#982510] bg-[#FDF2EE] border border-[#F5C7BA] px-3.5 py-2 rounded-xl flex items-center gap-2 font-semibold">
          <Activity className="w-3.5 h-3.5 shrink-0 text-[#D9482B]" />
          <span>{missionMsg}</span>
        </div>
      )}

      {/* Collapsible Truth-Base & Documented Editable Parameters */}
      {showParameters && (
        <div className="pt-4 border-t border-[#E5DDD0] grid grid-cols-1 md:grid-cols-2 gap-4 animate-enter">
          <div className="space-y-2.5">
            <div>
              <label className="block text-[10.5px] uppercase text-[#455956] font-bold mb-1">Startup Name</label>
              <input
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                className="input-editorial w-full px-3 py-2 rounded-lg text-xs outline-none"
              />
            </div>
            <div>
              <label className="block text-[10.5px] uppercase text-[#455956] font-bold mb-1">
                One-Liner Value Proposition
              </label>
              <textarea
                rows={2}
                value={profile.one_liner}
                onChange={(e) => setProfile({ ...profile, one_liner: e.target.value })}
                className="input-editorial w-full px-3 py-2 rounded-lg text-xs outline-none"
              />
            </div>
            <div>
              <label className="block text-[10.5px] uppercase text-[#455956] font-bold mb-1">Target ICP</label>
              <input
                value={profile.target_icp}
                onChange={(e) => setProfile({ ...profile, target_icp: e.target.value })}
                className="input-editorial w-full px-3 py-2 rounded-lg text-xs outline-none"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div>
              <label className="block text-[10.5px] uppercase text-[#455956] font-bold mb-1">Niche Keywords</label>
              <input
                value={keywordsText}
                onChange={(e) => setKeywordsText(e.target.value)}
                className="input-editorial w-full px-3 py-2 rounded-lg text-xs outline-none"
              />
            </div>
            <div>
              <label className="block text-[10.5px] uppercase text-[#455956] font-bold mb-1">
                Verified Capabilities ONLY (Anti-Hallucination Truth-Base)
              </label>
              <textarea
                rows={2}
                value={capsText}
                onChange={(e) => setCapsText(e.target.value)}
                className="input-editorial w-full px-3 py-2 rounded-lg text-xs outline-none"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10.5px] uppercase text-[#455956] font-bold mb-1">LTV (€)</label>
                <input
                  type="number"
                  value={profile.ltv_eur}
                  onChange={(e) => setProfile({ ...profile, ltv_eur: Number(e.target.value) })}
                  className="input-editorial w-full px-2.5 py-2 rounded-lg text-xs font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-[10.5px] uppercase text-[#455956] font-bold mb-1">Margin (%)</label>
                <input
                  type="number"
                  value={profile.gross_margin_pct}
                  onChange={(e) => setProfile({ ...profile, gross_margin_pct: Number(e.target.value) })}
                  className="input-editorial w-full px-2.5 py-2 rounded-lg text-xs font-mono outline-none"
                />
              </div>
              <div>
                <label className="block text-[10.5px] uppercase text-[#455956] font-bold mb-1">Weekly Hrs</label>
                <input
                  type="number"
                  step="0.5"
                  value={profile.weekly_hours}
                  onChange={(e) => setProfile({ ...profile, weekly_hours: Number(e.target.value) })}
                  className="input-editorial w-full px-2.5 py-2 rounded-lg text-xs font-mono outline-none"
                />
              </div>
            </div>
          </div>

          <div className="md:col-span-2 pt-3 border-t border-[#E5DDD0]">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="text-[11px] uppercase tracking-wider text-[#455956] font-bold">
                Editable Guardrail &amp; Model Constants (Documented Defaults)
              </span>
              <button
                onClick={() => setRunParams({ ...DEFAULT_PARAMETERS })}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#455956] hover:text-[#0C2422] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Reset defaults
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(
                [
                  ["inactive_cutoff_days", "Inactive Cutoff (days)", 1],
                  ["risk_buffer", "Risk Buffer (0–0.8)", 0.05],
                  ["max_rev_share_cap_pct", "Rev-Share Cap (%)", 1],
                  ["margin_rev_share_fraction", "Margin Rev Fraction", 0.05],
                  ["max_pitch_words", "Max Pitch Words", 5],
                  ["max_critic_revisions", "Critic Rounds", 1],
                  ["counter_base_fee_ratio", "Counter Base Ratio", 0.05],
                  ["manual_baseline_mins", "Manual Baseline (mins)", 15],
                ] as const
              ).map(([key, label, step]) => (
                <div key={key} className="p-2.5 rounded-xl bg-[#F8F5EE] border border-[#E5DDD0]">
                  <label className="block text-[10.5px] uppercase text-[#112220] font-bold">{label}</label>
                  <input
                    type="number"
                    step={step}
                    value={Number(runParams[key] ?? 0)}
                    onChange={(e) => setRunParams({ ...runParams, [key]: Number(e.target.value) })}
                    className="w-full mt-1 px-2 py-1 rounded bg-white border border-[#D7CEBF] text-xs text-[#112220] font-mono outline-none focus:border-[#D9482B]"
                  />
                  {paramDocs[key] && (
                    <div className="text-[10px] text-[#6B7C78] mt-1.5 leading-snug">
                      Default: {paramDocs[key].default} {paramDocs[key].unit}. {paramDocs[key].description}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
