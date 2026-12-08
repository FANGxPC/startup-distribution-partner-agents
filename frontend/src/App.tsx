import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bot,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Flame,
  Globe,
  History,
  KeyRound,
  Mail,
  Play,
  RotateCcw,
  ShieldAlert,
  Square,
  UserCheck,
  X,
} from "lucide-react";
import { LangGraphFlow } from "./components/LangGraphFlow";
import { OverlapNetwork, classifyTier } from "./components/OverlapNetwork";
import { ProfitChart } from "./components/ProfitChart";
import type {
  CritiqueHistoryItem,
  DealProposal,
  DecisionBrief,
  HumanDecision,
  NegotiationResult,
  PartnerCandidate,
  ProviderCredentials,
  RunParameters,
  StartupProfile,
  UsageSummary,
} from "./types";

interface RunDataPayload {
  run_id: string;
  thread_id: string;
  state: {
    startup_profile?: StartupProfile;
    margin_limits?: { max_safe_cpa_eur: number; max_safe_rev_share_pct: number };
    candidates?: PartnerCandidate[];
    proposals?: Record<string, DealProposal>;
    debate_history?: CritiqueHistoryItem[];
    revision_count?: number;
    stripped_quotes_count?: number;
    decision_briefs?: Record<string, DecisionBrief>;
    human_decisions?: HumanDecision[];
    status?: string;
  };
  usage?: UsageSummary;
  run_meta?: { agent_duration_secs?: number; manual_baseline_mins?: number };
  competitor_matrix?: Record<string, Record<string, number>>;
  override_logs?: Array<Record<string, unknown>>;
}

const DEFAULT_PARAMETERS: RunParameters = {
  inactive_cutoff_days: 45,
  risk_buffer: 0.35,
  max_rev_share_cap_pct: 30.0,
  margin_rev_share_fraction: 0.4,
  max_pitch_words: 145,
  max_critic_revisions: 2,
  counter_base_fee_ratio: 0.7,
  manual_baseline_mins: 390,
};

const DEFAULT_CREDS: ProviderCredentials = {
  groq: "",
  gemini: "",
  openrouter: "",
  huggingface: "",
  ollama_url: "http://localhost:11434",
  use_local_ollama: false,
  allow_zero_key_fallback: true,
};

export default function App() {
  const [presets, setPresets] = useState<Record<string, StartupProfile>>({});
  const [activePreset, setActivePreset] = useState<string>("");
  const [profile, setProfile] = useState<StartupProfile>({
    name: "",
    url: "",
    one_liner: "",
    target_icp: "",
    niche_keywords: [],
    verified_capabilities: [],
    competitors: [],
    ltv_eur: 240,
    gross_margin_pct: 80,
    weekly_hours: 2.5,
  });
  const [capsText, setCapsText] = useState("");
  const [keywordsText, setKeywordsText] = useState("");
  const [competitorsText, setCompetitorsText] = useState("");
  const [showTruthBase, setShowTruthBase] = useState(false);
  const [runParams, setRunParams] = useState<RunParameters>(DEFAULT_PARAMETERS);
  const [paramDocs, setParamDocs] = useState<Record<string, { default: number; unit: string; description: string }>>({});

  const [creds, setCreds] = useState<ProviderCredentials>(DEFAULT_CREDS);
  const [availableProviders, setAvailableProviders] = useState<string[]>([]);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [pastRuns, setPastRuns] = useState<Array<Record<string, unknown>>>([]);
  const [selectedRunThread, setSelectedRunThread] = useState<string>("");
  const [outcomes, setOutcomes] = useState<Array<Record<string, unknown>>>([]);
  const [overrideLogs, setOverrideLogs] = useState<Array<Record<string, unknown>>>([]);
  const [outcomeDrafts, setOutcomeDrafts] = useState<Record<string, { status: string; signups_driven: number; notes: string }>>({});
  const [testers, setTesters] = useState<Array<Record<string, unknown>>>([]);

  const [runId, setRunId] = useState<string>("");
  const [threadId, setThreadId] = useState<string>("");
  const [stage, setStage] = useState<string>("idle");
  const [status, setStatus] = useState<string>("idle");
  const [logs, setLogs] = useState<Array<{ stage: string; message: string }>>([]);
  const [missionMsg, setMissionMsg] = useState<string>("");
  const [runError, setRunError] = useState<string>("");
  const [runData, setRunData] = useState<RunDataPayload | null>(null);
  const [livePartial, setLivePartial] = useState<{
    candidates?: PartnerCandidate[];
    debates?: CritiqueHistoryItem[];
    usage?: UsageSummary;
  } | null>(null);

  const [leftTab, setLeftTab] = useState<"overlap" | "stream" | "memory">("overlap");
  const [rightTab, setRightTab] = useState<"gate" | "studio" | "negotiate">("gate");
  const [graphFilter, setGraphFilter] = useState<"all" | "green" | "amber" | "red">("all");
  const [selectedCand, setSelectedCand] = useState<PartnerCandidate | null>(null);

  const [draftDecisions, setDraftDecisions] = useState<Record<string, HumanDecision>>({});
  const [checkpointError, setCheckpointError] = useState<string>("");
  const [resuming, setResuming] = useState<boolean>(false);

  const [negPartner, setNegPartner] = useState("SaaS Growth Weekly");
  const [negFee, setNegFee] = useState(400);
  const [negRev, setNegRev] = useState(0);
  const [negReach, setNegReach] = useState<string>("");
  const [negCtr, setNegCtr] = useState(2.0);
  const [negConv, setNegConv] = useState(2.5);
  const [negReply, setNegReply] = useState("We charge €400 for a featured newsletter sponsorship.");
  const [negResult, setNegResult] = useState<NegotiationResult | null>(null);
  const [negError, setNegError] = useState<string>("");

  const [tLabel, setTLabel] = useState("");
  const [tStartup, setTStartup] = useState("");
  const [tManual, setTManual] = useState(360);
  const [tAgent, setTAgent] = useState(10);
  const [tFeedback, setTFeedback] = useState("");
  const [disclosureMd, setDisclosureMd] = useState("");

  const [drawer, setDrawer] = useState<{ title: string; kind: "settings" | "trace"; nodeId?: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string>("");

  const sseRef = useRef<EventSource | null>(null);

  const applyPreset = (key: string, p: StartupProfile) => {
    setActivePreset(key);
    setProfile(p);
    setCapsText((p.verified_capabilities || []).join("\n"));
    setKeywordsText(Array.isArray(p.niche_keywords) ? p.niche_keywords.join(", ") : p.niche_keywords);
    setCompetitorsText(Array.isArray(p.competitors) ? p.competitors.join(", ") : p.competitors);
  };

  useEffect(() => {
    fetch("/api/bootstrap")
      .then((r) => r.json())
      .then((boot) => {
        setPresets(boot.presets || {});
        if (boot.parameter_docs) setParamDocs(boot.parameter_docs);
        if (boot.default_parameters) setRunParams(boot.default_parameters);
        setAvailableProviders(boot.available_providers || []);
        setOllamaModels(boot.ollama_models || []);
        setPastRuns(boot.past_runs || []);
        setOutcomes(boot.outcomes || []);
        setOverrideLogs(boot.override_logs || []);
        setTesters(boot.tester_logs || []);
        const names = Object.keys(boot.presets || {});
        if (names.length) applyPreset(names[0], boot.presets[names[0]]);
      })
      .catch((err) => setRunError(`Bootstrap API failed: ${(err as Error).message}`));
    return () => sseRef.current?.close();
  }, []);

  useEffect(() => {
    const proposals = runData?.state?.proposals;
    const cands = runData?.state?.candidates || [];
    if (!proposals) return;
    const cMap = Object.fromEntries(cands.map((c) => [c.id, c]));
    const next: Record<string, HumanDecision> = {};
    Object.entries(proposals).forEach(([cid, prop]) => {
      const c = cMap[cid];
      const flagged = c?.status === "killed_critic";
      next[cid] = {
        partner_id: cid,
        decision: flagged ? "reject" : "approve",
        deal_format: prop.deal_format,
        offer_type: prop.proposed_cpa_eur === 0 && prop.proposed_rev_share_pct === 0 ? "Zero-Cash Swap" : "Capped Rev-Share",
        offer_value: prop.offer_summary,
        edited_pitch: prop.pitch_body,
        rationale: `Verified ${c?.channel_type || "partner"} fit within safe unit-economics limits.`,
        allocated_minutes: prop.estimated_prep_minutes || 25,
        predicted_outcome: "replied",
        predicted_signups: 1,
        prediction_notes: "",
      };
    });
    setDraftDecisions(next);
  }, [runData?.run_id, runData?.state?.proposals]);

  useEffect(() => {
    if (!threadId) return;
    fetch(`/api/threads/${threadId}/export/disclosure`)
      .then((r) => (r.ok ? r.text() : ""))
      .then((txt) => {
        if (txt) setDisclosureMd(txt);
      });
  }, [threadId, status]);

  const currentProfilePayload = (): StartupProfile => ({
    ...profile,
    niche_keywords: keywordsText,
    competitors: competitorsText,
    verified_capabilities: capsText.split("\n").map((s) => s.trim()).filter(Boolean),
  });

  const activeCandidates: PartnerCandidate[] = useMemo(
    () => runData?.state?.candidates || livePartial?.candidates || [],
    [runData, livePartial]
  );

  const cachedCandidatesCount = useMemo(
    () => activeCandidates.filter((c) => c.fetch_status === "cached_live").length,
    [activeCandidates]
  );

  const failedCandidatesCount = useMemo(
    () => activeCandidates.filter((c) => c.status === "killed_unreachable").length,
    [activeCandidates]
  );

  const activeDebates: CritiqueHistoryItem[] = useMemo(
    () => runData?.state?.debate_history || livePartial?.debates || [],
    [runData, livePartial]
  );

  const activeUsage: UsageSummary | undefined = runData?.usage || livePartial?.usage;

  const totalAllocatedMins = useMemo(
    () =>
      Object.values(draftDecisions).reduce(
        (sum, d) => (d.decision !== "reject" ? sum + (Number(d.allocated_minutes) || 0) : sum),
        0
      ),
    [draftDecisions]
  );

  const budgetMins = Math.round((runData?.state?.startup_profile?.weekly_hours || profile.weekly_hours || 2.5) * 60);

  const verifyProviders = async (nextCreds: ProviderCredentials) => {
    const resp = await fetch("/api/providers/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(nextCreds),
    });
    const res = await resp.json();
    setAvailableProviders(res.available_providers || []);
    setOllamaModels(res.ollama_models || []);
    return res;
  };

  const handleAutoExtract = async () => {
    if (!profile.url.trim()) return;
    setRunError("");
    setMissionMsg(`Fetching live webpage ${profile.url}...`);
    try {
      const resp = await fetch("/api/extract-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: profile.url, providers: creds }),
      });
      const body = await resp.json();
      if (!resp.ok) throw new Error(body.detail || "Extraction failed");
      applyPreset("custom", body.profile);
      setMissionMsg(body.source_status);
      setShowTruthBase(true);
    } catch (e) {
      setRunError(`URL extraction error: ${(e as Error).message}`);
      setMissionMsg("");
    }
  };

  const handleLaunchScan = async () => {
    sseRef.current?.close();
    setStatus("running");
    setStage("scout");
    setRunError("");
    setRunData(null);
    setLivePartial(null);
    setSelectedCand(null);
    setLogs([{ stage: "init", message: "Starting live verification scan across iTunes podcasts, RSS feeds, newsletters & HN blogs..." }]);
    setMissionMsg("Scanning live public feeds and checking channel reachability...");
    setLeftTab("stream");

    try {
      const resp = await fetch("/api/runs/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: currentProfilePayload(), providers: creds, parameters: runParams }),
      });
      const body = await resp.json();
      if (!resp.ok) throw new Error(body.detail || "Failed to launch");

      setRunId(body.run_id);
      setThreadId(body.thread_id);

      const es = new EventSource(`/api/runs/${body.run_id}/stream`);
      sseRef.current = es;
      es.onmessage = (evt) => {
        const payload = JSON.parse(evt.data);
        const prog = payload.progress || {};
        setStage(prog.stage || "scout");
        setStatus(prog.status || "running");
        setLogs(prog.logs || []);
        if (payload.live_partial) {
          setLivePartial(payload.live_partial);
          if (payload.live_partial.candidates?.length && !selectedCand) {
            setSelectedCand(payload.live_partial.candidates[0]);
          }
        }
        if (prog.status === "awaiting_human" || prog.status === "completed") {
          es.close();
          setRunData(payload.data);
          const firstViable = payload.data?.state?.candidates?.find((c: PartnerCandidate) => !c.status.startsWith("killed"));
          setSelectedCand(firstViable || payload.data?.state?.candidates?.[0] || null);
          setLeftTab("overlap");
          setRightTab(prog.status === "completed" ? "studio" : "gate");
          setMissionMsg("Paused at Human Checkpoint — inspect decision briefs & evidence before approving.");
          fetch("/api/bootstrap")
            .then((r) => r.json())
            .then((b) => setPastRuns(b.past_runs || []));
        } else if (prog.status === "failed") {
          es.close();
          setRunError(prog.error || "Pipeline failed");
          setMissionMsg("");
        }
      };
      es.onerror = () => {
        es.close();
      };
    } catch (e) {
      setStatus("failed");
      setRunError((e as Error).message);
      setMissionMsg("");
    }
  };

  const handleStopStream = () => {
    sseRef.current?.close();
    setStatus("idle");
    setMissionMsg("Live stream stopped.");
  };

  const handleLoadThread = async () => {
    if (!selectedRunThread) return;
    setRunError("");
    const resp = await fetch(`/api/threads/${selectedRunThread}`);
    if (!resp.ok) {
      setRunError("Failed to load saved run state.");
      return;
    }
    const data: RunDataPayload = await resp.json();
    setRunData(data);
    setRunId(data.run_id);
    setThreadId(data.thread_id);
    setStage("checkpoint");
    setStatus(data.state?.status || "awaiting_human");
    setSelectedCand(data.state?.candidates?.[0] || null);
    if (data.override_logs) setOverrideLogs(data.override_logs);
    setRightTab(data.state?.status === "completed" ? "studio" : "gate");
  };

  const handleResumeGraph = async () => {
    setCheckpointError("");
    if (totalAllocatedMins > budgetMins) {
      setCheckpointError(`Weekly focus cap exceeded: ${totalAllocatedMins} mins > ${budgetMins} min budget.`);
      return;
    }
    setResuming(true);
    try {
      const resp = await fetch(`/api/threads/${threadId}/resume`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decisions: Object.values(draftDecisions), providers: creds }),
      });
      const body = await resp.json();
      if (!resp.ok) throw new Error(body.detail || "Resume failed");
      setRunData(body);
      setStatus("completed");
      setRightTab("studio");
      if (body.override_logs) setOverrideLogs(body.override_logs);
      setMissionMsg("Human decisions committed to SQLite. Partner Outreach Kits & CSV export ready.");
      fetch("/api/bootstrap")
        .then((r) => r.json())
        .then((b) => {
          setOutcomes(b.outcomes || []);
          setOverrideLogs(b.override_logs || []);
        });
    } catch (e) {
      setCheckpointError((e as Error).message);
    } finally {
      setResuming(false);
    }
  };

  const parsedNegReach = negReach.trim() === "" ? null : Math.max(0, Number(negReach));

  const handleNegotiate = async () => {
    setNegError("");
    const resp = await fetch("/api/negotiate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        run_id: runId || "negotiation",
        profile: runData?.state?.startup_profile || currentProfilePayload(),
        partner_name: negPartner,
        asked_flat_fee_eur: negFee,
        asked_rev_share_pct: negRev,
        estimated_reach: parsedNegReach,
        assumed_ctr_pct: negCtr,
        assumed_signup_conv_pct: negConv,
        partner_reply_text: negReply,
        providers: creds,
        parameters: runParams,
      }),
    });
    if (resp.ok) setNegResult(await resp.json());
    else setNegError("Failed to compute break-even model.");
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(""), 1400);
  };

  const approvedPairs = useMemo(() => {
    const decs = runData?.state?.human_decisions || [];
    const cands = Object.fromEntries((runData?.state?.candidates || []).map((c) => [c.id, c]));
    const props = runData?.state?.proposals || {};
    return decs
      .filter((d) => d.decision !== "reject" && cands[d.partner_id] && props[d.partner_id])
      .map((d) => ({ cand: cands[d.partner_id], prop: props[d.partner_id], dec: d }));
  }, [runData]);

  return (
    <div className="min-h-screen flex flex-col text-[#ECE9E2]">
      {/* Top Workbench Header */}
      <header className="sticky top-0 z-40 border-b border-[#242B27] bg-[#0B0D0C]/90 backdrop-blur-md px-6 py-3 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3.5">
          <div className="w-9 h-9 rounded-lg bg-[#221611] border border-[#D97757]/60 text-[#F4D0C3] font-display font-bold text-sm flex items-center justify-center shadow-xs">
            RB
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-base font-bold tracking-tight text-[#ECE9E2]">ReachBridge</h1>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#141A16] text-[#9CA39B] border border-[#28312B]">
                Podcast &amp; Newsletter Verification
              </span>
            </div>
            <p className="text-[11.5px] text-[#8E968F]">Grounded distribution scouting, unit-economics verification &amp; human checkpoint</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="px-2.5 py-1 rounded-md bg-[#121614] border border-[#242B27] text-xs text-[#9CA39B]">
            Spend: <strong className="font-mono text-[#7AD69B]">${(activeUsage?.estimated_cost_usd || 0).toFixed(2)}</strong>
          </div>
          <div className="px-2.5 py-1 rounded-md bg-[#121614] border border-[#242B27] text-xs text-[#9CA39B]">
            Tokens: <strong className="font-mono text-[#ECE9E2]">{(activeUsage?.total_tokens || 0).toLocaleString()}</strong>
          </div>
          <div className="px-2.5 py-1 rounded-md bg-[#121614] border border-[#242B27] text-xs text-[#9CA39B]">
            Cache: <strong className="font-mono text-[#ECE9E2]">{activeUsage?.cache_hits || 0}/{activeUsage?.total_calls || 0}</strong>
          </div>
          <div className="px-2.5 py-1 rounded-md bg-[#121614] border border-[#242B27] text-xs text-[#9CA39B]">
            Runtime: <strong className="font-mono text-[#ECE9E2]">{runData?.run_meta?.agent_duration_secs ? `${runData.run_meta.agent_duration_secs.toFixed(1)}s` : "—"}</strong>
          </div>
          {availableProviders.length > 0 ? (
            availableProviders.map((p) => (
              <span key={p} className="px-2.5 py-1 rounded-md bg-[#112017] border border-[#346A49] text-[#86DFAA] text-[11px] font-semibold">
                {p === "ollama" && ollamaModels[0] ? `OLLAMA:${ollamaModels[0]}` : p.toUpperCase()}
              </span>
            ))
          ) : (
            <span className="px-2.5 py-1 rounded-md bg-[#1F1A10] border border-[#6E5120] text-[#ECC26C] text-[11px] font-semibold">
              EXTRACTIVE NLP MODE
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 bg-[#121614] border border-[#262E29] rounded-md px-2.5 py-1">
            <History className="w-3.5 h-3.5 text-[#8E968F]" />
            <select
              value={selectedRunThread}
              onChange={(e) => setSelectedRunThread(e.target.value)}
              className="bg-transparent text-xs text-[#ECE9E2] outline-none max-w-[165px]"
            >
              <option value="" className="bg-[#121614]">Saved runs ({pastRuns.length})</option>
              {pastRuns.map((r) => (
                <option key={String(r.thread_id)} value={String(r.thread_id)} className="bg-[#121614]">
                  {String(r.startup_name)} ({String(r.status)})
                </option>
              ))}
            </select>
            <button onClick={handleLoadThread} className="text-xs px-2 py-0.5 rounded bg-[#1E2420] hover:bg-[#2A332D] text-[#ECE9E2] font-medium">
              Load
            </button>
          </div>
          <button
            onClick={() => setDrawer({ title: "Free Provider Configuration ($0.00)", kind: "settings" })}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#121614] hover:bg-[#191E1B] border border-[#262E29] text-xs font-semibold text-[#ECE9E2]"
          >
            <KeyRound className="w-3.5 h-3.5 text-[#D97757]" />
            Providers
          </button>
        </div>
      </header>

      <main className="max-w-[1520px] w-full mx-auto px-6 py-5 space-y-4">
        {/* Live Failure & Cache Fallback Notices */}
        {runError && (
          <div className="rounded-lg border border-[#7D363A] bg-[#211314] px-4 py-3 text-xs text-[#F5D6D8] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#E26D70] shrink-0" />
              <span><strong>Live Source / Pipeline Failure:</strong> {runError}</span>
            </div>
            <button onClick={() => setRunError("")} className="text-[#F5D6D8] hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {(cachedCandidatesCount > 0 || failedCandidatesCount > 0) && (
          <div className="rounded-lg border border-[#5B441C] bg-[#1A160E] px-4 py-2 text-xs text-[#EBD08D] flex items-center justify-between flex-wrap gap-2">
            <span>
              <strong>HTTP Source Telemetry:</strong>{" "}
              {cachedCandidatesCount > 0 && `${cachedCandidatesCount} channel(s) served from verified SQLite HTTP cache (timestamps shown per claim). `}
              {failedCandidatesCount > 0 && `${failedCandidatesCount} channel(s) failed live HTTP fetch and were eliminated cleanly.`}
            </span>
          </div>
        )}

        {/* Mission Setup Card */}
        <section className="rounded-xl border border-[#242B27] bg-[#121614] p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3 flex-wrap mb-3.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] uppercase tracking-wider font-semibold text-[#8E968F]">Presets:</span>
              {Object.keys(presets).map((key) => (
                <button
                  key={key}
                  onClick={() => applyPreset(key, presets[key])}
                  className={`px-3 py-1 rounded-md text-xs font-medium border transition-colors ${
                    activePreset === key
                      ? "bg-[#D97757] border-[#D97757] text-[#140B08] font-semibold"
                      : "bg-[#181D1A] border-[#29312C] text-[#AEB4AD] hover:text-[#ECE9E2] hover:border-[#39453E]"
                  }`}
                >
                  {key.split("—")[0].trim()}
                </button>
              ))}
            </div>
            <button
              onClick={() => setShowTruthBase(!showTruthBase)}
              className="flex items-center gap-1.5 text-xs text-[#AEB4AD] hover:text-[#ECE9E2] font-medium"
            >
              Truth-Base, Unit Economics &amp; Guardrail Parameters (LTV €{profile.ltv_eur} · {profile.gross_margin_pct}%)
              {showTruthBase ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
            <div className="lg:col-span-4">
              <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#8E968F] mb-1">
                Startup URL (Live Scrape)
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Globe className="w-3.5 h-3.5 text-[#6D756E] absolute left-3 top-2.5" />
                  <input
                    value={profile.url}
                    onChange={(e) => setProfile({ ...profile, url: e.target.value })}
                    placeholder="https://cal.com"
                    className="w-full pl-8 pr-3 py-2 rounded-md bg-[#0B0D0C] border border-[#2A322D] text-xs text-[#ECE9E2] focus:border-[#D97757] outline-none"
                  />
                </div>
                <button
                  onClick={handleAutoExtract}
                  className="px-3 py-2 rounded-md bg-[#1B201D] hover:bg-[#252D28] border border-[#2E3832] text-xs font-semibold text-[#ECE9E2] shrink-0"
                >
                  Auto-Extract
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#8E968F] mb-1">
                Competitors to Reverse-Engineer
              </label>
              <input
                value={competitorsText}
                onChange={(e) => setCompetitorsText(e.target.value)}
                placeholder="Calendly, SavvyCal"
                className="w-full px-3 py-2 rounded-md bg-[#0B0D0C] border border-[#2A322D] text-xs text-[#ECE9E2] focus:border-[#D97757] outline-none"
              />
            </div>

            <div className="lg:col-span-3 flex gap-2">
              <button
                onClick={handleLaunchScan}
                disabled={status === "running"}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-[#D97757] hover:bg-[#E2886B] disabled:opacity-50 text-xs font-bold text-[#140B08] transition-colors shadow-xs"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {status === "running" ? "Scanning Live..." : "Run Verification Scan"}
              </button>
              {status === "running" && (
                <button
                  onClick={handleStopStream}
                  className="px-3 py-2 rounded-md bg-[#271516] border border-[#6E3438] text-[#F09496] hover:bg-[#321B1D]"
                  title="Stop live stream"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                </button>
              )}
            </div>
          </div>

          {missionMsg && (
            <div className="mt-2.5 text-xs text-[#E28A6C] flex items-center gap-1.5 font-medium">
              <Activity className="w-3.5 h-3.5 shrink-0" />
              <span>{missionMsg}</span>
            </div>
          )}

          {showTruthBase && (
            <div className="mt-4 pt-4 border-t border-[#242B27] grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2.5">
                <div>
                  <label className="block text-[11px] uppercase text-[#8E968F] font-semibold mb-1">Startup Name</label>
                  <input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} className="w-full px-3 py-1.5 rounded-md bg-[#0B0D0C] border border-[#2A322D] text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] uppercase text-[#8E968F] font-semibold mb-1">One-Liner Value Proposition</label>
                  <textarea rows={2} value={profile.one_liner} onChange={(e) => setProfile({ ...profile, one_liner: e.target.value })} className="w-full px-3 py-1.5 rounded-md bg-[#0B0D0C] border border-[#2A322D] text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] uppercase text-[#8E968F] font-semibold mb-1">Target ICP</label>
                  <input value={profile.target_icp} onChange={(e) => setProfile({ ...profile, target_icp: e.target.value })} className="w-full px-3 py-1.5 rounded-md bg-[#0B0D0C] border border-[#2A322D] text-xs" />
                </div>
              </div>

              <div className="space-y-2.5">
                <div>
                  <label className="block text-[11px] uppercase text-[#8E968F] font-semibold mb-1">Niche Keywords</label>
                  <input value={keywordsText} onChange={(e) => setKeywordsText(e.target.value)} className="w-full px-3 py-1.5 rounded-md bg-[#0B0D0C] border border-[#2A322D] text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] uppercase text-[#8E968F] font-semibold mb-1">Verified Capabilities ONLY (Truth-Base)</label>
                  <textarea rows={2} value={capsText} onChange={(e) => setCapsText(e.target.value)} className="w-full px-3 py-1.5 rounded-md bg-[#0B0D0C] border border-[#2A322D] text-xs" />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] uppercase text-[#8E968F] font-semibold mb-1">LTV (€)</label>
                    <input type="number" value={profile.ltv_eur} onChange={(e) => setProfile({ ...profile, ltv_eur: Number(e.target.value) })} className="w-full px-2.5 py-1.5 rounded-md bg-[#0B0D0C] border border-[#2A322D] text-xs font-mono" />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase text-[#8E968F] font-semibold mb-1">Margin (%)</label>
                    <input type="number" value={profile.gross_margin_pct} onChange={(e) => setProfile({ ...profile, gross_margin_pct: Number(e.target.value) })} className="w-full px-2.5 py-1.5 rounded-md bg-[#0B0D0C] border border-[#2A322D] text-xs font-mono" />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase text-[#8E968F] font-semibold mb-1">Weekly Hrs</label>
                    <input type="number" step="0.5" value={profile.weekly_hours} onChange={(e) => setProfile({ ...profile, weekly_hours: Number(e.target.value) })} className="w-full px-2.5 py-1.5 rounded-md bg-[#0B0D0C] border border-[#2A322D] text-xs font-mono" />
                  </div>
                </div>
              </div>

              <div className="md:col-span-2 pt-3 border-t border-[#242B27]">
                <div className="text-[11px] uppercase text-[#8E968F] font-semibold mb-2">
                  Editable Guardrail &amp; Model Constants (Documented Defaults)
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
                    <div key={key} className="p-2.5 rounded-lg bg-[#0D100E] border border-[#242B27]">
                      <label className="block text-[10.5px] uppercase text-[#AEB4AD] font-semibold">{label}</label>
                      <input
                        type="number"
                        step={step}
                        value={Number(runParams[key] ?? 0)}
                        onChange={(e) => setRunParams({ ...runParams, [key]: Number(e.target.value) })}
                        className="w-full mt-1 px-2 py-1 rounded bg-[#141816] border border-[#2C3530] text-xs text-[#ECE9E2] font-mono"
                      />
                      {paramDocs[key] && (
                        <div className="text-[10px] text-[#7D857E] mt-1 leading-snug">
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

        {/* Workflow Pipeline DAG */}
        <section className="rounded-xl border border-[#242B27] bg-[#121614] p-3.5 shadow-sm">
          <div className="flex items-center justify-between mb-2 px-1 flex-wrap gap-2">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-bold text-[#D9D6CE] uppercase tracking-wider">LangGraph Pipeline Execution</span>
              <span
                className={`text-[10.5px] font-bold px-2 py-0.5 rounded border ${
                  status === "running"
                    ? "bg-[#221611] border-[#D97757]/60 text-[#F0A48A]"
                    : status === "awaiting_human"
                    ? "bg-[#1F1A10] border-[#9C7329] text-[#ECC26C]"
                    : status === "completed"
                    ? "bg-[#112017] border-[#346A49] text-[#86DFAA]"
                    : status === "failed"
                    ? "bg-[#211314] border-[#7D363A] text-[#F09496]"
                    : "bg-[#181D1A] border-[#2A322D] text-[#8E968F]"
                }`}
              >
                {status.toUpperCase()}
              </span>
            </div>
            <span className="text-[11.5px] text-[#8E968F]">Click any workflow node to inspect state payload</span>
          </div>
          <LangGraphFlow
            stage={stage}
            status={status}
            revisionCount={runData?.state?.revision_count || 0}
            onSelectNode={(nodeId) => setDrawer({ title: `Node Inspection: ${nodeId.toUpperCase()}`, kind: "trace", nodeId })}
          />
        </section>

        {/* Competitor Distribution Matrix (Podcasts + Newsletters only) */}
        {runData?.competitor_matrix && Object.keys(runData.competitor_matrix).length > 0 && (
          <section className="rounded-lg border border-[#242B27] bg-[#121614] px-4 py-2.5 flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#84CFC5]">
              <BarChart3 className="w-4 h-4 text-[#58A69C]" />
              <span>Verified Competitor Mentions Across Live Feeds:</span>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              {Object.entries(runData.competitor_matrix).map(([comp, counts]) => (
                <div key={comp} className="px-3 py-1 rounded-md bg-[#0D100E] border border-[#2B3D3A] text-xs">
                  <strong className="text-[#DCF2EE]">{comp}:</strong>{" "}
                  <span className="text-[#9CB3AF] font-mono">
                    {counts.podcast || 0} Podcasts · {counts.newsletter || 0} Newsletters
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Dual-Pane Product Workbench */}
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* LEFT PANE */}
          <div className="xl:col-span-6 rounded-xl border border-[#242B27] bg-[#121614] overflow-hidden flex flex-col min-h-[660px] shadow-sm">
            <div className="px-4 py-2.5 border-b border-[#242B27] bg-[#0F1311] flex items-center justify-between gap-2 flex-wrap">
              <div className="flex gap-1">
                {(
                  [
                    ["overlap", "Channel Evidence"],
                    ["stream", `Agent Trace (${logs.length})`],
                    ["memory", "Outcomes & Overrides"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setLeftTab(id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                      leftTab === id
                        ? "bg-[#1C221E] text-[#ECE9E2] border border-[#323C36]"
                        : "text-[#8E968F] hover:text-[#ECE9E2]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {leftTab === "overlap" && (
                <div className="flex gap-1">
                  {(["all", "green", "amber", "red"] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setGraphFilter(f)}
                      className={`px-2 py-1 rounded text-[11px] font-medium border ${
                        graphFilter === f
                          ? "bg-[#D97757] border-[#D97757] text-[#140B08] font-semibold"
                          : "border-[#28312B] bg-[#151A17] text-[#8E968F] hover:text-[#ECE9E2]"
                      }`}
                    >
                      {f === "green" ? "Overlap" : f === "amber" ? "Adjacent" : f === "red" ? "Eliminated" : "All"}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 flex-1 overflow-y-auto max-h-[820px] space-y-3">
              {leftTab === "overlap" && (
                <>
                  <OverlapNetwork
                    startupName={runData?.state?.startup_profile?.name || profile.name}
                    competitors={
                      (runData?.state?.startup_profile?.competitors as string[]) ||
                      competitorsText.split(",").map((s) => s.trim()).filter(Boolean)
                    }
                    candidates={activeCandidates}
                    filter={graphFilter}
                    selectedId={selectedCand?.id || null}
                    onSelectCandidate={(c) => setSelectedCand(c)}
                  />

                  {selectedCand && (
                    <div className="rounded-xl border border-[#2A332E] bg-[#0E110F] p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-[#ECE9E2]">{selectedCand.name}</h3>
                          <p className="text-xs text-[#9CA39B] mt-0.5">
                            {selectedCand.channel_type.toUpperCase()} · Last post{" "}
                            <strong className="text-[#ECE9E2]">{selectedCand.days_inactive ?? "?"}d ago</strong> · {selectedCand.posts_per_month}/mo · HTTP{" "}
                            {selectedCand.http_status || "?"} · Reach:{" "}
                            <strong className="text-[#ECE9E2]">
                              {selectedCand.estimated_reach ? selectedCand.estimated_reach.toLocaleString() : "unknown"}
                            </strong>
                          </p>
                        </div>
                        <span
                          className={`text-[10.5px] font-bold px-2 py-0.5 rounded border ${
                            classifyTier(selectedCand) === "green"
                              ? "bg-[#112017] border-[#346A49] text-[#86DFAA]"
                              : classifyTier(selectedCand) === "amber"
                              ? "bg-[#1F1A10] border-[#6E5120] text-[#ECC26C]"
                              : "bg-[#211314] border-[#7D363A] text-[#F09496]"
                          }`}
                        >
                          {selectedCand.status}
                        </span>
                      </div>

                      {selectedCand.kill_reason && (
                        <div className="p-2.5 rounded-md bg-[#211314] border border-[#6E3438] text-xs text-[#F5D6D8]">
                          {selectedCand.kill_reason}
                        </div>
                      )}

                      {/* Verifiable Signal Breakdown */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                        <div className="p-2 rounded-md bg-[#141816] border border-[#242B27]">
                          <span className="text-[#8E968F] block text-[10.5px] uppercase">Competitor Overlap</span>
                          <strong className="text-[#86DFAA]">
                            {selectedCand.competitor_overlap.length > 0 ? selectedCand.competitor_overlap.join(", ") : "None verified"}
                          </strong>
                        </div>
                        <div className="p-2 rounded-md bg-[#141816] border border-[#242B27]">
                          <span className="text-[#8E968F] block text-[10.5px] uppercase">Cadence &amp; Recency</span>
                          <strong className="text-[#ECE9E2] font-mono">
                            {selectedCand.posts_per_month}/mo ({selectedCand.days_inactive ?? "?"}d)
                          </strong>
                        </div>
                        <div className="p-2 rounded-md bg-[#141816] border border-[#242B27]">
                          <label className="text-[#8E968F] block text-[10.5px] uppercase mb-0.5">Verified Reach (Optional)</label>
                          <input
                            type="number"
                            placeholder="unknown"
                            value={selectedCand.estimated_reach ?? ""}
                            onChange={(e) => {
                              const val = e.target.value.trim() === "" ? null : Number(e.target.value);
                              setSelectedCand({ ...selectedCand, estimated_reach: val });
                              if (val && val > 0) setNegReach(String(val));
                            }}
                            className="w-full px-2 py-0.5 rounded bg-[#0B0D0C] border border-[#2E3832] text-xs text-[#ECE9E2] font-mono"
                          />
                        </div>
                      </div>

                      {selectedCand.submission_url && (
                        <div className="p-2.5 rounded-md bg-[#121C1B] border border-[#2C4B47] text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-[#84CFC5]">Submission / Partner Page Verified:</span>
                            <a href={selectedCand.submission_url} target="_blank" rel="noreferrer" className="text-[#58A69C] font-medium hover:underline flex items-center gap-1">
                              Open URL <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                          {selectedCand.submission_guidelines && (
                            <p className="text-[11px] text-[#AEB4AD] mt-1 line-clamp-2">{selectedCand.submission_guidelines}</p>
                          )}
                        </div>
                      )}

                      {selectedCand.audience_summary && (
                        <p className="text-xs text-[#C8CBC4]">
                          <strong className="text-[#ECE9E2]">Audience Summary:</strong> {selectedCand.audience_summary}
                        </p>
                      )}

                      {/* Claim Verification Telemetry & Stripped Count */}
                      <div className="p-2.5 rounded-md bg-[#141816] border border-[#242B27] text-xs flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[#AEB4AD]">
                          Verified:{" "}
                          <strong className="text-[#86DFAA]">
                            {selectedCand.claims?.filter((cl) => cl.verified).length ??
                              selectedCand.evidence_items.filter((e) => e.http_status >= 200 && e.http_status < 400).length}
                          </strong>{" "}
                          · Unverified:{" "}
                          <strong className="text-[#ECC26C]">
                            {selectedCand.claims?.filter((cl) => !cl.verified).length ?? 0}
                          </strong>{" "}
                          · Stripped Ungrounded:{" "}
                          <strong className="text-[#F09496]">{selectedCand.stripped_claims_count ?? 0}</strong>
                          {typeof runData?.state?.stripped_quotes_count === "number" && (
                            <span className="text-[#8E968F]"> (Run total: {runData.state.stripped_quotes_count})</span>
                          )}
                        </span>
                        <span className="text-[11px] font-mono text-[#9CA39B]">
                          Source: <strong className="text-[#ECE9E2]">{selectedCand.fetch_status || "live"}</strong>
                        </span>
                      </div>

                      {/* Claim Records: Quote, URL, pubDate, fetch timestamp, badge */}
                      <div className="space-y-2">
                        {(selectedCand.claims && selectedCand.claims.length > 0
                          ? selectedCand.claims
                          : selectedCand.evidence_items.map((ev) => ({
                              quote: ev.verified_quote || ev.raw_excerpt || ev.title,
                              source_url: ev.source_url,
                              published_at: ev.published_at,
                              fetched_at: ev.fetched_at,
                              fetch_source: ev.fetch_source || selectedCand.fetch_status || "live",
                              verified: ev.http_status >= 200 && ev.http_status < 400,
                              competitor_mentioned: ev.competitor_mentioned,
                              verification_note: `HTTP ${ev.http_status || "?"}`,
                            }))
                        ).map((cl, i) => (
                          <div
                            key={i}
                            className={`p-3 rounded-lg border text-xs ${
                              cl.verified ? "bg-[#131715] border-[#252E29]" : "bg-[#201314] border-[#6E3438]"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                                  cl.verified
                                    ? "bg-[#112017] text-[#86DFAA] border-[#346A49]"
                                    : "bg-[#271516] text-[#F09496] border-[#7D363A]"
                                }`}
                              >
                                {cl.verified ? "VERIFIED" : "UNVERIFIED"}
                              </span>
                              <span className="text-[11px] font-mono text-[#8E968F]">
                                {cl.fetch_source === "cached_live" ? "cached_live" : cl.fetch_source}
                              </span>
                            </div>
                            <p className="text-[#ECE9E2] leading-relaxed">“{cl.quote}”</p>
                            <div className="text-[11px] text-[#8E968F] mt-2 flex items-center gap-3 flex-wrap font-mono">
                              <span>pubDate: {cl.published_at ? cl.published_at.slice(0, 19) : "Unavailable"}</span>
                              <span>fetched: {cl.fetched_at ? cl.fetched_at.slice(0, 19) : "Unavailable"}</span>
                              {cl.competitor_mentioned && (
                                <span className="px-1.5 py-0.5 rounded bg-[#112017] text-[#86DFAA] border border-[#346A49] font-sans font-semibold">
                                  Mentions {cl.competitor_mentioned}
                                </span>
                              )}
                              {cl.source_url && (
                                <a href={cl.source_url} target="_blank" rel="noreferrer" className="text-[#E28A6C] hover:underline truncate max-w-[240px]">
                                  {cl.source_url} ↗
                                </a>
                              )}
                            </div>
                            {cl.verification_note && (
                              <div className="text-[10.5px] text-[#6D756E] mt-1">{cl.verification_note}</div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {leftTab === "stream" && (
                <div className="space-y-2">
                  {logs.map((l, idx) => (
                    <div key={idx} className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[#0E110F] border border-[#242B27]">
                      <Bot className="w-4 h-4 text-[#D97757] shrink-0 mt-0.5" />
                      <div>
                        <span className="text-[10.5px] font-mono font-bold uppercase text-[#E28A6C]">{l.stage}</span>
                        <p className="text-xs text-[#C8CBC4] mt-0.5">{l.message}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {leftTab === "memory" && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#C8CBC4] mb-2">
                      Partner Outcome Logging &amp; Prediction Calibration
                    </h3>
                    {outcomes.length === 0 ? (
                      <p className="text-xs text-[#8E968F]">Approved partners appear here to log actual replies, published features &amp; signups against founder predictions.</p>
                    ) : (
                      <div className="space-y-2">
                        {outcomes.map((o) => {
                          const pid = String(o.partner_id);
                          const draft = outcomeDrafts[pid] || {
                            status: String(o.status || "pitched"),
                            signups_driven: Number(o.signups_driven || 0),
                            notes: String(o.notes || ""),
                          };
                          return (
                            <div key={pid} className="p-3 rounded-lg bg-[#0E110F] border border-[#242B27] text-xs space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-[#ECE9E2] truncate">{String(o.partner_name)}</span>
                                <span className="text-[11px] text-[#9CA39B] font-mono">
                                  Predicted: <strong className="text-[#84CFC5]">{String(o.predicted_outcome || "—")}</strong> ({String(o.predicted_signups ?? 0)} signups)
                                </span>
                              </div>
                              <div className="grid grid-cols-12 gap-1.5 items-center">
                                <select
                                  value={draft.status}
                                  onChange={(e) => setOutcomeDrafts({ ...outcomeDrafts, [pid]: { ...draft, status: e.target.value } })}
                                  className="col-span-3 px-2 py-1.5 rounded bg-[#141816] border border-[#2C3530] text-xs text-[#ECE9E2]"
                                >
                                  <option value="pitched">pitched</option>
                                  <option value="replied">replied</option>
                                  <option value="published">published</option>
                                  <option value="declined">declined</option>
                                </select>
                                <input
                                  type="number"
                                  min={0}
                                  value={draft.signups_driven}
                                  onChange={(e) => setOutcomeDrafts({ ...outcomeDrafts, [pid]: { ...draft, signups_driven: Number(e.target.value) } })}
                                  className="col-span-2 px-2 py-1.5 rounded bg-[#141816] border border-[#2C3530] text-xs font-mono text-[#ECE9E2]"
                                  title="Actual signups driven"
                                />
                                <input
                                  value={draft.notes}
                                  onChange={(e) => setOutcomeDrafts({ ...outcomeDrafts, [pid]: { ...draft, notes: e.target.value } })}
                                  placeholder="Outcome notes..."
                                  className="col-span-5 px-2 py-1.5 rounded bg-[#141816] border border-[#2C3530] text-xs text-[#ECE9E2]"
                                />
                                <button
                                  onClick={async () => {
                                    const resp = await fetch("/api/outcomes", {
                                      method: "POST",
                                      headers: { "Content-Type": "application/json" },
                                      body: JSON.stringify({
                                        run_id: String(o.run_id || runId || "manual"),
                                        partner_id: pid,
                                        partner_name: String(o.partner_name),
                                        partner_key: String(o.partner_key),
                                        channel_type: String(o.channel_type),
                                        utm_campaign: String(o.utm_campaign || ""),
                                        status: draft.status,
                                        signups_driven: draft.signups_driven,
                                        notes: draft.notes,
                                      }),
                                    });
                                    if (resp.ok) {
                                      const res = await resp.json();
                                      setOutcomes(res.outcomes || []);
                                    }
                                  }}
                                  className="col-span-2 px-2 py-1.5 rounded bg-[#D97757] hover:bg-[#E2886B] text-[#140B08] font-bold text-xs"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#C8CBC4] mb-2">
                      Human Override Audit Log ({overrideLogs.length})
                    </h3>
                    {overrideLogs.length === 0 ? (
                      <p className="text-xs text-[#8E968F]">Every founder override of a Critic flag or veto of a passed recommendation is logged here.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {overrideLogs.map((ol, idx) => (
                          <div key={idx} className="p-2.5 rounded-lg bg-[#1A160E] border border-[#5B441C] text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <strong className="text-[#ECE9E2]">{String(ol.partner_name)}</strong>
                              <span className="px-2 py-0.5 rounded bg-[#0E110F] border border-[#6E5120] text-[#ECC26C] text-[11px] font-semibold">
                                AI: {String(ol.ai_verdict)} → Human: {String(ol.founder_action)}
                              </span>
                            </div>
                            <div className="text-[#C8CBC4] mt-1">Rationale: {String(ol.rationale)}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#C8CBC4] mb-2">Outside-Tester Timing Log</h3>
                    <div className="grid grid-cols-4 gap-2 mb-2">
                      <input value={tLabel} onChange={(e) => setTLabel(e.target.value)} placeholder="Tester #1" className="px-2.5 py-1.5 rounded bg-[#0E110F] border border-[#2C3530] text-xs" />
                      <input value={tStartup} onChange={(e) => setTStartup(e.target.value)} placeholder="Startup" className="px-2.5 py-1.5 rounded bg-[#0E110F] border border-[#2C3530] text-xs" />
                      <input type="number" value={tManual} onChange={(e) => setTManual(Number(e.target.value))} className="px-2.5 py-1.5 rounded bg-[#0E110F] border border-[#2C3530] text-xs font-mono" title="Manual mins" />
                      <input type="number" value={tAgent} onChange={(e) => setTAgent(Number(e.target.value))} className="px-2.5 py-1.5 rounded bg-[#0E110F] border border-[#2C3530] text-xs font-mono" title="ReachBridge mins" />
                    </div>
                    <div className="flex gap-2 mb-2">
                      <input value={tFeedback} onChange={(e) => setTFeedback(e.target.value)} placeholder="Unassisted feedback..." className="flex-1 px-2.5 py-1.5 rounded bg-[#0E110F] border border-[#2C3530] text-xs" />
                      <button
                        onClick={async () => {
                          const resp = await fetch("/api/testers", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              tester_label: tLabel || "Tester",
                              startup_tested: tStartup || profile.name,
                              manual_mins: tManual,
                              agent_mins: tAgent,
                              completed_unassisted: true,
                              feedback: tFeedback,
                            }),
                          });
                          const d = await resp.json();
                          setTesters(d.tester_logs || []);
                        }}
                        className="px-3 py-1.5 rounded bg-[#D97757] text-xs font-bold text-[#140B08]"
                      >
                        Log
                      </button>
                    </div>
                    {testers.map((t, i) => (
                      <div key={i} className="text-xs text-[#C8CBC4] py-1 border-b border-[#222824]">
                        <strong>{String(t.tester_label)}</strong> ({String(t.startup_tested)}): {String(t.manual_mins)}m manual → {String(t.agent_mins)}m ReachBridge
                      </div>
                    ))}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#C8CBC4]">AI Telemetry Disclosure</h3>
                      {threadId && (
                        <a href={`/api/threads/${threadId}/export/disclosure`} className="text-xs text-[#E28A6C] hover:underline flex items-center gap-1 font-medium">
                          <Download className="w-3 h-3" /> Export .md
                        </a>
                      )}
                    </div>
                    <pre className="p-3 rounded-lg bg-[#0B0D0C] border border-[#242B27] text-[11px] font-mono text-[#AEB4AD] whitespace-pre-wrap max-h-52 overflow-auto">
                      {disclosureMd || "Run or load a scan to generate exact model & token telemetry."}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT PANE */}
          <div className="xl:col-span-6 rounded-xl border border-[#242B27] bg-[#121614] overflow-hidden flex flex-col min-h-[660px] shadow-sm">
            <div className="px-4 py-2.5 border-b border-[#242B27] bg-[#0F1311] flex items-center justify-between gap-2 flex-wrap">
              <div className="flex gap-1">
                {(
                  [
                    ["gate", "Human Checkpoint"],
                    ["studio", `Outreach Kits (${approvedPairs.length})`],
                    ["negotiate", "Break-Even Calculator"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setRightTab(id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                      rightTab === id
                        ? "bg-[#1C221E] text-[#ECE9E2] border border-[#323C36]"
                        : "text-[#8E968F] hover:text-[#ECE9E2]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {approvedPairs.length > 0 && threadId && (
                <div className="flex gap-1.5">
                  <a href={`/api/threads/${threadId}/export/md`} className="px-2.5 py-1 rounded bg-[#181D1A] hover:bg-[#222925] border border-[#2C3530] text-[11px] font-semibold text-[#ECE9E2]">
                    Export .md
                  </a>
                  <a href={`/api/threads/${threadId}/export/csv`} className="px-2.5 py-1 rounded bg-[#181D1A] hover:bg-[#222925] border border-[#2C3530] text-[11px] font-semibold text-[#ECE9E2]">
                    Export .csv
                  </a>
                </div>
              )}
            </div>

            <div className="p-4 flex-1 overflow-y-auto max-h-[820px] space-y-3">
              {rightTab === "gate" && (
                <>
                  {runData?.state?.margin_limits && (
                    <div className="p-2.5 rounded-lg bg-[#1A160E] border border-[#5B441C] text-xs text-[#EBD08D] flex items-center justify-between flex-wrap gap-2">
                      <span>
                        <strong>Margin Guardrails:</strong> Max CPA <strong>€{runData.state.margin_limits.max_safe_cpa_eur}</strong> · Max Rev-Share{" "}
                        <strong>{runData.state.margin_limits.max_safe_rev_share_pct}%</strong> · Stripped Claims:{" "}
                        <strong className="text-[#F09496]">{runData.state.stripped_quotes_count ?? 0}</strong>
                      </span>
                      <span className="font-mono text-[11px] text-[#FBF2DF] font-semibold">
                        Focus Budget: {totalAllocatedMins}/{budgetMins} mins
                      </span>
                    </div>
                  )}

                  {Object.keys(draftDecisions).length > 0 && (
                    <div className="w-full h-2 rounded-full bg-[#0B0D0C] border border-[#242B27] overflow-hidden">
                      <div
                        className={`h-full transition-all ${totalAllocatedMins > budgetMins ? "bg-[#E26D70]" : "bg-[#D97757]"}`}
                        style={{ width: `${Math.min(100, Math.round((totalAllocatedMins / Math.max(1, budgetMins)) * 100))}%` }}
                      />
                    </div>
                  )}

                  {activeDebates.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#AEB4AD] flex items-center gap-1.5">
                        <Flame className="w-3.5 h-3.5 text-[#D97757]" />
                        Strategist ↔ Critic Firewall Audit ({activeDebates.length})
                      </div>
                      {activeDebates.map((d, idx) => {
                        const c = activeCandidates.find((x) => x.id === d.partner_id);
                        const issues = [...(d.deterministic_violations || []), ...(d.critic_issues || [])];
                        return (
                          <div key={idx} className="p-2.5 rounded-lg bg-[#0E110F] border border-[#242B27] text-xs">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-[#ECE9E2]">
                                Round {d.iteration} · {c?.name || d.partner_id}
                              </span>
                              <span
                                className={`text-[10.5px] font-bold px-2 py-0.5 rounded border ${
                                  d.passed ? "bg-[#112017] border-[#346A49] text-[#86DFAA]" : "bg-[#1F1A10] border-[#6E5120] text-[#ECC26C]"
                                }`}
                              >
                                {d.passed ? "PASSED" : "FLAGGED"}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono text-[#7D857E] mt-0.5">
                              {d.strategist_model} ↔ {d.critic_model}
                            </div>
                            {issues.length > 0 && (
                              <div className="grid grid-cols-2 gap-2 mt-2">
                                <div className="p-2 rounded bg-[#211314] border border-[#6E3438] text-[#F5D6D8] text-[11px]">
                                  <strong>Issues:</strong> {issues.join(" · ")}
                                </div>
                                <div className="p-2 rounded bg-[#112017] border border-[#346A49] text-[#DCF2E4] text-[11px]">
                                  <strong>Fix:</strong> {d.revision_instructions || "Enforced citation & margin cap."}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {status === "completed" ? (
                    <div className="p-3 rounded-lg bg-[#112017] border border-[#346A49] text-xs text-[#DCF2E4] flex items-center justify-between">
                      <span className="flex items-center gap-2 font-medium">
                        <CheckCircle2 className="w-4 h-4 text-[#63C184]" /> Human decisions committed in SQLite.
                      </span>
                      <button onClick={() => setRightTab("studio")} className="font-semibold text-[#86DFAA] hover:underline flex items-center gap-1">
                        View Outreach Kits <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : Object.keys(draftDecisions).length === 0 ? (
                    <div className="h-[320px] rounded-lg border border-dashed border-[#2C342F] bg-[#0D100E] flex flex-col items-center justify-center text-center p-6">
                      <UserCheck className="w-7 h-7 text-[#D49B38]/80 mb-2" />
                      <p className="text-sm font-semibold text-[#ECE9E2]">Human Decision Checkpoint</p>
                      <p className="text-xs text-[#8D948D] max-w-sm mt-1">
                        When verification finishes, review each partner’s Case For / Against / Unverified brief, lock offer terms, log your expected outcome prediction, and approve outreach.
                      </p>
                    </div>
                  ) : (
                    <>
                      {Object.entries(runData?.state?.proposals || {}).map(([cid, prop]) => {
                        const cand = activeCandidates.find((c) => c.id === cid);
                        const dec = draftDecisions[cid];
                        if (!dec) return null;
                        const flagged = cand?.status === "killed_critic";
                        const wc = dec.edited_pitch.trim().split(/\s+/).filter(Boolean).length;
                        const brief = runData?.state?.decision_briefs?.[cid];

                        return (
                          <div key={cid} className={`p-4 rounded-xl bg-[#0E110F] border ${flagged ? "border-[#7D363A]" : "border-[#262E29]"} space-y-3`}>
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <h4 className="text-sm font-bold text-[#ECE9E2]">
                                  {cand?.name || cid}{" "}
                                  <span className="text-[#8E968F] font-normal text-xs">
                                    ({cand?.channel_type}) · {cand?.competitor_overlap?.length || 0} overlap · {cand?.days_inactive ?? "?"}d ago · Reach:{" "}
                                    {cand?.estimated_reach ? cand.estimated_reach.toLocaleString() : "unknown"}
                                  </span>
                                </h4>
                              </div>
                              <span
                                className={`text-[10.5px] font-bold px-2 py-0.5 rounded border ${
                                  flagged ? "bg-[#211314] border-[#7D363A] text-[#F09496]" : "bg-[#112017] border-[#346A49] text-[#86DFAA]"
                                }`}
                              >
                                {flagged ? "CRITIC FLAGGED" : "PASS"}
                              </span>
                            </div>

                            {flagged && cand?.kill_reason && (
                              <div className="p-2 rounded-md bg-[#211314] border border-[#6E3438] text-xs text-[#F5D6D8] flex items-center gap-1.5">
                                <ShieldAlert className="w-4 h-4 shrink-0 text-[#E26D70]" /> {cand.kill_reason}
                              </div>
                            )}

                            {brief && (
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                                <div className="p-2.5 rounded-lg bg-[#112017] border border-[#2A543A]">
                                  <div className="font-bold uppercase text-[10px] text-[#86DFAA] mb-1">Case For</div>
                                  <ul className="list-disc pl-3.5 space-y-0.5 text-[#D8EBDF]">
                                    {(brief.case_for || []).map((item, idx) => <li key={idx}>{item}</li>)}
                                  </ul>
                                </div>
                                <div className="p-2.5 rounded-lg bg-[#211314] border border-[#5B2B2E]">
                                  <div className="font-bold uppercase text-[10px] text-[#F09496] mb-1">Case Against</div>
                                  <ul className="list-disc pl-3.5 space-y-0.5 text-[#F4DCDE]">
                                    {(brief.case_against || []).length > 0
                                      ? brief.case_against.map((item, idx) => <li key={idx}>{item}</li>)
                                      : <li>No deterministic/Critic flags.</li>}
                                  </ul>
                                </div>
                                <div className="p-2.5 rounded-lg bg-[#1A160E] border border-[#5B441C]">
                                  <div className="font-bold uppercase text-[10px] text-[#ECC26C] mb-1">Unverified / Unknown</div>
                                  <ul className="list-disc pl-3.5 space-y-0.5 text-[#F1E2BF]">
                                    {(brief.unverified_claims || []).length > 0
                                      ? brief.unverified_claims.map((item, idx) => <li key={idx}>{item}</li>)
                                      : <li>All claims verified from live HTTP 200 sources.</li>}
                                  </ul>
                                </div>
                              </div>
                            )}

                            {cand?.claims && cand.claims.length > 0 && (
                              <div className="p-2.5 rounded-lg bg-[#141816] border border-[#242B27] text-xs space-y-1">
                                <div className="flex items-center justify-between">
                                  <span className="font-semibold text-[#C8CBC4] text-[11px]">
                                    Primary Claim ({cand.claims.filter((x) => x.verified).length} verified · {cand.stripped_claims_count ?? 0} stripped)
                                  </span>
                                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase border ${cand.claims[0].verified ? "bg-[#112017] border-[#346A49] text-[#86DFAA]" : "bg-[#211314] border-[#7D363A] text-[#F09496]"}`}>
                                    {cand.claims[0].verified ? "VERIFIED" : "UNVERIFIED"}
                                  </span>
                                </div>
                                <div className="text-[#ECE9E2]">“{cand.claims[0].quote}”</div>
                                <div className="text-[10.5px] font-mono text-[#8E968F] flex flex-wrap gap-2.5">
                                  <span>pubDate: {cand.claims[0].published_at ? cand.claims[0].published_at.slice(0, 19) : "Unavailable"}</span>
                                  <span>fetched: {cand.claims[0].fetched_at ? cand.claims[0].fetched_at.slice(0, 19) : "Unavailable"}</span>
                                  {cand.claims[0].source_url && (
                                    <a href={cand.claims[0].source_url} target="_blank" rel="noreferrer" className="text-[#E28A6C] hover:underline">
                                      Source ↗
                                    </a>
                                  )}
                                </div>
                              </div>
                            )}

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              <div>
                                <label className="block text-[10px] uppercase font-semibold text-[#8E968F] mb-1">Action</label>
                                <select
                                  value={dec.decision}
                                  onChange={(e) => setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, decision: e.target.value as HumanDecision["decision"] } })}
                                  className="w-full px-2 py-1.5 rounded bg-[#141816] border border-[#2C3530] text-xs text-[#ECE9E2]"
                                >
                                  <option value="approve">Approve</option>
                                  {flagged && <option value="override_approve">Override &amp; Approve</option>}
                                  <option value="reject">Reject</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[10px] uppercase font-semibold text-[#8E968F] mb-1">Offer Structure</label>
                                <select
                                  value={dec.offer_type}
                                  onChange={(e) => setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, offer_type: e.target.value } })}
                                  className="w-full px-2 py-1.5 rounded bg-[#141816] border border-[#2C3530] text-xs text-[#ECE9E2]"
                                >
                                  <option>Zero-Cash Swap</option>
                                  <option>Capped Rev-Share</option>
                                  <option>Performance Bounty</option>
                                  <option>Free Community Accounts</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[10px] uppercase font-semibold text-[#8E968F] mb-1">Terms</label>
                                <input
                                  value={dec.offer_value}
                                  onChange={(e) => setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, offer_value: e.target.value } })}
                                  className="w-full px-2 py-1.5 rounded bg-[#141816] border border-[#2C3530] text-xs text-[#ECE9E2]"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] uppercase font-semibold text-[#8E968F] mb-1">Mins Budget</label>
                                <input
                                  type="number"
                                  min={5}
                                  max={180}
                                  value={dec.allocated_minutes}
                                  onChange={(e) => setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, allocated_minutes: Number(e.target.value) } })}
                                  className="w-full px-2 py-1.5 rounded bg-[#141816] border border-[#2C3530] text-xs font-mono text-[#ECE9E2]"
                                />
                              </div>
                            </div>

                            <div>
                              <div className="flex items-center justify-between text-[11px] text-[#8E968F] mb-1">
                                <span>
                                  Outreach Email (<strong className={wc > runParams.max_pitch_words ? "text-[#F09496]" : "text-[#ECE9E2]"}>{wc}/{runParams.max_pitch_words} words</strong> · Cites <em>{prop.cited_episode_title.slice(0, 42)}</em>)
                                </span>
                                <button
                                  onClick={() => setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, edited_pitch: prop.pitch_body } })}
                                  className="flex items-center gap-1 text-[#8E968F] hover:text-[#ECE9E2]"
                                >
                                  <RotateCcw className="w-3 h-3" /> Reset
                                </button>
                              </div>
                              <textarea
                                rows={3}
                                value={dec.edited_pitch}
                                onChange={(e) => setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, edited_pitch: e.target.value } })}
                                className="w-full px-2.5 py-2 rounded-md bg-[#141816] border border-[#2C3530] text-xs text-[#ECE9E2]"
                              />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <div>
                                <label className="block text-[10px] uppercase font-semibold text-[#8E968F] mb-1">Outcome Prediction</label>
                                <select
                                  value={dec.predicted_outcome}
                                  onChange={(e) => setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, predicted_outcome: e.target.value as HumanDecision["predicted_outcome"] } })}
                                  className="w-full px-2 py-1.5 rounded bg-[#141816] border border-[#2C3530] text-xs text-[#ECE9E2]"
                                >
                                  <option value="replied">Expect Reply</option>
                                  <option value="published">Expect Publish / Feature</option>
                                  <option value="no_reply">Low Reply Odds</option>
                                  <option value="declined">Likely Declined</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[10px] uppercase font-semibold text-[#8E968F] mb-1">Predicted Paid Signups</label>
                                <input
                                  type="number"
                                  min={0}
                                  max={1000}
                                  value={dec.predicted_signups}
                                  onChange={(e) => setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, predicted_signups: Number(e.target.value) } })}
                                  className="w-full px-2 py-1.5 rounded bg-[#141816] border border-[#2C3530] text-xs font-mono text-[#ECE9E2]"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] uppercase font-semibold text-[#8E968F] mb-1">Decision Rationale</label>
                                <input
                                  value={dec.rationale}
                                  onChange={(e) => setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, rationale: e.target.value } })}
                                  className="w-full px-2.5 py-1.5 rounded bg-[#141816] border border-[#2C3530] text-xs text-[#ECE9E2]"
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      {checkpointError && (
                        <div className="p-2.5 rounded-md bg-[#211314] border border-[#6E3438] text-xs text-[#F5D6D8] flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 shrink-0" /> {checkpointError}
                        </div>
                      )}

                      <button
                        onClick={handleResumeGraph}
                        disabled={resuming}
                        className="w-full py-2.5 rounded-lg bg-[#D97757] hover:bg-[#E2886B] text-xs font-bold text-[#140B08] transition-colors"
                      >
                        {resuming ? "Persisting Decisions & Generating Kits..." : "Lock Decisions & Resume LangGraph"}
                      </button>
                    </>
                  )}
                </>
              )}

              {rightTab === "studio" && (
                <>
                  {approvedPairs.length === 0 ? (
                    <div className="h-[320px] rounded-lg border border-dashed border-[#2C342F] bg-[#0D100E] flex flex-col items-center justify-center text-center p-6">
                      <Mail className="w-7 h-7 text-[#D97757]/80 mb-2" />
                      <p className="text-sm font-semibold text-[#ECE9E2]">Outreach &amp; Partner Kit Studio</p>
                      <p className="text-xs text-[#8D948D] max-w-sm mt-1">
                        Approve partners at the Human Checkpoint to generate verified outreach drafts, 50-word newsletter blurbs, talking points, UTM attribution URLs, and CSV/Markdown exports.
                      </p>
                    </div>
                  ) : (
                    approvedPairs.map(({ cand, prop, dec }) => {
                      const base = runData?.state?.startup_profile?.url || "https://example.com";
                      const utm = `${base}${base.includes("?") ? "&" : "?"}utm_source=reachbridge&utm_medium=partner&utm_campaign=${encodeURIComponent(prop.utm_campaign)}`;
                      return (
                        <div key={cand.id} className="rounded-xl border border-[#262E29] bg-[#0E110F] overflow-hidden">
                          <div className="px-4 py-2.5 bg-[#151A17] border-b border-[#242B27] flex items-center justify-between">
                            <div className="flex items-center gap-2 text-xs font-bold text-[#ECE9E2]">
                              <Mail className="w-3.5 h-3.5 text-[#D97757]" />
                              <span>{cand.name}</span>
                              <span className="px-2 py-0.5 rounded bg-[#112017] border border-[#346A49] text-[#86DFAA] text-[10.5px]">
                                {dec.deal_format}
                              </span>
                            </div>
                            <button
                              onClick={() => handleCopy(cand.id, dec.edited_pitch)}
                              className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#1E2420] hover:bg-[#2A332D] border border-[#323C36] text-[11px] font-semibold text-[#ECE9E2]"
                            >
                              <Copy className="w-3 h-3" /> {copiedId === cand.id ? "Copied" : "Copy Pitch"}
                            </button>
                          </div>
                          <div className="px-4 py-2.5 border-b border-[#242B27] text-xs text-[#9CA39B] space-y-1">
                            <div>
                              <strong className="text-[#ECE9E2]">Submission / URL:</strong>{" "}
                              <a href={cand.submission_url || cand.homepage_url} target="_blank" rel="noreferrer" className="text-[#E28A6C] hover:underline">
                                {cand.submission_url || cand.homepage_url}
                              </a>
                            </div>
                            <div><strong className="text-[#ECE9E2]">Subject:</strong> {prop.pitch_subject}</div>
                            <div><strong className="text-[#ECE9E2]">Attribution URL:</strong> <code className="text-[#84CFC5] bg-[#141816] px-1.5 py-0.5 rounded">{utm}</code></div>
                            <div><strong className="text-[#ECE9E2]">Founder Prediction:</strong> {dec.predicted_outcome} ({dec.predicted_signups} paid signups)</div>
                          </div>
                          <div className="p-4 text-xs text-[#ECE9E2] whitespace-pre-wrap leading-relaxed">{dec.edited_pitch}</div>
                          <div className="px-4 py-3 bg-[#141816] border-t border-[#242B27] text-xs space-y-1.5">
                            <div className="text-[10.5px] font-bold uppercase text-[#E28A6C]">
                              Partner Kit ({dec.offer_type}: {dec.offer_value})
                            </div>
                            <p className="text-[#C8CBC4]">{prop.newsletter_blurb}</p>
                            <ul className="list-disc pl-4 text-[#9CA39B] text-[11.5px] space-y-0.5">
                              {prop.talking_points.map((tp, i) => <li key={i}>{tp}</li>)}
                            </ul>
                            <div className="text-[11px] text-[#9CA39B] pt-1">
                              <strong className="text-[#ECE9E2]">Day-5 Follow-Up:</strong> {prop.day5_followup}
                            </div>
                            <div className="text-[11px] text-[#9CA39B]">
                              <strong className="text-[#ECE9E2]">Day-12 Follow-Up:</strong> {prop.day12_followup}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </>
              )}

              {rightTab === "negotiate" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[10.5px] uppercase font-semibold text-[#8E968F] mb-1">Partner</label>
                      <input value={negPartner} onChange={(e) => setNegPartner(e.target.value)} className="w-full px-2.5 py-1.5 rounded bg-[#0D100E] border border-[#2C3530] text-xs text-[#ECE9E2]" />
                    </div>
                    <div>
                      <label className="block text-[10.5px] uppercase font-semibold text-[#8E968F] mb-1">Flat Fee Ask (€)</label>
                      <input type="number" value={negFee} onChange={(e) => setNegFee(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0D100E] border border-[#2C3530] text-xs font-mono text-[#ECE9E2]" />
                    </div>
                    <div>
                      <label className="block text-[10.5px] uppercase font-semibold text-[#8E968F] mb-1">Rev-Share (%)</label>
                      <input type="number" value={negRev} onChange={(e) => setNegRev(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0D100E] border border-[#2C3530] text-xs font-mono text-[#ECE9E2]" />
                    </div>
                    <div>
                      <label className="block text-[10.5px] uppercase font-semibold text-[#8E968F] mb-1">Reach (unknown if blank)</label>
                      <input type="number" step={500} placeholder="unknown" value={negReach} onChange={(e) => setNegReach(e.target.value)} className="w-full px-2.5 py-1.5 rounded bg-[#0D100E] border border-[#2C3530] text-xs font-mono text-[#ECE9E2]" />
                    </div>
                    <div>
                      <label className="block text-[10.5px] uppercase font-semibold text-[#8E968F] mb-1">Assumed CTR (%)</label>
                      <input type="number" step={0.2} value={negCtr} onChange={(e) => setNegCtr(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0D100E] border border-[#2C3530] text-xs font-mono text-[#ECE9E2]" />
                    </div>
                    <div>
                      <label className="block text-[10.5px] uppercase font-semibold text-[#8E968F] mb-1">Assumed Conv (%)</label>
                      <input type="number" step={0.2} value={negConv} onChange={(e) => setNegConv(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0D100E] border border-[#2C3530] text-xs font-mono text-[#ECE9E2]" />
                    </div>
                  </div>
                  <textarea rows={2} value={negReply} onChange={(e) => setNegReply(e.target.value)} className="w-full px-2.5 py-1.5 rounded bg-[#0D100E] border border-[#2C3530] text-xs text-[#ECE9E2]" />

                  {parsedNegReach && parsedNegReach > 0 ? (
                    <ProfitChart
                      reach={parsedNegReach}
                      ctrPct={negCtr}
                      ltvEur={profile.ltv_eur}
                      marginPct={profile.gross_margin_pct}
                      askedFee={negFee}
                      maxSafeFee={negResult?.max_safe_flat_fee_eur ?? Math.round(parsedNegReach * (negCtr / 100) * (negConv / 100) * profile.ltv_eur * (profile.gross_margin_pct / 100) * (1 - runParams.risk_buffer))}
                    />
                  ) : (
                    <div className="p-3 rounded-lg border border-dashed border-[#6E5120] bg-[#1A160E] text-xs text-[#EBD08D]">
                      <strong>Reach is “unknown”.</strong> ReachBridge does not invent audience numbers. Enter founder-verified reach above to generate expected ROI and the CTR × Conversion sensitivity table, or compute required break-even paid signups below.
                    </div>
                  )}

                  {negError && (
                    <div className="p-2 rounded bg-[#211314] border border-[#6E3438] text-xs text-[#F5D6D8]">{negError}</div>
                  )}

                  <button onClick={handleNegotiate} className="w-full py-2 rounded-lg bg-[#D97757] hover:bg-[#E2886B] text-xs font-bold text-[#140B08] flex items-center justify-center gap-1.5">
                    <Calculator className="w-3.5 h-3.5" /> Compute Break-Even &amp; Sensitivity Table
                  </button>

                  {negResult && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div className="p-2.5 rounded-lg bg-[#0E110F] border border-[#242B27]">
                          <div className="text-[10px] text-[#8E968F] uppercase font-semibold">Break-Even Signups</div>
                          <div className="font-bold font-mono text-[#ECE9E2] mt-0.5">{negResult.required_break_even_signups}</div>
                        </div>
                        <div className="p-2.5 rounded-lg bg-[#0E110F] border border-[#242B27]">
                          <div className="text-[10px] text-[#8E968F] uppercase font-semibold">Break-Even Conv %</div>
                          <div className="font-bold font-mono text-[#E28A6C] mt-0.5">
                            {negResult.required_break_even_conv_pct !== null && negResult.required_break_even_conv_pct !== undefined
                              ? `${negResult.required_break_even_conv_pct}% (Safe: ${negResult.required_safe_conv_pct}%)`
                              : "Requires reach"}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-lg bg-[#0E110F] border border-[#242B27]">
                          <div className="text-[10px] text-[#8E968F] uppercase font-semibold">Max Safe Flat Fee</div>
                          <div className="font-bold font-mono text-[#86DFAA] mt-0.5">
                            {negResult.max_safe_flat_fee_eur !== null && negResult.max_safe_flat_fee_eur !== undefined
                              ? `€${negResult.max_safe_flat_fee_eur}`
                              : "unknown reach"}
                          </div>
                        </div>
                      </div>

                      <div className={`p-3 rounded-lg border text-xs ${negResult.is_profitable_at_ask ? "bg-[#112017] border-[#346A49] text-[#DCF2E4]" : "bg-[#211314] border-[#6E3438] text-[#F5D6D8]"}`}>
                        {negResult.recommendation}
                      </div>

                      {negResult.sensitivity_table && negResult.sensitivity_table.length > 0 && (
                        <div className="rounded-lg border border-[#242B27] bg-[#0D100E] overflow-x-auto">
                          <table className="w-full text-[11px] text-left">
                            <thead className="bg-[#151A17] border-b border-[#242B27] text-[#9CA39B] uppercase text-[10px]">
                              <tr>
                                <th className="px-2.5 py-2">CTR</th>
                                <th className="px-2.5 py-2">Conv</th>
                                <th className="px-2.5 py-2">Clicks</th>
                                <th className="px-2.5 py-2">Signups</th>
                                <th className="px-2.5 py-2">Gross Profit</th>
                                <th className="px-2.5 py-2">Net vs Ask</th>
                                <th className="px-2.5 py-2">Buffer ({Math.round((1 - runParams.risk_buffer) * 100)}%)</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#1E2420] text-[#C8CBC4] font-mono">
                              {negResult.sensitivity_table.map((row, idx) => (
                                <tr key={idx} className={row.within_safe_buffer ? "bg-[#112017]/60" : ""}>
                                  <td className="px-2.5 py-1.5">{row.ctr_pct}%</td>
                                  <td className="px-2.5 py-1.5">{row.conv_pct}%</td>
                                  <td className="px-2.5 py-1.5">{row.expected_clicks}</td>
                                  <td className="px-2.5 py-1.5">{row.expected_paid_signups}</td>
                                  <td className="px-2.5 py-1.5">€{row.expected_gross_profit_eur}</td>
                                  <td className={`px-2.5 py-1.5 font-semibold ${row.net_profit_eur >= 0 ? "text-[#86DFAA]" : "text-[#F09496]"}`}>
                                    €{row.net_profit_eur}
                                  </td>
                                  <td className="px-2.5 py-1.5 font-sans font-semibold">{row.within_safe_buffer ? "PASS" : "NO"}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {negResult.counter_draft && (
                        <div className="p-3 rounded-lg bg-[#0E110F] border border-[#242B27] text-xs">
                          <div className="font-bold text-[#ECE9E2] mb-1">{negResult.counter_draft.reply_subject}</div>
                          <p className="text-[#C8CBC4]">{negResult.counter_draft.reply_body}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Slide-Over Settings / Node Trace Drawer */}
      {drawer && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex justify-end" onClick={() => setDrawer(null)}>
          <div className="w-full max-w-md h-full bg-[#121614] border-l border-[#28312B] p-5 overflow-y-auto shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#242B27]">
              <h2 className="text-sm font-bold text-[#ECE9E2]">{drawer.title}</h2>
              <button onClick={() => setDrawer(null)} className="p-1 rounded hover:bg-[#1E2420] text-[#8E968F]">
                <X className="w-4 h-4" />
              </button>
            </div>

            {drawer.kind === "settings" ? (
              <div className="space-y-3 text-xs">
                <p className="text-[#9CA39B]">
                  Configure <strong>any</strong> zero-cost provider: Groq, Google AI Studio, OpenRouter (:free), Hugging Face, local Ollama, or Zero-Key Extractive NLP fallback.
                </p>
                {(
                  [
                    ["groq", "Groq API Key (Free Tier)"],
                    ["gemini", "Google AI Studio Key (Free Tier)"],
                    ["openrouter", "OpenRouter API Key (:free models)"],
                    ["huggingface", "Hugging Face Token (Free Inference)"],
                  ] as const
                ).map(([k, label]) => (
                  <div key={k}>
                    <label className="block text-[10.5px] uppercase text-[#8E968F] font-semibold mb-1">{label}</label>
                    <input
                      type="password"
                      value={creds[k]}
                      onChange={(e) => setCreds({ ...creds, [k]: e.target.value })}
                      placeholder={`Optional ${k} key`}
                      className="w-full px-3 py-1.5 rounded-md bg-[#0B0D0C] border border-[#2C3530] text-xs text-[#ECE9E2]"
                    />
                  </div>
                ))}
                <div>
                  <label className="block text-[10.5px] uppercase text-[#8E968F] font-semibold mb-1">Local Ollama URL</label>
                  <input value={creds.ollama_url} onChange={(e) => setCreds({ ...creds, ollama_url: e.target.value })} className="w-full px-3 py-1.5 rounded-md bg-[#0B0D0C] border border-[#2C3530] text-xs font-mono text-[#ECE9E2]" />
                </div>
                <label className="flex items-center gap-2 text-[#C8CBC4]">
                  <input type="checkbox" checked={creds.use_local_ollama} onChange={(e) => setCreds({ ...creds, use_local_ollama: e.target.checked })} />
                  Enable local Ollama execution
                </label>
                <label className="flex items-center gap-2 text-[#C8CBC4]">
                  <input type="checkbox" checked={creds.allow_zero_key_fallback} onChange={(e) => setCreds({ ...creds, allow_zero_key_fallback: e.target.checked })} />
                  Enable Zero-Key Extractive NLP Fallback if no keys exist
                </label>
                <button
                  onClick={() => verifyProviders(creds)}
                  className="w-full py-2 rounded-md bg-[#D97757] hover:bg-[#E2886B] text-[#140B08] font-bold"
                >
                  Verify Providers
                </button>
              </div>
            ) : (
              <pre className="p-3 rounded-lg bg-[#0B0D0C] border border-[#242B27] text-[11px] font-mono text-[#C8CBC4] whitespace-pre-wrap">
                {JSON.stringify(
                  drawer.nodeId === "strategist" || drawer.nodeId === "critic"
                    ? activeDebates
                    : drawer.nodeId === "checkpoint"
                    ? { status, margin_limits: runData?.state?.margin_limits, decisions: runData?.state?.human_decisions, usage: activeUsage }
                    : activeCandidates.slice(0, 6).map((c) => ({ name: c.name, type: c.channel_type, status: c.status, signals: c.signal_breakdown, kill_reason: c.kill_reason })),
                  null,
                  2
                )}
              </pre>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
