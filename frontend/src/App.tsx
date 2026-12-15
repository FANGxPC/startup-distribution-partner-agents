import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig } from "motion/react";
import { AlertTriangle, X } from "lucide-react";
import { SidebarNav } from "./components/SidebarNav";
import { TopBar } from "./components/TopBar";
import { runWithViewTransition } from "./utils/viewTransition";
import {
  DEFAULT_CREDS,
  DEFAULT_PARAMETERS,
  type CritiqueHistoryItem,
  type DrawerState,
  type GraphFilter,
  type HumanDecisionDraft,
  type NegotiationResult,
  type PartnerCandidate,
  type ProviderCredentials,
  type ReachOverrides,
  type RunDataPayload,
  type RunParameters,
  type StartupProfile,
  type ToolTab,
  type WorkspaceId,
} from "./types";
import { DiscoveryWorkspace } from "./workspaces/DiscoveryWorkspace";

// Non-landing workspaces and the drawer load on demand so first paint only
// carries the shell; Overview is the landing screen.
const OverviewWorkspace = React.lazy(() =>
  import("./workspaces/OverviewWorkspace").then((m) => ({ default: m.OverviewWorkspace }))
);
const CheckpointWorkspace = React.lazy(() =>
  import("./workspaces/CheckpointWorkspace").then((m) => ({ default: m.CheckpointWorkspace }))
);
const KitsWorkspace = React.lazy(() =>
  import("./workspaces/KitsWorkspace").then((m) => ({ default: m.KitsWorkspace }))
);
const BreakevenWorkspace = React.lazy(() =>
  import("./workspaces/BreakevenWorkspace").then((m) => ({ default: m.BreakevenWorkspace }))
);
const AuditWorkspace = React.lazy(() =>
  import("./workspaces/AuditWorkspace").then((m) => ({ default: m.AuditWorkspace }))
);
const InspectorDrawer = React.lazy(() =>
  import("./components/InspectorDrawer").then((m) => ({ default: m.InspectorDrawer }))
);

const WORKSPACE_STEPS = [
  ["overview", "Overview"],
  ["discovery", "Find channels"],
  ["checkpoint", "Review offers"],
  ["kits", "Outreach drafts"],
  ["audit", "Outcomes"],
  ["breakeven", "Offer calculator"],
] as const;

const NEW_SESSION_STORAGE_KEY = "reachbridge:new-session:v1";

function readNewSessionPreference(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(NEW_SESSION_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeNewSessionPreference(isNewSession: boolean) {
  if (typeof window === "undefined") return;
  try {
    if (isNewSession) window.localStorage.setItem(NEW_SESSION_STORAGE_KEY, "1");
    else window.localStorage.removeItem(NEW_SESSION_STORAGE_KEY);
  } catch {
    // The current tab can still start a new session when storage is unavailable.
  }
}

function createEmptyStartupProfile(): StartupProfile {
  return {
    name: "",
    url: "",
    one_liner: "",
    target_icp: "",
    niche_keywords: [],
    verified_capabilities: [],
    competitors: [],
    ltv_eur: 0,
    gross_margin_pct: 0,
    weekly_hours: 0,
  };
}

function pickHeroCandidate(cands: PartnerCandidate[]): PartnerCandidate | null {
  if (!cands?.length) return null;
  return (
    cands.find(
      (c) => !c.status.startsWith("killed") && (c.competitor_overlap?.length ?? 0) > 0
    ) ??
    cands.find((c) => !c.status.startsWith("killed")) ??
    cands[0]
  );
}

export default function App() {
  const [profile, setProfile] = useState<StartupProfile>(createEmptyStartupProfile);
  const [isNewSession, setIsNewSession] = useState<boolean>(readNewSessionPreference);
  const [capsText, setCapsText] = useState("");
  const [keywordsText, setKeywordsText] = useState("");
  const [competitorsText, setCompetitorsText] = useState("");
  const [runParams, setRunParams] = useState<RunParameters>(DEFAULT_PARAMETERS);
  const [paramDocs, setParamDocs] = useState<
    Record<string, { default: number; unit: string; description: string }>
  >({});

  const [creds, setCreds] = useState<ProviderCredentials>(DEFAULT_CREDS);
  const [availableProviders, setAvailableProviders] = useState<string[]>([]);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [pastRuns, setPastRuns] = useState<Array<Record<string, unknown>>>([]);
  const [selectedRunThread, setSelectedRunThread] = useState<string>("");
  const [outcomes, setOutcomes] = useState<Array<Record<string, unknown>>>([]);
  const [channelLearning, setChannelLearning] = useState<Array<Record<string, unknown>>>([]);
  const [overrideLogs, setOverrideLogs] = useState<Array<Record<string, unknown>>>([]);

  const [runId, setRunId] = useState<string>("");
  const [threadId, setThreadId] = useState<string>("");
  const [status, setStatus] = useState<string>("idle");
  const [runError, setRunError] = useState<string>("");
  const [extracting, setExtracting] = useState<boolean>(false);
  const [runData, setRunData] = useState<RunDataPayload | null>(null);
  const [livePartial, setLivePartial] = useState<{
    candidates?: PartnerCandidate[];
    debates?: CritiqueHistoryItem[];
  } | null>(null);

  const [workspace, setWorkspace] = useState<WorkspaceId>("overview");
  const [railExpanded, setRailExpanded] = useState<boolean>(
    () => typeof window !== "undefined" && window.innerWidth >= 1024
  );
  const [graphFilter, setGraphFilter] = useState<GraphFilter>("viable");
  const [selectedCand, setSelectedCand] = useState<PartnerCandidate | null>(null);
  const [reachOverrides, setReachOverrides] = useState<ReachOverrides>({});
  const [selectedNegCandId, setSelectedNegCandId] = useState<string | null>(null);

  const [draftDecisions, setDraftDecisions] = useState<Record<string, HumanDecisionDraft>>({});
  const [hydratedDecisionThread, setHydratedDecisionThread] = useState("");
  const [draftSaveStatus, setDraftSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [checkpointError, setCheckpointError] = useState<string>("");
  const [resuming, setResuming] = useState<boolean>(false);

  const [negPartner, setNegPartner] = useState("");
  const [negFee, setNegFee] = useState<number | null>(null);
  const [negRev, setNegRev] = useState<number | null>(null);
  const [negReach, setNegReach] = useState<string>("");
  const [negCtr, setNegCtr] = useState<number | null>(null);
  const [negConv, setNegConv] = useState<number | null>(null);
  const [negReply, setNegReply] = useState("");
  const [negResult, setNegResult] = useState<NegotiationResult | null>(null);
  const [negError, setNegError] = useState<string>("");
  const [computingNeg, setComputingNeg] = useState<boolean>(false);

  const [disclosureMd, setDisclosureMd] = useState("");
  const [setupNote, setSetupNote] = useState("");
  const [drawer, setDrawer] = useState<DrawerState | null>(null);
  const [copiedId, setCopiedId] = useState<string>("");

  const sseRef = useRef<EventSource | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const activeScanRunRef = useRef<string>("");

  const clearScanListeners = useCallback(() => {
    sseRef.current?.close();
    sseRef.current = null;
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const navigateWorkspace = useCallback((next: WorkspaceId) => {
    runWithViewTransition(() => {
      setWorkspace(next);
    });
  }, []);

  const applyProfile = (p: StartupProfile) => {
    setProfile(p);
    setCapsText((p.verified_capabilities || []).join("\n"));
    setKeywordsText(Array.isArray(p.niche_keywords) ? p.niche_keywords.join(", ") : p.niche_keywords);
    setCompetitorsText(Array.isArray(p.competitors) ? p.competitors.join(", ") : p.competitors);
  };

  const handleNewSession = () => {
    if (status === "running" || extracting || computingNeg || resuming) return;

    writeNewSessionPreference(true);
    setIsNewSession(true);
    activeScanRunRef.current = "";
    clearScanListeners();

    applyProfile(createEmptyStartupProfile());
    setRunParams({ ...DEFAULT_PARAMETERS });
    setRunData(null);
    setRunId("");
    setThreadId("");
    setStatus("idle");
    setRunError("");
    setSetupNote("");
    setLivePartial(null);
    setSelectedCand(null);
    setGraphFilter("viable");
    setReachOverrides({});
    setSelectedNegCandId(null);
    setDraftDecisions({});
    setHydratedDecisionThread("");
    setDraftSaveStatus("idle");
    setCheckpointError("");
    setResuming(false);
    setNegPartner("");
    setNegFee(null);
    setNegRev(null);
    setNegReach("");
    setNegCtr(null);
    setNegConv(null);
    setNegReply("");
    setNegResult(null);
    setNegError("");
    setDisclosureMd("");
    setSelectedRunThread("");
    setDrawer(null);
    setCopiedId("");
    navigateWorkspace("overview");
  };

  const applyRunProgressPayload = useCallback(
    (
      payload: {
        progress?: { status?: string; error?: string };
        live_partial?: { candidates?: PartnerCandidate[]; debates?: CritiqueHistoryItem[] };
        data?: RunDataPayload;
      },
      targetRunId: string
    ) => {
      if (activeScanRunRef.current !== targetRunId) return true;
      const prog = payload.progress || {};
      const nextStatus = prog.status || "running";
      setStatus(nextStatus);
      if (payload.live_partial) {
        setLivePartial(payload.live_partial);
        if (payload.live_partial.candidates?.length) {
          setSelectedCand((prev) => prev || pickHeroCandidate(payload.live_partial?.candidates || []));
        }
      }
      if (nextStatus === "awaiting_human" || nextStatus === "completed") {
        activeScanRunRef.current = "";
        clearScanListeners();
        if (payload.data) {
          setRunData(payload.data);
          setSelectedCand(pickHeroCandidate(payload.data?.state?.candidates || []));
        }
        const hasProposals = Object.keys(payload.data?.state?.proposals || {}).length > 0;
        navigateWorkspace(
          nextStatus === "completed" ? (hasProposals ? "kits" : "discovery") : "checkpoint"
        );
        fetch("/api/bootstrap")
          .then((r) => r.json())
          .then((b) => setPastRuns(b.past_runs || []))
          .catch(() => undefined);
        return true;
      }
      if (nextStatus === "failed" || nextStatus === "failed_no_provider") {
        activeScanRunRef.current = "";
        clearScanListeners();
        setStatus("failed");
        setRunError(prog.error || "Pipeline failed");
        return true;
      }
      return false;
    },
    [clearScanListeners, navigateWorkspace]
  );

  const startStatusPolling = useCallback(
    (targetRunId: string) => {
      if (pollTimerRef.current !== null || activeScanRunRef.current !== targetRunId) return;
      const checkStatus = async () => {
        if (activeScanRunRef.current !== targetRunId) return;
        try {
          const resp = await fetch(`/api/runs/${targetRunId}/status`);
          if (!resp.ok) return;
          const payload = await resp.json();
          applyRunProgressPayload(payload, targetRunId);
        } catch {
          // Keep polling while scan is active
        }
      };
      void checkStatus();
      pollTimerRef.current = window.setInterval(() => {
        void checkStatus();
      }, 2000);
    },
    [applyRunProgressPayload]
  );

  useEffect(() => {
    fetch("/api/bootstrap")
      .then((r) => r.json())
      .then((boot) => {
        if (boot.parameter_docs) setParamDocs(boot.parameter_docs);
        if (boot.default_parameters) setRunParams(boot.default_parameters);
        setAvailableProviders(boot.available_providers || []);
        setOllamaModels(boot.ollama_models || []);
        setPastRuns(boot.past_runs || []);
        setOutcomes(boot.outcomes || []);
        setChannelLearning(boot.channel_learning || []);
        setOverrideLogs(boot.override_logs || []);

        if (boot.resume_thread_id && !readNewSessionPreference()) {
          fetch(`/api/threads/${boot.resume_thread_id}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((data: RunDataPayload | null) => {
              if (!data || !data.state) return;
              setRunData(data);
              setRunId(data.run_id);
              setThreadId(data.thread_id);
              if (data.state.startup_profile) {
                applyProfile(data.state.startup_profile);
              }
              const loadedStatus = data.human_gate_pending
                ? "awaiting_human"
                : data.state.status || (data.run_meta as { status?: string })?.status || "awaiting_human";
              setStatus(loadedStatus);
              setSelectedCand(pickHeroCandidate(data.state.candidates || []));
              if (data.override_logs) setOverrideLogs(data.override_logs);
              if (loadedStatus === "running" && data.run_id) {
                activeScanRunRef.current = data.run_id;
                startStatusPolling(data.run_id);
              }
            })
            .catch(() => undefined);
        }
      })
      .catch((err) => setRunError(`Bootstrap API failed: ${(err as Error).message}`));
    return () => {
      activeScanRunRef.current = "";
      clearScanListeners();
    };
  }, [clearScanListeners, startStatusPolling]);

  // Keyboard shortcuts 1..6 to switch workspaces when not typing in form controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (drawer || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable)
      ) {
        return;
      }
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < WORKSPACE_STEPS.length) {
        navigateWorkspace(WORKSPACE_STEPS[idx][0]);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawer, navigateWorkspace]);

  useEffect(() => {
    setReachOverrides({});
    setSelectedNegCandId(null);
  }, [runData?.run_id]);

  useEffect(() => {
    const proposals = runData?.state?.proposals;
    const committedDecisions = runData?.state?.human_decisions || [];
    const cands = runData?.state?.candidates || [];
    if (!proposals && committedDecisions.length === 0) return;

    const cMap = Object.fromEntries(cands.map((c) => [c.id, c]));
    const committedByPartner = Object.fromEntries(committedDecisions.map((d) => [d.partner_id, d]));
    const next: Record<string, HumanDecisionDraft> = {};
    const savedDrafts = runData?.decision_drafts || {};

    Object.entries(proposals || {}).forEach(([cid, prop]) => {
      const committed = committedByPartner[cid];
      if (committed) {
        next[cid] = {
          ...committed,
          evidence_reviewed: Boolean(committed.evidence_reviewed),
          offer_reviewed: Boolean(committed.offer_reviewed),
          pitch_reviewed: Boolean(committed.pitch_reviewed),
          critic_flags_reviewed: Boolean(committed.critic_flags_reviewed),
        };
        return;
      }
      const c = cMap[cid];
      const flagged = c?.status === "killed_critic";
      const base: HumanDecisionDraft = {
        partner_id: cid,
        decision: flagged ? "reject" : "",
        deal_format: prop.deal_format,
        offer_type:
          prop.proposed_cpa_eur === 0 && prop.proposed_rev_share_pct === 0
            ? "Zero-Cash Swap"
            : "Capped Rev-Share",
        offer_value: prop.offer_summary,
        edited_pitch: prop.pitch_body,
        evidence_reviewed: false,
        offer_reviewed: false,
        pitch_reviewed: false,
        critic_flags_reviewed: false,
        rationale: "",
        allocated_minutes: flagged ? 0 : (prop.estimated_prep_minutes || 25),
        predicted_outcome: null,
        predicted_signups: null,
        prediction_notes: "",
      };
      const saved = savedDrafts[cid];
      next[cid] = saved
        ? ({
            ...base,
            ...saved,
            partner_id: cid,
            decision: saved.decision || "",
            evidence_reviewed: Boolean(saved.evidence_reviewed),
            offer_reviewed: Boolean(saved.offer_reviewed),
            pitch_reviewed: Boolean(saved.pitch_reviewed),
            critic_flags_reviewed: Boolean(saved.critic_flags_reviewed),
          } as HumanDecisionDraft)
        : base;
    });

    committedDecisions.forEach((hd) => {
      if (!next[hd.partner_id]) {
        next[hd.partner_id] = {
          ...hd,
          evidence_reviewed: Boolean(hd.evidence_reviewed),
          offer_reviewed: Boolean(hd.offer_reviewed),
          pitch_reviewed: Boolean(hd.pitch_reviewed),
          critic_flags_reviewed: Boolean(hd.critic_flags_reviewed),
        };
      }
    });

    setDraftDecisions(next);
    setHydratedDecisionThread(runData?.thread_id || "");
    setDraftSaveStatus(Object.keys(savedDrafts).length > 0 ? "saved" : "idle");
  }, [runData?.run_id, runData?.thread_id, runData?.state?.proposals, runData?.state?.human_decisions, runData?.decision_drafts]);

  useEffect(() => {
    if (!threadId || hydratedDecisionThread !== threadId || status !== "awaiting_human") return;
    let cancelled = false;
    setDraftSaveStatus("saving");
    const timer = window.setTimeout(async () => {
      try {
        const resp = await fetch(`/api/threads/${threadId}/decision-drafts`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ drafts: draftDecisions }),
        });
        if (!resp.ok) throw new Error("Draft save failed");
        if (!cancelled) setDraftSaveStatus("saved");
      } catch {
        if (!cancelled) setDraftSaveStatus("error");
      }
    }, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [draftDecisions, hydratedDecisionThread, threadId, status]);

  useEffect(() => {
    if (!threadId || hydratedDecisionThread !== threadId || status !== "awaiting_human") return;
    const flushDraftsOnExit = () => {
      const body = new Blob([JSON.stringify({ drafts: draftDecisions })], { type: "application/json" });
      navigator.sendBeacon(`/api/threads/${threadId}/decision-drafts`, body);
    };
    window.addEventListener("pagehide", flushDraftsOnExit);
    return () => window.removeEventListener("pagehide", flushDraftsOnExit);
  }, [draftDecisions, hydratedDecisionThread, threadId, status]);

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
    verified_capabilities: capsText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean),
  });

  const activeCandidates: PartnerCandidate[] = useMemo(
    () => runData?.state?.candidates || livePartial?.candidates || [],
    [runData, livePartial]
  );

  const activeDebates: CritiqueHistoryItem[] = useMemo(
    () => runData?.state?.debate_history || livePartial?.debates || [],
    [runData, livePartial]
  );

  const totalAllocatedMins = useMemo(
    () =>
      Object.values(draftDecisions).reduce(
        (sum, d) => (d.decision !== "reject" ? sum + (Number(d.allocated_minutes) || 0) : sum),
        0
      ),
    [draftDecisions]
  );

  const budgetMins = Math.round(
    (runData?.state?.startup_profile?.weekly_hours || profile.weekly_hours || 0) * 60
  );

  const computedMaxSafeCpa =
    runData?.state?.margin_limits?.max_safe_cpa_eur ??
    Number(((profile.ltv_eur || 0) * ((profile.gross_margin_pct || 0) / 100) * runParams.risk_buffer).toFixed(2));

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

  const openToolsDrawer = (tab: ToolTab = "runs") => {
    const title = tab === "runs" ? "Saved scans" : tab === "disclosure" ? "AI disclosure" : "Model setup";
    setDrawer({ title, kind: "tools", toolTab: tab });
  };

  const openGuardrailsDrawer = () => {
    setDrawer({ title: "Startup setup", kind: "guardrails" });
  };

  const handleAutoExtract = async () => {
    if (!profile.url.trim()) return;
    setRunError("");
    setSetupNote("");
    setExtracting(true);
    try {
      const resp = await fetch("/api/extract-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: profile.url, providers: creds }),
      });
      const body = await resp.json();
      if (!resp.ok) throw new Error(body.detail || "Extraction failed");
      const nextProfile: StartupProfile = {
        ...body.profile,
        ltv_eur: profile.ltv_eur,
        gross_margin_pct: profile.gross_margin_pct,
        weekly_hours: profile.weekly_hours,
      };
      applyProfile(nextProfile);
      const needsEconomicsOrCompetitors =
        !(Number(nextProfile.ltv_eur) > 0) ||
        !(Number(nextProfile.gross_margin_pct) > 0) ||
        !(Number(nextProfile.weekly_hours) > 0) ||
        !(Array.isArray(nextProfile.competitors) ? nextProfile.competitors.length : String(nextProfile.competitors || "").trim());
      if (needsEconomicsOrCompetitors) {
        setSetupNote(
          `${body.source_status || "Website extracted"}. Confirm competitors and enter your customer LTV, gross margin %, and weekly hours before starting a scan.`
        );
        openGuardrailsDrawer();
      }
    } catch (e) {
      setRunError(`URL extraction error: ${(e as Error).message}`);
    } finally {
      setExtracting(false);
    }
  };

  const handleLaunchScan = async () => {
    const nextProfile = currentProfilePayload();
    const missingProfileFields: string[] = [];
    if (!nextProfile.name.trim()) missingProfileFields.push("startup name");
    if (!nextProfile.url.trim() || !/^https?:\/\//i.test(nextProfile.url.trim())) missingProfileFields.push("valid website URL");
    if (nextProfile.one_liner.trim().length < 5) missingProfileFields.push("product description");
    if (nextProfile.target_icp.trim().length < 3) missingProfileFields.push("target customer");
    if (!competitorsText.split(",").some((name) => name.trim())) missingProfileFields.push("at least one competitor");
    if (!(Number(nextProfile.ltv_eur) > 0)) missingProfileFields.push("customer lifetime value");
    if (!(Number(nextProfile.gross_margin_pct) > 0 && Number(nextProfile.gross_margin_pct) <= 100)) missingProfileFields.push("gross margin from 1 to 100%");
    if (!(Number(nextProfile.weekly_hours) > 0 && Number(nextProfile.weekly_hours) <= 40)) missingProfileFields.push("weekly outreach hours");
    if (missingProfileFields.length) {
      setRunError(`Add your real ${missingProfileFields.join(", ")} in Startup setup before running a live scan.`);
      openGuardrailsDrawer();
      return;
    }

    writeNewSessionPreference(true);
    setIsNewSession(true);
    activeScanRunRef.current = "";
    clearScanListeners();
    setStatus("running");
    setRunError("");
    setSetupNote("");
    setRunData(null);
    setRunId("");
    setThreadId("");
    setLivePartial(null);
    setSelectedCand(null);
    setDraftDecisions({});
    setHydratedDecisionThread("");
    setDraftSaveStatus("idle");
    setCheckpointError("");
    setReachOverrides({});
    setSelectedNegCandId(null);
    navigateWorkspace("discovery");

    try {
      const resp = await fetch("/api/runs/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: nextProfile, providers: creds, parameters: runParams }),
      });
      const body = await resp.json();
      if (!resp.ok) {
        if (String(body.detail || "").includes("No free LLM provider")) {
          openToolsDrawer("model");
        }
        throw new Error(body.detail || "Failed to launch");
      }

      setRunId(body.run_id);
      setThreadId(body.thread_id);
      writeNewSessionPreference(false);
      setIsNewSession(false);
      activeScanRunRef.current = body.run_id;

      const es = new EventSource(`/api/runs/${body.run_id}/stream`);
      sseRef.current = es;
      es.onmessage = (evt) => {
        const payload = JSON.parse(evt.data);
        applyRunProgressPayload(payload, body.run_id);
      };
      es.onerror = () => {
        es.close();
        if (sseRef.current === es) sseRef.current = null;
        if (activeScanRunRef.current === body.run_id) {
          startStatusPolling(body.run_id);
        }
      };
    } catch (e) {
      activeScanRunRef.current = "";
      clearScanListeners();
      setStatus("failed");
      setRunError((e as Error).message);
    }
  };

  const handleStopStream = () => {
    activeScanRunRef.current = "";
    clearScanListeners();
    setStatus("idle");
  };

  const handleLoadThread = async () => {
    if (!selectedRunThread) return;
    setRunError("");
    activeScanRunRef.current = "";
    clearScanListeners();
    const resp = await fetch(`/api/threads/${selectedRunThread}`);
    if (!resp.ok) {
      setRunError("Failed to load saved run state.");
      return;
    }
    const data: RunDataPayload = await resp.json();
    setRunData(data);
    setRunId(data.run_id);
    setThreadId(data.thread_id);
    writeNewSessionPreference(false);
    setIsNewSession(false);
    if (data.state?.startup_profile) {
      applyProfile(data.state.startup_profile);
    }
    const loadedStatus = data.human_gate_pending
      ? "awaiting_human"
      : data.state?.status || (data.run_meta as { status?: string })?.status || "idle";
    setStatus(loadedStatus);
    setSelectedCand(pickHeroCandidate(data.state?.candidates || []));
    if (data.override_logs) setOverrideLogs(data.override_logs);
    setDrawer(null);
    if (loadedStatus === "running" && data.run_id) {
      activeScanRunRef.current = data.run_id;
      startStatusPolling(data.run_id);
      navigateWorkspace("discovery");
      return;
    }
    if (!data.state?.proposals || Object.keys(data.state.proposals).length === 0) {
      navigateWorkspace("discovery");
    } else {
      navigateWorkspace(loadedStatus === "completed" ? "kits" : "checkpoint");
    }
  };

  const handleResumeGraph = async () => {
    setCheckpointError("");
    const proposalIds = Object.keys(runData?.state?.proposals || {});
    const unreviewedCount = proposalIds.filter((cid) => {
      const decision = draftDecisions[cid];
      return !decision?.evidence_reviewed || (
        decision.decision !== "reject" &&
        (!decision?.offer_reviewed || !decision?.pitch_reviewed ||
          (decision.decision === "override_approve" && !decision.critic_flags_reviewed))
      );
    }).length;
    if (unreviewedCount > 0) {
      setCheckpointError(`${unreviewedCount} partner(s) still need the required review confirmations.`);
      return;
    }
    const nameOf = (pid: string) =>
      runData?.state?.candidates?.find((c) => c.id === pid)?.name || pid;
    const decisions = proposalIds.map((pid) => draftDecisions[pid]).filter(Boolean);
    if (decisions.length !== proposalIds.length || Object.keys(draftDecisions).some((pid) => !proposalIds.includes(pid))) {
      setCheckpointError("The decision list no longer matches this review queue. Reload the saved checkpoint and review it again.");
      return;
    }
    for (const dec of decisions) {
      if (dec.decision !== "approve" && dec.decision !== "override_approve" && dec.decision !== "reject") {
        setCheckpointError(`${nameOf(dec.partner_id)} needs a verdict — choose Approve, Reject, or Override AI.`);
        return;
      }
      const flaggedCandidate = runData?.state?.candidates?.find((candidate) => candidate.id === dec.partner_id);
      const isFlagged = flaggedCandidate?.status === "killed_critic" || runData?.state?.critiques?.[dec.partner_id]?.passed === false;
      if (dec.decision !== "reject" && !(flaggedCandidate?.evidence_items?.length)) {
        setCheckpointError(`${nameOf(dec.partner_id)} has no retained public source evidence and cannot be approved.`);
        return;
      }
      if (isFlagged && dec.decision === "approve") {
        setCheckpointError(`${nameOf(dec.partner_id)} is critic-flagged. Choose Override AI or Reject.`);
        return;
      }
      if (!isFlagged && dec.decision === "override_approve") {
        setCheckpointError(`${nameOf(dec.partner_id)} has no critic flag to override. Choose Approve or Reject.`);
        return;
      }
      const rationaleMin = dec.decision === "override_approve" ? 24 : 12;
      if (dec.rationale.trim().length < rationaleMin) {
        setCheckpointError(`${nameOf(dec.partner_id)} needs a clear decision reason (at least ${rationaleMin} characters).`);
        return;
      }
      const mins = Number(dec.allocated_minutes);
      if (dec.decision !== "reject" && (!Number.isFinite(mins) || mins < 5 || mins > 180)) {
        setCheckpointError(`Focus minutes for ${nameOf(dec.partner_id)} must be between 5 and 180.`);
        return;
      }
      if (dec.decision !== "reject" && (!dec.offer_reviewed || !dec.pitch_reviewed)) {
        setCheckpointError(`${nameOf(dec.partner_id)} needs offer and pitch review before approval.`);
        return;
      }
      if (dec.decision !== "reject" && dec.edited_pitch.trim().split(/\s+/).filter(Boolean).length > runParams.max_pitch_words) {
        setCheckpointError(`${nameOf(dec.partner_id)}'s draft exceeds the ${runParams.max_pitch_words}-word limit.`);
        return;
      }
      if (dec.decision === "override_approve" && !dec.critic_flags_reviewed) {
        setCheckpointError(`${nameOf(dec.partner_id)} needs an explicit critic acknowledgement and override reason.`);
        return;
      }
    }
    if (totalAllocatedMins > budgetMins) {
      setCheckpointError(`Weekly focus cap exceeded (${totalAllocatedMins}m > ${budgetMins}m).`);
      return;
    }
    setResuming(true);
    try {
      const resp = await fetch(`/api/threads/${threadId}/resume`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decisions, providers: creds }),
      });
      const body = await resp.json();
      if (!resp.ok) throw new Error(body.detail || "Resume failed");
      setRunData(body);
      setStatus("completed");
      navigateWorkspace("kits");
      if (body.override_logs) setOverrideLogs(body.override_logs);
      fetch("/api/bootstrap")
        .then((r) => r.json())
        .then((b) => {
          setOutcomes(b.outcomes || []);
          setChannelLearning(b.channel_learning || []);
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
    if (!negPartner.trim() || negFee === null || negRev === null) {
      setNegError("Enter the partner name and both quote terms. Use 0 for a term the partner did not include.");
      return;
    }
    if (!(profile.ltv_eur > 0 && profile.gross_margin_pct > 0)) {
      setNegError("Add your customer value and gross margin in Startup setup before checking an offer.");
      return;
    }
    setComputingNeg(true);
    try {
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
    } finally {
      setComputingNeg(false);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(""), 1400);
  };

  const competitorsList =
    (runData?.state?.startup_profile?.competitors as string[]) ||
    competitorsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  const effectiveStatus = (() => {
    if (status === "running" || status === "completed" || status === "failed") return status;
    const props = runData?.state?.proposals || {};
    const committed = runData?.state?.human_decisions || [];
    if (Object.keys(props).length > 0 && committed.length === 0) return "awaiting_human";
    return status;
  })();

  const workspaceHeading: Record<string, string> = {
    overview: "Overview",
    discovery: "Find channels",
    checkpoint: "Review offers",
    kits: "Outreach drafts",
    breakeven: "Offer calculator",
    audit: "Outcomes",
  };
  const isFirstRun = isNewSession || (!runData && !runId && pastRuns.length === 0 && status !== "running");
  const hasModelProvider =
    availableProviders.length > 0 ||
    Boolean(creds.groq.trim() || creds.gemini.trim() || creds.openrouter.trim() || creds.huggingface.trim()) ||
    (creds.use_local_ollama && ollamaModels.length > 0);

  const latestScanRun =
    pastRuns.find((r) => Boolean(runId) && r.run_id === runId) ??
    pastRuns.find((r) => Boolean(threadId) && r.thread_id === threadId) ??
    pastRuns[0];
  const latestScanRaw =
    typeof latestScanRun?.completed_at === "string" && latestScanRun.completed_at
      ? latestScanRun.completed_at
      : typeof latestScanRun?.started_at === "string"
      ? latestScanRun.started_at
      : "";
  const latestScanAt = (() => {
    if (effectiveStatus === "running") return "In progress";
    if (!latestScanRaw) return "Not run yet";
    const date = new Date(latestScanRaw);
    if (Number.isNaN(date.getTime())) return "Date unavailable";
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  })();

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell min-h-screen lg:h-screen flex flex-col lg:flex-row text-[#3F3F46] lg:overflow-hidden">
        <a
          href="#rb-main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-[300] focus:rounded-full focus:bg-[#5342BD] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to content
        </a>
        <SidebarNav
          workspace={workspace}
          setWorkspace={navigateWorkspace}
          expanded={railExpanded}
          setExpanded={setRailExpanded}
          status={effectiveStatus}
          activeCandidatesCount={activeCandidates.length}
          proposalsCount={proposalsCount}
          approvedCount={approvedPairs.length}
          auditCount={outcomes.length + overrideLogs.length}
          availableProviders={availableProviders}
          onOpenToolTab={openToolsDrawer}
          onOpenGuardrails={openGuardrailsDrawer}
        />

        <div className="flex-1 flex flex-col min-w-0 lg:h-screen">
          <TopBar
            profile={profile}
            setProfile={setProfile}
            status={effectiveStatus}
            extracting={extracting}
            onAutoExtract={handleAutoExtract}
            onNewSession={handleNewSession}
            newSessionDisabled={status === "running" || extracting || computingNeg || resuming}
            onLaunchScan={handleLaunchScan}
            onStopStream={handleStopStream}
            onOpenGuardrails={openGuardrailsDrawer}
            onNavigateWorkspace={navigateWorkspace}
            workspaceLabel={workspaceHeading[workspace] ?? workspace}
            showLaunchScan={workspace !== "overview" && workspace !== "discovery"}
          />

          {runError && (
            <div
              role="alert"
              className="status-callout status-callout--blocked px-4 py-2 text-xs flex items-center justify-between gap-2 shrink-0"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#A61F15]" />
                <span>{runError}</span>
              </div>
              <button
                type="button"
                onClick={handleLaunchScan}
                className="text-[#A61F15] font-semibold hover:underline cursor-pointer shrink-0"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={() => setRunError("")}
                aria-label="Dismiss error"
                className="text-[#A61F15] hover:text-[#3F3F46] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <main id="rb-main" tabIndex={-1} className="flex-1 min-h-0 flex flex-col outline-none">
            <h1 className="sr-only">ReachBridge — {workspaceHeading[workspace] ?? workspace}</h1>
            <div key={workspace} className="vt-workspace workspace-in flex-1 min-h-0 flex flex-col">
              <Suspense
                fallback={
                  <div className="flex-1 min-h-0 overflow-y-auto p-6 sm:p-8" aria-hidden="true">
                    <div className="max-w-6xl mx-auto space-y-5">
                      <div className="h-7 w-64 rounded-md bg-[#D0D0D0] animate-pulse" />
                      <div className="h-4 w-96 max-w-full rounded bg-[#D0D0D0] animate-pulse" />
                      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 pt-2">
                        {[...Array(5)].map((_, i) => (
                          <div
                            key={i}
                            className="h-24 rounded-xl bg-[#D0D0D0] animate-pulse"
                            style={{ animationDelay: `${i * 60}ms` }}
                          />
                        ))}
                      </div>
                      <span className="sr-only">Loading workspace…</span>
                    </div>
                  </div>
                }
              >
                {workspace === "overview" && (
                  <OverviewWorkspace
                    profile={profile}
                    activeCandidates={activeCandidates}
                    proposals={runData?.state?.proposals || {}}
                    inactiveCutoffDays={
                      runData?.state?.parameters?.inactive_cutoff_days ??
                      runParams.inactive_cutoff_days ??
                      45
                    }
                    status={effectiveStatus}
                    isFirstRun={isFirstRun}
                    hasModelProvider={hasModelProvider}
                    proposalsCount={proposalsCount}
                    onLaunchScan={handleLaunchScan}
                    onNavigate={navigateWorkspace}
                    onOpenGuardrails={openGuardrailsDrawer}
                    onOpenProviderSetup={() => openToolsDrawer("model")}
                  />
                )}

                {workspace === "discovery" && (
                  <DiscoveryWorkspace
                    runData={runData}
                    startupName={runData?.state?.startup_profile?.name || profile.name}
                    competitors={competitorsList}
                    activeCandidates={activeCandidates}
                    graphFilter={graphFilter}
                    setGraphFilter={(f) => setGraphFilter(f)}
                    onGraphFilterChange={setGraphFilter}
                    selectedCand={selectedCand}
                    setSelectedCand={setSelectedCand}
                    onSyncReach={(val) => setNegReach(val)}
                    status={effectiveStatus}
                    latestScanAt={latestScanAt}
                    reachOverrides={reachOverrides}
                    onUpdateReachOverride={(partnerId, reach) =>
                      setReachOverrides((prev) => ({ ...prev, [partnerId]: reach }))
                    }
                    onOpenCheckpoint={() => navigateWorkspace("checkpoint")}
                    onRefreshDiscovery={handleLaunchScan}
                    maxSafeCpa={computedMaxSafeCpa}
                    onStressTestQuote={(cand) => {
                      setNegPartner(cand.name);
                      const eff =
                        cand.id in reachOverrides ? reachOverrides[cand.id] : cand.estimated_reach;
                      setNegReach(eff && eff > 0 ? String(eff) : "");
                      setSelectedNegCandId(cand.id);
                      navigateWorkspace("breakeven");
                    }}
                  />
                )}

                {workspace === "checkpoint" && (
                  <CheckpointWorkspace
                    runData={runData}
                    status={effectiveStatus}
                    activeCandidates={activeCandidates}
                    activeDebates={activeDebates}
                    draftDecisions={draftDecisions}
                    setDraftDecisions={setDraftDecisions}
                    runParams={runParams}
                    totalAllocatedMins={totalAllocatedMins}
                    budgetMins={budgetMins}
                    checkpointError={checkpointError}
                    resuming={resuming}
                    onResumeGraph={handleResumeGraph}
                    onGoToKits={() => navigateWorkspace("kits")}
                    onGoToDiscovery={() => navigateWorkspace("discovery")}
                    reachOverrides={reachOverrides}
                    draftSaveStatus={draftSaveStatus}
                  />
                )}

                {workspace === "kits" && (
                  <KitsWorkspace
                    approvedPairs={approvedPairs}
                    threadId={threadId}
                    startupUrl={runData?.state?.startup_profile?.url || profile.url}
                    copiedId={copiedId}
                    onCopy={handleCopy}
                    onLogOutcomes={() => navigateWorkspace("audit")}
                    onOpenApprovals={() => navigateWorkspace("checkpoint")}
                    maxPitchWords={runParams.max_pitch_words}
                  />
                )}

                {workspace === "breakeven" && (
                  <BreakevenWorkspace
                    activeCandidates={activeCandidates}
                    profile={profile}
                    runParams={runParams}
                    negPartner={negPartner}
                    setNegPartner={setNegPartner}
                    negFee={negFee}
                    setNegFee={setNegFee}
                    negRev={negRev}
                    setNegRev={setNegRev}
                    negReach={negReach}
                    setNegReach={setNegReach}
                    negCtr={negCtr}
                    setNegCtr={setNegCtr}
                    negConv={negConv}
                    setNegConv={setNegConv}
                    negReply={negReply}
                    setNegReply={setNegReply}
                    negResult={negResult}
                    negError={negError}
                    computing={computingNeg}
                    onNegotiate={handleNegotiate}
                    copiedId={copiedId}
                    onCopy={handleCopy}
                    reachOverrides={reachOverrides}
                    onUpdateReachOverride={(partnerId, reach) =>
                      setReachOverrides((prev) => ({ ...prev, [partnerId]: reach }))
                    }
                    selectedCandidateId={selectedNegCandId}
                  />
                )}

                {workspace === "audit" && (
                  <AuditWorkspace
                    runId={runId}
                    startupName={profile.name}
                    outcomes={outcomes}
                    setOutcomes={setOutcomes}
                    channelLearning={channelLearning}
                    setChannelLearning={setChannelLearning}
                    overrideLogs={overrideLogs}
                    activeCandidates={activeCandidates}
                    runData={runData}
                  />
                )}
              </Suspense>
            </div>
          </main>
        </div>

        <AnimatePresence>
          {drawer && (
            <Suspense fallback={null}>
              <InspectorDrawer
                key="inspector-drawer"
                drawer={drawer}
                onClose={() => {
                  setSetupNote("");
                  setDrawer(null);
                }}
                creds={creds}
                setCreds={setCreds}
                availableProviders={availableProviders}
                ollamaModels={ollamaModels}
                onVerifyProviders={verifyProviders}
                status={status}
                runId={runId}
                threadId={threadId}
                runData={runData}
                profile={profile}
                setProfile={setProfile}
                competitorsText={competitorsText}
                setCompetitorsText={setCompetitorsText}
                keywordsText={keywordsText}
                setKeywordsText={setKeywordsText}
                capsText={capsText}
                setCapsText={setCapsText}
                runParams={runParams}
                setRunParams={setRunParams}
                paramDocs={paramDocs}
                pastRuns={pastRuns}
                selectedRunThread={selectedRunThread}
                setSelectedRunThread={setSelectedRunThread}
                onLoadThread={handleLoadThread}
                disclosureMd={disclosureMd}
                setupNote={setupNote}
                copiedId={copiedId}
                onCopy={handleCopy}
              />
            </Suspense>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
