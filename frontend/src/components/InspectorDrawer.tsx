import React, { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Loader2 } from "lucide-react";
import {
  DEFAULT_PARAMETERS,
  type ToolTab,
  type DrawerState,
  type ProviderCredentials,
  type RunDataPayload,
  type RunParameters,
  type StartupProfile,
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
  status: string;
  runId: string;
  threadId: string;
  runData: RunDataPayload | null;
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
  pastRuns: Array<Record<string, unknown>>;
  selectedRunThread: string;
  setSelectedRunThread: (t: string) => void;
  onLoadThread: () => void;
  disclosureMd: string;
  setupNote?: string;
  copiedId: string;
  onCopy: (id: string, text: string) => void;
}

export const InspectorDrawer: React.FC<InspectorDrawerProps> = ({
  drawer,
  onClose,
  creds,
  setCreds,
  availableProviders,
  ollamaModels,
  onVerifyProviders,
  status,
  runId,
  threadId,
  runData,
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
  pastRuns,
  selectedRunThread,
  setSelectedRunThread,
  onLoadThread,
  disclosureMd,
  setupNote = "",
  copiedId,
  onCopy,
}) => {
  const initialTab: ToolTab = drawer.toolTab || "runs";

  const [activeTab, setActiveTab] = useState<ToolTab>(initialTab);
  const [verifying, setVerifying] = useState(false);
  const [verifiedMsg, setVerifiedMsg] = useState("");
  const [verifyError, setVerifyError] = useState("");
  const [showRawDisclosure, setShowRawDisclosure] = useState(false);

  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setActiveTab(drawer.toolTab || "runs");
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
          : "No model provider found. Add a free-tier key or start a local Ollama model. Live analysis requires a connected model."
      );
    } catch (e) {
      setVerifyError(`Provider check failed: ${(e as Error).message}. Your key remains in this browser session — try again.`);
    } finally {
      setVerifying(false);
    }
  };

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
        <div className="p-4 rounded-xl bg-slate-700/[0.06] border border-slate-700/[0.15] text-xs text-[#5c6770]">
          Add your company details in Startup setup before configuring a search.
        </div>
      );
    }

    return (
      <div className="space-y-4 text-xs">
        <p className="text-[#5c6770] leading-relaxed">
          Set your product, target customers, competitors, and unit economics. ReachBridge uses these details to find relevant public channels and keep offers within your margin. Use facts you know; partner reach stays unknown until you verify it.
          <span className="block mt-1 font-medium text-[#3F3F46]">Changes apply to your next scan. No outreach is sent without your approval.</span>
        </p>

        {setupNote && (
          <div role="status" className="status-callout status-callout--verified px-3.5 py-2.5 text-[11.5px] leading-relaxed">
            {setupNote}
          </div>
        )}

        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="gr-name" className="block text-[11.5px] font-medium text-[#5c6770] mb-1">
                Startup name
              </label>
              <input
                id="gr-name"
                value={activeProfile.name}
                placeholder="Your company name"
                disabled={!setProfile}
                onChange={(e) => setProfile?.({ ...activeProfile, name: e.target.value })}
                className="input-clean w-full px-3 py-1.5 text-xs outline-none disabled:opacity-65"
              />
            </div>
            <div>
              <label htmlFor="gr-url" className="block text-[11.5px] font-medium text-[#5c6770] mb-1">
                Startup website
              </label>
              <input
                id="gr-url"
                value={activeProfile.url}
                placeholder="https://your-company.com"
                disabled={!setProfile}
                onChange={(e) => setProfile?.({ ...activeProfile, url: e.target.value })}
                className="input-clean w-full px-3 py-1.5 text-xs font-mono outline-none disabled:opacity-65"
              />
            </div>
          </div>

          <div>
            <label htmlFor="gr-oneliner" className="block text-[11.5px] font-medium text-[#5c6770] mb-1">
              What your startup does
            </label>
            <textarea
              id="gr-oneliner"
              rows={2}
              value={activeProfile.one_liner}
              placeholder="What does your product help people do?"
              disabled={!setProfile}
              onChange={(e) => setProfile?.({ ...activeProfile, one_liner: e.target.value })}
              className="input-clean w-full px-3 py-1.5 text-xs outline-none disabled:opacity-65"
            />
            <p className="mt-1 text-[11px] leading-relaxed text-[#68727D]">One short sentence is enough.</p>
          </div>

          <div>
            <label htmlFor="gr-icp" className="block text-[11.5px] font-medium text-[#5c6770] mb-1">
              Who you sell to
            </label>
            <input
              id="gr-icp"
              value={activeProfile.target_icp}
              placeholder="Who pays for or uses your product?"
              disabled={!setProfile}
              onChange={(e) => setProfile?.({ ...activeProfile, target_icp: e.target.value })}
              className="input-clean w-full px-3 py-1.5 text-xs outline-none disabled:opacity-65"
            />
            <p className="mt-1 text-[11px] leading-relaxed text-[#68727D]">For example: early-stage SaaS founders or finance teams at 50–200 person companies.</p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="gr-ltv" className="block text-[11.5px] font-medium text-[#5c6770] mb-1">
                Customer lifetime value (€)
              </label>
              <input
                id="gr-ltv"
                type="number"
                min="0.01"
                value={activeProfile.ltv_eur || ""}
                disabled={!setProfile}
                onChange={(e) => setProfile?.({ ...activeProfile, ltv_eur: Number(e.target.value) })}
                className="input-clean w-full px-2.5 py-1.5 text-xs font-mono outline-none disabled:opacity-65"
              />
            </div>
            <div>
              <label htmlFor="gr-margin" className="block text-[11.5px] font-medium text-[#5c6770] mb-1">
                Gross margin (%)
              </label>
              <input
                id="gr-margin"
                type="number"
                min="1"
                max="100"
                value={activeProfile.gross_margin_pct || ""}
                disabled={!setProfile}
                onChange={(e) =>
                  setProfile?.({ ...activeProfile, gross_margin_pct: Number(e.target.value) })
                }
                className="input-clean w-full px-2.5 py-1.5 text-xs font-mono outline-none disabled:opacity-65"
              />
            </div>
            <div>
              <label htmlFor="gr-hours" className="block text-[11.5px] font-medium text-[#5c6770] mb-1">
                Outreach hours / week
              </label>
              <input
                id="gr-hours"
                type="number"
                step="0.5"
                min="0.5"
                max="40"
                value={activeProfile.weekly_hours || ""}
                disabled={!setProfile}
                onChange={(e) => setProfile?.({ ...activeProfile, weekly_hours: Number(e.target.value) })}
                className="input-clean w-full px-2.5 py-1.5 text-xs font-mono outline-none disabled:opacity-65"
              />
            </div>
          </div>
          <p className="-mt-2 text-[11px] leading-relaxed text-[#68727D]">
            Customer lifetime value is expected revenue from one customer. Gross margin is the share left after delivery costs; together they set your safe spend per signup. Weekly hours limit how much outreach work to plan.
          </p>

          <div>
            <label htmlFor="gr-comps" className="block text-[11.5px] font-medium text-[#5c6770] mb-1">
              Competitors to track
            </label>
            <input
              id="gr-comps"
              value={compsValue}
              disabled={!setCompetitorsText}
              onChange={(e) => setCompetitorsText?.(e.target.value)}
              placeholder="Competitor names, comma separated"
              className="input-clean w-full px-3 py-1.5 text-xs outline-none disabled:opacity-65"
            />
            <p className="mt-1 text-[11px] leading-relaxed text-[#68727D]">Separate names with commas. ReachBridge looks for public mentions of these competitors.</p>
          </div>

          <div>
            <label htmlFor="gr-kw" className="block text-[11.5px] font-medium text-[#5c6770] mb-1">
              Topics to search
            </label>
            <input
              id="gr-kw"
              value={kwValue}
              disabled={!setKeywordsText}
              onChange={(e) => setKeywordsText?.(e.target.value)}
              placeholder="Topics you want to find in public sources"
              className="input-clean w-full px-3 py-1.5 text-xs outline-none disabled:opacity-65"
            />
          </div>

          <div>
            <label htmlFor="gr-caps" className="block text-[11.5px] font-medium text-[#5c6770] mb-1">
              Verified product facts
            </label>
            <textarea
              id="gr-caps"
              rows={3}
              value={capsValue}
              disabled={!setCapsText}
              onChange={(e) => setCapsText?.(e.target.value)}
              className="input-clean w-full px-3 py-1.5 text-xs outline-none disabled:opacity-65"
            />
            <p className="mt-1 text-[11px] leading-relaxed text-[#68727D]">Only facts you can confirm may appear in partner drafts.</p>
          </div>
        </div>

        <details className="group rounded-xl border border-slate-700/[0.15] bg-slate-700/[0.04] overflow-hidden">
          <summary className="px-3.5 py-3 cursor-pointer flex items-center justify-between gap-3 text-[12px] font-semibold text-[#17243d]">
            <span>Advanced scan settings</span>
            <ChevronRight className="w-3.5 h-3.5 shrink-0 transition-transform group-open:rotate-90" aria-hidden="true" />
          </summary>
          <div className="px-3.5 pb-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] leading-relaxed text-[#5c6770]">Most founders can keep these defaults.</span>
              {setRunParams && (
                <button
                  type="button"
                  onClick={() => setRunParams({ ...DEFAULT_PARAMETERS })}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#17243d] hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" /> Reset defaults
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
              ] as const
              ).map(([key, label, step]) => (
                <div key={key} className="p-2.5 rounded-lg bg-slate-700/[0.06] border border-slate-700/[0.15]">
                  <label className="block text-[11.5px] font-medium text-[#5c6770]">{label}</label>
                  <input
                    type="number"
                    step={step}
                    disabled={!setRunParams}
                    value={Number(activeParams[key] ?? 0)}
                    onChange={(e) => setRunParams?.({ ...activeParams, [key]: Number(e.target.value) })}
                    className="input-clean w-full mt-1 px-2 py-1 text-xs font-mono outline-none disabled:opacity-65"
                  />
                  {paramDocs[key] && (
                    <div className="text-[11px] text-[#5c6770] mt-1 leading-snug">
                      Default: {paramDocs[key].default} {paramDocs[key].unit}. {paramDocs[key].description}
                    </div>
                  )}
                </div>
              ))}
              <div className="col-span-2 p-2.5 rounded-lg bg-slate-700/[0.06] border border-slate-700/[0.15]">
                <label htmlFor="gr-quota-mode" className="block text-[11.5px] font-medium text-[#5c6770]">
                  Quota &amp; scan depth
                </label>
                <select
                  id="gr-quota-mode"
                  disabled={!setRunParams}
                  value={activeParams.quota_mode || "auto"}
                  onChange={(e) =>
                    setRunParams?.({
                      ...activeParams,
                      quota_mode: e.target.value as "auto" | "minimal" | "full",
                    })
                  }
                  className="input-clean w-full mt-1 px-2 py-1 text-xs outline-none disabled:opacity-65"
                >
                  <option value="auto">Auto (minimal on &lt;=1 API; discovery-only on 0)</option>
                  <option value="minimal">Minimal (save API quota — top 1, compact)</option>
                  <option value="full">Full depth (top 4 analyzed, standard tokens)</option>
                </select>
                <div className="text-[11px] text-[#5c6770] mt-1 leading-snug">
                  Minimal mode skips extra Scout LLM calls, caps at 1 channel (or discovery-only with 0 APIs), and paces calls.
                </div>
              </div>
            </div>
          </div>
        </details>
      </div>
    );
  };

  const renderSavedScansTab = () => {
    return (
      <div className="space-y-5 text-xs">
        <div className="p-3.5 rounded-xl bg-slate-700/[0.06] border border-slate-700/[0.15] text-[#5c6770] leading-relaxed">
          Only your saved live scans appear here. Start a new scan from your own verified company details.
        </div>
        <div className="pt-3 border-t border-slate-700/[0.15] space-y-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5c6770]">
            Saved live scans ({pastRuns.length})
          </div>
          {pastRuns.length === 0 ? (
            <div className="rounded-xl border border-slate-700/[0.15] bg-white/60 p-3 text-[#5c6770]">
              No live scans yet.
            </div>
          ) : <div className="flex gap-2">
            <select
              aria-label="Select saved live scan"
              value={selectedRunThread}
              onChange={(e) => setSelectedRunThread(e.target.value)}
              className="input-clean flex-1 min-w-0 px-2.5 py-2 text-xs font-mono outline-none"
            >
              <option value="">Select a saved scan…</option>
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
          </div>}
          {runId && (
            <div className="text-[11px] font-mono text-[#5c6770]">
              Active thread: <span className="text-[#101c30]">{runId}</span> ({status})
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderDisclosureTab = () => (
    <div className="space-y-4 text-xs">
      <div className="rounded-xl border border-slate-700/[0.15] bg-white/70 p-4 space-y-2">
        <h3 className="font-display text-[14px] font-semibold text-[#17243d]">How ReachBridge uses AI</h3>
        <p className="leading-relaxed text-[#5c6770]">
          When a model is connected, ReachBridge can use it to analyze public channel information and prepare partner offers and outreach drafts. You review every offer. The app does not send messages or make commitments for you.
        </p>
        <p className="leading-relaxed text-[#5c6770]">
          Public source links and verified quotes are shown with partner findings. Reach, clicks, signups, and other outcomes stay unknown until supported by recorded data.
        </p>
      </div>

      <section className="rounded-xl border border-slate-700/[0.15] bg-white/50 p-3.5 space-y-2.5" aria-labelledby="disclosure-file-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="disclosure-file-heading" className="text-[11px] font-semibold uppercase tracking-wider text-[#5c6770]">
            AI use disclosure
          </h3>
          <div className="flex items-center gap-3">
            {disclosureMd && (
              <button
                type="button"
                onClick={() => setShowRawDisclosure((value) => !value)}
                className="text-[11px] text-[#5c6770] hover:text-[#17243d] cursor-pointer"
              >
                {showRawDisclosure ? "Hide preview" : "Preview"}
              </button>
            )}
            {disclosureMd && (
              <button
                type="button"
                onClick={() => onCopy("disclosure", disclosureMd)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#101c30] cursor-pointer"
              >
                {copiedId === "disclosure" ? <Check className="w-3 h-3 text-[#0E7A52]" /> : <Copy className="w-3 h-3" />}
                {copiedId === "disclosure" ? "Copied" : "Copy"}
              </button>
            )}
            {threadId && (
              <a
                href={`/api/threads/${threadId}/export/disclosure`}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#17243d] hover:underline"
              >
                <Download className="w-3 h-3" /> Download
              </a>
            )}
          </div>
        </div>
        {showRawDisclosure && disclosureMd && (
          <pre className="p-3 rounded-lg bg-[#f8f8f5] border border-slate-700/[0.19] text-[11.5px] font-mono text-[#101c30] whitespace-pre-wrap break-words max-h-52 overflow-auto">
            {disclosureMd}
          </pre>
        )}
        {!disclosureMd && (
          <p className="text-[11px] leading-relaxed text-[#68727D]">
            A run-specific disclosure will be available after your first saved scan.
          </p>
        )}
      </section>
    </div>
  );

  const renderKeysTab = () => {
    const activeSet = new Set(availableProviders);
    if (creds.groq.trim()) activeSet.add("groq");
    if (creds.gemini.trim()) activeSet.add("gemini");
    if (creds.openrouter.trim()) activeSet.add("openrouter");
    if (creds.huggingface.trim()) activeSet.add("huggingface");
    if (creds.use_local_ollama && ollamaModels.length > 0) activeSet.add("ollama");
    const effectiveCount = activeSet.size;
    const connectionLabel = effectiveCount
      ? Array.from(activeSet).join(", ")
      : "No model connected";

    return (
      <div className="space-y-4 text-xs">
        <div className="rounded-xl border border-slate-700/[0.15] bg-white/70 p-3.5 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[#17243d]">Model connection</span>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${effectiveCount ? "bg-[#EEF4F0] text-[#355B50]" : "bg-[#F7F4EC] text-[#716343]"}`}>
              {connectionLabel}
            </span>
          </div>
          <p className="leading-relaxed text-[#5c6770]">
            {effectiveCount === 0
              ? "0 LLM providers active — live scans still run public discovery and 0-token verification (no AI pitches)."
              : effectiveCount === 1
              ? "1 provider active — automatically covers all roles in minimal output mode (top 1 channel + deterministic Scout) to protect quota."
              : effectiveCount === 2
              ? "2 providers active — covers all roles in balanced mode with cross-model Critic checking."
              : "Multi-provider mode is active with full channel depth, cross-model Critic checking, and failover."}
          </p>
        </div>

        <section className="space-y-3" aria-labelledby="hosted-model-heading">
          <div>
            <h3 id="hosted-model-heading" className="font-display text-[14px] font-semibold text-[#17243d]">Connect a hosted model</h3>
            <p role="note" className="mt-1.5 text-[11px] font-semibold leading-relaxed text-[#A61F15]">
              Attention: Missing APIs will not break your scan — whichever API is active covers all other roles automatically. When only 1 API is present, ReachBridge reduces to minimal output (top 1 channel, compact tokens) to avoid exceeding quotas; with 0 APIs, only live channel discovery &amp; verification run (no AI offers drafted). Add keys for multiple providers for full-depth multi-channel output.
            </p>
          </div>
          {(
            [
              ["groq", "Groq API key"],
              ["gemini", "Google AI Studio key"],
              ["openrouter", "OpenRouter key"],
              ["huggingface", "Hugging Face token"],
            ] as const
          ).map(([key, label]) => (
            <div key={key}>
              <label htmlFor={`key-${key}`} className="block text-[11px] font-medium text-[#5c6770] mb-1">{label}</label>
              <input
                id={`key-${key}`}
                type="password"
                autoComplete="new-password"
                value={creds[key]}
                onChange={(event) => setCreds({ ...creds, [key]: event.target.value })}
                placeholder="Paste key"
                className="input-clean w-full px-3 py-1.5 text-xs outline-none"
              />
            </div>
          ))}
        </section>

        <details className="group rounded-xl border border-slate-700/[0.15] bg-white/40 overflow-hidden">
          <summary className="px-3.5 py-3 cursor-pointer flex items-center justify-between gap-3 text-[12px] font-semibold text-[#17243d]">
            <span>Use local Ollama</span>
            <ChevronRight className="w-3.5 h-3.5 shrink-0 transition-transform group-open:rotate-90" aria-hidden="true" />
          </summary>
          <div className="px-3.5 pb-3.5 space-y-2.5">
            <p className="text-[11px] leading-relaxed text-[#68727D]">Run Ollama on your machine, then connect its local address here.</p>
            <label htmlFor="key-ollama-url" className="block text-[11px] font-medium text-[#5c6770]">Ollama URL</label>
            <input
              id="key-ollama-url"
              value={creds.ollama_url}
              onChange={(event) => setCreds({ ...creds, ollama_url: event.target.value })}
              className="input-clean w-full px-3 py-1.5 text-xs font-mono outline-none"
            />
            <label className="flex items-center gap-2 text-[#101c30] cursor-pointer">
              <input
                type="checkbox"
                checked={creds.use_local_ollama}
                onChange={(event) => setCreds({ ...creds, use_local_ollama: event.target.checked })}
                className="accent-[#17243d]"
              />
              <span>Use detected local model{ollamaModels.length ? ` · ${ollamaModels.join(", ")}` : ""}</span>
            </label>
          </div>
        </details>

        {verifiedMsg && (
          <div role="status" className="p-2.5 rounded-lg bg-[#1FA36B]/12 border border-[#1FA36B]/35 text-[11px] text-[#0B7A55] flex items-center gap-1.5">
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
          Check model connection
        </button>
      </div>
    );
  };

  const isGuardrailMode = drawer.kind === "guardrails";

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 bg-[#3F3F46]/20 flex justify-end"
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
        className="w-full max-w-lg h-full paper-shell border-l border-[rgba(63,63,70,0.12)] flex flex-col"
        style={{ boxShadow: "-10px -10px 30px #FFFFFF, 10px 10px 30px #D0D0D0" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Top Bar */}
        <div className="px-5 py-3.5 masthead-glow flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {isGuardrailMode ? (
              <SlidersHorizontal className="w-4 h-4 text-[#17243d] shrink-0" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-[#17243d] shrink-0" />
            )}
            <h2 className="font-display text-[19px] font-bold tracking-tight text-[#17243d] truncate">
            {isGuardrailMode
              ? "Startup setup"
              : activeTab === "runs"
              ? "Saved scans"
              : activeTab === "disclosure"
              ? "AI disclosure"
              : "Model setup"}
            </h2>
          </div>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-700/[0.1] text-[#5c6770] hover:text-[#17243d] cursor-pointer transition-colors"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Secondary workspace tools */}
        {!isGuardrailMode && (
          <div
            role="tablist"
            aria-label="Drawer sections"
            className="px-5 py-2 border-b border-slate-700/[0.15] bg-slate-700/[0.06] flex items-center gap-1 overflow-x-auto shrink-0"
          >
            {(
              [
                ["runs", "Saved scans"],
                ["disclosure", "AI disclosure"],
                ["model", "Model setup"],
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
                  className={`relative px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer shrink-0 transition-colors ${
                    active ? "text-[#3F3F46] font-semibold" : "text-[#52525B] hover:text-[#3F3F46]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="drawer-tab-pill"
                      transition={{ type: "spring", stiffness: 450, damping: 35 }}
                      className="absolute inset-0 rounded-full bg-[#C8E0F4]"
                      style={{ boxShadow: "var(--neu-control-pressed)" }}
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
            : activeTab === "runs"
            ? renderSavedScansTab()
            : activeTab === "disclosure"
            ? renderDisclosureTab()
            : renderKeysTab()}
        </div>
      </motion.div>
    </motion.div>
  );
};
