import React, { useMemo, useState } from "react";
import {
  Check,
  Clock,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FileCheck2,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { PartnerCandidate, RunDataPayload, UsageSummary } from "../types";

interface AuditWorkspaceProps {
  runId: string;
  threadId: string;
  startupName: string;
  outcomes: Array<Record<string, unknown>>;
  setOutcomes: (v: Array<Record<string, unknown>>) => void;
  overrideLogs: Array<Record<string, unknown>>;
  testers: Array<Record<string, unknown>>;
  setTesters: (v: Array<Record<string, unknown>>) => void;
  disclosureMd: string;
  copiedId: string;
  onCopy: (id: string, text: string) => void;
  activeCandidates?: PartnerCandidate[];
  runData?: RunDataPayload | null;
  activeUsage?: UsageSummary;
}

type ClaimFilterTab = "all" | "verified" | "unverified" | "stripped";

interface LedgerClaimRow {
  id: string;
  partnerId: string;
  partnerName: string;
  channelType: string;
  quote: string;
  sourceUrl: string;
  publishedAt: string;
  fetchedAt: string;
  fetchSource: string;
  httpStatus: number;
  verificationNote: string;
  category: "verified" | "unverified" | "stripped";
  competitorMentioned?: string | null;
}

function renderDeltaPill(predicted: number, actual: number, label = "") {
  const diff = actual - predicted;
  if (diff === 0) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-[2px] text-[10px] font-mono font-bold bg-[#EEF6F2] text-[#0E5A3E] border border-[#9BCBB7]">
        {label ? `${label} ` : ""}Exact (0)
      </span>
    );
  }
  if (diff > 0) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-[2px] text-[10px] font-mono font-bold bg-[#EEF4FB] text-[#1B4378] border border-[#BFD4EE]">
        {label ? `${label} ` : ""}+{diff}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-[2px] text-[10px] font-mono font-bold bg-[#FCF5E6] text-[#7C4706] border border-[#DEC07D]">
      {label ? `${label} ` : ""}
      {diff}
    </span>
  );
}

function parseDisclosureBlocks(md: string) {
  const lines = md.split("\n");
  let heading = "";
  const bullets: Array<{ label: string; value: string }> = [];
  const tableRows: string[][] = [];
  let tableHeader: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith("# ")) {
      heading = line.slice(2).trim();
    } else if (line.startsWith("- ")) {
      const cleaned = line.slice(2).trim();
      const boldMatch = cleaned.match(/^\*\*(.+?)\*\*\s*(.*)$/);
      if (boldMatch) {
        bullets.push({
          label: boldMatch[1].replace(/:$/, "").trim(),
          value: boldMatch[2].trim(),
        });
      } else {
        bullets.push({ label: "Note", value: cleaned });
      }
    } else if (line.startsWith("|")) {
      const cells = line
        .split("|")
        .slice(1, -1)
        .map((c) => c.trim().replace(/^`|`$/g, ""));
      if (cells.every((c) => /^[-:]+$/.test(c))) continue;
      if (tableHeader.length === 0) {
        tableHeader = cells;
      } else {
        tableRows.push(cells);
      }
    }
  }

  return { heading, bullets, tableHeader, tableRows };
}

export const AuditWorkspace: React.FC<AuditWorkspaceProps> = ({
  runId,
  threadId,
  startupName,
  outcomes,
  setOutcomes,
  overrideLogs,
  testers,
  setTesters,
  disclosureMd,
  copiedId,
  onCopy,
  activeCandidates,
  runData,
  activeUsage,
}) => {
  const [outcomeDrafts, setOutcomeDrafts] = useState<
    Record<string, { status: string; signups_driven: number; notes: string }>
  >({});
  const [savedPid, setSavedPid] = useState<string>("");
  const [testerSaved, setTesterSaved] = useState<boolean>(false);

  const [tLabel, setTLabel] = useState("");
  const [tStartup, setTStartup] = useState("");
  const [tManual, setTManual] = useState(360);
  const [tAgent, setTAgent] = useState(10);
  const [tFeedback, setTFeedback] = useState("");

  const [claimFilter, setClaimFilter] = useState<ClaimFilterTab>("all");
  const [showRawDisclosure, setShowRawDisclosure] = useState(false);

  const effectiveCandidates = useMemo(
    () => activeCandidates ?? runData?.state?.candidates ?? [],
    [activeCandidates, runData]
  );

  const effectiveOverrides = useMemo(
    () => (overrideLogs.length > 0 ? overrideLogs : runData?.override_logs ?? []),
    [overrideLogs, runData]
  );

  const effectiveUsage = activeUsage ?? runData?.usage;

  // Time Compression Ratio calculations
  const manualBaselineMins = Number(
    runData?.run_meta?.manual_baseline_mins ??
      runData?.state?.parameters?.manual_baseline_mins ??
      390
  );
  const agentDurationSecs = Number(runData?.run_meta?.agent_duration_secs ?? 0);
  const agentDurationMins = agentDurationSecs > 0 ? agentDurationSecs / 60 : 0;
  const runSpeedup =
    agentDurationMins > 0 && manualBaselineMins > 0
      ? manualBaselineMins / agentDurationMins
      : null;
  const minsSaved =
    agentDurationMins > 0 ? Math.max(0, Math.round(manualBaselineMins - agentDurationMins)) : null;

  const testerStats = useMemo(() => {
    if (!testers.length) return { count: 0, avgSpeedup: null as number | null, totalManual: 0, totalAgent: 0 };
    let totalManual = 0;
    let totalAgent = 0;
    for (const t of testers) {
      totalManual += Math.max(0, Number(t.manual_mins) || 0);
      totalAgent += Math.max(0, Number(t.agent_mins) || 0);
    }
    const avgSpeedup = totalAgent > 0 ? totalManual / totalAgent : null;
    return { count: testers.length, avgSpeedup, totalManual, totalAgent };
  }, [testers]);

  // Prediction Calibration metrics
  const totalPredicted = outcomes.reduce((acc, o) => acc + (Number(o.predicted_signups) || 0), 0);
  const totalActual = outcomes.reduce((acc, o) => acc + (Number(o.signups_driven) || 0), 0);
  const settledOutcomes = outcomes.filter((o) => String(o.status || "pitched") !== "pitched");
  const matchedOutcomesCount = settledOutcomes.filter(
    (o) => String(o.predicted_outcome || "") === String(o.status || "")
  ).length;

  // Cross-run HTTP-Timestamped Claims Ledger
  const { claimsList, totalStrippedReported } = useMemo(() => {
    const rows: LedgerClaimRow[] = [];
    let strippedCounter = 0;

    for (const cand of effectiveCandidates) {
      strippedCounter += Number(cand.stripped_claims_count || 0);
      const evByUrl = new Map(
        (cand.evidence_items || []).map((ev) => [ev.source_url, ev])
      );

      if (cand.claims && cand.claims.length > 0) {
        cand.claims.forEach((cl, idx) => {
          const matchedEv = evByUrl.get(cl.source_url);
          const httpStatus = matchedEv?.http_status ?? cand.http_status ?? 0;
          const isStripped =
            !cl.verified &&
            /strip|remov|unground|fabricat|reject/i.test(cl.verification_note || "");
          const category: LedgerClaimRow["category"] = cl.verified
            ? "verified"
            : isStripped
            ? "stripped"
            : "unverified";

          rows.push({
            id: `${cand.id}-cl-${idx}`,
            partnerId: cand.id,
            partnerName: cand.name,
            channelType: cand.channel_type,
            quote: cl.quote || matchedEv?.raw_excerpt || "(empty excerpt)",
            sourceUrl: cl.source_url,
            publishedAt: cl.published_at || matchedEv?.published_at || "--",
            fetchedAt: cl.fetched_at || matchedEv?.fetched_at || "--",
            fetchSource: cl.fetch_source || matchedEv?.fetch_source || cand.fetch_status || "unknown",
            httpStatus,
            verificationNote: cl.verification_note || (cl.verified ? "Verified substring match" : "Unverified"),
            category,
            competitorMentioned: cl.competitor_mentioned,
          });
        });
      } else if (cand.evidence_items && cand.evidence_items.length > 0) {
        cand.evidence_items.forEach((ev, idx) => {
          const verified = Boolean(ev.quote_verified && ev.verified_quote);
          const isStripped = !verified && ev.http_status >= 400;
          rows.push({
            id: `${cand.id}-ev-${idx}`,
            partnerId: cand.id,
            partnerName: cand.name,
            channelType: cand.channel_type,
            quote: ev.verified_quote || ev.raw_excerpt || ev.title,
            sourceUrl: ev.source_url,
            publishedAt: ev.published_at || "--",
            fetchedAt: ev.fetched_at || "--",
            fetchSource: ev.fetch_source || cand.fetch_status || "unknown",
            httpStatus: ev.http_status ?? cand.http_status ?? 0,
            verificationNote: verified
              ? "Verified HTTP feed quote"
              : "Feed excerpt (unquoted)",
            category: verified ? "verified" : isStripped ? "stripped" : "unverified",
            competitorMentioned: ev.competitor_mentioned,
          });
        });
      }
    }

    return { claimsList: rows, totalStrippedReported: strippedCounter };
  }, [effectiveCandidates]);

  const claimCounts = useMemo(() => {
    const verified = claimsList.filter((c) => c.category === "verified").length;
    const unverified = claimsList.filter((c) => c.category === "unverified").length;
    const stripped = claimsList.filter((c) => c.category === "stripped").length;
    return {
      all: claimsList.length,
      verified,
      unverified,
      stripped: Math.max(stripped, totalStrippedReported),
    };
  }, [claimsList, totalStrippedReported]);

  const filteredClaims = useMemo(() => {
    if (claimFilter === "all") return claimsList;
    return claimsList.filter((c) => c.category === claimFilter);
  }, [claimsList, claimFilter]);

  const modelEntries = useMemo(
    () => Object.entries(effectiveUsage?.by_model || {}),
    [effectiveUsage]
  );

  const parsedDisclosure = useMemo(
    () => (disclosureMd ? parseDisclosureBlocks(disclosureMd) : null),
    [disclosureMd]
  );

  return (
    <div className="space-y-5">
      {/* Top Time Compression Ratio + Calibration Summary Strip */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Time Compression Ratio Hero Card */}
        <div className="lg:col-span-5 rounded-[2px] bg-[#111816] text-[#F4F0E8] p-5 border border-[#1C2623]  flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#E09B32]" />
              <span className="text-[10.5px] uppercase tracking-[0.12em] font-bold text-[#9BB2AE]">
                Time Compression Ratio
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-[2px] bg-[#1C2623] border border-[#2B5954] text-[#6EE7B7] text-[10.5px] font-mono font-bold">
              {runSpeedup ? `${runSpeedup.toFixed(1)}× faster` : "Ready"}
            </span>
          </div>

          <div className="flex items-baseline gap-3 flex-wrap">
            <span className="font-mono text-3xl font-bold text-white tnum">
              {runSpeedup ? `${runSpeedup.toFixed(1)}×` : `${manualBaselineMins}m`}
            </span>
            <span className="text-xs text-[#C7D8D5]">
              {agentDurationSecs > 0 ? (
                <>
                  <strong className="text-white font-mono">{manualBaselineMins}m</strong> manual baseline →{" "}
                  <strong className="text-[#6EE7B7] font-mono">
                    {agentDurationMins.toFixed(1)}m
                  </strong>{" "}
                  ({Math.round(agentDurationSecs)}s) ReachBridge
                </>
              ) : (
                `Manual research baseline: ${manualBaselineMins} mins`
              )}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1C2623] text-[11px] text-[#C7D8D5] flex-wrap">
            <span>
              {minsSaved !== null ? (
                <>
                  <strong className="text-[#E09B32] font-mono">{minsSaved} mins</strong> founder time saved
                </>
              ) : (
                "Run scan to measure live latency"
              )}
            </span>
            {testerStats.count > 0 && testerStats.avgSpeedup !== null && (
              <span className="font-mono text-[#6EE7B7]">
                Testers agg: {testerStats.avgSpeedup.toFixed(1)}× ({testerStats.count})
              </span>
            )}
          </div>
        </div>

        {/* Prediction Calibration & Proof Cards */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="editorial-card rounded-[2px] p-4 flex flex-col justify-between">
            <div>
              <div className="text-[10.5px] uppercase tracking-wider font-bold text-[#47524E]">
                Prediction Calibration
              </div>
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                <span className="font-mono text-xl font-bold text-[#111816] tnum">
                  {totalActual} / {totalPredicted}
                </span>
                {renderDeltaPill(totalPredicted, totalActual)}
              </div>
            </div>
            <div className="text-[11px] text-[#6B7571] mt-2">
              {outcomes.length} tracked ·{" "}
              {settledOutcomes.length > 0
                ? `${matchedOutcomesCount}/${settledOutcomes.length} outcome matches`
                : "Awaiting live outcomes"}
            </div>
          </div>

          <div className="editorial-card rounded-[2px] p-4 flex flex-col justify-between">
            <div>
              <div className="text-[10.5px] uppercase tracking-wider font-bold text-[#47524E]">
                Verified HTTP Claims
              </div>
              <div className="font-mono text-xl font-bold text-[#0E5A3E] mt-1.5 tnum">
                {claimCounts.verified}
                <span className="text-xs text-[#6B7571] font-normal ml-1.5">
                  / {claimCounts.all} total
                </span>
              </div>
            </div>
            <div className="text-[11px] text-[#6B7571] mt-2">
              {claimCounts.stripped} stripped · {claimCounts.unverified} unverified
            </div>
          </div>

          <div className="editorial-card rounded-[2px] p-4 flex flex-col justify-between">
            <div>
              <div className="text-[10.5px] uppercase tracking-wider font-bold text-[#47524E]">
                AI Overrides &amp; Testers
              </div>
              <div className="font-mono text-xl font-bold text-[#111816] mt-1.5 tnum">
                {effectiveOverrides.length}
                <span className="text-xs text-[#6B7571] font-normal mx-1.5">overrides ·</span>
                {testers.length}
                <span className="text-xs text-[#6B7571] font-normal ml-1">testers</span>
              </div>
            </div>
            <div className="text-[11px] text-[#6B7571] mt-2">
              Immutable SQLite audit trail
            </div>
          </div>
        </div>
      </section>

      {/* Verifiable HTTP-Timestamped Claims Ledger */}
      <section className="editorial-card rounded-[2px] p-5 space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap pb-3 border-b border-[#CFC8B8]">
          <div>
            <div className="flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-[#0E5A3E]" />
              <h3 className="font-display text-lg font-bold text-[#111816]">
                Verifiable HTTP-Timestamped Claims Ledger
              </h3>
            </div>
            <p className="text-xs text-[#47524E] mt-0.5">
              Every quote or feed signal inspected across discovered channels with verbatim HTTP status, publication date, and fetch timestamp.
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: "all", label: `All (${claimCounts.all})` },
                { id: "verified", label: `Verified (${claimCounts.verified})` },
                { id: "unverified", label: `Unverified (${claimCounts.unverified})` },
                { id: "stripped", label: `Stripped (${claimCounts.stripped})` },
              ] as Array<{ id: ClaimFilterTab; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setClaimFilter(tab.id)}
                className={`px-3 py-1.5 rounded-[2px] text-[11px] font-bold border transition cursor-pointer ${
                  claimFilter === tab.id
                    ? "bg-[#111816] text-[#F4F0E8] border-[#111816]"
                    : "bg-[#F4F0E8] text-[#47524E] border-[#CFC8B8] hover:border-[#C83214]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredClaims.length === 0 ? (
          <div className="p-4 rounded-[2px] bg-[#F4F0E8] border border-dashed border-[#BFB7A6] text-xs text-[#6B7571]">
            {claimFilter === "stripped" && totalStrippedReported > 0
              ? `${totalStrippedReported} ungrounded sentence(s) were scrubbed by the Critic/Firewall before leaving the pipeline; zero hallucinated claims remain in partner records.`
              : "No claims match the selected filter for this run."}
          </div>
        ) : (
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {filteredClaims.map((cl) => {
              const httpOk = cl.httpStatus >= 200 && cl.httpStatus < 400;
              return (
                <div
                  key={cl.id}
                  className="p-3.5 rounded-[2px] bg-[#F4F0E8] border border-[#CFC8B8] text-xs space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-[#111816]">{cl.partnerName}</span>
                      <span className="px-1.5 py-0.5 rounded bg-white border border-[#CFC8B8] text-[10px] uppercase font-bold text-[#47524E]">
                        {cl.channelType}
                      </span>
                      {cl.category === "verified" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-[#EEF6F2] border border-[#9BCBB7] text-[#0E5A3E] text-[10px] font-bold">
                          <ShieldCheck className="w-3 h-3" /> VERIFIED
                        </span>
                      )}
                      {cl.category === "unverified" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-[#FCF5E6] border border-[#DEC07D] text-[#7C4706] text-[10px] font-bold">
                          UNVERIFIED
                        </span>
                      )}
                      {cl.category === "stripped" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-[#FCF0F2] border border-[#E2A3AF] text-[#9E1B32] text-[10px] font-bold">
                          <ShieldAlert className="w-3 h-3" /> STRIPPED
                        </span>
                      )}
                      {cl.competitorMentioned && (
                        <span className="px-2 py-0.5 rounded-[2px] bg-[#FCF5E6] border border-[#DEC07D] text-[#7C4706] text-[10px] font-semibold">
                          Overlap: {cl.competitorMentioned}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 font-mono text-[10.5px]">
                      <span
                        className={`px-2 py-0.5 rounded font-bold border ${
                          httpOk
                            ? "bg-[#EEF6F2] text-[#0E5A3E] border-[#9BCBB7]"
                            : "bg-[#FCF0F2] text-[#9E1B32] border-[#E2A3AF]"
                        }`}
                      >
                        HTTP {cl.httpStatus || "--"}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white border border-[#CFC8B8] text-[#47524E]">
                        {cl.fetchSource}
                      </span>
                    </div>
                  </div>

                  <blockquote className="text-[#111816] leading-relaxed bg-white/80 rounded-[2px] px-3 py-2 border border-[#CFC8B8]">
                    “{cl.quote}”
                  </blockquote>

                  <div className="flex items-center justify-between gap-2 flex-wrap text-[10.5px] font-mono text-[#47524E]">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span>
                        <strong>pub:</strong> {cl.publishedAt}
                      </span>
                      <span>
                        <strong>fetched:</strong> {cl.fetchedAt}
                      </span>
                      <span className="font-sans text-[#6B7571]">{cl.verificationNote}</span>
                    </div>
                    {cl.sourceUrl && (
                      <a
                        href={cl.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-sans font-semibold text-[#9C230C] hover:underline"
                      >
                        Source <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Outcome Logging + Calibration + Overrides */}
        <div className="editorial-card rounded-[2px] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="font-display text-lg font-bold text-[#111816]">
              Partner Outcome Logging &amp; Prediction Calibration
            </h3>
            {outcomes.length > 0 && (
              <div className="flex items-center gap-1.5 text-[11px] font-mono">
                <span className="text-[#47524E]">
                  Pred {totalPredicted} vs Actual {totalActual}
                </span>
                {renderDeltaPill(totalPredicted, totalActual)}
              </div>
            )}
          </div>

          {outcomes.length === 0 ? (
            <p className="text-xs text-[#6B7571] bg-[#F4F0E8] border border-dashed border-[#BFB7A6] rounded-[2px] p-4">
              Approved partners appear here so you can log real replies, live publications, and paid conversions against your Decision Gate predictions.
            </p>
          ) : (
            <div className="space-y-2.5">
              {outcomes.map((o) => {
                const pid = String(o.partner_id);
                const predOutcome = String(o.predicted_outcome || "--");
                const predSignups = Number(o.predicted_signups ?? 0);
                const draft = outcomeDrafts[pid] || {
                  status: String(o.status || "pitched"),
                  signups_driven: Number(o.signups_driven || 0),
                  notes: String(o.notes || ""),
                };
                const outcomeMatched =
                  draft.status !== "pitched" && draft.status === predOutcome;

                return (
                  <div
                    key={pid}
                    className="p-3.5 rounded-[2px] bg-[#F4F0E8] border border-[#CFC8B8] text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-bold text-[#111816] truncate">
                        {String(o.partner_name)}
                      </span>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] text-[#47524E] font-mono">
                          Pred: <strong className="text-[#1B4378]">{predOutcome}</strong> (
                          {predSignups} signups)
                        </span>
                        {renderDeltaPill(predSignups, draft.signups_driven, "Δ")}
                        {draft.status !== "pitched" && (
                          <span
                            className={`px-2 py-0.5 rounded-[2px] text-[10px] font-bold border ${
                              outcomeMatched
                                ? "bg-[#EEF6F2] text-[#0E5A3E] border-[#9BCBB7]"
                                : "bg-[#FCF5E6] text-[#7C4706] border-[#DEC07D]"
                            }`}
                          >
                            {outcomeMatched ? "Outcome Match" : `Actual: ${draft.status}`}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-12 gap-1.5 items-center">
                      <select
                        value={draft.status}
                        onChange={(e) =>
                          setOutcomeDrafts({
                            ...outcomeDrafts,
                            [pid]: { ...draft, status: e.target.value },
                          })
                        }
                        className="col-span-3 h-8 px-2 rounded-[2px] bg-white border border-[#BFB7A6] text-xs text-[#111816]"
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
                        onChange={(e) =>
                          setOutcomeDrafts({
                            ...outcomeDrafts,
                            [pid]: { ...draft, signups_driven: Number(e.target.value) },
                          })
                        }
                        className="col-span-2 h-8 px-2 rounded-[2px] bg-white border border-[#BFB7A6] text-xs font-mono text-[#111816]"
                        title="Actual signups driven"
                      />
                      <input
                        value={draft.notes}
                        onChange={(e) =>
                          setOutcomeDrafts({
                            ...outcomeDrafts,
                            [pid]: { ...draft, notes: e.target.value },
                          })
                        }
                        placeholder="Outcome notes..."
                        className="col-span-5 h-8 px-2.5 rounded-[2px] bg-white border border-[#BFB7A6] text-xs text-[#111816]"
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
                            setSavedPid(pid);
                            setTimeout(() => setSavedPid(""), 1500);
                          }
                        }}
                        className="col-span-2 h-8 px-2 rounded-[2px] bg-[#111816] hover:bg-[#1C2623] text-white font-bold text-xs cursor-pointer"
                      >
                        {savedPid === pid ? "Saved" : "Save"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Human Override Audit Log */}
          <div className="pt-3 border-t border-[#CFC8B8] space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#47524E]">
              Human Override Ledger ({effectiveOverrides.length})
            </h4>
            {effectiveOverrides.length === 0 ? (
              <p className="text-xs text-[#6B7571]">
                No Critic overrides or AI vetoes recorded yet.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                {effectiveOverrides.map((ol, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-[2px] bg-[#FCF5E6] border border-[#DEC07D] text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <strong className="text-[#7C4706]">{String(ol.partner_name)}</strong>
                      <span className="px-2 py-0.5 rounded bg-white border border-[#DEC07D] text-[#7C4706] text-[10.5px] font-bold">
                        AI: {String(ol.ai_verdict)} → Human: {String(ol.founder_action)}
                      </span>
                    </div>
                    <div className="text-[#7C4706]">Rationale: {String(ol.rationale)}</div>
                    {ol.created_at ? (
                      <div className="text-[10px] font-mono text-[#966824]">
                        Logged: {String(ol.created_at)}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Outside Tester Log + Structured AI Telemetry + Disclosure */}
        <div className="editorial-card rounded-[2px] p-5 space-y-5">
          {/* Outside-Tester Timing Log */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
              <h3 className="font-display text-lg font-bold text-[#111816]">
                Outside-Tester Timing Log
              </h3>
              {testerStats.count > 0 && testerStats.avgSpeedup !== null && (
                <span className="px-2.5 py-0.5 rounded-[2px] text-[11px] font-mono font-bold bg-[#EEF6F2] text-[#0E5A3E] border border-[#9BCBB7]">
                  Avg {testerStats.avgSpeedup.toFixed(1)}× speedup ({testerStats.count} runs)
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2">
              <input
                value={tLabel}
                onChange={(e) => setTLabel(e.target.value)}
                placeholder="Tester #1"
                className="input-editorial h-9 px-2.5 rounded-[2px] text-xs outline-none"
              />
              <input
                value={tStartup}
                onChange={(e) => setTStartup(e.target.value)}
                placeholder="Startup"
                className="input-editorial h-9 px-2.5 rounded-[2px] text-xs outline-none"
              />
              <input
                type="number"
                value={tManual}
                onChange={(e) => setTManual(Number(e.target.value))}
                className="input-editorial h-9 px-2.5 rounded-[2px] text-xs font-mono outline-none"
                title="Manual baseline mins"
              />
              <input
                type="number"
                value={tAgent}
                onChange={(e) => setTAgent(Number(e.target.value))}
                className="input-editorial h-9 px-2.5 rounded-[2px] text-xs font-mono outline-none"
                title="ReachBridge mins"
              />
            </div>
            <div className="flex gap-2 mb-3">
              <input
                value={tFeedback}
                onChange={(e) => setTFeedback(e.target.value)}
                placeholder="Unassisted usability feedback..."
                className="input-editorial flex-1 h-9 px-3 rounded-[2px] text-xs outline-none"
              />
              <button
                onClick={async () => {
                  const resp = await fetch("/api/testers", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      tester_label: tLabel || "Tester",
                      startup_tested: tStartup || startupName,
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
                    setTimeout(() => setTesterSaved(false), 1500);
                  }
                }}
                className="h-9 px-4 rounded-[2px] bg-[#111816] hover:bg-[#1C2623] text-xs font-bold text-white cursor-pointer"
              >
                {testerSaved ? "Logged" : "Log"}
              </button>
            </div>
            {testers.map((t, i) => {
              const m = Number(t.manual_mins) || 0;
              const a = Number(t.agent_mins) || 0;
              const ratio = a > 0 ? `${(m / a).toFixed(1)}×` : "--";
              return (
                <div
                  key={i}
                  className="text-xs text-[#47524E] py-2 border-b border-[#CFC8B8] flex justify-between gap-2 flex-wrap"
                >
                  <span>
                    <strong className="text-[#111816]">{String(t.tester_label)}</strong> (
                    {String(t.startup_tested)})
                  </span>
                  <span className="font-mono font-semibold text-[#0E5A3E]">
                    {m}m → {a}m ({ratio})
                  </span>
                </div>
              );
            })}
          </div>

          {/* Structured AI Telemetry Cards */}
          <div className="pt-3 border-t border-[#CFC8B8] space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#111816]" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#47524E]">
                  Structured AI Telemetry
                </h4>
              </div>
              <span className="px-2.5 py-0.5 rounded-[2px] text-[10.5px] font-mono font-bold bg-[#EEF6F2] text-[#0E5A3E] border border-[#9BCBB7]">
                ${(effectiveUsage?.estimated_cost_usd ?? 0).toFixed(2)} Paid Spend
              </span>
            </div>

            {effectiveUsage && modelEntries.length > 0 ? (
              <div className="space-y-2.5">
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="p-2.5 rounded-[2px] bg-[#F4F0E8] border border-[#CFC8B8]">
                    <div className="text-[10px] uppercase font-bold text-[#6B7571]">Calls</div>
                    <div className="font-mono font-bold text-[#111816] tnum">
                      {effectiveUsage.live_calls} live · {effectiveUsage.cache_hits} cached
                    </div>
                  </div>
                  <div className="p-2.5 rounded-[2px] bg-[#F4F0E8] border border-[#CFC8B8]">
                    <div className="text-[10px] uppercase font-bold text-[#6B7571]">Tokens</div>
                    <div className="font-mono font-bold text-[#111816] tnum">
                      {effectiveUsage.total_tokens.toLocaleString("en-US")}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-[2px] bg-[#F4F0E8] border border-[#CFC8B8]">
                    <div className="text-[10px] uppercase font-bold text-[#6B7571]">Failovers</div>
                    <div className="font-mono font-bold text-[#111816] tnum">
                      {effectiveUsage.failovers.length || 0}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {modelEntries.map(([modelKey, stats]) => (
                    <div
                      key={modelKey}
                      className="p-2.5 rounded-[2px] bg-white border border-[#CFC8B8] text-xs space-y-1"
                    >
                      <div className="font-mono font-bold text-[#111816] truncate">{modelKey}</div>
                      <div className="flex items-center justify-between text-[10.5px] font-mono text-[#47524E]">
                        <span>
                          {stats.calls} calls ({stats.cached_calls} cached)
                        </span>
                        <span>
                          {stats.prompt_tokens + stats.completion_tokens} tok
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-3 bg-[#EEF6F2] border border-[#9BCBB7] text-xs text-[#0E5A3E] flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#0E5A3E] shrink-0" />
                  <span className="font-mono font-bold">
                    0 remote LLM calls | Deterministic Snapshot
                  </span>
                </div>
                <span className="font-mono text-[11px] font-bold tnum">
                  {effectiveUsage?.cache_hits ? `${effectiveUsage.cache_hits} cache hits | ` : ""}
                  $0.00 spend
                </span>
              </div>
            )}
          </div>

          {/* Typographically Formatted AI Disclosure Panel */}
          <div className="pt-3 border-t border-[#CFC8B8]">
            <div className="flex items-center justify-between mb-2.5 flex-wrap gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#47524E]">
                AI Telemetry Disclosure
              </h4>
              <div className="flex items-center gap-3">
                {disclosureMd && (
                  <button
                    type="button"
                    onClick={() => setShowRawDisclosure((v) => !v)}
                    className="text-[11px] text-[#47524E] hover:text-[#111816] font-semibold cursor-pointer"
                  >
                    {showRawDisclosure ? "Formatted View" : "Raw .md"}
                  </button>
                )}
                {disclosureMd && (
                  <button
                    type="button"
                    onClick={() => onCopy("disclosure", disclosureMd)}
                    className="text-xs text-[#47524E] hover:text-[#111816] flex items-center gap-1 font-semibold cursor-pointer"
                  >
                    {copiedId === "disclosure" ? (
                      <Check className="w-3 h-3" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    {copiedId === "disclosure" ? "Copied" : "Copy"}
                  </button>
                )}
                {threadId && (
                  <a
                    href={`/api/threads/${threadId}/export/disclosure`}
                    className="text-xs text-[#9C230C] hover:underline flex items-center gap-1 font-bold"
                  >
                    <Download className="w-3 h-3" /> Export .md
                  </a>
                )}
              </div>
            </div>

            {!disclosureMd ? (
              <div className="p-3.5 rounded-[2px] bg-[#F4F0E8] border border-[#CFC8B8] text-xs text-[#6B7571]">
                Run or load a scan to generate exact model &amp; token telemetry disclosure.
              </div>
            ) : showRawDisclosure ? (
              <pre className="p-3.5 rounded-[2px] bg-[#F4F0E8] border border-[#CFC8B8] text-[11px] font-mono text-[#111816] whitespace-pre-wrap max-h-64 overflow-auto">
                {disclosureMd}
              </pre>
            ) : (
              <div className="p-4 rounded-[2px] bg-[#F4F0E8] border border-[#CFC8B8] space-y-3 text-xs">
                {parsedDisclosure?.heading && (
                  <div className="font-display font-bold text-sm text-[#111816]">
                    {parsedDisclosure.heading}
                  </div>
                )}

                {parsedDisclosure && parsedDisclosure.bullets.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {parsedDisclosure.bullets.map((b, i) => (
                      <div
                        key={i}
                        className="p-2.5 rounded-[2px] bg-white border border-[#CFC8B8]"
                      >
                        <div className="text-[10px] uppercase font-bold text-[#6B7571]">
                          {b.label}
                        </div>
                        <div className="font-mono text-[11.5px] font-semibold text-[#111816] mt-0.5">
                          {b.value}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {parsedDisclosure && parsedDisclosure.tableRows.length > 0 && (
                  <div className="overflow-x-auto rounded-[2px] border border-[#CFC8B8] bg-white">
                    <table className="w-full text-[10.5px] text-left">
                      <thead className="bg-[#111816] text-[#F4F0E8] text-[9.5px] uppercase">
                        <tr>
                          {parsedDisclosure.tableHeader.map((h, i) => (
                            <th key={i} className="px-2 py-1.5 font-mono">
                              {h
                                .replace(/Provider \/ Model/i, "Model")
                                .replace(/Cached Hits/i, "Cache")
                                .replace(/Prompt Tokens/i, "In")
                                .replace(/Completion Tokens/i, "Out")
                                .replace(/Free-Tier \/ Cost/i, "Rate")}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#CFC8B8] font-mono text-[#111816]">
                        {parsedDisclosure.tableRows.map((row, rIdx) => (
                          <tr key={rIdx}>
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={`px-2 py-1.5 ${cIdx === 0 ? "break-words max-w-[170px]" : "whitespace-nowrap"}`}
                              >
                                {cell.replace(" (0-cost)", "")}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
