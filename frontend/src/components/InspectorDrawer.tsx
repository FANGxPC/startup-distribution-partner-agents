import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Coins,
  FileCode2,
  Flame,
  KeyRound,
  Loader2,
  Microscope,
  PackageCheck,
  PenTool,
  Radar,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  X,
} from "lucide-react";
import {
  DEFAULT_PARAMETERS,
  type CritiqueHistoryItem,
  type DrawerState,
  type PartnerCandidate,
  type ProviderCredentials,
  type RunDataPayload,
  type RunParameters,
  type StartupProfile,
  type UsageSummary,
} from "../types";

export interface InspectorDrawerProps {
  drawer: DrawerState;
  onClose: () => void;
  creds: ProviderCredentials;
  setCreds: React.Dispatch<React.SetStateAction<ProviderCredentials>>;
  availableProviders: string[];
  ollamaModels: string[];
  onVerifyProviders: (creds: ProviderCredentials) => Promise<{ available_providers?: string[]; ollama_models?: string[] }>;
  activeDebates: CritiqueHistoryItem[];
  activeCandidates: PartnerCandidate[];
  status: string;
  runData: RunDataPayload | null;
  activeUsage?: UsageSummary;
  profile?: StartupProfile;
  setProfile?: React.Dispatch<React.SetStateAction<StartupProfile>>;
  competitorsText?: string;
  setCompetitorsText?: (v: string) => void;
  keywordsText?: string;
  setKeywordsText?: (v: string) => void;
  capsText?: string;
  setCapsText?: (v: string) => void;
  runParams?: RunParameters;
  setRunParams?: (p: RunParameters) => void;
  paramDocs?: Record<string, { default: number; unit: string; description: string }>;
}

const WATERFALL_TIERS = [
  { step: 1, id: "groq", name: "Groq", detail: "Llama-3.3-70B free tier" },
  { step: 2, id: "gemini", name: "Gemini", detail: "Google AI Studio free tier" },
  { step: 3, id: "openrouter", name: "OpenRouter", detail: ":free community routes" },
  { step: 4, id: "huggingface", name: "HuggingFace", detail: "Free Inference API" },
  { step: 5, id: "ollama", name: "Local Ollama", detail: "On-device local weights" },
  { step: 6, id: "zero_key", name: "Zero-Key Extractive NLP", detail: "Deterministic $0.00 fallback" },
] as const;

export const InspectorDrawer: React.FC<InspectorDrawerProps> = ({
  drawer,
  onClose,
  creds,
  setCreds,
  availableProviders,
  ollamaModels,
  onVerifyProviders,
  activeDebates,
  activeCandidates,
  status,
  runData,
  activeUsage,
  profile,
  setProfile,
  competitorsText,
  setCompetitorsText,
  keywordsText,
  setKeywordsText,
  capsText,
  setCapsText,
  runParams,
  setRunParams,
  paramDocs = {},
}) => {
  const [verifying, setVerifying] = useState(false);
  const [verifiedMsg, setVerifiedMsg] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleVerify = async () => {
    setVerifying(true);
    setVerifiedMsg("");
    try {
      const res = await onVerifyProviders(creds);
      const list = res.available_providers || [];
      setVerifiedMsg(
        list.length > 0
          ? `Active providers: ${list.join(", ")}${res.ollama_models?.length ? ` (${res.ollama_models.join(", ")})` : ""}`
          : "No cloud/local keys detected — Zero-Key Extractive NLP ($0.00) is ready."
      );
    } finally {
      setVerifying(false);
    }
  };

  const normNodeId = drawer.nodeId === "human_checkpoint" ? "checkpoint" : drawer.nodeId || "scout";

  const renderSettings = () => (
    <div className="space-y-4 text-xs">
      <p className="text-[#455956] leading-relaxed">
        Configure <strong>any</strong> free provider or run entirely key-free. Keys remain in session memory and are never persisted or billed.
      </p>

      {/* 6-Step Zero-Cost Waterfall */}
      <div className="rounded-xl bg-[#0C2422] text-[#F8F5EE] p-3.5 space-y-2.5 border border-[#193F3C]">
        <div className="flex items-center justify-between">
          <span className="text-[10px] uppercase tracking-[0.14em] font-bold text-[#9BC0BC]">
            6-Step Zero-Cost Waterfall
          </span>
          <span className="font-mono text-[10.5px] font-bold text-[#6EE7B7]">$0.00 ceiling</span>
        </div>
        <div className="space-y-1.5">
          {WATERFALL_TIERS.map((tier) => {
            const isActive =
              tier.id === "zero_key"
                ? creds.allow_zero_key_fallback
                : availableProviders.includes(tier.id);
            const isPrimary =
              availableProviders.length > 0
                ? availableProviders[0] === tier.id
                : tier.id === "zero_key" && creds.allow_zero_key_fallback;

            return (
              <div
                key={tier.id}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] ${
                  isPrimary
                    ? "bg-[#0F3126] border-[#34D399]/60 text-[#ECFDF5]"
                    : isActive
                    ? "bg-[#143633] border-[#24664D] text-[#D1FAE5]"
                    : "bg-[#081917] border-[#183E3A] text-[#7AA39E]"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.2 rounded bg-black/25">
                    0{tier.step}
                  </span>
                  <span className="font-semibold truncate">{tier.name}</span>
                  <span className="text-[10px] opacity-75 truncate hidden sm:inline">· {tier.detail}</span>
                </div>
                <span
                  className={`font-mono text-[9.5px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                    isPrimary
                      ? "bg-[#157A52] text-white"
                      : isActive
                      ? "bg-[#0D4A31] text-[#A7F3D0]"
                      : "bg-[#112E2B] text-[#6E9691]"
                  }`}
                >
                  {isPrimary ? "ACTIVE" : isActive ? "READY" : "STANDBY"}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Currently Detected Providers */}
      <div className="p-3 rounded-xl bg-[#F8F5EE] border border-[#E5DDD0] space-y-1.5">
        <div className="text-[10.5px] uppercase tracking-wider font-bold text-[#455956]">
          Currently Detected
        </div>
        <div className="flex flex-wrap gap-1.5">
          {availableProviders.length > 0 ? (
            availableProviders.map((p) => (
              <span
                key={p}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EEF8F2] border border-[#B8DFC9] text-[#0D4A31] font-mono text-[10.5px] font-bold"
              >
                <CheckCircle2 className="w-3 h-3 text-[#157A52]" />
                {p === "ollama" && ollamaModels[0] ? `ollama:${ollamaModels[0]}` : p}
              </span>
            ))
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EEF8F2] border border-[#B8DFC9] text-[#0D4A31] text-[11px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5 text-[#157A52]" />
              Zero-Key Extractive NLP Mode ($0.00) · Deterministic Ready
            </span>
          )}
        </div>
      </div>

      {(
        [
          ["groq", "Groq API Key (Free Tier)"],
          ["gemini", "Google AI Studio Key (Free Tier)"],
          ["openrouter", "OpenRouter API Key (:free models)"],
          ["huggingface", "Hugging Face Token (Free Inference)"],
        ] as const
      ).map(([k, label]) => (
        <div key={k}>
          <label className="block text-[10.5px] uppercase text-[#455956] font-bold mb-1">
            {label}
          </label>
          <input
            type="password"
            value={creds[k]}
            onChange={(e) => setCreds({ ...creds, [k]: e.target.value })}
            placeholder={`Optional ${k} key`}
            className="input-editorial w-full px-3 py-2 rounded-lg text-xs outline-none"
          />
        </div>
      ))}

      <div>
        <label className="block text-[10.5px] uppercase text-[#455956] font-bold mb-1">
          Local Ollama URL
        </label>
        <input
          value={creds.ollama_url}
          onChange={(e) => setCreds({ ...creds, ollama_url: e.target.value })}
          className="input-editorial w-full px-3 py-2 rounded-lg text-xs font-mono outline-none"
        />
      </div>

      <div className="space-y-2 pt-1">
        <label className="flex items-center gap-2.5 text-[#112220] cursor-pointer">
          <input
            type="checkbox"
            checked={creds.use_local_ollama}
            onChange={(e) => setCreds({ ...creds, use_local_ollama: e.target.checked })}
            className="accent-[#0C2422] w-4 h-4"
          />
          <span>Enable local Ollama execution ({ollamaModels[0] || "auto-detect"})</span>
        </label>
        <label className="flex items-center gap-2.5 text-[#112220] cursor-pointer">
          <input
            type="checkbox"
            checked={creds.allow_zero_key_fallback}
            onChange={(e) => setCreds({ ...creds, allow_zero_key_fallback: e.target.checked })}
            className="accent-[#0C2422] w-4 h-4"
          />
          <span>Enable Zero-Key Extractive NLP Fallback if no keys exist</span>
        </label>
      </div>

      {verifiedMsg && (
        <div className="p-3 rounded-xl bg-[#EEF8F2] border border-[#B8DFC9] text-[11.5px] text-[#0D4A31] font-medium">
          {verifiedMsg}
        </div>
      )}

      <button
        onClick={handleVerify}
        disabled={verifying}
        className="cta-vermilion w-full py-2.5 rounded-xl font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
      >
        {verifying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
        Verify Providers
      </button>
    </div>
  );

  const renderGuardrails = () => {
    const activeProfile = profile ?? runData?.state?.startup_profile;
    const activeParams = runParams ?? runData?.state?.parameters ?? DEFAULT_PARAMETERS;
    const compsValue =
      competitorsText ??
      (Array.isArray(activeProfile?.competitors)
        ? activeProfile.competitors.join(", ")
        : activeProfile?.competitors || "");
    const kwValue =
      keywordsText ??
      (Array.isArray(activeProfile?.niche_keywords)
        ? activeProfile.niche_keywords.join(", ")
        : activeProfile?.niche_keywords || "");
    const capsValue = capsText ?? (activeProfile?.verified_capabilities || []).join("\n");

    if (!activeProfile) {
      return (
        <div className="p-4 rounded-xl bg-[#F8F5EE] border border-[#E5DDD0] text-xs text-[#455956]">
          Truth-Base profile is not initialized yet. Load a preset or run URL extraction first.
        </div>
      );
    }

    return (
      <div className="space-y-4 text-xs">
        <div className="p-3 rounded-xl bg-[#F8F5EE] border border-[#E5DDD0] text-[11.5px] text-[#455956] leading-relaxed">
          <strong className="text-[#0C2422]">Anti-Hallucination Truth-Base &amp; Unit Economics:</strong> Strategist &amp; Critic enforce these exact capabilities, LTV ceilings, and recency rules deterministically.
        </div>

        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] uppercase text-[#455956] font-bold mb-1">Startup Name</label>
              <input
                value={activeProfile.name}
                disabled={!setProfile}
                onChange={(e) => setProfile?.({ ...activeProfile, name: e.target.value })}
                className="input-editorial w-full px-3 py-2 rounded-lg text-xs outline-none disabled:opacity-70"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase text-[#455956] font-bold mb-1">Startup URL</label>
              <input
                value={activeProfile.url}
                disabled={!setProfile}
                onChange={(e) => setProfile?.({ ...activeProfile, url: e.target.value })}
                className="input-editorial w-full px-3 py-2 rounded-lg text-xs font-mono outline-none disabled:opacity-70"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] uppercase text-[#455956] font-bold mb-1">
              One-Liner Value Proposition
            </label>
            <textarea
              rows={2}
              value={activeProfile.one_liner}
              disabled={!setProfile}
              onChange={(e) => setProfile?.({ ...activeProfile, one_liner: e.target.value })}
              className="input-editorial w-full px-3 py-2 rounded-lg text-xs outline-none disabled:opacity-70"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase text-[#455956] font-bold mb-1">Target ICP</label>
            <input
              value={activeProfile.target_icp}
              disabled={!setProfile}
              onChange={(e) => setProfile?.({ ...activeProfile, target_icp: e.target.value })}
              className="input-editorial w-full px-3 py-2 rounded-lg text-xs outline-none disabled:opacity-70"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[10px] uppercase text-[#455956] font-bold mb-1">LTV (€)</label>
              <input
                type="number"
                value={activeProfile.ltv_eur}
                disabled={!setProfile}
                onChange={(e) => setProfile?.({ ...activeProfile, ltv_eur: Number(e.target.value) })}
                className="input-editorial w-full px-2.5 py-2 rounded-lg text-xs font-mono outline-none disabled:opacity-70"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase text-[#455956] font-bold mb-1">Margin (%)</label>
              <input
                type="number"
                value={activeProfile.gross_margin_pct}
                disabled={!setProfile}
                onChange={(e) => setProfile?.({ ...activeProfile, gross_margin_pct: Number(e.target.value) })}
                className="input-editorial w-full px-2.5 py-2 rounded-lg text-xs font-mono outline-none disabled:opacity-70"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase text-[#455956] font-bold mb-1">Weekly Hrs</label>
              <input
                type="number"
                step="0.5"
                value={activeProfile.weekly_hours}
                disabled={!setProfile}
                onChange={(e) => setProfile?.({ ...activeProfile, weekly_hours: Number(e.target.value) })}
                className="input-editorial w-full px-2.5 py-2 rounded-lg text-xs font-mono outline-none disabled:opacity-70"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] uppercase text-[#455956] font-bold mb-1">
              Tracked Competitors (comma-separated)
            </label>
            <input
              value={compsValue}
              disabled={!setCompetitorsText}
              onChange={(e) => setCompetitorsText?.(e.target.value)}
              className="input-editorial w-full px-3 py-2 rounded-lg text-xs outline-none disabled:opacity-70"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase text-[#455956] font-bold mb-1">Niche Keywords</label>
            <input
              value={kwValue}
              disabled={!setKeywordsText}
              onChange={(e) => setKeywordsText?.(e.target.value)}
              className="input-editorial w-full px-3 py-2 rounded-lg text-xs outline-none disabled:opacity-70"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase text-[#455956] font-bold mb-1">
              Verified Capabilities ONLY (1 per line)
            </label>
            <textarea
              rows={3}
              value={capsValue}
              disabled={!setCapsText}
              onChange={(e) => setCapsText?.(e.target.value)}
              className="input-editorial w-full px-3 py-2 rounded-lg text-xs outline-none disabled:opacity-70"
            />
          </div>
        </div>

        {/* Guardrail Parameters */}
        <div className="pt-3 border-t border-[#E5DDD0] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] uppercase tracking-wider text-[#455956] font-bold">
              Guardrail &amp; Model Constants
            </span>
            {setRunParams && (
              <button
                onClick={() => setRunParams({ ...DEFAULT_PARAMETERS })}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#455956] hover:text-[#0C2422] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Reset defaults
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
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
                <label className="block text-[10px] uppercase text-[#112220] font-bold">{label}</label>
                <input
                  type="number"
                  step={step}
                  disabled={!setRunParams}
                  value={Number(activeParams[key] ?? 0)}
                  onChange={(e) => setRunParams?.({ ...activeParams, [key]: Number(e.target.value) })}
                  className="w-full mt-1 px-2 py-1 rounded bg-white border border-[#D7CEBF] text-xs text-[#112220] font-mono outline-none focus:border-[#D9482B] disabled:opacity-70"
                />
                {paramDocs[key] && (
                  <div className="text-[10px] text-[#6B7C78] mt-1 leading-snug">
                    Default: {paramDocs[key].default} {paramDocs[key].unit}. {paramDocs[key].description}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const renderTrace = () => {
    const proposals = runData?.state?.proposals || {};
    const strategistMeta = runData?.state?.strategist_meta || {};
    const marginLimits = runData?.state?.margin_limits;
    const decisions = runData?.state?.human_decisions || [];
    const strippedCount = runData?.state?.stripped_quotes_count ?? 0;

    const candById = Object.fromEntries(activeCandidates.map((c) => [c.id, c]));

    const rawJsonPayload = (() => {
      switch (normNodeId) {
        case "scout":
          return activeCandidates.map((c) => ({
            id: c.id,
            name: c.name,
            type: c.channel_type,
            http_status: c.http_status,
            fetch_status: c.fetch_status,
            feed_url: c.feed_url,
            posts_per_month: c.posts_per_month,
          }));
        case "filter":
          return activeCandidates.map((c) => ({
            id: c.id,
            name: c.name,
            status: c.status,
            days_inactive: c.days_inactive,
            kill_reason: c.kill_reason,
            signal_breakdown: c.signal_breakdown,
          }));
        case "analyst":
          return {
            stripped_quotes_count: strippedCount,
            candidates: activeCandidates.map((c) => ({
              name: c.name,
              competitor_overlap: c.competitor_overlap,
              claims: c.claims || c.evidence_items,
            })),
          };
        case "strategist":
          return { strategist_meta: strategistMeta, proposals };
        case "critic":
          return { debates: activeDebates, critiques: runData?.state?.critiques };
        case "checkpoint":
          return { status, margin_limits: marginLimits, human_decisions: decisions };
        case "finalize":
          return { status, run_meta: runData?.run_meta, usage: activeUsage, human_decisions: decisions };
        default:
          return runData;
      }
    })();

    const renderStageAudit = () => {
      if (normNodeId === "scout") {
        const liveCount = activeCandidates.filter((c) => c.fetch_status === "live_ok").length;
        const cachedCount = activeCandidates.filter((c) => c.fetch_status === "cached_live").length;
        const failedCount = activeCandidates.filter((c) => c.status === "killed_unreachable").length;

        return (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-[#0C2422] font-bold text-xs">
              <Radar className="w-4 h-4 text-[#D9482B]" />
              <span>Stage 01 · Live Discovery &amp; HTTP Fetch Ledger</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2 rounded-xl bg-[#EEF8F2] border border-[#B8DFC9]">
                <div className="font-mono text-base font-bold text-[#0D4A31]">{liveCount}</div>
                <div className="text-[10px] text-[#157A52] font-semibold">Live HTTP</div>
              </div>
              <div className="p-2 rounded-xl bg-[#FCF6E8] border border-[#EAD29C]">
                <div className="font-mono text-base font-bold text-[#78490A]">{cachedCount}</div>
                <div className="text-[10px] text-[#C47D18] font-semibold">Cached Live</div>
              </div>
              <div className="p-2 rounded-xl bg-[#FDF1F3] border border-[#F5C2CC]">
                <div className="font-mono text-base font-bold text-[#881337]">{failedCount}</div>
                <div className="text-[10px] text-[#B91C3C] font-semibold">Unreachable</div>
              </div>
            </div>
            <div className="space-y-1.5">
              {activeCandidates.length === 0 ? (
                <div className="p-3 rounded-xl bg-[#F8F5EE] border border-[#E5DDD0] text-[#6B7C78]">
                  No channels crawled yet. Launch a scan to view HTTP discovery results.
                </div>
              ) : (
                activeCandidates.map((c) => (
                  <div key={c.id} className="p-2.5 rounded-xl bg-[#F8F5EE] border border-[#E5DDD0] space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0C2422] truncate">{c.name}</span>
                      <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-[#D7CEBF]">
                        HTTP {c.http_status || 0} · {c.fetch_status}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10.5px] text-[#6B7C78] font-mono">
                      <span>{c.channel_type}</span>
                      <span>{c.posts_per_month.toFixed(1)} posts/mo</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      }

      if (normNodeId === "filter") {
        const passed = activeCandidates.filter((c) => !c.status.startsWith("killed"));
        const killed = activeCandidates.filter((c) => c.status.startsWith("killed"));
        return (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-[#0C2422] font-bold text-xs">
              <ShieldCheck className="w-4 h-4 text-[#157A52]" />
              <span>Stage 02 · Deterministic Recency &amp; Reachability Firewall</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-xl bg-[#EEF8F2] border border-[#B8DFC9]">
                <div className="font-mono text-lg font-bold text-[#0D4A31]">{passed.length}</div>
                <div className="text-[10.5px] text-[#157A52] font-semibold">Passed Firewall (0 tokens)</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FDF1F3] border border-[#F5C2CC]">
                <div className="font-mono text-lg font-bold text-[#881337]">{killed.length}</div>
                <div className="text-[10.5px] text-[#B91C3C] font-semibold">Eliminated Deterministically</div>
              </div>
            </div>
            <div className="space-y-1.5">
              {activeCandidates.map((c) => {
                const isKilled = c.status.startsWith("killed");
                return (
                  <div
                    key={c.id}
                    className={`p-2.5 rounded-xl border space-y-1 ${
                      isKilled ? "bg-[#FDF1F3] border-[#F5C2CC]" : "bg-[#EEF8F2] border-[#B8DFC9]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0C2422] truncate">{c.name}</span>
                      <span className="font-mono text-[10px] font-bold uppercase">{c.status}</span>
                    </div>
                    <div className="text-[10.5px] text-[#455956]">
                      {isKilled
                        ? c.kill_reason || "Eliminated by deterministic filter"
                        : `Active (${c.days_inactive ?? "recent"}d since last post · ${c.posts_per_month.toFixed(1)}/mo)`}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      }

      if (normNodeId === "analyst") {
        const allClaims = activeCandidates.flatMap((c) =>
          (c.claims || []).map((cl) => ({ partner: c.name, ...cl }))
        );
        const verifiedClaims = allClaims.filter((c) => c.verified);

        return (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-[#0C2422] font-bold text-xs">
              <Microscope className="w-4 h-4 text-[#24528A]" />
              <span>Stage 03 · Verbatim Claim &amp; Grounding Audit</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-xl bg-[#EEF8F2] border border-[#B8DFC9]">
                <div className="font-mono text-lg font-bold text-[#0D4A31]">{verifiedClaims.length}</div>
                <div className="text-[10.5px] text-[#157A52] font-semibold">Verified Verbatim Claims</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FDF1F3] border border-[#F5C2CC]">
                <div className="font-mono text-lg font-bold text-[#881337]">{strippedCount}</div>
                <div className="text-[10.5px] text-[#B91C3C] font-semibold">Unverified Quotes Stripped</div>
              </div>
            </div>
            <div className="space-y-2">
              {verifiedClaims.slice(0, 6).map((cl, i) => (
                <div key={i} className="p-2.5 rounded-xl bg-[#F8F5EE] border border-[#E5DDD0] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0C2422] truncate">{cl.partner}</span>
                    {cl.competitor_mentioned && (
                      <span className="px-1.5 py-0.5 rounded bg-[#FCF6E8] border border-[#EAD29C] text-[#78490A] font-mono text-[9.5px] font-bold">
                        {cl.competitor_mentioned}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] italic text-[#112220] leading-snug">“{cl.quote}”</p>
                  <div className="text-[10px] font-mono text-[#6B7C78]">
                    Pub: {cl.published_at || "n/a"} · Fetched: {cl.fetched_at ? cl.fetched_at.slice(0, 19) : "n/a"}
                  </div>
                </div>
              ))}
              {verifiedClaims.length === 0 && (
                <div className="p-3 rounded-xl bg-[#F8F5EE] border border-[#E5DDD0] text-[#6B7C78]">
                  No verified claim records available yet.
                </div>
              )}
            </div>
          </div>
        );
      }

      if (normNodeId === "strategist") {
        const propEntries = Object.entries(proposals);
        return (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-[#0C2422] font-bold text-xs">
              <PenTool className="w-4 h-4 text-[#C47D18]" />
              <span>Stage 04 · Offer &amp; Pitch Kit Synthesis ({propEntries.length})</span>
            </div>
            {propEntries.length === 0 ? (
              <div className="p-3 rounded-xl bg-[#F8F5EE] border border-[#E5DDD0] text-[#6B7C78]">
                No proposals synthesized yet.
              </div>
            ) : (
              <div className="space-y-2">
                {propEntries.map(([pid, prop]) => {
                  const meta = strategistMeta[pid];
                  const wordCount = prop.pitch_body.trim().split(/\s+/).filter(Boolean).length;
                  return (
                    <div key={pid} className="p-3 rounded-xl bg-[#F8F5EE] border border-[#E5DDD0] space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#0C2422] truncate">
                          {candById[pid]?.name || pid}
                        </span>
                        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-[#D7CEBF]">
                          {prop.deal_format}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-[#112220]">{prop.pitch_subject}</div>
                      <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono text-[#455956]">
                        <span>
                          CPA €{prop.proposed_cpa_eur} · Rev {prop.proposed_rev_share_pct}%
                        </span>
                        <span>{wordCount} words</span>
                      </div>
                      {meta && (
                        <div className="text-[10px] font-mono text-[#157A52]">
                          Model: {meta.provider} · {meta.model_label}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      }

      if (normNodeId === "critic") {
        return (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-[#0C2422] font-bold text-xs">
              <Flame className="w-4 h-4 text-[#D9482B]" />
              <span>Stage 05 · Adversarial Critic &amp; Revision Audit ({activeDebates.length})</span>
            </div>
            {activeDebates.length === 0 ? (
              <div className="p-3 rounded-xl bg-[#F8F5EE] border border-[#E5DDD0] text-[#6B7C78]">
                No Critic debate passes recorded yet.
              </div>
            ) : (
              <div className="space-y-2">
                {activeDebates.map((item, idx) => (
                  <div
                    key={`${item.partner_id}-${item.iteration}-${idx}`}
                    className={`p-3 rounded-xl border space-y-1.5 ${
                      item.passed ? "bg-[#EEF8F2] border-[#B8DFC9]" : "bg-[#FCF6E8] border-[#EAD29C]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0C2422] truncate">
                        {candById[item.partner_id]?.name || item.partner_id}
                      </span>
                      <span
                        className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          item.passed ? "bg-[#157A52] text-white" : "bg-[#C47D18] text-white"
                        }`}
                      >
                        Iter {item.iteration} · {item.passed ? "PASSED" : "REVISION"}
                      </span>
                    </div>
                    {item.deterministic_violations.length > 0 && (
                      <div className="text-[10.5px] text-[#881337] flex items-start gap-1">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#B91C3C]" />
                        <span>{item.deterministic_violations.join("; ")}</span>
                      </div>
                    )}
                    {item.critic_issues.length > 0 && (
                      <div className="text-[10.5px] text-[#78490A] flex items-start gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#C47D18]" />
                        <span>{item.critic_issues.join("; ")}</span>
                      </div>
                    )}
                    {item.revision_instructions && (
                      <div className="text-[10.5px] text-[#455956] italic">{item.revision_instructions}</div>
                    )}
                    <div className="text-[10px] font-mono text-[#6B7C78]">
                      Strategist: {item.strategist_model} · Critic: {item.critic_model}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }

      if (normNodeId === "checkpoint") {
        return (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-[#0C2422] font-bold text-xs">
              <UserCheck className="w-4 h-4 text-[#C47D18]" />
              <span>Stage 06 · Durable Human Checkpoint Audit</span>
            </div>
            <div className="p-3 rounded-xl bg-[#F8F5EE] border border-[#E5DDD0] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[#455956] font-semibold">Checkpoint State</span>
                <span className="font-mono text-[10.5px] font-bold px-2 py-0.5 rounded bg-white border border-[#D7CEBF] uppercase">
                  {status}
                </span>
              </div>
              {marginLimits && (
                <div className="flex items-center justify-between text-[11px] font-mono text-[#78490A]">
                  <span>Guardrail Ceiling:</span>
                  <span>
                    CPA ≤ €{marginLimits.max_safe_cpa_eur} · Rev ≤ {marginLimits.max_safe_rev_share_pct}%
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-[11px] text-[#455956]">
                <span>Proposals awaiting / reviewed:</span>
                <span className="font-mono font-bold text-[#0C2422]">{Object.keys(proposals).length}</span>
              </div>
            </div>
            {decisions.length > 0 ? (
              <div className="space-y-1.5">
                {decisions.map((d) => (
                  <div key={d.partner_id} className="p-2.5 rounded-xl bg-[#F8F5EE] border border-[#E5DDD0] space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0C2422] truncate">
                        {candById[d.partner_id]?.name || d.partner_id}
                      </span>
                      <span
                        className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                          d.decision === "approve"
                            ? "bg-[#EEF8F2] text-[#0D4A31]"
                            : d.decision === "override_approve"
                            ? "bg-[#FCF6E8] text-[#78490A]"
                            : "bg-[#FDF1F3] text-[#881337]"
                        }`}
                      >
                        {d.decision}
                      </span>
                    </div>
                    <div className="text-[10.5px] text-[#455956]">{d.rationale}</div>
                    <div className="text-[10px] font-mono text-[#6B7C78]">
                      {d.allocated_minutes}m · Pred: {d.predicted_outcome} ({d.predicted_signups} signups)
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-[#FCF6E8] border border-[#EAD29C] text-[#78490A] text-[11px]">
                Graph execution is paused at `interrupt()`. Submit verdicts in Decision Gate to advance to Stage 07 Finalize.
              </div>
            )}
          </div>
        );
      }

      // finalize
      const approved = decisions.filter((d) => d.decision !== "reject").length;
      const rejected = decisions.filter((d) => d.decision === "reject").length;
      return (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-[#0C2422] font-bold text-xs">
            <PackageCheck className="w-4 h-4 text-[#157A52]" />
            <span>Stage 07 · Finalize Pack &amp; Telemetry Summary</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="p-2.5 rounded-xl bg-[#EEF8F2] border border-[#B8DFC9]">
              <div className="font-mono text-lg font-bold text-[#0D4A31]">{approved}</div>
              <div className="text-[10.5px] text-[#157A52] font-semibold">Approved Outreach Kits</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#F8F5EE] border border-[#E5DDD0]">
              <div className="font-mono text-lg font-bold text-[#455956]">{rejected}</div>
              <div className="text-[10.5px] text-[#6B7C78] font-semibold">Human Vetoes</div>
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#F8F5EE] border border-[#E5DDD0] space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-[#455956] flex items-center gap-1">
                <Coins className="w-3.5 h-3.5 text-[#157A52]" /> Estimated AI Cost
              </span>
              <span className="font-mono font-bold text-[#0D4A31]">
                ${(activeUsage?.estimated_cost_usd || 0).toFixed(2)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#455956]">Tokens / Cache Hits</span>
              <span className="font-mono font-semibold text-[#0C2422]">
                {(activeUsage?.total_tokens || 0).toLocaleString()} ({activeUsage?.cache_hits || 0}/{activeUsage?.total_calls || 0})
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#455956]">Execution Runtime</span>
              <span className="font-mono font-semibold text-[#0C2422]">
                {runData?.run_meta?.agent_duration_secs
                  ? `${runData.run_meta.agent_duration_secs.toFixed(1)}s vs ${runData.run_meta.manual_baseline_mins ?? 390}m manual`
                  : "Pending finalization"}
              </span>
            </div>
          </div>
        </div>
      );
    };

    return (
      <div className="space-y-4 text-xs">
        {renderStageAudit()}

        <details className="group rounded-xl border border-[#E5DDD0] bg-[#F8F5EE]">
          <summary className="px-3 py-2 cursor-pointer flex items-center justify-between text-[11px] font-semibold text-[#455956] hover:text-[#0C2422] select-none">
            <span className="inline-flex items-center gap-1.5">
              <FileCode2 className="w-3.5 h-3.5 text-[#6B7C78]" />
              Raw Stage JSON Payload
            </span>
            <ChevronRight className="w-3.5 h-3.5 transition-transform group-open:rotate-90" />
          </summary>
          <pre className="p-3 border-t border-[#E5DDD0] text-[10.5px] font-mono text-[#112220] whitespace-pre-wrap break-words max-h-80 overflow-y-auto bg-white rounded-b-xl">
            {JSON.stringify(rawJsonPayload, null, 2)}
          </pre>
        </details>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0C2422]/45 backdrop-blur-xs flex justify-end"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={drawer.title}
    >
      <div
        className="drawer-slide-in w-full max-w-md h-full bg-white border-l border-[#DFD6C7] p-6 overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5 pb-3 border-b border-[#E5DDD0] gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {drawer.kind === "settings" ? (
              <KeyRound className="w-4 h-4 text-[#D9482B] shrink-0" />
            ) : drawer.kind === "guardrails" ? (
              <SlidersHorizontal className="w-4 h-4 text-[#D9482B] shrink-0" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-[#157A52] shrink-0" />
            )}
            <h2 className="font-display text-lg font-bold text-[#0C2422] truncate">{drawer.title}</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#F8F5EE] text-[#455956] cursor-pointer shrink-0"
            aria-label="Close drawer"
            title="Close (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {drawer.kind === "settings"
          ? renderSettings()
          : drawer.kind === "guardrails"
          ? renderGuardrails()
          : renderTrace()}
      </div>
    </div>
  );
};
