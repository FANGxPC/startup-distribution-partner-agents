import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bot,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Flame,
  Globe,
  KeyRound,
  Layers,
  Mail,
  Play,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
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

type WorkspaceId = "discovery" | "checkpoint" | "kits" | "breakeven" | "audit";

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
  const [showParameters, setShowParameters] = useState(false);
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

  const [workspace, setWorkspace] = useState<WorkspaceId>("discovery");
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

  const viableCandidatesCount = useMemo(
    () => activeCandidates.filter((c) => !c.status.startsWith("killed") && c.status !== "rejected_human").length,
    [activeCandidates]
  );

  const cachedCandidatesCount = useMemo(
    () => activeCandidates.filter((c) => c.fetch_status === "cached_live").length,
    [activeCandidates]
  );

  const failedCandidatesCount = useMemo(
    () => activeCandidates.filter((c) => c.status === "killed_unreachable").length,
    [activeCandidates]
  );

  const verifiedClaimsTotal = useMemo(
    () =>
      activeCandidates.reduce(
        (acc, c) =>
          acc +
          (c.claims
            ? c.claims.filter((x) => x.verified).length
            : c.evidence_items.filter((e) => e.http_status >= 200 && e.http_status < 400).length),
        0
      ),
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

  const computedMaxSafeCpa =
    runData?.state?.margin_limits?.max_safe_cpa_eur ??
    Number(((profile.ltv_eur || 0) * ((profile.gross_margin_pct || 0) / 100) * runParams.risk_buffer).toFixed(2));
  const computedMaxSafeRev =
    runData?.state?.margin_limits?.max_safe_rev_share_pct ??
    Number(Math.min(runParams.max_rev_share_cap_pct, (profile.gross_margin_pct || 0) * runParams.margin_rev_share_fraction).toFixed(1));

  const approvedPairs = useMemo(() => {
    const decs = runData?.state?.human_decisions || [];
    const cands = Object.fromEntries((runData?.state?.candidates || []).map((c) => [c.id, c]));
    const props = runData?.state?.proposals || {};
    return decs
      .filter((d) => d.decision !== "reject" && cands[d.partner_id] && props[d.partner_id])
      .map((d) => ({ cand: cands[d.partner_id], prop: props[d.partner_id], dec: d }));
  }, [runData]);

  const proposalsCount = Object.keys(runData?.state?.proposals || {}).length;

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
      setShowParameters(true);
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
    setWorkspace("discovery");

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
          setWorkspace(prog.status === "completed" ? "kits" : "checkpoint");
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
    setWorkspace(data.state?.status === "completed" ? "kits" : "checkpoint");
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
      setWorkspace("kits");
      if (body.override_logs) setOverrideLogs(body.override_logs);
      setMissionMsg("Human decisions committed to SQLite. Outreach Kits & CSV export ready.");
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

  const navItems: Array<{
    id: WorkspaceId;
    label: string;
    subtitle: string;
    Icon: React.ElementType;
    badge?: string | number;
    pulse?: boolean;
  }> = [
    { id: "discovery", label: "Discovery & Graph", subtitle: "Live feed evidence", Icon: Compass, badge: activeCandidates.length || undefined },
    { id: "checkpoint", label: "Decision Gate", subtitle: "Briefs & sign-off", Icon: UserCheck, badge: proposalsCount || undefined, pulse: status === "awaiting_human" },
    { id: "kits", label: "Outreach Kits", subtitle: "Copy, UTM & exports", Icon: Mail, badge: approvedPairs.length || undefined },
    { id: "breakeven", label: "Break-Even Desk", subtitle: "ROI & sensitivity", Icon: Calculator },
    { id: "audit", label: "Audit & Outcomes", subtitle: "Calibration & traces", Icon: ClipboardList, badge: outcomes.length + overrideLogs.length || undefined },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row text-[#14201E]">
      {/* Imperial Forest-Teal Navigation Rail */}
      <aside className="lg:w-[268px] shrink-0 bg-[#0B2524] text-[#F6F1E7] border-b lg:border-b-0 lg:border-r border-[#163B39] flex flex-col justify-between p-4 lg:sticky lg:top-0 lg:h-screen shadow-xl">
        <div className="space-y-6">
          {/* Brand Lockup */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#E04F33] to-[#C83E25] text-white flex items-center justify-center shadow-lg shadow-[#E04F33]/25">
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.1">
                  <circle cx="5.5" cy="12" r="2.4" />
                  <circle cx="18.5" cy="6.5" r="2.4" />
                  <circle cx="18.5" cy="17.5" r="2.4" />
                  <path d="M8 11l8-3.8M8 13l8 3.8" />
                </svg>
              </div>
              <div>
                <div className="font-display text-lg font-bold tracking-tight text-[#FAF7F2]">ReachBridge</div>
                <div className="text-[11px] text-[#9BC1BE] font-medium">Partner Intelligence</div>
              </div>
            </div>
          </div>

          {/* Workspace Switcher */}
          <nav className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1.5">
            {navItems.map(({ id, label, subtitle, Icon, badge, pulse }) => {
              const active = workspace === id;
              return (
                <button
                  key={id}
                  onClick={() => setWorkspace(id)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl border text-left transition-all duration-200 ${
                    active
                      ? "bg-[#143D3B] border-[#F4A261]/60 text-white shadow-md"
                      : "bg-transparent border-transparent text-[#A9CBC8] hover:bg-[#103230] hover:text-white"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? "text-[#F4A261]" : "text-[#79A6A2]"}`} />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{label}</div>
                      <div className="text-[10.5px] text-[#83ABA7] truncate hidden lg:block">{subtitle}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {pulse && <span className="w-2 h-2 rounded-full bg-[#F4A261] animate-ping" />}
                    {badge !== undefined && (
                      <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold ${active ? "bg-[#F4A261] text-[#0B2524]" : "bg-[#081C1B] text-[#C9DFDD] border border-[#1E4A47]"}`}>
                        {badge}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Provider & Session Dock */}
        <div className="hidden lg:flex flex-col gap-3 pt-4 border-t border-[#183E3C]">
          <div className="rounded-xl bg-[#081B1A] border border-[#194341] p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] uppercase tracking-wider font-semibold text-[#89B3AF]">Inference Stack</span>
              <span className="font-mono text-[11px] font-bold text-[#6EE7B7]">
                ${(activeUsage?.estimated_cost_usd || 0).toFixed(2)}
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {availableProviders.length > 0 ? (
                availableProviders.map((p) => (
                  <span key={p} className="px-2 py-0.5 rounded bg-[#0F3329] border border-[#2D6E59] text-[#A7F3D0] text-[10px] font-semibold">
                    {p === "ollama" && ollamaModels[0] ? `OLLAMA:${ollamaModels[0]}` : p.toUpperCase()}
                  </span>
                ))
              ) : (
                <span className="px-2 py-0.5 rounded bg-[#36260E] border border-[#73511B] text-[#FDE68A] text-[10px] font-semibold">
                  EXTRACTIVE NLP MODE
                </span>
              )}
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#89B3AF] font-mono pt-1.5 border-t border-[#143735]">
              <span>Tok: {(activeUsage?.total_tokens || 0).toLocaleString()}</span>
              <span>Cache: {activeUsage?.cache_hits || 0}/{activeUsage?.total_calls || 0}</span>
            </div>
          </div>

          <div className="flex gap-1.5">
            <select
              value={selectedRunThread}
              onChange={(e) => setSelectedRunThread(e.target.value)}
              className="flex-1 min-w-0 px-2 py-1.5 rounded-lg bg-[#081B1A] border border-[#1B4644] text-[11px] text-[#E6DFD2] outline-none"
            >
              <option value="">Saved runs ({pastRuns.length})</option>
              {pastRuns.map((r) => (
                <option key={String(r.thread_id)} value={String(r.thread_id)}>
                  {String(r.startup_name)} ({String(r.status)})
                </option>
              ))}
            </select>
            <button onClick={handleLoadThread} className="px-2.5 py-1.5 rounded-lg bg-[#164240] hover:bg-[#1E5451] border border-[#275E5B] text-[11px] font-semibold text-white">
              Load
            </button>
          </div>

          <button
            onClick={() => setDrawer({ title: "Free Provider Configuration ($0.00)", kind: "settings" })}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#113331] hover:bg-[#174340] border border-[#245956] text-xs font-semibold text-[#FAF7F2] transition-colors"
          >
            <KeyRound className="w-3.5 h-3.5 text-[#F4A261]" />
            Configure Free Providers
          </button>
        </div>
      </aside>

      {/* Main Warm Editorial Alabaster Canvas */}
      <div className="flex-1 min-w-0">
        <div className="max-w-[1320px] mx-auto px-5 sm:px-8 py-6 space-y-5">
          {/* Executive Command Hero */}
          <section className="editorial-hero rounded-2xl p-5 sm:p-6 space-y-5 animate-enter">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.15em] text-[#C83E25]">
                    Podcast &amp; Newsletter Verification
                  </span>
                  <span className="text-[#CBC2B3]">•</span>
                  <span
                    className={`text-[10.5px] font-bold px-2.5 py-0.5 rounded-full border ${
                      status === "running"
                        ? "bg-[#FFF1EE] border-[#E04F33] text-[#B9321A] animate-pulse"
                        : status === "awaiting_human"
                        ? "bg-[#FEF7E0] border-[#D97706] text-[#92400E]"
                        : status === "completed"
                        ? "bg-[#ECFDF5] border-[#059669] text-[#065F46]"
                        : status === "failed"
                        ? "bg-[#FFF1F2] border-[#E11D48] text-[#9F1239]"
                        : "bg-[#F3EFE6] border-[#DFD7C8] text-[#4E5E5B]"
                    }`}
                  >
                    {status.toUpperCase()}
                  </span>
                </div>
                <h2 className="font-display text-2xl sm:text-[30px] font-bold tracking-tight text-[#0B2524] mt-1">
                  Distribution Intelligence{" "}
                  {profile.name && <span className="italic font-semibold text-[#C83E25]">for {profile.name}</span>}
                </h2>
                <p className="text-xs sm:text-[13.5px] text-[#50625E] mt-1.5 max-w-2xl leading-relaxed">
                  Every channel is audited against live HTTP responses, {runParams.inactive_cutoff_days}-day publishing activity, word-boundary competitor citations, and strict unit-economics caps.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {Object.keys(presets).map((key) => (
                  <button
                    key={key}
                    onClick={() => applyPreset(key, presets[key])}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-all duration-200 ${
                      activePreset === key
                        ? "bg-[#0B2524] border-[#0B2524] text-[#FAF7F2] shadow-sm"
                        : "bg-white border-[#DFD7C8] text-[#475955] hover:text-[#0B2524] hover:border-[#0B2524]/40"
                    }`}
                  >
                    {key.split("—")[0].trim()}
                  </button>
                ))}
                <button
                  onClick={() => setShowParameters(!showParameters)}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                    showParameters
                      ? "bg-[#FFF3EE] border-[#E04F33] text-[#9F2B16]"
                      : "bg-white border-[#DFD7C8] text-[#475955] hover:text-[#0B2524]"
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Guardrails &amp; Truth-Base
                </button>
                <button
                  onClick={() => setDrawer({ title: "Free Provider Configuration ($0.00)", kind: "settings" })}
                  className="lg:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B2524] text-white text-xs font-semibold"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#F4A261]" />
                </button>
              </div>
            </div>

            {/* 3-Column Command Input Bar */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
              <div className="lg:col-span-4">
                <label className="block text-[11px] uppercase tracking-wider font-bold text-[#5A6B67] mb-1.5">
                  Startup URL (Live Auto-Ingest)
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Globe className="w-3.5 h-3.5 text-[#7A8A86] absolute left-3 top-3" />
                    <input
                      value={profile.url}
                      onChange={(e) => setProfile({ ...profile, url: e.target.value })}
                      placeholder="https://cal.com"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#DDD4C5] text-xs text-[#14201E] font-medium focus:border-[#E04F33] focus:bg-white outline-none transition-colors"
                    />
                  </div>
                  <button
                    onClick={handleAutoExtract}
                    className="px-3.5 py-2.5 rounded-xl bg-[#F3EFE6] hover:bg-[#EAE3D5] border border-[#DDD4C5] text-xs font-bold text-[#0B2524] shrink-0 transition-colors"
                  >
                    Extract
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5">
                <label className="block text-[11px] uppercase tracking-wider font-bold text-[#5A6B67] mb-1.5">
                  Competitors to Reverse-Engineer
                </label>
                <input
                  value={competitorsText}
                  onChange={(e) => setCompetitorsText(e.target.value)}
                  placeholder="Calendly, SavvyCal"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#DDD4C5] text-xs text-[#14201E] font-medium focus:border-[#E04F33] focus:bg-white outline-none transition-colors"
                />
              </div>

              <div className="lg:col-span-3 flex gap-2">
                <button
                  onClick={handleLaunchScan}
                  disabled={status === "running"}
                  className="cta-vermilion flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl disabled:opacity-50 text-xs font-bold transition-all duration-200 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  {status === "running" ? "Verifying Live..." : "Run Verification Scan"}
                </button>
                {status === "running" && (
                  <button
                    onClick={handleStopStream}
                    className="px-3.5 py-2.5 rounded-xl bg-[#FFF1F2] border border-[#FDA4AF] text-[#9F1239] hover:bg-[#FFE4E6]"
                    title="Stop stream"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                  </button>
                )}
              </div>
            </div>

            {missionMsg && (
              <div className="text-xs text-[#B9321A] flex items-center gap-2 font-semibold">
                <Activity className="w-3.5 h-3.5 shrink-0" />
                <span>{missionMsg}</span>
              </div>
            )}

            {/* Collapsible Truth-Base & Documented Editable Parameters */}
            {showParameters && (
              <div className="pt-4 border-t border-[#E6DFD2] grid grid-cols-1 md:grid-cols-2 gap-4 animate-enter">
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[11px] uppercase text-[#5A6B67] font-bold mb-1">Startup Name</label>
                    <input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] border border-[#DDD4C5] text-xs" />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase text-[#5A6B67] font-bold mb-1">One-Liner Value Proposition</label>
                    <textarea rows={2} value={profile.one_liner} onChange={(e) => setProfile({ ...profile, one_liner: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] border border-[#DDD4C5] text-xs" />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase text-[#5A6B67] font-bold mb-1">Target ICP</label>
                    <input value={profile.target_icp} onChange={(e) => setProfile({ ...profile, target_icp: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] border border-[#DDD4C5] text-xs" />
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[11px] uppercase text-[#5A6B67] font-bold mb-1">Niche Keywords</label>
                    <input value={keywordsText} onChange={(e) => setKeywordsText(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] border border-[#DDD4C5] text-xs" />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase text-[#5A6B67] font-bold mb-1">Verified Capabilities ONLY (Truth-Base)</label>
                    <textarea rows={2} value={capsText} onChange={(e) => setCapsText(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] border border-[#DDD4C5] text-xs" />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] uppercase text-[#5A6B67] font-bold mb-1">LTV (€)</label>
                      <input type="number" value={profile.ltv_eur} onChange={(e) => setProfile({ ...profile, ltv_eur: Number(e.target.value) })} className="w-full px-2.5 py-2 rounded-lg bg-[#FAF7F2] border border-[#DDD4C5] text-xs font-mono" />
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase text-[#5A6B67] font-bold mb-1">Margin (%)</label>
                      <input type="number" value={profile.gross_margin_pct} onChange={(e) => setProfile({ ...profile, gross_margin_pct: Number(e.target.value) })} className="w-full px-2.5 py-2 rounded-lg bg-[#FAF7F2] border border-[#DDD4C5] text-xs font-mono" />
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase text-[#5A6B67] font-bold mb-1">Weekly Hrs</label>
                      <input type="number" step="0.5" value={profile.weekly_hours} onChange={(e) => setProfile({ ...profile, weekly_hours: Number(e.target.value) })} className="w-full px-2.5 py-2 rounded-lg bg-[#FAF7F2] border border-[#DDD4C5] text-xs font-mono" />
                    </div>
                  </div>
                </div>

                <div className="md:col-span-2 pt-3 border-t border-[#E6DFD2]">
                  <div className="text-[11px] uppercase text-[#5A6B67] font-bold mb-2.5">
                    Editable Guardrail &amp; Model Constants (All Defaults Documented)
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
                      <div key={key} className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E5DED2]">
                        <label className="block text-[10.5px] uppercase text-[#2D3E3B] font-bold">{label}</label>
                        <input
                          type="number"
                          step={step}
                          value={Number(runParams[key] ?? 0)}
                          onChange={(e) => setRunParams({ ...runParams, [key]: Number(e.target.value) })}
                          className="w-full mt-1 px-2 py-1 rounded bg-white border border-[#D4CBB9] text-xs text-[#14201E] font-mono"
                        />
                        {paramDocs[key] && (
                          <div className="text-[10px] text-[#64736F] mt-1.5 leading-snug">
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

          {/* 4 Distinct Color-Story KPI Cards (100% Traceable Values) */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="animate-enter rounded-xl border border-[#BFE0CD] border-l-4 border-l-[#0F766E] bg-[#EDF7F2] p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
              <div className="text-[11px] uppercase tracking-wider font-bold text-[#0F5132]">Verified Active Channels</div>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="font-mono text-2xl font-bold text-[#0B2524] tabular-nums">
                  {activeCandidates.length > 0 ? `${viableCandidatesCount} / ${activeCandidates.length}` : "—"}
                </span>
                <span className="text-[11px] font-bold text-[#0F766E]">≤ {runParams.inactive_cutoff_days}d active</span>
              </div>
              <div className="text-[11px] text-[#3B6254] mt-1">
                {activeCandidates.length > 0 ? "HTTP 200 RSS & web feeds checked" : "Run a scan to audit live feeds"}
              </div>
            </div>

            <div className="animate-enter-delay-1 rounded-xl border border-[#CBC5ED] border-l-4 border-l-[#4338CA] bg-[#F1F0FB] p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
              <div className="text-[11px] uppercase tracking-wider font-bold text-[#312E81]">Evidence Grounding</div>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="font-mono text-2xl font-bold text-[#1E1B4B] tabular-nums">
                  {activeCandidates.length > 0 ? `${verifiedClaimsTotal}` : "—"}
                </span>
                <span className="text-[11px] font-mono font-bold text-[#BE123C]">
                  {runData?.state?.stripped_quotes_count ?? 0} stripped
                </span>
              </div>
              <div className="text-[11px] text-[#4C4882] mt-1">Verbatim quotes + HTTP fetch timestamps</div>
            </div>

            <div className="animate-enter-delay-2 rounded-xl border border-[#E7CD96] border-l-4 border-l-[#D97706] bg-[#FCF5E6] p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
              <div className="text-[11px] uppercase tracking-wider font-bold text-[#78350F]">Safe Margin Ceiling</div>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="font-mono text-2xl font-bold text-[#78350F] tabular-nums">€{computedMaxSafeCpa}</span>
                <span className="text-[11px] font-mono font-bold text-[#B45309]">Rev ≤ {computedMaxSafeRev}%</span>
              </div>
              <div className="text-[11px] text-[#7D5724] mt-1">
                LTV €{profile.ltv_eur} × {profile.gross_margin_pct}% × {(runParams.risk_buffer * 100).toFixed(0)}% buffer
              </div>
            </div>

            <div className="animate-enter-delay-3 rounded-xl border border-[#BBD8EA] border-l-4 border-l-[#0284C7] bg-[#EEF6FB] p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
              <div className="text-[11px] uppercase tracking-wider font-bold text-[#0C4A6E]">Runtime &amp; Free Spend</div>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="font-mono text-2xl font-bold text-[#082F49] tabular-nums">
                  {runData?.run_meta?.agent_duration_secs ? `${runData.run_meta.agent_duration_secs.toFixed(1)}s` : "—"}
                </span>
                <span className="text-[11px] font-mono font-bold text-[#C83E25]">
                  ${(activeUsage?.estimated_cost_usd || 0).toFixed(2)} AI spend
                </span>
              </div>
              <div className="text-[11px] text-[#35637E] mt-1">
                {activeUsage?.total_tokens ? `${activeUsage.total_tokens.toLocaleString()} live tokens` : "0-cost open/free models"}
              </div>
            </div>
          </section>

          {/* Live Failure & Cache Telemetry Banners */}
          {runError && (
            <div className="rounded-xl border border-[#FDA4AF] bg-[#FFF1F2] px-4 py-3 text-xs text-[#881337] flex items-center justify-between gap-2 shadow-xs">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#E11D48] shrink-0" />
                <span><strong>Live Source / Pipeline Failure:</strong> {runError}</span>
              </div>
              <button onClick={() => setRunError("")} className="text-[#9F1239] hover:text-[#4C0519]">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {(cachedCandidatesCount > 0 || failedCandidatesCount > 0) && (
            <div className="rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-4 py-2.5 text-xs text-[#78350F] flex items-center justify-between flex-wrap gap-2">
              <span>
                <strong>HTTP Source Notice:</strong>{" "}
                {cachedCandidatesCount > 0 && `${cachedCandidatesCount} channel(s) served from verified SQLite HTTP cache (fetch timestamps shown per claim). `}
                {failedCandidatesCount > 0 && `${failedCandidatesCount} channel(s) failed live HTTP verification and were eliminated cleanly.`}
              </span>
            </div>
          )}

          {/* Pipeline Architectural Strip */}
          <section className={`editorial-card rounded-2xl p-4 ${status === "running" ? "scan-beam" : ""}`}>
            <div className="flex items-center justify-between mb-2.5 px-1 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#E04F33]" />
                <span className="text-xs font-extrabold text-[#0B2524] uppercase tracking-wider">Verification State Graph</span>
              </div>
              <span className="text-xs text-[#64736F]">Click any node to inspect live execution state</span>
            </div>
            <LangGraphFlow
              stage={stage}
              status={status}
              revisionCount={runData?.state?.revision_count || 0}
              onSelectNode={(nodeId) => setDrawer({ title: `Node Inspection: ${nodeId.toUpperCase()}`, kind: "trace", nodeId })}
            />
          </section>

          {/* WORKSPACE 01: DISCOVERY & CHANNEL GRAPH */}
          {workspace === "discovery" && (
            <div className="space-y-4 animate-enter">
              {runData?.competitor_matrix && Object.keys(runData.competitor_matrix).length > 0 && (
                <section className="editorial-card rounded-xl px-4 py-3 flex items-center justify-between gap-4 flex-wrap">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#1E3A8A]">
                    <BarChart3 className="w-4 h-4 text-[#2563EB]" />
                    <span>Verified Competitor Mentions Found Live:</span>
                  </div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    {Object.entries(runData.competitor_matrix).map(([comp, counts]) => (
                      <div key={comp} className="px-3 py-1 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-xs">
                        <strong className="text-[#1E3A8A]">{comp}:</strong>{" "}
                        <span className="text-[#1D4ED8] font-mono font-semibold">
                          {counts.podcast || 0} Podcasts · {counts.newsletter || 0} Newsletters
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                {/* 7 Cols: Network Map + Execution Stream */}
                <div className="xl:col-span-7 editorial-card rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <h3 className="font-display text-lg font-bold text-[#0B2524]">Verified Channel Overlap Map</h3>
                      <p className="text-xs text-[#64736F]">Select any podcast or newsletter node to inspect verified claims &amp; fetch dates</p>
                    </div>
                    <div className="flex gap-1.5">
                      {(["all", "green", "amber", "red"] as const).map((f) => (
                        <button
                          key={f}
                          onClick={() => setGraphFilter(f)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                            graphFilter === f
                              ? "bg-[#0B2524] border-[#0B2524] text-white"
                              : "border-[#DFD7C8] bg-[#FAF7F2] text-[#4E5E5B] hover:text-[#0B2524]"
                          }`}
                        >
                          {f === "green" ? "Overlap" : f === "amber" ? "Adjacent" : f === "red" ? "Eliminated" : "All"}
                        </button>
                      ))}
                    </div>
                  </div>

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

                  {logs.length > 0 && (
                    <div className="pt-3 border-t border-[#EAE3D5] space-y-2">
                      <div className="text-[11px] uppercase tracking-wider font-bold text-[#5A6B67]">Live Execution Stream</div>
                      <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                        {logs.slice(-6).map((l, idx) => (
                          <div key={idx} className="flex items-start gap-2 p-2.5 rounded-lg bg-[#FAF7F2] border border-[#E6DFD2] text-xs">
                            <Bot className="w-3.5 h-3.5 text-[#E04F33] shrink-0 mt-0.5" />
                            <span className="font-mono text-[10.5px] uppercase font-bold text-[#C83E25] shrink-0">{l.stage}:</span>
                            <span className="text-[#2C3D3A]">{l.message}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* 5 Cols: Selected Partner Evidence Dossier */}
                <div className="xl:col-span-5 editorial-card rounded-2xl p-5 min-h-[540px] flex flex-col">
                  {!selectedCand ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center p-6">
                      <div className="w-12 h-12 rounded-2xl bg-[#EEF6FB] border border-[#BBD8EA] flex items-center justify-center mb-3">
                        <Compass className="w-6 h-6 text-[#0284C7]" />
                      </div>
                      <h3 className="font-display text-base font-bold text-[#0B2524]">Partner Evidence Dossier</h3>
                      <p className="text-xs text-[#64736F] max-w-xs mt-1.5 leading-relaxed">
                        Run a scan and select any node from the Channel Overlap Map to read verbatim quotes, publish dates, HTTP timestamps, and signal metrics.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4 overflow-y-auto max-h-[700px] pr-1">
                      <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#EAE3D5]">
                        <div>
                          <h3 className="font-display text-lg font-bold text-[#0B2524]">{selectedCand.name}</h3>
                          <p className="text-xs text-[#546460] mt-1 font-mono">
                            {selectedCand.channel_type.toUpperCase()} · {selectedCand.days_inactive ?? "?"}d ago · {selectedCand.posts_per_month}/mo · HTTP {selectedCand.http_status || "?"}
                          </p>
                        </div>
                        <span
                          className={`text-[10.5px] font-bold px-2.5 py-1 rounded-md border ${
                            classifyTier(selectedCand) === "green"
                              ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]"
                              : classifyTier(selectedCand) === "amber"
                              ? "bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]"
                              : "bg-[#FFF1F2] border-[#FECDD3] text-[#9F1239]"
                          }`}
                        >
                          {selectedCand.status}
                        </span>
                      </div>

                      {selectedCand.kill_reason && (
                        <div className="p-3 rounded-lg bg-[#FFF1F2] border border-[#FECDD3] text-xs text-[#9F1239] font-medium">
                          {selectedCand.kill_reason}
                        </div>
                      )}

                      {/* Verifiable Signal Breakdown */}
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div className="p-2.5 rounded-xl bg-[#EDF7F2] border border-[#C6E5D4]">
                          <span className="text-[#0F5132] block text-[10px] uppercase font-bold">Overlap</span>
                          <strong className="text-[#064E3B] mt-0.5 block">
                            {selectedCand.competitor_overlap.length > 0 ? selectedCand.competitor_overlap.join(", ") : "None"}
                          </strong>
                        </div>
                        <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#DFD7C8]">
                          <span className="text-[#5A6B67] block text-[10px] uppercase font-bold">Cadence</span>
                          <strong className="text-[#0B2524] font-mono mt-0.5 block">{selectedCand.posts_per_month}/mo</strong>
                        </div>
                        <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#DFD7C8]">
                          <label className="text-[#5A6B67] block text-[10px] uppercase font-bold mb-0.5">Reach</label>
                          <input
                            type="number"
                            placeholder="unknown"
                            value={selectedCand.estimated_reach ?? ""}
                            onChange={(e) => {
                              const val = e.target.value.trim() === "" ? null : Number(e.target.value);
                              setSelectedCand({ ...selectedCand, estimated_reach: val });
                              if (val && val > 0) setNegReach(String(val));
                            }}
                            className="w-full px-1.5 py-0.5 rounded bg-white border border-[#D4CBB9] text-xs text-[#14201E] font-mono"
                          />
                        </div>
                      </div>

                      {selectedCand.submission_url && (
                        <div className="p-3 rounded-xl bg-[#EEF6FB] border border-[#BBD8EA] text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-[#0C4A6E]">Submission / Partner Path Verified</span>
                            <a href={selectedCand.submission_url} target="_blank" rel="noreferrer" className="text-[#0284C7] font-bold hover:underline flex items-center gap-1">
                              Open <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                          {selectedCand.submission_guidelines && (
                            <p className="text-[11px] text-[#35637E] mt-1 line-clamp-2">{selectedCand.submission_guidelines}</p>
                          )}
                        </div>
                      )}

                      {selectedCand.audience_summary && (
                        <div className="text-xs text-[#31423F] leading-relaxed bg-[#FAF7F2] p-3 rounded-xl border border-[#EAE3D5]">
                          <strong className="text-[#0B2524]">Audience Profile:</strong> {selectedCand.audience_summary}
                        </div>
                      )}

                      {/* Grounding Strip */}
                      <div className="p-2.5 rounded-xl bg-[#F1F0FB] border border-[#CBC5ED] text-xs flex items-center justify-between flex-wrap gap-2">
                        <span className="text-[#312E81]">
                          Verified:{" "}
                          <strong className="text-[#065F46]">
                            {selectedCand.claims?.filter((cl) => cl.verified).length ??
                              selectedCand.evidence_items.filter((e) => e.http_status >= 200 && e.http_status < 400).length}
                          </strong>{" "}
                          · Unverified:{" "}
                          <strong className="text-[#B45309]">
                            {selectedCand.claims?.filter((cl) => !cl.verified).length ?? 0}
                          </strong>{" "}
                          · Stripped:{" "}
                          <strong className="text-[#BE123C]">{selectedCand.stripped_claims_count ?? 0}</strong>
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-[#4338CA]">{selectedCand.fetch_status || "live"}</span>
                      </div>

                      {/* Magazine-Style Pull-Quote Evidence Cards */}
                      <div className="space-y-3">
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
                            className={`p-3.5 rounded-xl border border-l-4 text-xs transition-all hover:shadow-sm ${
                              cl.verified
                                ? "bg-white border-[#E2D9CA] border-l-[#059669]"
                                : "bg-[#FFF1F2] border-[#FECDD3] border-l-[#E11D48]"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                                  cl.verified
                                    ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                                    : "bg-[#FFE4E6] text-[#9F1239] border-[#FDA4AF]"
                                }`}
                              >
                                {cl.verified ? "VERIFIED" : "UNVERIFIED"}
                              </span>
                              <span className="text-[11px] font-mono text-[#64736F]">
                                {cl.fetch_source === "cached_live" ? "cached_live" : cl.fetch_source}
                              </span>
                            </div>
                            <blockquote className="text-[#14201E] text-[12.5px] leading-relaxed font-medium">
                              “{cl.quote}”
                            </blockquote>
                            <div className="text-[10.5px] text-[#546460] mt-2.5 flex items-center gap-3 flex-wrap font-mono">
                              <span>pubDate: {cl.published_at ? cl.published_at.slice(0, 19) : "Unavailable"}</span>
                              <span>fetched: {cl.fetched_at ? cl.fetched_at.slice(0, 19) : "Unavailable"}</span>
                              {cl.competitor_mentioned && (
                                <span className="px-1.5 py-0.5 rounded bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] font-sans font-bold">
                                  Mentions {cl.competitor_mentioned}
                                </span>
                              )}
                              {cl.source_url && (
                                <a href={cl.source_url} target="_blank" rel="noreferrer" className="text-[#C83E25] font-semibold hover:underline truncate max-w-[240px]">
                                  {cl.source_url} ↗
                                </a>
                              )}
                            </div>
                            {cl.verification_note && (
                              <div className="text-[10.5px] text-[#7A8A86] mt-1">{cl.verification_note}</div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* WORKSPACE 02: EXECUTIVE DECISION CHECKPOINT */}
          {workspace === "checkpoint" && (
            <section className="editorial-card rounded-2xl p-6 space-y-5 animate-enter">
              <div className="flex items-center justify-between gap-3 flex-wrap pb-4 border-b border-[#EAE3D5]">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#0B2524]">Human Judgment Checkpoint</h3>
                  <p className="text-xs text-[#546460] mt-0.5">
                    Review Critic flags, read each partner’s Case For / Against / Unverified brief, lock your outcome prediction, and approve outreach.
                  </p>
                </div>
                {runData?.state?.margin_limits && (
                  <div className="px-3.5 py-2 rounded-xl bg-[#FCF5E6] border border-[#E7CD96] text-xs text-[#78350F] font-mono font-semibold">
                    Safe CPA ≤ €{runData.state.margin_limits.max_safe_cpa_eur} · Rev ≤ {runData.state.margin_limits.max_safe_rev_share_pct}% · Focus {totalAllocatedMins}/{budgetMins}m
                  </div>
                )}
              </div>

              {Object.keys(draftDecisions).length > 0 && (
                <div className="w-full h-2.5 rounded-full bg-[#F3EFE6] border border-[#E5DED2] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${totalAllocatedMins > budgetMins ? "bg-[#E11D48]" : "bg-[#E04F33]"}`}
                    style={{ width: `${Math.min(100, Math.round((totalAllocatedMins / Math.max(1, budgetMins)) * 100))}%` }}
                  />
                </div>
              )}

              {activeDebates.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#5A6B67] flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-[#E04F33]" />
                    Strategist ↔ Critic Firewall Audit ({activeDebates.length})
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {activeDebates.map((d, idx) => {
                      const c = activeCandidates.find((x) => x.id === d.partner_id);
                      const issues = [...(d.deterministic_violations || []), ...(d.critic_issues || [])];
                      return (
                        <div key={idx} className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DED2] text-xs space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-[#0B2524]">Round {d.iteration} · {c?.name || d.partner_id}</span>
                            <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded border ${d.passed ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]" : "bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]"}`}>
                              {d.passed ? "PASSED" : "FLAGGED"}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-[#64736F]">{d.strategist_model} ↔ {d.critic_model}</div>
                          {issues.length > 0 && (
                            <div className="p-2 rounded bg-[#FFF1F2] border border-[#FECDD3] text-[#9F1239] text-[11px]">
                              <strong>Issues:</strong> {issues.join(" · ")}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {status === "completed" ? (
                <div className="p-4 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs text-[#065F46] flex items-center justify-between">
                  <span className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-[#059669]" /> Human decisions committed in SQLite checkpoint ledger.
                  </span>
                  <button onClick={() => setWorkspace("kits")} className="font-bold text-[#047857] hover:underline flex items-center gap-1">
                    Open Outreach Kits <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : Object.keys(draftDecisions).length === 0 ? (
                <div className="h-[300px] rounded-xl border border-dashed border-[#D3CBB9] bg-[#FAF7F2] flex flex-col items-center justify-center text-center p-6">
                  <UserCheck className="w-8 h-8 text-[#D97706] mb-2" />
                  <p className="font-display text-base font-bold text-[#0B2524]">No Active Proposals Awaiting Sign-Off</p>
                  <p className="text-xs text-[#64736F] max-w-sm mt-1">
                    Run a verification scan in Discovery to generate executive decision briefs for human review.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {Object.entries(runData?.state?.proposals || {}).map(([cid, prop]) => {
                    const cand = activeCandidates.find((c) => c.id === cid);
                    const dec = draftDecisions[cid];
                    if (!dec) return null;
                    const flagged = cand?.status === "killed_critic";
                    const wc = dec.edited_pitch.trim().split(/\s+/).filter(Boolean).length;
                    const brief = runData?.state?.decision_briefs?.[cid];

                    return (
                      <div key={cid} className={`p-5 rounded-2xl bg-[#FAF7F2] border ${flagged ? "border-[#FDA4AF]" : "border-[#DFD7C8]"} space-y-4`}>
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div>
                            <h4 className="font-display text-lg font-bold text-[#0B2524]">
                              {cand?.name || cid}{" "}
                              <span className="text-[#64736F] font-sans font-normal text-xs font-mono ml-1">
                                ({cand?.channel_type}) · {cand?.competitor_overlap?.length || 0} overlap · {cand?.days_inactive ?? "?"}d ago · Reach: {cand?.estimated_reach ? cand.estimated_reach.toLocaleString() : "unknown"}
                              </span>
                            </h4>
                          </div>
                          <span className={`text-[10.5px] font-bold px-2.5 py-1 rounded border ${flagged ? "bg-[#FFF1F2] border-[#FDA4AF] text-[#9F1239]" : "bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]"}`}>
                            {flagged ? "CRITIC FLAGGED" : "PASS"}
                          </span>
                        </div>

                        {flagged && cand?.kill_reason && (
                          <div className="p-2.5 rounded-lg bg-[#FFF1F2] border border-[#FECDD3] text-xs text-[#9F1239] flex items-center gap-2 font-medium">
                            <ShieldAlert className="w-4 h-4 shrink-0 text-[#E11D48]" /> {cand.kill_reason}
                          </div>
                        )}

                        {brief && (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                            <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0]">
                              <div className="font-bold uppercase text-[10.5px] text-[#065F46] mb-1.5">Case For</div>
                              <ul className="list-disc pl-4 space-y-1 text-[#064E3B]">
                                {(brief.case_for || []).map((item, idx) => <li key={idx}>{item}</li>)}
                              </ul>
                            </div>
                            <div className="p-3.5 rounded-xl bg-[#FFF1F2] border border-[#FECDD3]">
                              <div className="font-bold uppercase text-[10.5px] text-[#9F1239] mb-1.5">Case Against</div>
                              <ul className="list-disc pl-4 space-y-1 text-[#881337]">
                                {(brief.case_against || []).length > 0
                                  ? brief.case_against.map((item, idx) => <li key={idx}>{item}</li>)
                                  : <li>No deterministic/Critic flags raised.</li>}
                              </ul>
                            </div>
                            <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A]">
                              <div className="font-bold uppercase text-[10.5px] text-[#92400E] mb-1.5">Unverified / Unknown</div>
                              <ul className="list-disc pl-4 space-y-1 text-[#78350F]">
                                {(brief.unverified_claims || []).length > 0
                                  ? brief.unverified_claims.map((item, idx) => <li key={idx}>{item}</li>)
                                  : <li>All surfaced claims verified from HTTP 200 sources.</li>}
                              </ul>
                            </div>
                          </div>
                        )}

                        {cand?.claims && cand.claims.length > 0 && (
                          <div className="p-3.5 rounded-xl bg-white border border-[#E5DED2] text-xs space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-[#0B2524]">
                                Primary Claim ({cand.claims.filter((x) => x.verified).length} verified · {cand.stripped_claims_count ?? 0} stripped)
                              </span>
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${cand.claims[0].verified ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]" : "bg-[#FFF1F2] border-[#FDA4AF] text-[#9F1239]"}`}>
                                {cand.claims[0].verified ? "VERIFIED" : "UNVERIFIED"}
                              </span>
                            </div>
                            <div className="text-[#14201E] font-medium">“{cand.claims[0].quote}”</div>
                            <div className="text-[11px] font-mono text-[#64736F] flex flex-wrap gap-3">
                              <span>pubDate: {cand.claims[0].published_at ? cand.claims[0].published_at.slice(0, 19) : "Unavailable"}</span>
                              <span>fetched: {cand.claims[0].fetched_at ? cand.claims[0].fetched_at.slice(0, 19) : "Unavailable"}</span>
                              {cand.claims[0].source_url && (
                                <a href={cand.claims[0].source_url} target="_blank" rel="noreferrer" className="text-[#C83E25] font-semibold hover:underline">
                                  Source ↗
                                </a>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          <div>
                            <label className="block text-[10.5px] uppercase font-bold text-[#5A6B67] mb-1">Decision</label>
                            <select
                              value={dec.decision}
                              onChange={(e) => setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, decision: e.target.value as HumanDecision["decision"] } })}
                              className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#D4CBB9] text-xs text-[#14201E]"
                            >
                              <option value="approve">Approve</option>
                              {flagged && <option value="override_approve">Override &amp; Approve</option>}
                              <option value="reject">Reject</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10.5px] uppercase font-bold text-[#5A6B67] mb-1">Offer Structure</label>
                            <select
                              value={dec.offer_type}
                              onChange={(e) => setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, offer_type: e.target.value } })}
                              className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#D4CBB9] text-xs text-[#14201E]"
                            >
                              <option>Zero-Cash Swap</option>
                              <option>Capped Rev-Share</option>
                              <option>Performance Bounty</option>
                              <option>Free Community Accounts</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10.5px] uppercase font-bold text-[#5A6B67] mb-1">Terms</label>
                            <input
                              value={dec.offer_value}
                              onChange={(e) => setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, offer_value: e.target.value } })}
                              className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#D4CBB9] text-xs text-[#14201E]"
                            />
                          </div>
                          <div>
                            <label className="block text-[10.5px] uppercase font-bold text-[#5A6B67] mb-1">Focus Mins</label>
                            <input
                              type="number"
                              min={5}
                              max={180}
                              value={dec.allocated_minutes}
                              onChange={(e) => setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, allocated_minutes: Number(e.target.value) } })}
                              className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#D4CBB9] text-xs font-mono text-[#14201E]"
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between text-xs text-[#546460] mb-1">
                            <span>
                              Outreach Email (<strong className={wc > runParams.max_pitch_words ? "text-[#BE123C]" : "text-[#0B2524]"}>{wc}/{runParams.max_pitch_words} words</strong> · Cites <em>{prop.cited_episode_title.slice(0, 50)}</em>)
                            </span>
                            <button
                              onClick={() => setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, edited_pitch: prop.pitch_body } })}
                              className="flex items-center gap-1 text-[#546460] hover:text-[#0B2524] font-semibold"
                            >
                              <RotateCcw className="w-3 h-3" /> Reset
                            </button>
                          </div>
                          <textarea
                            rows={3}
                            value={dec.edited_pitch}
                            onChange={(e) => setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, edited_pitch: e.target.value } })}
                            className="w-full px-3 py-2 rounded-lg bg-white border border-[#D4CBB9] text-xs text-[#14201E] leading-relaxed"
                          />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[10.5px] uppercase font-bold text-[#5A6B67] mb-1">Outcome Prediction</label>
                            <select
                              value={dec.predicted_outcome}
                              onChange={(e) => setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, predicted_outcome: e.target.value as HumanDecision["predicted_outcome"] } })}
                              className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#D4CBB9] text-xs text-[#14201E]"
                            >
                              <option value="replied">Expect Reply</option>
                              <option value="published">Expect Publish / Feature</option>
                              <option value="no_reply">Low Reply Odds</option>
                              <option value="declined">Likely Declined</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10.5px] uppercase font-bold text-[#5A6B67] mb-1">Predicted Paid Signups</label>
                            <input
                              type="number"
                              min={0}
                              max={1000}
                              value={dec.predicted_signups}
                              onChange={(e) => setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, predicted_signups: Number(e.target.value) } })}
                              className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#D4CBB9] text-xs font-mono text-[#14201E]"
                            />
                          </div>
                          <div>
                            <label className="block text-[10.5px] uppercase font-bold text-[#5A6B67] mb-1">Strategic Rationale</label>
                            <input
                              value={dec.rationale}
                              onChange={(e) => setDraftDecisions({ ...draftDecisions, [cid]: { ...dec, rationale: e.target.value } })}
                              className="w-full px-3 py-2 rounded-lg bg-white border border-[#D4CBB9] text-xs text-[#14201E]"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {checkpointError && (
                    <div className="p-3 rounded-lg bg-[#FFF1F2] border border-[#FECDD3] text-xs text-[#9F1239] flex items-center gap-2 font-medium">
                      <AlertTriangle className="w-4 h-4 shrink-0" /> {checkpointError}
                    </div>
                  )}

                  <button
                    onClick={handleResumeGraph}
                    disabled={resuming}
                    className="cta-vermilion w-full py-3 rounded-xl text-xs font-bold transition-all cursor-pointer"
                  >
                    {resuming ? "Persisting Decisions & Generating Partner Kits..." : "Commit Human Decisions & Generate Partner Kits"}
                  </button>
                </div>
              )}
            </section>
          )}

          {/* WORKSPACE 03: OUTREACH KITS */}
          {workspace === "kits" && (
            <section className="editorial-card rounded-2xl p-6 space-y-5 animate-enter">
              <div className="flex items-center justify-between gap-3 flex-wrap pb-4 border-b border-[#EAE3D5]">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#0B2524]">Outreach &amp; Partner Kit Studio</h3>
                  <p className="text-xs text-[#546460] mt-0.5">Approved partner correspondence, newsletter blurbs, talking points, UTM links &amp; exports</p>
                </div>
                {approvedPairs.length > 0 && threadId && (
                  <div className="flex gap-2">
                    <a href={`/api/threads/${threadId}/export/md`} className="px-3.5 py-2 rounded-lg bg-[#FAF7F2] hover:bg-[#EFE9DC] border border-[#D4CBB9] text-xs font-bold text-[#0B2524] flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5" /> Export Markdown
                    </a>
                    <a href={`/api/threads/${threadId}/export/csv`} className="px-3.5 py-2 rounded-lg bg-[#0B2524] hover:bg-[#133A38] text-xs font-bold text-white flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5" /> Export CSV
                    </a>
                  </div>
                )}
              </div>

              {approvedPairs.length === 0 ? (
                <div className="h-[320px] rounded-xl border border-dashed border-[#D3CBB9] bg-[#FAF7F2] flex flex-col items-center justify-center text-center p-6">
                  <Mail className="w-8 h-8 text-[#C83E25] mb-2" />
                  <p className="font-display text-base font-bold text-[#0B2524]">No Approved Partner Kits Yet</p>
                  <p className="text-xs text-[#64736F] max-w-sm mt-1">
                    Approve verified channels in the Decision Gate to unlock outreach drafts and exports.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {approvedPairs.map(({ cand, prop, dec }) => {
                    const base = runData?.state?.startup_profile?.url || "https://example.com";
                    const utm = `${base}${base.includes("?") ? "&" : "?"}utm_source=reachbridge&utm_medium=partner&utm_campaign=${encodeURIComponent(prop.utm_campaign)}`;
                    return (
                      <div key={cand.id} className="rounded-2xl border border-[#DFD7C8] bg-[#FAF7F2] overflow-hidden flex flex-col shadow-xs hover:shadow-md transition-shadow">
                        <div className="px-4 py-3 bg-[#0B2524] text-white flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-bold">
                            <Mail className="w-3.5 h-3.5 text-[#F4A261]" />
                            <span>{cand.name}</span>
                            <span className="px-2 py-0.5 rounded bg-[#15423F] border border-[#2C6B67] text-[#A7F3D0] text-[10.5px]">
                              {dec.deal_format}
                            </span>
                          </div>
                          <button
                            onClick={() => handleCopy(cand.id, dec.edited_pitch)}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#E04F33] hover:bg-[#EB5C40] text-[11px] font-bold text-white"
                          >
                            <Copy className="w-3 h-3" /> {copiedId === cand.id ? "Copied" : "Copy"}
                          </button>
                        </div>
                        <div className="px-4 py-3 border-b border-[#E6DFD2] bg-white text-xs text-[#546460] space-y-1">
                          <div>
                            <strong className="text-[#0B2524]">Path:</strong>{" "}
                            <a href={cand.submission_url || cand.homepage_url} target="_blank" rel="noreferrer" className="text-[#C83E25] font-semibold hover:underline">
                              {cand.submission_url || cand.homepage_url}
                            </a>
                          </div>
                          <div><strong className="text-[#0B2524]">Subject:</strong> {prop.pitch_subject}</div>
                          <div><strong className="text-[#0B2524]">UTM Link:</strong> <code className="text-[#1E3A8A] bg-[#EFF6FF] px-1.5 py-0.5 rounded">{utm}</code></div>
                          <div><strong className="text-[#0B2524]">Prediction:</strong> {dec.predicted_outcome} ({dec.predicted_signups} signups)</div>
                        </div>
                        <div className="p-4 text-xs text-[#14201E] whitespace-pre-wrap leading-relaxed flex-1 bg-white">{dec.edited_pitch}</div>
                        <div className="px-4 py-3 bg-[#F4EFE6] border-t border-[#E6DFD2] text-xs space-y-1.5">
                          <div className="text-[10.5px] font-bold uppercase text-[#C83E25]">
                            Partner Kit ({dec.offer_type}: {dec.offer_value})
                          </div>
                          <p className="text-[#2C3D3A] font-medium">{prop.newsletter_blurb}</p>
                          <ul className="list-disc pl-4 text-[#546460] text-[11.5px] space-y-0.5">
                            {prop.talking_points.map((tp, i) => <li key={i}>{tp}</li>)}
                          </ul>
                          <div className="text-[11px] text-[#546460] pt-1">
                            <strong className="text-[#0B2524]">Day-5:</strong> {prop.day5_followup}
                          </div>
                          <div className="text-[11px] text-[#546460]">
                            <strong className="text-[#0B2524]">Day-12:</strong> {prop.day12_followup}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* WORKSPACE 04: BREAK-EVEN FINANCIAL DESK */}
          {workspace === "breakeven" && (
            <section className="editorial-card rounded-2xl p-6 space-y-5 animate-enter">
              <div className="pb-4 border-b border-[#EAE3D5]">
                <h3 className="font-display text-xl font-bold text-[#0B2524]">Break-Even Negotiation Desk</h3>
                <p className="text-xs text-[#546460] mt-0.5">
                  Evaluate paid sponsorship quotes strictly against LTV gross margin. Audience reach stays “unknown” unless you enter verified partner numbers.
                </p>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-5 space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="col-span-2">
                      <label className="block text-[10.5px] uppercase font-bold text-[#5A6B67] mb-1">Partner Channel</label>
                      <input value={negPartner} onChange={(e) => setNegPartner(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] border border-[#DDD4C5] text-xs text-[#14201E]" />
                    </div>
                    <div>
                      <label className="block text-[10.5px] uppercase font-bold text-[#5A6B67] mb-1">Flat Fee Ask (€)</label>
                      <input type="number" value={negFee} onChange={(e) => setNegFee(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] border border-[#DDD4C5] text-xs font-mono text-[#14201E]" />
                    </div>
                    <div>
                      <label className="block text-[10.5px] uppercase font-bold text-[#5A6B67] mb-1">Rev-Share (%)</label>
                      <input type="number" value={negRev} onChange={(e) => setNegRev(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] border border-[#DDD4C5] text-xs font-mono text-[#14201E]" />
                    </div>
                    <div>
                      <label className="block text-[10.5px] uppercase font-bold text-[#5A6B67] mb-1">Reach (unknown if blank)</label>
                      <input type="number" step={500} placeholder="unknown" value={negReach} onChange={(e) => setNegReach(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] border border-[#DDD4C5] text-xs font-mono text-[#14201E]" />
                    </div>
                    <div>
                      <label className="block text-[10.5px] uppercase font-bold text-[#5A6B67] mb-1">Assumed CTR (%)</label>
                      <input type="number" step={0.2} value={negCtr} onChange={(e) => setNegCtr(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] border border-[#DDD4C5] text-xs font-mono text-[#14201E]" />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[10.5px] uppercase font-bold text-[#5A6B67] mb-1">Assumed Click-to-Paid Conv (%)</label>
                      <input type="number" step={0.2} value={negConv} onChange={(e) => setNegConv(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] border border-[#DDD4C5] text-xs font-mono text-[#14201E]" />
                    </div>
                  </div>
                  <textarea rows={3} value={negReply} onChange={(e) => setNegReply(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] border border-[#DDD4C5] text-xs text-[#14201E]" />
                  {negError && <div className="p-2.5 rounded-lg bg-[#FFF1F2] border border-[#FECDD3] text-xs text-[#9F1239]">{negError}</div>}
                  <button onClick={handleNegotiate} className="cta-vermilion w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer">
                    <Calculator className="w-3.5 h-3.5" /> Compute Break-Even &amp; Sensitivity Table
                  </button>
                </div>

                <div className="xl:col-span-7 space-y-4">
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
                    <div className="p-5 rounded-xl border border-dashed border-[#E7CD96] bg-[#FCF5E6] text-xs text-[#78350F] leading-relaxed">
                      <strong>Partner reach is currently “unknown”.</strong> ReachBridge does not synthesize audience numbers. Enter verified reach on the left to generate expected ROI and the 16-cell sensitivity matrix, or click Compute to see required break-even paid signups.
                    </div>
                  )}

                  {negResult && (
                    <div className="space-y-3 animate-enter">
                      <div className="grid grid-cols-3 gap-2.5 text-xs">
                        <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#DFD7C8]">
                          <div className="text-[10.5px] text-[#5A6B67] uppercase font-bold">Break-Even Signups</div>
                          <div className="font-bold font-mono text-base text-[#0B2524] mt-1">{negResult.required_break_even_signups}</div>
                        </div>
                        <div className="p-3 rounded-xl bg-[#FFF3EE] border border-[#F3B9AA]">
                          <div className="text-[10.5px] text-[#9F2B16] uppercase font-bold">Required Conv %</div>
                          <div className="font-bold font-mono text-base text-[#C83E25] mt-1">
                            {negResult.required_break_even_conv_pct !== null && negResult.required_break_even_conv_pct !== undefined
                              ? `${negResult.required_break_even_conv_pct}%`
                              : "unknown"}
                          </div>
                          {negResult.required_safe_conv_pct !== null && negResult.required_safe_conv_pct !== undefined && (
                            <div className="text-[10px] font-mono text-[#9F2B16]">Safe w/ buffer: {negResult.required_safe_conv_pct}%</div>
                          )}
                        </div>
                        <div className="p-3 rounded-xl bg-[#EDF7F2] border border-[#BFE0CD]">
                          <div className="text-[10.5px] text-[#0F5132] uppercase font-bold">Max Safe Flat Fee</div>
                          <div className="font-bold font-mono text-base text-[#065F46] mt-1">
                            {negResult.max_safe_flat_fee_eur !== null && negResult.max_safe_flat_fee_eur !== undefined
                              ? `€${negResult.max_safe_flat_fee_eur}`
                              : "unknown"}
                          </div>
                        </div>
                      </div>

                      <div className={`p-3.5 rounded-xl border text-xs font-medium ${negResult.is_profitable_at_ask ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]" : "bg-[#FFF1F2] border-[#FECDD3] text-[#9F1239]"}`}>
                        {negResult.recommendation}
                      </div>

                      {negResult.sensitivity_table && negResult.sensitivity_table.length > 0 && (
                        <div className="rounded-xl border border-[#DFD7C8] bg-white overflow-x-auto">
                          <table className="w-full text-[11.5px] text-left">
                            <thead className="bg-[#0B2524] text-[#FAF7F2] uppercase text-[10px]">
                              <tr>
                                <th className="px-3 py-2.5">CTR</th>
                                <th className="px-3 py-2.5">Conv</th>
                                <th className="px-3 py-2.5">Clicks</th>
                                <th className="px-3 py-2.5">Signups</th>
                                <th className="px-3 py-2.5">Gross Profit</th>
                                <th className="px-3 py-2.5">Net vs Ask</th>
                                <th className="px-3 py-2.5">Safe ({Math.round((1 - runParams.risk_buffer) * 100)}%)</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EAE3D5] text-[#2C3D3A] font-mono">
                              {negResult.sensitivity_table.map((row, idx) => (
                                <tr key={idx} className={row.within_safe_buffer ? "bg-[#ECFDF5]/60" : ""}>
                                  <td className="px-3 py-2">{row.ctr_pct}%</td>
                                  <td className="px-3 py-2">{row.conv_pct}%</td>
                                  <td className="px-3 py-2">{row.expected_clicks}</td>
                                  <td className="px-3 py-2">{row.expected_paid_signups}</td>
                                  <td className="px-3 py-2">€{row.expected_gross_profit_eur}</td>
                                  <td className={`px-3 py-2 font-bold ${row.net_profit_eur >= 0 ? "text-[#065F46]" : "text-[#9F1239]"}`}>
                                    €{row.net_profit_eur}
                                  </td>
                                  <td className="px-3 py-2 font-sans font-bold">{row.within_safe_buffer ? "PASS" : "NO"}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {negResult.counter_draft && (
                        <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#DFD7C8] text-xs">
                          <div className="font-bold text-[#0B2524] mb-1">{negResult.counter_draft.reply_subject}</div>
                          <p className="text-[#31423F] leading-relaxed">{negResult.counter_draft.reply_body}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* WORKSPACE 05: AUDIT, OUTCOMES & TELEMETRY */}
          {workspace === "audit" && (
            <section className="grid grid-cols-1 xl:grid-cols-2 gap-5 animate-enter">
              <div className="editorial-card rounded-2xl p-5 space-y-4">
                <h3 className="font-display text-lg font-bold text-[#0B2524]">Partner Outcome Logging &amp; Prediction Calibration</h3>
                {outcomes.length === 0 ? (
                  <p className="text-xs text-[#64736F]">Approved partners appear here to record real replies, published features, and paid conversions against initial predictions.</p>
                ) : (
                  <div className="space-y-2.5">
                    {outcomes.map((o) => {
                      const pid = String(o.partner_id);
                      const draft = outcomeDrafts[pid] || {
                        status: String(o.status || "pitched"),
                        signups_driven: Number(o.signups_driven || 0),
                        notes: String(o.notes || ""),
                      };
                      return (
                        <div key={pid} className="p-3 rounded-xl bg-[#FAF7F2] border border-[#DFD7C8] text-xs space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#0B2524] truncate">{String(o.partner_name)}</span>
                            <span className="text-[11px] text-[#546460] font-mono">
                              Predicted: <strong className="text-[#1E3A8A]">{String(o.predicted_outcome || "—")}</strong> ({String(o.predicted_signups ?? 0)} signups)
                            </span>
                          </div>
                          <div className="grid grid-cols-12 gap-1.5 items-center">
                            <select
                              value={draft.status}
                              onChange={(e) => setOutcomeDrafts({ ...outcomeDrafts, [pid]: { ...draft, status: e.target.value } })}
                              className="col-span-3 px-2 py-1.5 rounded bg-white border border-[#D4CBB9] text-xs text-[#14201E]"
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
                              className="col-span-2 px-2 py-1.5 rounded bg-white border border-[#D4CBB9] text-xs font-mono text-[#14201E]"
                              title="Actual signups driven"
                            />
                            <input
                              value={draft.notes}
                              onChange={(e) => setOutcomeDrafts({ ...outcomeDrafts, [pid]: { ...draft, notes: e.target.value } })}
                              placeholder="Outcome notes..."
                              className="col-span-5 px-2 py-1.5 rounded bg-white border border-[#D4CBB9] text-xs text-[#14201E]"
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
                              className="col-span-2 px-2 py-1.5 rounded bg-[#0B2524] hover:bg-[#143D3B] text-white font-bold text-xs"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="pt-3 border-t border-[#EAE3D5] space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A6B67]">
                    Human Override Audit Log ({overrideLogs.length})
                  </h4>
                  {overrideLogs.length === 0 ? (
                    <p className="text-xs text-[#64736F]">No Critic overrides or AI vetoes recorded yet.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {overrideLogs.map((ol, idx) => (
                        <div key={idx} className="p-2.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <strong className="text-[#78350F]">{String(ol.partner_name)}</strong>
                            <span className="px-2 py-0.5 rounded bg-white border border-[#FCD34D] text-[#92400E] text-[10.5px] font-bold">
                              AI: {String(ol.ai_verdict)} → Human: {String(ol.founder_action)}
                            </span>
                          </div>
                          <div className="text-[#78350F] mt-1">Rationale: {String(ol.rationale)}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="editorial-card rounded-2xl p-5 space-y-5">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#0B2524] mb-2">Outside-Tester Timing Log</h3>
                  <div className="grid grid-cols-4 gap-2 mb-2">
                    <input value={tLabel} onChange={(e) => setTLabel(e.target.value)} placeholder="Tester #1" className="px-2.5 py-2 rounded-lg bg-[#FAF7F2] border border-[#DDD4C5] text-xs" />
                    <input value={tStartup} onChange={(e) => setTStartup(e.target.value)} placeholder="Startup" className="px-2.5 py-2 rounded-lg bg-[#FAF7F2] border border-[#DDD4C5] text-xs" />
                    <input type="number" value={tManual} onChange={(e) => setTManual(Number(e.target.value))} className="px-2.5 py-2 rounded-lg bg-[#FAF7F2] border border-[#DDD4C5] text-xs font-mono" title="Manual mins" />
                    <input type="number" value={tAgent} onChange={(e) => setTAgent(Number(e.target.value))} className="px-2.5 py-2 rounded-lg bg-[#FAF7F2] border border-[#DDD4C5] text-xs font-mono" title="ReachBridge mins" />
                  </div>
                  <div className="flex gap-2 mb-2">
                    <input value={tFeedback} onChange={(e) => setTFeedback(e.target.value)} placeholder="Unassisted feedback..." className="flex-1 px-2.5 py-2 rounded-lg bg-[#FAF7F2] border border-[#DDD4C5] text-xs" />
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
                      className="px-3.5 py-2 rounded-lg bg-[#0B2524] hover:bg-[#143D3B] text-xs font-bold text-white"
                    >
                      Log
                    </button>
                  </div>
                  {testers.map((t, i) => (
                    <div key={i} className="text-xs text-[#31423F] py-1.5 border-b border-[#EAE3D5]">
                      <strong>{String(t.tester_label)}</strong> ({String(t.startup_tested)}): {String(t.manual_mins)}m manual → {String(t.agent_mins)}m ReachBridge
                    </div>
                  ))}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A6B67]">AI Telemetry Disclosure</h4>
                    {threadId && (
                      <a href={`/api/threads/${threadId}/export/disclosure`} className="text-xs text-[#C83E25] hover:underline flex items-center gap-1 font-bold">
                        <Download className="w-3 h-3" /> Export .md
                      </a>
                    )}
                  </div>
                  <pre className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DED2] text-[11px] font-mono text-[#31423F] whitespace-pre-wrap max-h-64 overflow-auto">
                    {disclosureMd || "Run or load a scan to generate exact model & token telemetry."}
                  </pre>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Slide-Over Settings / Node Trace Drawer */}
      {drawer && (
        <div className="fixed inset-0 z-50 bg-[#0B2524]/45 backdrop-blur-xs flex justify-end" onClick={() => setDrawer(null)}>
          <div className="w-full max-w-md h-full bg-white border-l border-[#DFD7C8] p-6 overflow-y-auto shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5 pb-3 border-b border-[#EAE3D5]">
              <h2 className="font-display text-base font-bold text-[#0B2524]">{drawer.title}</h2>
              <button onClick={() => setDrawer(null)} className="p-1.5 rounded-lg hover:bg-[#FAF7F2] text-[#64736F]">
                <X className="w-4 h-4" />
              </button>
            </div>

            {drawer.kind === "settings" ? (
              <div className="space-y-3.5 text-xs">
                <p className="text-[#546460] leading-relaxed">
                  Configure <strong>any</strong> free provider: Groq, Google AI Studio, OpenRouter (:free), Hugging Face, local Ollama, or Zero-Key Extractive NLP fallback.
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
                    <label className="block text-[10.5px] uppercase text-[#5A6B67] font-bold mb-1">{label}</label>
                    <input
                      type="password"
                      value={creds[k]}
                      onChange={(e) => setCreds({ ...creds, [k]: e.target.value })}
                      placeholder={`Optional ${k} key`}
                      className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] border border-[#DDD4C5] text-xs text-[#14201E]"
                    />
                  </div>
                ))}
                <div>
                  <label className="block text-[10.5px] uppercase text-[#5A6B67] font-bold mb-1">Local Ollama URL</label>
                  <input value={creds.ollama_url} onChange={(e) => setCreds({ ...creds, ollama_url: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#FAF7F2] border border-[#DDD4C5] text-xs font-mono text-[#14201E]" />
                </div>
                <label className="flex items-center gap-2 text-[#2C3D3A]">
                  <input type="checkbox" checked={creds.use_local_ollama} onChange={(e) => setCreds({ ...creds, use_local_ollama: e.target.checked })} />
                  Enable local Ollama execution
                </label>
                <label className="flex items-center gap-2 text-[#2C3D3A]">
                  <input type="checkbox" checked={creds.allow_zero_key_fallback} onChange={(e) => setCreds({ ...creds, allow_zero_key_fallback: e.target.checked })} />
                  Enable Zero-Key Extractive NLP Fallback if no keys exist
                </label>
                <button onClick={() => verifyProviders(creds)} className="cta-vermilion w-full py-2.5 rounded-xl font-bold cursor-pointer">
                  Verify Providers
                </button>
              </div>
            ) : (
              <pre className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DED2] text-[11px] font-mono text-[#2C3D3A] whitespace-pre-wrap">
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
