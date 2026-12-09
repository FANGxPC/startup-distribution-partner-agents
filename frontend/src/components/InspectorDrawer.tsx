import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  FileCode2,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Loader2 } from "lucide-react";
import { LangGraphFlow } from "./LangGraphFlow";
import { AnimatedNumber } from "./motion/AnimatedNumber";
import { SpotlightCard } from "./motion/SpotlightCard";
import {
  DEFAULT_PARAMETERS,
  type CritiqueHistoryItem,
  type DemoTab,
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
  onVerifyProviders: (
    creds: ProviderCredentials
  ) => Promise<{ available_providers?: string[]; ollama_models?: string[] }>;
  activeDebates: CritiqueHistoryItem[];
  activeCandidates: PartnerCandidate[];
  status: string;
  stage: string;
  runId: string;
  threadId: string;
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
  presets: Record<string, StartupProfile>;
  activePreset: string;
  onApplyPreset: (key: string, p: StartupProfile) => void;
  pastRuns: Array<Record<string, unknown>>;
  selectedRunThread: string;
  setSelectedRunThread: (t: string) => void;
  onLoadThread: () => void;
  testers: Array<Record<string, unknown>>;
  setTesters: (v: Array<Record<string, unknown>>) => void;
  overrideLogs: Array<Record<string, unknown>>;
  disclosureMd: string;
  copiedId: string;
  onCopy: (id: string, text: string) => void;
}

const WATERFALL_TIERS = [
  { step: 1, id: "groq", name: "Groq", detail: "Llama-3.3-70B free tier" },
  { step: 2, id: "gemini", name: "Gemini", detail: "Google AI Studio free tier" },
  { step: 3, id: "openrouter", name: "OpenRouter", detail: ":free routes" },
  { step: 4, id: "huggingface", name: "HuggingFace", detail: "Free Inference API" },
  { step: 5, id: "ollama", name: "Local Ollama", detail: "Local weights" },
  { step: 6, id: "zero_key", name: "Zero-Key NLP", detail: "Deterministic fallback" },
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
  stage,
  runId,
  threadId,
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
  presets,
  activePreset,
  onApplyPreset,
  pastRuns,
  selectedRunThread,
  setSelectedRunThread,
  onLoadThread,
  testers,
  setTesters,
  overrideLogs,
  disclosureMd,
  copiedId,
  onCopy,
}) => {
  const initialTab: DemoTab =
    drawer.kind === "settings"
      ? "keys"
      : drawer.kind === "trace"
      ? "trace"
      : drawer.demoTab || "presets";

  const [activeTab, setActiveTab] = useState<DemoTab>(initialTab);
  const [selectedNode, setSelectedNode] = useState<string>(
    drawer.nodeId === "human_checkpoint" ? "checkpoint" : drawer.nodeId || "scout"
  );
  const [verifying, setVerifying] = useState(false);
  const [verifiedMsg, setVerifiedMsg] = useState("");
  const [verifyError, setVerifyError] = useState("");
  const [showRawDisclosure, setShowRawDisclosure] = useState(false);

  const [tLabel, setTLabel] = useState("");
  const [tStartup, setTStartup] = useState("");
  const [tManual, setTManual] = useState(360);
  const [tAgent, setTAgent] = useState(10);
  const [tFeedback, setTFeedback] = useState("");
  const [testerSaved, setTesterSaved] = useState(false);

  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setActiveTab(
      drawer.kind === "settings"
        ? "keys"
        : drawer.kind === "trace"
        ? "trace"
        : drawer.demoTab || "presets"
    );
    if (drawer.nodeId) {
      setSelectedNode(drawer.nodeId === "human_checkpoint" ? "checkpoint" : drawer.nodeId);
    }
  }, [drawer]);

  // Escape key & dialog focus trap
  useEffect(() => {
    const prevFocused = document.activeElement as HTMLElement | null;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key === "Tab" && panelRef.current) {
        const focusables = panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      prevFocused?.focus?.();
    };
  }, [onClose]);

  const handleVerify = async () => {
    setVerifying(true);
    setVerifiedMsg("");
    setVerifyError("");
    try {
      const res = await onVerifyProviders(creds);
      const list = res.available_providers || [];
      setVerifiedMsg(
        list.length > 0
          ? `Active: ${list.join(", ")}${res.ollama_models?.length ? ` (${res.ollama_models.join(", ")})` : ""}`
          : "No remote keys detected. Zero-Key Extractive NLP ($0.00) is active."
      );
    } catch (e) {
      setVerifyError(`Provider check failed: ${(e as Error).message}. Keys stay saved locally — try again.`);
    } finally {
      setVerifying(false);
    }
  };

  const manualBaselineMins = Number(
    runData?.run_meta?.manual_baseline_mins ||
      runData?.state?.parameters?.manual_baseline_mins ||
      390
  );
  const agentDurationSecs = Number(runData?.run_meta?.agent_duration_secs ?? 0);
  const runSpeedup =
    agentDurationSecs > 0 && manualBaselineMins > 0
      ? (manualBaselineMins * 60) / agentDurationSecs
      : null;

  const modelEntries = useMemo(() => {
    if (!activeUsage?.by_model) return [];
    return Object.entries(activeUsage.by_model);
  }, [activeUsage]);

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
        <div className="p-4 rounded-xl bg-slate-700/[0.06] border border-slate-700/[0.15] text-xs text-[#56726B]">
          Startup profile not initialized. Fetch a URL or load a preset from Judge mode.
        </div>
      );
    }

    return (
      <div className="space-y-4 text-xs">
        <p className="text-[#56726B] leading-relaxed">
          Define verified startup capabilities, tracked competitors, and hard unit-economics guardrails enforced across all AI drafts.
        </p>

        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="gr-name" className="block text-[11px] font-medium text-[#4E6B66] mb-1">
                Startup Name
              </label>
              <input
                id="gr-name"
                value={activeProfile.name}
                disabled={!setProfile}
                onChange={(e) => setProfile?.({ ...activeProfile, name: e.target.value })}
                className="input-clean w-full px-3 py-1.5 text-xs outline-none disabled:opacity-65"
              />
            </div>
            <div>
              <label htmlFor="gr-url" className="block text-[11px] font-medium text-[#4E6B66] mb-1">
                Startup URL
              </label>
              <input
                id="gr-url"
                value={activeProfile.url}
                disabled={!setProfile}
                onChange={(e) => setProfile?.({ ...activeProfile, url: e.target.value })}
                className="input-clean w-full px-3 py-1.5 text-xs font-mono outline-none disabled:opacity-65"
              />
            </div>
          </div>

          <div>
            <label htmlFor="gr-oneliner" className="block text-[11px] font-medium text-[#4E6B66] mb-1">
              One-Liner Value Proposition
            </label>
            <textarea
              id="gr-oneliner"
              rows={2}
              value={activeProfile.one_liner}
              disabled={!setProfile}
              onChange={(e) => setProfile?.({ ...activeProfile, one_liner: e.target.value })}
              className="input-clean w-full px-3 py-1.5 text-xs outline-none disabled:opacity-65"
            />
          </div>

          <div>
            <label htmlFor="gr-icp" className="block text-[11px] font-medium text-[#4E6B66] mb-1">
              Target ICP
            </label>
            <input
              id="gr-icp"
              value={activeProfile.target_icp}
              disabled={!setProfile}
              onChange={(e) => setProfile?.({ ...activeProfile, target_icp: e.target.value })}
              className="input-clean w-full px-3 py-1.5 text-xs outline-none disabled:opacity-65"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="gr-ltv" className="block text-[11px] font-medium text-[#4E6B66] mb-1">
                LTV (€)
              </label>
              <input
                id="gr-ltv"
                type="number"
                value={activeProfile.ltv_eur}
                disabled={!setProfile}
                onChange={(e) => setProfile?.({ ...activeProfile, ltv_eur: Number(e.target.value) })}
                className="input-clean w-full px-2.5 py-1.5 text-xs font-mono outline-none disabled:opacity-65"
              />
            </div>
            <div>
              <label htmlFor="gr-margin" className="block text-[11px] font-medium text-[#4E6B66] mb-1">
                Margin (%)
              </label>
              <input
                id="gr-margin"
                type="number"
                value={activeProfile.gross_margin_pct}
                disabled={!setProfile}
                onChange={(e) =>
                  setProfile?.({ ...activeProfile, gross_margin_pct: Number(e.target.value) })
                }
                className="input-clean w-full px-2.5 py-1.5 text-xs font-mono outline-none disabled:opacity-65"
              />
            </div>
            <div>
              <label htmlFor="gr-hours" className="block text-[11px] font-medium text-[#4E6B66] mb-1">
                Weekly Hrs
              </label>
              <input
                id="gr-hours"
                type="number"
                step="0.5"
                value={activeProfile.weekly_hours}
                disabled={!setProfile}
                onChange={(e) => setProfile?.({ ...activeProfile, weekly_hours: Number(e.target.value) })}
                className="input-clean w-full px-2.5 py-1.5 text-xs font-mono outline-none disabled:opacity-65"
              />
            </div>
          </div>

          <div>
            <label htmlFor="gr-comps" className="block text-[11px] font-medium text-[#4E6B66] mb-1">
              Tracked Competitors (comma-separated)
            </label>
            <input
              id="gr-comps"
              value={compsValue}
              disabled={!setCompetitorsText}
              onChange={(e) => setCompetitorsText?.(e.target.value)}
              className="input-clean w-full px-3 py-1.5 text-xs outline-none disabled:opacity-65"
            />
          </div>

          <div>
            <label htmlFor="gr-kw" className="block text-[11px] font-medium text-[#4E6B66] mb-1">
              Niche Keywords
            </label>
            <input
              id="gr-kw"
              value={kwValue}
              disabled={!setKeywordsText}
              onChange={(e) => setKeywordsText?.(e.target.value)}
              className="input-clean w-full px-3 py-1.5 text-xs outline-none disabled:opacity-65"
            />
          </div>

          <div>
            <label htmlFor="gr-caps" className="block text-[11px] font-medium text-[#4E6B66] mb-1">
              Verified Capabilities (Anti-Hallucination Truth-Base)
            </label>
            <textarea
              id="gr-caps"
              rows={3}
              value={capsValue}
              disabled={!setCapsText}
              onChange={(e) => setCapsText?.(e.target.value)}
              className="input-clean w-full px-3 py-1.5 text-xs outline-none disabled:opacity-65"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-700/[0.15] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#102E33]">Guardrail Constants</span>
            {setRunParams && (
              <button
                type="button"
                onClick={() => setRunParams({ ...DEFAULT_PARAMETERS })}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0B6B78] hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Reset defaults
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["inactive_cutoff_days", "Inactive Cutoff (days)", 1],
                ["risk_buffer", "Risk Buffer (0 to 0.8)", 0.05],
                ["max_rev_share_cap_pct", "Rev-Share Cap (%)", 1],
                ["margin_rev_share_fraction", "Margin Rev Fraction", 0.05],
                ["max_pitch_words", "Max Pitch Words", 5],
                ["max_critic_revisions", "Critic Rounds", 1],
                ["counter_base_fee_ratio", "Counter Base Ratio", 0.05],
                ["manual_baseline_mins", "Manual Baseline (mins)", 15],
              ] as const
            ).map(([key, label, step]) => (
              <div key={key} className="p-2.5 rounded-lg bg-slate-700/[0.06] border border-slate-700/[0.15]">
                <label className="block text-[11.5px] font-medium text-[#4E6B66]">{label}</label>
                <input
                  type="number"
                  step={step}
                  disabled={!setRunParams}
                  value={Number(activeParams[key] ?? 0)}
                  onChange={(e) => setRunParams?.({ ...activeParams, [key]: Number(e.target.value) })}
                  className="input-clean w-full mt-1 px-2 py-1 text-xs font-mono outline-none disabled:opacity-65"
                />
                {paramDocs[key] && (
                  <div className="text-[11px] text-[#54706A] mt-1 leading-snug">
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

  const renderPresetsTab = () => {
    const presetEntries = Object.entries(presets);
    return (
      <div className="space-y-5 text-xs">
        <div className="p-3.5 rounded-xl bg-slate-700/[0.06] border border-slate-700/[0.15] text-[#4E6B66] leading-relaxed">
          Load sample startup benchmarks or revisit saved verification threads without leaving your current view.
        </div>

        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#56726B]">
            Sample Startup Presets
          </div>
          {presetEntries.length === 0 ? (
            <div className="p-3 rounded-xl bg-slate-700/[0.06] border border-slate-700/[0.15] text-[#54706A]">
              No sample presets loaded.
            </div>
          ) : (
            <div className="space-y-2">
              {presetEntries.map(([key, p]) => {
                const isActive = activePreset === key;
                return (
                  <SpotlightCard
                    key={key}
                    className={`transition-[border-color,background-color,box-shadow,transform,opacity] ${
                      isActive ? "!border-[#0E7C86]/70 ring-1 ring-[#0E7C86]/40 !bg-[#0E2A2E]" : "hover:!border-slate-700/[0.34]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onApplyPreset(key, p)}
                      className="w-full text-left p-3 flex items-center justify-between gap-2 cursor-pointer outline-none"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#102E33] truncate" title={p.name}>
                          {p.name}
                        </div>
                        <div className="text-[11px] font-mono text-[#56726B] truncate" title={p.url}>
                          {p.url}
                        </div>
                      </div>
                      <span className="font-mono text-[11.5px] text-[#0E7A52] shrink-0 tnum">
                        €{p.ltv_eur} LTV
                      </span>
                    </button>
                  </SpotlightCard>
                );
              })}
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-slate-700/[0.15] space-y-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#56726B]">
            Saved Verification Threads ({pastRuns.length})
          </div>
          <div className="flex gap-2">
            <select
              aria-label="Select run thread"
              value={selectedRunThread}
              onChange={(e) => setSelectedRunThread(e.target.value)}
              className="input-clean flex-1 min-w-0 px-2.5 py-2 text-xs font-mono outline-none"
            >
              <option value="">Select run thread...</option>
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
              className="btn-primary px-3.5 py-2 text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              Load
            </button>
          </div>
          {runId && (
            <div className="text-[11px] font-mono text-[#54706A]">
              Active thread: <span className="text-[#27444A]">{runId}</span> ({status})
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderTraceTab = () => {
    const proposals = runData?.state?.proposals || {};
    const decisions = runData?.state?.human_decisions || [];
    const strippedCount = runData?.state?.stripped_quotes_count ?? 0;

    const rawJsonPayload = (() => {
      switch (selectedNode) {
        case "scout":
          return activeCandidates.map((c) => ({
            id: c.id,
            name: c.name,
            type: c.channel_type,
            http_status: c.http_status,
            fetch_status: c.fetch_status,
          }));
        case "filter":
          return activeCandidates.map((c) => ({
            id: c.id,
            name: c.name,
            status: c.status,
            days_inactive: c.days_inactive,
            kill_reason: c.kill_reason,
          }));
        case "analyst":
          return { stripped_quotes_count: strippedCount, candidates: activeCandidates.length };
        case "strategist":
          return { proposal_count: Object.keys(proposals).length, proposals };
        case "critic":
          return { debates: activeDebates };
        case "checkpoint":
          return { status, human_decisions: decisions };
        case "finalize":
          return { status, run_meta: runData?.run_meta, usage: activeUsage };
        default:
          return runData;
      }
    })();

    return (
      <div className="space-y-4 text-xs">
        <LangGraphFlow
          stage={stage}
          status={status}
          revisionCount={runData?.state?.revision_count || 0}
          selectedNodeId={selectedNode}
          onSelectNode={(nid) => setSelectedNode(nid)}
          candidatesCount={activeCandidates.length}
          flaggedCount={activeCandidates.filter((c) => c.status === "killed_critic").length}
        />

        <SpotlightCard className="p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[#0B6B78] uppercase text-[11px] font-mono">
              Stage: {selectedNode}
            </span>
            <span className="font-mono text-[11.5px] text-[#56726B]">
              {activeCandidates.length} candidates · {activeDebates.length} debates
            </span>
          </div>

          {selectedNode === "critic" && activeDebates.length > 0 && (
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {activeDebates.map((item, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-lg bg-[#E7F0EE] border border-slate-700/[0.15] text-[11px] space-y-0.5"
                >
                  <div className="flex justify-between gap-2 font-mono font-semibold">
                    <span className="min-w-0 truncate text-[#102E33]" title={item.partner_id}>
                      {item.partner_id}
                    </span>
                    <span className={`shrink-0 ${item.passed ? "text-[#0E7A52]" : "text-[#0B6B78]"}`}>
                      Iter {item.iteration} · {item.passed ? "PASS" : "REVISE"}
                    </span>
                  </div>
                  {item.critic_issues.length > 0 && (
                    <div className="text-[#12808C]">{item.critic_issues.join("; ")}</div>
                  )}
                </div>
              ))}
            </div>
          )}

          {selectedNode === "filter" && activeCandidates.length > 0 && (
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {activeCandidates.map((c) => (
                <div key={c.id} className="flex justify-between gap-2 text-[11px] font-mono">
                  <span className="min-w-0 truncate text-[#27444A]" title={c.name}>
                    {c.name}
                  </span>
                  <span className={`shrink-0 ${c.status.startsWith("killed") ? "text-[#C22E1E]" : "text-[#0E7A52]"}`}>
                    {c.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </SpotlightCard>

        <details className="group rounded-xl border border-slate-700/[0.19] bg-slate-700/[0.06] overflow-hidden">
          <summary className="px-3.5 py-2.5 cursor-pointer flex items-center justify-between text-[11px] font-medium text-[#4E6B66] hover:text-[#102E33]">
            <span className="inline-flex items-center gap-1.5">
              <FileCode2 className="w-3.5 h-3.5 text-[#0E7C86]" /> Raw Stage JSON
            </span>
            <ChevronRight className="w-3.5 h-3.5 group-open:rotate-90 transition-transform" />
          </summary>
          <pre className="p-3 border-t border-slate-700/[0.15] text-[11.5px] font-mono text-[#27444A] whitespace-pre-wrap break-words max-h-72 overflow-y-auto bg-[#E7F0EE]">
            {JSON.stringify(rawJsonPayload, null, 2)}
          </pre>
        </details>
      </div>
    );
  };

  const renderEvalTab = () => (
    <div className="space-y-5 text-xs">
      {/* Time Compression Benchmark Metric */}
      <SpotlightCard className="p-4 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#56726B]">
            Time Compression Ratio
          </span>
          <span className="font-mono text-[11px] font-bold text-[#0E7A52] tnum">
            ${(activeUsage?.estimated_cost_usd ?? 0).toFixed(2)} AI Spend
          </span>
        </div>
        <div className="flex items-baseline gap-2.5 font-mono tnum">
          <span className="text-2xl font-bold text-[#0B6B78]">
            {runSpeedup ? (
              <AnimatedNumber value={runSpeedup} decimals={1} suffix="x" />
            ) : (
              `${manualBaselineMins}m`
            )}
          </span>
          <span className="text-[11px] text-[#56726B]">
            {agentDurationSecs > 0
              ? `${manualBaselineMins}m manual -> ${agentDurationSecs.toFixed(1)}s automated`
              : `${manualBaselineMins}m manual baseline`}
          </span>
        </div>
      </SpotlightCard>

      {/* Outside-Tester Timing Log */}
      <div className="space-y-2.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#56726B]">
          Outside-Tester Timing Log ({testers.length})
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input
            aria-label="Tester label"
            value={tLabel}
            onChange={(e) => setTLabel(e.target.value)}
            placeholder="Tester #1"
            className="input-clean h-8 px-2.5 text-xs outline-none"
          />
          <input
            aria-label="Startup tested"
            value={tStartup}
            onChange={(e) => setTStartup(e.target.value)}
            placeholder="Startup tested"
            className="input-clean h-8 px-2.5 text-xs outline-none"
          />
          <input
            type="number"
            aria-label="Manual baseline minutes"
            value={tManual}
            onChange={(e) => setTManual(Number(e.target.value))}
            title="Manual baseline mins"
            className="input-clean h-8 px-2.5 text-xs font-mono outline-none"
          />
          <input
            type="number"
            aria-label="ReachBridge minutes"
            value={tAgent}
            onChange={(e) => setTAgent(Number(e.target.value))}
            title="ReachBridge mins"
            className="input-clean h-8 px-2.5 text-xs font-mono outline-none"
          />
        </div>
        <div className="flex gap-2">
          <input
            aria-label="Tester feedback"
            value={tFeedback}
            onChange={(e) => setTFeedback(e.target.value)}
            placeholder="Unassisted tester notes..."
            className="input-clean flex-1 h-8 px-2.5 text-xs outline-none"
          />
          <button
            type="button"
            onClick={async () => {
              const resp = await fetch("/api/testers", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  tester_label: tLabel || "Tester",
                  startup_tested: tStartup || profile?.name || "Demo",
                  manual_mins: tManual,
                  agent_mins: tAgent,
                  completed_unassisted: true,
                  feedback: tFeedback,
                }),
              });
              if (resp.ok) {
                const d = await resp.json();
                setTesters(d.tester_logs || []);
                setTesterSaved(true);
                setTimeout(() => setTesterSaved(false), 1400);
              }
            }}
            className="btn-primary h-8 px-3.5 text-xs font-bold cursor-pointer"
          >
            {testerSaved ? "Logged" : "Log Run"}
          </button>
        </div>

        {testers.length > 0 && (
          <div className="divide-y divide-slate-700/[0.15] border border-slate-700/[0.19] rounded-xl bg-[#E7F0EE]">
            {testers.map((t, idx) => (
              <div key={idx} className="px-3 py-2 flex justify-between gap-2 text-[11px]">
                <span className="font-medium text-[#27444A]">
                  {String(t.tester_label)} ({String(t.startup_tested)})
                </span>
                <span className="font-mono text-[#0E7A52] tnum">
                  {String(t.manual_mins)}m -&gt; {String(t.agent_mins)}m
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Override Ledger & Model Telemetry */}
      <div className="pt-3 border-t border-slate-700/[0.15] space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#56726B]">
          Telemetry &amp; Overrides ({overrideLogs.length})
        </div>
        {modelEntries.length > 0 && (
          <div className="space-y-1.5">
            {modelEntries.map(([m, s]) => (
              <div
                key={m}
                className="px-3 py-2 rounded-lg bg-slate-700/[0.06] border border-slate-700/[0.15] flex justify-between font-mono text-[11.5px] text-[#27444A]"
              >
                <span className="min-w-0 truncate" title={m}>
                  {m}
                </span>
                <span className="text-[#56726B]">
                  {s.calls} calls · {s.prompt_tokens + s.completion_tokens} tok
                </span>
              </div>
            ))}
          </div>
        )}
        {overrideLogs.slice(0, 4).map((ol, i) => (
          <div
            key={i}
            className="p-2.5 rounded-lg bg-[#0E7C86]/10 border border-[#0E7C86]/30 text-[11px] text-[#12808C]"
          >
            <strong>{String(ol.partner_name)}:</strong> {String(ol.ai_verdict)} -&gt;{" "}
            {String(ol.founder_action)}
          </div>
        ))}
      </div>

      {/* AI Disclosure Statement Export */}
      <div className="pt-3 border-t border-slate-700/[0.15] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#56726B]">
            AI Disclosure (.md)
          </span>
          <div className="flex items-center gap-2.5">
            {disclosureMd && (
              <button
                type="button"
                onClick={() => setShowRawDisclosure((v) => !v)}
                className="text-[11px] text-[#4E6B66] hover:text-[#102E33] cursor-pointer"
              >
                {showRawDisclosure ? "Hide" : "Preview"}
              </button>
            )}
            {disclosureMd && (
              <button
                type="button"
                onClick={() => onCopy("disclosure", disclosureMd)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#27444A] cursor-pointer"
              >
                {copiedId === "disclosure" ? <Check className="w-3 h-3 text-[#0E7A52]" /> : <Copy className="w-3 h-3" />}
                {copiedId === "disclosure" ? "Copied" : "Copy"}
              </button>
            )}
            {threadId && (
              <a
                href={`/api/threads/${threadId}/export/disclosure`}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0B6B78] hover:underline"
              >
                <Download className="w-3 h-3" /> Download
              </a>
            )}
          </div>
        </div>
        {showRawDisclosure && disclosureMd && (
          <pre className="p-3 rounded-lg bg-[#E7F0EE] border border-slate-700/[0.19] text-[11.5px] font-mono text-[#27444A] whitespace-pre-wrap break-words max-h-52 overflow-auto">
            {disclosureMd}
          </pre>
        )}
      </div>
    </div>
  );

  const renderKeysTab = () => (
    <div className="space-y-4 text-xs">
      <p className="text-[#56726B] leading-relaxed">
        Configure any free inference provider or run strictly key-free using local Extractive NLP. Keys live in memory only.
      </p>

      <SpotlightCard className="p-3.5 space-y-2">
        <div className="flex items-center justify-between text-[11.5px] font-mono text-[#56726B] uppercase">
          <span>6-Step Zero-Cost Waterfall</span>
          <span className="text-[#0E7A52] font-bold">$0.00 ceiling</span>
        </div>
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
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#F7FBFA] border border-slate-700/[0.11] text-[11px]"
            >
              <span className="truncate font-medium text-[#102E33]">
                0{tier.step} {tier.name}{" "}
                <span className="text-[#54706A] font-normal">· {tier.detail}</span>
              </span>
              <span
                className={`font-mono text-[9.5px] px-1.5 py-0.5 rounded font-semibold ${
                  isPrimary
                    ? "bg-[#12855C] text-[#FFFFFF]"
                    : isActive
                    ? "bg-[#0E7C86]/20 text-[#12808C] border border-[#0E7C86]/40"
                    : "text-[#54706A]"
                }`}
              >
                {isPrimary ? "ACTIVE" : isActive ? "READY" : "OFF"}
              </span>
            </div>
          );
        })}
      </SpotlightCard>

      {(
        [
          ["groq", "Groq API Key (Free Tier)"],
          ["gemini", "Google AI Studio Key (Free Tier)"],
          ["openrouter", "OpenRouter API Key (:free)"],
          ["huggingface", "Hugging Face Inference Token"],
        ] as const
      ).map(([k, label]) => (
        <div key={k}>
          <label htmlFor={`key-${k}`} className="block text-[11px] font-medium text-[#4E6B66] mb-1">
            {label}
          </label>
          <input
            id={`key-${k}`}
            type="password"
            value={creds[k]}
            onChange={(e) => setCreds({ ...creds, [k]: e.target.value })}
            placeholder={`Optional ${k} key`}
            className="input-clean w-full px-3 py-1.5 text-xs outline-none"
          />
        </div>
      ))}

      <div>
        <label htmlFor="key-ollama-url" className="block text-[11px] font-medium text-[#4E6B66] mb-1">
          Local Ollama URL
        </label>
        <input
          id="key-ollama-url"
          value={creds.ollama_url}
          onChange={(e) => setCreds({ ...creds, ollama_url: e.target.value })}
          className="input-clean w-full px-3 py-1.5 text-xs font-mono outline-none"
        />
      </div>

      <div className="space-y-2 pt-1">
        <label className="flex items-center gap-2 text-[#27444A] cursor-pointer">
          <input
            type="checkbox"
            checked={creds.use_local_ollama}
            onChange={(e) => setCreds({ ...creds, use_local_ollama: e.target.checked })}
            className="accent-[#0E7C86]"
          />
          <span>Use local Ollama ({ollamaModels[0] || "auto-detect"})</span>
        </label>
        <label className="flex items-center gap-2 text-[#27444A] cursor-pointer">
          <input
            type="checkbox"
            checked={creds.allow_zero_key_fallback}
            onChange={(e) => setCreds({ ...creds, allow_zero_key_fallback: e.target.checked })}
            className="accent-[#0E7C86]"
          />
          <span>Allow Zero-Key Extractive NLP Fallback</span>
        </label>
      </div>

      {verifiedMsg && (
        <div className="p-2.5 rounded-lg bg-[#1FA36B]/12 border border-[#1FA36B]/35 text-[11px] text-[#0B7A55] flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{verifiedMsg}</span>
        </div>
      )}
      {verifyError && (
        <div role="alert" className="p-2.5 rounded-lg bg-[#D63A2A]/12 border border-[#D63A2A]/35 text-[11px] text-[#C22E1E] flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{verifyError}</span>
        </div>
      )}

      <button
        type="button"
        onClick={handleVerify}
        disabled={verifying}
        className="btn-primary w-full py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
      >
        {verifying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
        Verify Providers
      </button>
    </div>
  );

  const isGuardrailMode = drawer.kind === "guardrails";

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex justify-end"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={drawer.title}
    >
      <motion.div
        ref={panelRef}
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", stiffness: 380, damping: 34 }}
        className="w-full max-w-lg h-full paper-shell border-l border-slate-700/[0.23] flex flex-col shadow-[-24px_0_60px_rgba(0,0,0,0.7)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Top Bar */}
        <div className="px-5 py-3.5 masthead-glow flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {isGuardrailMode ? (
              <SlidersHorizontal className="w-4 h-4 text-[#0E7C86] shrink-0" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-[#0E7C86] shrink-0" />
            )}
            <h2 className="font-display text-[19px] font-bold tracking-tight text-[#102E33] truncate">
              {isGuardrailMode ? "Target & Guardrails" : "Demo, Pipeline Trace & Evaluation"}
            </h2>
          </div>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-700/[0.1] text-[#56726B] hover:text-[#102E33] cursor-pointer transition-colors"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-Tabs for Unified Demo/Eval Drawer */}
        {!isGuardrailMode && (
          <div
            role="tablist"
            aria-label="Drawer sections"
            className="px-5 py-2 border-b border-slate-700/[0.15] bg-slate-700/[0.06] flex items-center gap-1 overflow-x-auto shrink-0"
          >
            {(
              [
                ["presets", "Presets & Runs"],
                ["trace", "Pipeline Trace"],
                ["eval", "Eval & Disclosure"],
                ["keys", "Model Keys"],
              ] as const
            ).map(([id, label]) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(id)}
                  className={`relative px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer shrink-0 transition-colors ${
                    active ? "text-[#FFFFFF] font-semibold" : "text-[#56726B] hover:text-[#102E33]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="drawer-tab-pill"
                      transition={{ type: "spring", stiffness: 450, damping: 35 }}
                      className="absolute inset-0 rounded-md bg-[#102E33]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Drawer Scroll Body */}
        <div className="p-5 overflow-y-auto flex-1">
          {isGuardrailMode
            ? renderGuardrails()
            : activeTab === "presets"
            ? renderPresetsTab()
            : activeTab === "trace"
            ? renderTraceTab()
            : activeTab === "eval"
            ? renderEvalTab()
            : renderKeysTab()}
        </div>
      </motion.div>
    </motion.div>
  );
};
