import React, { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Layers, X } from "lucide-react";
import { CommandHero } from "./components/CommandHero";
import { InspectorDrawer } from "./components/InspectorDrawer";
import { KpiStrip } from "./components/KpiStrip";
import { LangGraphFlow } from "./components/LangGraphFlow";
import { SidebarNav } from "./components/SidebarNav";
import {
  DEFAULT_CREDS,
  DEFAULT_PARAMETERS,
  type CritiqueHistoryItem,
  type HumanDecision,
  type NegotiationResult,
  type PartnerCandidate,
  type ProviderCredentials,
  type RunDataPayload,
  type RunParameters,
  type StartupProfile,
  type UsageSummary,
  type WorkspaceId,
} from "./types";
import { AuditWorkspace } from "./workspaces/AuditWorkspace";
import { BreakevenWorkspace } from "./workspaces/BreakevenWorkspace";
import { CheckpointWorkspace } from "./workspaces/CheckpointWorkspace";
import { DiscoveryWorkspace } from "./workspaces/DiscoveryWorkspace";
import { KitsWorkspace } from "./workspaces/KitsWorkspace";

export default function App() {
  const [presets, setPresets] = useState<Record<string, StartupProfile>>({});
  const [activePreset, setActivePreset] = useState<string>("");
  const [profile, setProfile] = useState<StartupProfile>({
    name: "Cal.com",
    url: "https://cal.com",
    one_liner: "Open-source scheduling infrastructure for individuals, teams, and developers.",
    target_icp: "Remote engineering teams, SaaS founders, and indie makers",
    niche_keywords: ["scheduling", "productivity", "saas"],
    verified_capabilities: ["Open-source Apache-2.0 core", "Self-hostable Docker deployment"],
    competitors: ["Calendly", "SavvyCal"],
    ltv_eur: 240,
    gross_margin_pct: 82,
    weekly_hours: 2.5,
  });
  const [capsText, setCapsText] = useState("Open-source Apache-2.0 core\nSelf-hostable Docker deployment");
  const [keywordsText, setKeywordsText] = useState("scheduling, productivity, saas");
  const [competitorsText, setCompetitorsText] = useState("Calendly, SavvyCal");
  const [showParameters, setShowParameters] = useState(false);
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
  const [overrideLogs, setOverrideLogs] = useState<Array<Record<string, unknown>>>([]);
  const [testers, setTesters] = useState<Array<Record<string, unknown>>>([]);

  const [runId, setRunId] = useState<string>("");
  const [threadId, setThreadId] = useState<string>("");
  const [stage, setStage] = useState<string>("idle");
  const [status, setStatus] = useState<string>("idle");
  const [logs, setLogs] = useState<Array<{ stage: string; message: string }>>([]);
  const [missionMsg, setMissionMsg] = useState<string>("");
  const [runError, setRunError] = useState<string>("");
  const [extracting, setExtracting] = useState<boolean>(false);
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
  const [computingNeg, setComputingNeg] = useState<boolean>(false);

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

        if (boot.demo_thread_id) {
          fetch(`/api/threads/${boot.demo_thread_id}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((data: RunDataPayload | null) => {
              if (!data || !data.state?.candidates?.length) return;
              setRunData(data);
              setRunId(data.run_id);
              setThreadId(data.thread_id);
              if (data.state.startup_profile) {
                const matchedKey =
                  names.find((k) => boot.presets[k]?.name === data.state.startup_profile?.name) || names[0] || "loaded";
                applyPreset(matchedKey, data.state.startup_profile);
              }
              const loadedStatus = data.state.status || (data.run_meta as { status?: string })?.status || "awaiting_human";
              setStatus(loadedStatus);
              setStage(loadedStatus === "completed" ? "checkpoint" : "critic");
              const firstViable = data.state.candidates.find((c) => !c.status.startsWith("killed"));
              setSelectedCand(firstViable || data.state.candidates[0] || null);
              if (data.override_logs) setOverrideLogs(data.override_logs);
              setMissionMsg(
                `Pre-loaded Verified Snapshot (${data.run_id}) — inspect evidence & Decision Gate, or click Run Verification Scan for a fresh live crawl.`
              );
            })
            .catch(() => undefined);
        }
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
        offer_type:
          prop.proposed_cpa_eur === 0 && prop.proposed_rev_share_pct === 0 ? "Zero-Cash Swap" : "Capped Rev-Share",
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
    verified_capabilities: capsText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean),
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
    Number(
      Math.min(
        runParams.max_rev_share_cap_pct,
        (profile.gross_margin_pct || 0) * runParams.margin_rev_share_fraction
      ).toFixed(1)
    );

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
    setExtracting(true);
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
    } finally {
      setExtracting(false);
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
    setLogs([
      {
        stage: "init",
        message: "Starting live verification scan across iTunes podcasts, RSS feeds, newsletters & HN blogs...",
      },
    ]);
    setMissionMsg("Scanning live public feeds and verifying channel reachability...");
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
          const firstViable = payload.data?.state?.candidates?.find(
            (c: PartnerCandidate) => !c.status.startsWith("killed")
          );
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
    setMissionMsg("Live stream paused.");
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
    if (data.state?.startup_profile) {
      applyPreset("loaded", data.state.startup_profile);
    }
    const loadedStatus = data.state?.status || (data.run_meta as { status?: string })?.status || "idle";
    setStage(loadedStatus === "completed" ? "checkpoint" : "scout");
    setStatus(loadedStatus);
    setSelectedCand(data.state?.candidates?.[0] || null);
    if (data.override_logs) setOverrideLogs(data.override_logs);
    if (!data.state?.proposals || Object.keys(data.state.proposals).length === 0) {
      setWorkspace("discovery");
      setMissionMsg(`Loaded run ${data.run_id} (${loadedStatus}).`);
    } else {
      setWorkspace(loadedStatus === "completed" ? "kits" : "checkpoint");
    }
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

  return (
    <div className="min-h-screen flex flex-col lg:flex-row text-[#112220]">
      <SidebarNav
        workspace={workspace}
        setWorkspace={setWorkspace}
        status={status}
        activeCandidatesCount={activeCandidates.length}
        proposalsCount={proposalsCount}
        approvedCount={approvedPairs.length}
        auditCount={outcomes.length + overrideLogs.length}
        activeUsage={activeUsage}
        availableProviders={availableProviders}
        ollamaModels={ollamaModels}
        pastRuns={pastRuns}
        selectedRunThread={selectedRunThread}
        setSelectedRunThread={setSelectedRunThread}
        onLoadThread={handleLoadThread}
        onOpenSettings={() => setDrawer({ title: "Free Provider Configuration ($0.00)", kind: "settings" })}
      />

      <main className="flex-1 min-w-0">
        <div className="max-w-[1320px] mx-auto px-5 sm:px-8 py-6 space-y-5">
          <CommandHero
            presets={presets}
            activePreset={activePreset}
            onApplyPreset={applyPreset}
            profile={profile}
            setProfile={setProfile}
            competitorsText={competitorsText}
            setCompetitorsText={setCompetitorsText}
            keywordsText={keywordsText}
            setKeywordsText={setKeywordsText}
            capsText={capsText}
            setCapsText={setCapsText}
            status={status}
            missionMsg={missionMsg}
            extracting={extracting}
            showParameters={showParameters}
            setShowParameters={setShowParameters}
            runParams={runParams}
            setRunParams={setRunParams}
            paramDocs={paramDocs}
            onAutoExtract={handleAutoExtract}
            onLaunchScan={handleLaunchScan}
            onStopStream={handleStopStream}
          />

          <KpiStrip
            activeCandidatesCount={activeCandidates.length}
            viableCandidatesCount={viableCandidatesCount}
            inactiveCutoffDays={runParams.inactive_cutoff_days}
            verifiedClaimsTotal={verifiedClaimsTotal}
            strippedQuotesCount={runData?.state?.stripped_quotes_count ?? 0}
            computedMaxSafeCpa={computedMaxSafeCpa}
            computedMaxSafeRev={computedMaxSafeRev}
            profile={profile}
            runParams={runParams}
            agentDurationSecs={runData?.run_meta?.agent_duration_secs}
            activeUsage={activeUsage}
          />

          {runError && (
            <div className="rounded-xl border border-[#F5C2CC] bg-[#FDF1F3] px-4 py-3 text-xs text-[#881337] flex items-center justify-between gap-2 shadow-xs">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#B91C3C] shrink-0" />
                <span>
                  <strong>Live Source / Pipeline Failure:</strong> {runError}
                </span>
              </div>
              <button onClick={() => setRunError("")} className="text-[#881337] hover:text-[#4C0519] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {(cachedCandidatesCount > 0 || failedCandidatesCount > 0) && (
            <div className="rounded-xl border border-[#EAD29C] bg-[#FCF6E8] px-4 py-2.5 text-xs text-[#78490A] flex items-center justify-between flex-wrap gap-2">
              <span>
                <strong>HTTP Source Notice:</strong>{" "}
                {cachedCandidatesCount > 0 &&
                  `${cachedCandidatesCount} channel(s) served from verified SQLite HTTP cache (fetch timestamps shown per claim). `}
                {failedCandidatesCount > 0 &&
                  `${failedCandidatesCount} channel(s) failed live HTTP verification and were eliminated cleanly.`}
              </span>
            </div>
          )}

          {/* Pipeline Architectural Strip */}
          <section className={`editorial-card rounded-2xl p-4 ${status === "running" ? "scan-beam" : ""}`}>
            <div className="flex items-center justify-between mb-2.5 px-1 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#D9482B]" />
                <span className="text-xs font-extrabold text-[#0C2422] uppercase tracking-[0.11em]">
                  Verification State Graph
                </span>
              </div>
              <span className="text-xs text-[#6B7C78]">Click any pipeline stage to inspect live execution trace</span>
            </div>
            <LangGraphFlow
              stage={stage}
              status={status}
              revisionCount={runData?.state?.revision_count || 0}
              onSelectNode={(nodeId) =>
                setDrawer({ title: `Node Inspection: ${nodeId.toUpperCase()}`, kind: "trace", nodeId })
              }
            />
          </section>

          {workspace === "discovery" && (
            <DiscoveryWorkspace
              runData={runData}
              startupName={runData?.state?.startup_profile?.name || profile.name}
              competitors={competitorsList}
              activeCandidates={activeCandidates}
              graphFilter={graphFilter}
              setGraphFilter={setGraphFilter}
              selectedCand={selectedCand}
              setSelectedCand={setSelectedCand}
              onSyncReach={(val) => setNegReach(val)}
              logs={logs}
            />
          )}

          {workspace === "checkpoint" && (
            <CheckpointWorkspace
              runData={runData}
              status={status}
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
              onGoToKits={() => setWorkspace("kits")}
            />
          )}

          {workspace === "kits" && (
            <KitsWorkspace
              approvedPairs={approvedPairs}
              threadId={threadId}
              startupUrl={runData?.state?.startup_profile?.url || profile.url}
              copiedId={copiedId}
              onCopy={handleCopy}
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
            />
          )}

          {workspace === "audit" && (
            <AuditWorkspace
              runId={runId}
              threadId={threadId}
              startupName={profile.name}
              outcomes={outcomes}
              setOutcomes={setOutcomes}
              overrideLogs={overrideLogs}
              testers={testers}
              setTesters={setTesters}
              disclosureMd={disclosureMd}
              copiedId={copiedId}
              onCopy={handleCopy}
            />
          )}
        </div>
      </main>

      {drawer && (
        <InspectorDrawer
          drawer={drawer}
          onClose={() => setDrawer(null)}
          creds={creds}
          setCreds={setCreds}
          availableProviders={availableProviders}
          ollamaModels={ollamaModels}
          onVerifyProviders={verifyProviders}
          activeDebates={activeDebates}
          activeCandidates={activeCandidates}
          status={status}
          runData={runData}
          activeUsage={activeUsage}
        />
      )}
    </div>
  );
}
