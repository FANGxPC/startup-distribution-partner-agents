import React, { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Gauge,
  List,
  Mail,
  Mic,
  Network,
  Radio,
} from "lucide-react";
import {
  OverlapNetwork,
  candidateMatchesCompetitor,
  classifyTier,
} from "../components/OverlapNetwork";
import type {
  GraphFilter,
  PartnerCandidate,
  ReachOverrides,
  RunDataPayload,
} from "../types";

interface DiscoveryWorkspaceProps {
  runData: RunDataPayload | null;
  startupName: string;
  competitors: string[];
  activeCandidates: PartnerCandidate[];
  graphFilter: GraphFilter;
  setGraphFilter: (f: "all" | "green" | "amber" | "red") => void;
  onGraphFilterChange?: (f: GraphFilter) => void;
  selectedCand: PartnerCandidate | null;
  setSelectedCand: (c: PartnerCandidate | null) => void;
  onSyncReach: (reachStr: string) => void;
  logs: Array<{ stage: string; message: string }>;
  status?: string;
  reachOverrides?: ReachOverrides;
  onUpdateReachOverride?: (partnerId: string, reach: number | null) => void;
  onStressTestQuote?: (cand: PartnerCandidate) => void;
}

type DiscoveryViewMode = "list" | "map";

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function renderHighlightedQuote(quote: string, terms: string[]): React.ReactNode {
  if (!quote) return null;
  const seen = new Set<string>();
  const cleanTerms: string[] = [];
  for (const raw of terms) {
    const t = raw.trim();
    if (t.length < 2) continue;
    const key = t.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      cleanTerms.push(t);
    }
  }
  if (!cleanTerms.length) return quote;

  cleanTerms.sort((a, b) => b.length - a.length);
  const pattern = cleanTerms.map(escapeRegExp).join("|");
  const splitRegex = new RegExp(`(${pattern})`, "gi");
  const exactRegex = new RegExp(`^(?:${pattern})$`, "i");

  return quote.split(splitRegex).map((part, idx) =>
    exactRegex.test(part) ? (
      <mark key={idx} className="competitor-mark">
        {part}
      </mark>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

function formatTimestamp(ts?: string): string {
  if (!ts) return "n/a";
  const norm = ts.replace(/^(\d{4}-\d{2}-\d{2})T/, "$1 ");
  return norm.length > 19 ? norm.slice(0, 19) : norm;
}

function getVerifiedClaimsCount(c: PartnerCandidate): number {
  if (c.claims && c.claims.length > 0) {
    return c.claims.filter((x) => x.verified).length;
  }
  return c.evidence_items.filter((e) => e.http_status >= 200 && e.http_status < 400).length;
}

export const DiscoveryWorkspace: React.FC<DiscoveryWorkspaceProps> = ({
  runData,
  startupName,
  competitors,
  activeCandidates,
  graphFilter,
  setGraphFilter,
  onGraphFilterChange,
  selectedCand,
  setSelectedCand,
  onSyncReach,
  logs,
  status = "idle",
  reachOverrides,
  onUpdateReachOverride,
  onStressTestQuote,
}) => {
  const [localFilter, setLocalFilter] = useState<GraphFilter>("viable");
  const effectiveFilter: GraphFilter = onGraphFilterChange ? graphFilter : localFilter;

  const [viewMode, setViewMode] = useState<DiscoveryViewMode>("list");
  const [selectedCompetitor, setSelectedCompetitor] = useState<string | null>(null);
  const [showUnverifiedDrawer, setShowUnverifiedDrawer] = useState<boolean>(false);

  const handleSelectFilter = (next: GraphFilter) => {
    if (onGraphFilterChange) onGraphFilterChange(next);
    else {
      setLocalFilter(next);
      if (next !== "viable") setGraphFilter(next);
    }
  };

  const getEffectiveReach = (c: PartnerCandidate): number | null => {
    if (reachOverrides && Object.prototype.hasOwnProperty.call(reachOverrides, c.id)) {
      return reachOverrides[c.id] ?? null;
    }
    return c.estimated_reach ?? null;
  };

  const counts = useMemo(() => {
    const green = activeCandidates.filter((c) => classifyTier(c) === "green").length;
    const amber = activeCandidates.filter((c) => classifyTier(c) === "amber").length;
    const red = activeCandidates.filter((c) => classifyTier(c) === "red").length;
    return { viable: green + amber, all: activeCandidates.length, green, amber, red };
  }, [activeCandidates]);

  const visibleCandidates = useMemo(() => {
    return activeCandidates.filter((c) => {
      const tier = classifyTier(c);
      const tierOk =
        effectiveFilter === "all"
          ? true
          : effectiveFilter === "viable"
          ? tier !== "red"
          : tier === effectiveFilter;
      if (!tierOk) return false;
      if (selectedCompetitor && !candidateMatchesCompetitor(c, selectedCompetitor)) return false;
      return true;
    });
  }, [activeCandidates, effectiveFilter, selectedCompetitor]);

  const selectedCandEffectiveReach = selectedCand ? getEffectiveReach(selectedCand) : null;

  const nicheKeywordsList = useMemo(() => {
    const kw = runData?.state?.startup_profile?.niche_keywords;
    if (Array.isArray(kw)) return kw;
    if (typeof kw === "string") {
      return kw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    }
    return [];
  }, [runData]);

  const dossierClaims = useMemo(() => {
    if (!selectedCand) return { verified: [], unverified: [] };
    const rawClaims = selectedCand.claims || [];
    const baseList =
      rawClaims.length > 0
        ? rawClaims
        : (selectedCand.evidence_items || []).map((ev) => ({
            quote: ev.verified_quote || ev.raw_excerpt,
            source_url: ev.source_url,
            published_at: ev.published_at,
            fetched_at: ev.fetched_at,
            fetch_source: ev.fetch_source,
            verified: Boolean(ev.quote_verified) || (ev.http_status >= 200 && ev.http_status < 400),
            http_status: ev.http_status,
            competitor_mentioned: ev.competitor_mentioned,
            verification_note: "HTTP feed excerpt",
          }));
    return {
      verified: baseList.filter((c) => c.verified),
      unverified: baseList.filter((c) => !c.verified),
    };
  }, [selectedCand]);

  const matrixEntries = Object.entries(runData?.competitor_matrix || {});

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
      {/* LEFT COLUMN (42%): Clean Filter + Channel List or Graph */}
      <section className="lg:col-span-5 bg-[#FAF9F7] border-b lg:border-b-0 lg:border-r border-[#E6E4DF] flex flex-col min-h-0 lg:h-full">
        {/* Filter Bar + List/Graph Switch */}
        <div className="px-4 py-3 bg-white border-b border-[#E6E4DF] space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[14px] font-bold text-[#161816]">Verified Channels</h2>
            <div className="inline-flex rounded-md border border-[#E6E4DF] bg-[#FAF9F7] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium cursor-pointer ${
                  viewMode === "list" ? "bg-white text-[#161816] border border-[#D5D2CB]" : "text-[#5E625D]"
                }`}
              >
                <List className="w-3 h-3" /> List
              </button>
              <button
                type="button"
                onClick={() => setViewMode("map")}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium cursor-pointer ${
                  viewMode === "map" ? "bg-white text-[#161816] border border-[#D5D2CB]" : "text-[#5E625D]"
                }`}
              >
                <Network className="w-3 h-3" /> Graph
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            {(
              [
                { id: "viable", label: `Viable ${counts.viable}` },
                { id: "green", label: `Overlap ${counts.green}` },
                { id: "amber", label: `Adjacent ${counts.amber}` },
                { id: "all", label: `All ${counts.all}` },
                { id: "red", label: `Dropped ${counts.red}` },
              ] as const
            ).map((f) => {
              const active = effectiveFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => handleSelectFilter(f.id)}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer tnum ${
                    active
                      ? "bg-[#161816] text-white"
                      : "bg-[#F3F2EE] text-[#5E625D] hover:text-[#161816]"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          {/* Competitor quick-filter pills when overlap hits exist */}
          {matrixEntries.some(([, m]) => (m.podcast || 0) + (m.newsletter || 0) > 0) && (
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5 text-[11px]">
              <span className="text-[#8A8E88]">Competitor mentions:</span>
              {matrixEntries.map(([comp, mat]) => {
                const count = (mat.podcast || 0) + (mat.newsletter || 0);
                if (count === 0) return null;
                const active = selectedCompetitor?.toLowerCase() === comp.toLowerCase();
                return (
                  <button
                    key={comp}
                    type="button"
                    onClick={() => setSelectedCompetitor(active ? null : comp)}
                    className={`px-2 py-0.5 rounded border text-[11px] font-medium cursor-pointer ${
                      active
                        ? "bg-[#14453D] border-[#14453D] text-white"
                        : "bg-[#FAF9F7] border-[#E6E4DF] text-[#161816] hover:border-[#14453D]"
                    }`}
                  >
                    {comp} ({count})
                  </button>
                );
              })}
              {selectedCompetitor && (
                <button
                  type="button"
                  onClick={() => setSelectedCompetitor(null)}
                  className="text-[11px] text-[#B91C3C] hover:underline cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          )}
        </div>

        {/* Scrollable Channel List OR Topology Map */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
          {viewMode === "map" ? (
            <OverlapNetwork
              startupName={startupName}
              competitors={competitors}
              candidates={activeCandidates}
              filter={effectiveFilter}
              selectedId={selectedCand?.id || null}
              onSelectCandidate={(c) => setSelectedCand(c)}
              selectedCompetitor={selectedCompetitor}
              onSelectCompetitor={setSelectedCompetitor}
            />
          ) : visibleCandidates.length === 0 ? (
            <div className="p-8 rounded-md border border-dashed border-[#D5D2CB] bg-white text-center text-xs text-[#5E625D]">
              {activeCandidates.length === 0
                ? "Enter a startup URL above and click Run Audit to verify live feeds."
                : "No channels match the selected filter."}
            </div>
          ) : (
            <div className="space-y-1.5">
              {visibleCandidates.map((cand) => {
                const tier = classifyTier(cand);
                const isSelected = selectedCand?.id === cand.id;
                const verifiedN = getVerifiedClaimsCount(cand);
                const effReach = getEffectiveReach(cand);
                const dotColor =
                  tier === "green"
                    ? "bg-[#0D7A52]"
                    : tier === "amber"
                    ? "bg-[#D97706]"
                    : "bg-[#B91C3C]";

                return (
                  <button
                    key={cand.id}
                    type="button"
                    onClick={() => setSelectedCand(cand)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-white border-[#14453D] ring-1 ring-[#14453D]"
                        : "bg-white border-[#E6E4DF] hover:border-[#D5D2CB]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
                        <span className="text-[13px] font-semibold text-[#161816] truncate">
                          {cand.name}
                        </span>
                      </div>
                      <span className="font-mono text-[10.5px] text-[#5E625D] shrink-0 tnum">
                        {verifiedN} claims
                      </span>
                    </div>

                    <div className="mt-1.5 pl-4 flex items-center justify-between gap-2 text-[11px] text-[#5E625D] font-mono tnum">
                      <span className="truncate">
                        {cand.channel_type} · {cand.days_inactive !== null && cand.days_inactive !== undefined ? `${cand.days_inactive}d` : "n/a"} · {cand.posts_per_month}/mo
                      </span>
                      {cand.competitor_overlap && cand.competitor_overlap.length > 0 ? (
                        <span className="text-[#065F46] font-semibold shrink-0">
                          {cand.competitor_overlap.join(", ")}
                        </span>
                      ) : effReach ? (
                        <span>{effReach.toLocaleString()}</span>
                      ) : tier === "red" ? (
                        <span className="text-[#9F1239] truncate max-w-[130px]">
                          {cand.status}
                        </span>
                      ) : (
                        <span className="text-[#8A8E88]">adjacent</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Live Execution Stream shown unobtrusively ONLY during active crawl */}
          {status === "running" && logs.length > 0 && (
            <div className="mt-3 p-3 rounded-lg bg-white border border-[#E6E4DF] space-y-1.5">
              <div className="text-[11px] font-semibold text-[#14453D]">Live Crawl Progress</div>
              <div className="max-h-36 overflow-y-auto space-y-1 text-[11px] font-mono text-[#5E625D]">
                {logs.slice(-6).map((l, i) => (
                  <div key={i} className="truncate">
                    [{l.stage}] {l.message}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* RIGHT COLUMN (58%): Calm Spacious Channel Evidence Dossier */}
      <section className="lg:col-span-7 bg-white flex flex-col min-h-0 lg:h-full lg:overflow-y-auto p-5 sm:p-6">
        {!selectedCand ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-[#5E625D]">
            <p className="text-sm font-semibold text-[#161816]">Select a Channel</p>
            <p className="text-xs max-w-xs mt-1 leading-relaxed">
              Click any channel on the left to inspect verified episode quotes, HTTP fetch timestamps, and sponsorship paths.
            </p>
          </div>
        ) : (
          <div className="max-w-3xl space-y-5">
            {/* Dossier Header */}
            <div className="flex items-start justify-between gap-3 flex-wrap pb-4 border-b border-[#E6E4DF]">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  {selectedCand.channel_type === "podcast" ? (
                    <Mic className="w-4 h-4 text-[#14453D] shrink-0" />
                  ) : (
                    <Mail className="w-4 h-4 text-[#14453D] shrink-0" />
                  )}
                  <h1 className="text-lg font-bold tracking-tight text-[#161816] truncate">
                    {selectedCand.name}
                  </h1>
                </div>

                <div className="flex items-center gap-2 flex-wrap text-xs font-mono text-[#5E625D] tnum">
                  <span>HTTP {selectedCand.http_status || "?"}</span>
                  <span className="text-[#D5D2CB]">·</span>
                  <span>{selectedCand.days_inactive ?? "?"}d ago</span>
                  <span className="text-[#D5D2CB]">·</span>
                  <span>{selectedCand.posts_per_month}/mo</span>
                  {selectedCand.feed_url && (
                    <>
                      <span className="text-[#D5D2CB]">·</span>
                      <a
                        href={selectedCand.feed_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[#14453D] hover:underline"
                      >
                        <Radio className="w-3 h-3" /> Feed
                      </a>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {selectedCand.submission_url && (
                  <a
                    href={selectedCand.submission_url}
                    target="_blank"
                    rel="noreferrer"
                    className="h-8 px-3 rounded-md border border-[#D5D2CB] bg-[#FAF9F7] hover:bg-[#F3F2EE] text-xs font-medium text-[#161816] inline-flex items-center gap-1.5"
                  >
                    Pitch Page <ExternalLink className="w-3 h-3" />
                  </a>
                )}

                {onStressTestQuote && (
                  <button
                    type="button"
                    onClick={() => {
                      const syncedCand: PartnerCandidate = {
                        ...selectedCand,
                        estimated_reach: selectedCandEffectiveReach,
                      };
                      onSyncReach(
                        selectedCandEffectiveReach && selectedCandEffectiveReach > 0
                          ? String(selectedCandEffectiveReach)
                          : ""
                      );
                      onStressTestQuote(syncedCand);
                    }}
                    className="btn-primary h-8 px-3 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Gauge className="w-3.5 h-3.5" /> Stress-Test Quote
                  </button>
                )}
              </div>
            </div>

            {selectedCand.kill_reason && (
              <div className="p-3 rounded-md bg-[#FFF1F2] border border-[#FECDD3] text-xs text-[#9F1239]">
                <strong>Eliminated:</strong> {selectedCand.kill_reason}
              </div>
            )}

            {/* Key Signal Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-md bg-[#FAF9F7] border border-[#E6E4DF]">
                <div className="text-[11px] text-[#5E625D]">Competitor Overlap</div>
                <div className="font-semibold text-[#161816] mt-0.5 truncate">
                  {selectedCand.competitor_overlap.length > 0
                    ? selectedCand.competitor_overlap.join(", ")
                    : "Adjacent Fit"}
                </div>
              </div>

              <div className="p-3 rounded-md bg-[#FAF9F7] border border-[#E6E4DF]">
                <div className="text-[11px] text-[#5E625D]">Verified Claims</div>
                <div className="font-mono font-semibold text-[#161816] mt-0.5 tnum">
                  {dossierClaims.verified.length} verified · {selectedCand.stripped_claims_count ?? 0} stripped
                </div>
              </div>

              <div className="p-3 rounded-md bg-[#FAF9F7] border border-[#E6E4DF]">
                <label className="block text-[11px] text-[#5E625D] mb-0.5">
                  Audience Reach ({selectedCandEffectiveReach ? selectedCandEffectiveReach.toLocaleString() : "unknown"})
                </label>
                <input
                  type="number"
                  min={0}
                  placeholder="Enter verified reach"
                  value={selectedCandEffectiveReach ?? ""}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    const parsed = raw === "" ? null : Number(raw);
                    const parsedReach =
                      parsed !== null && Number.isFinite(parsed) && parsed >= 0
                        ? Math.round(parsed)
                        : null;
                    onUpdateReachOverride?.(selectedCand.id, parsedReach);
                    setSelectedCand({ ...selectedCand, estimated_reach: parsedReach });
                    onSyncReach(parsedReach !== null && parsedReach > 0 ? String(parsedReach) : "");
                  }}
                  className="input-clean w-full px-2 py-1 text-xs font-mono outline-none"
                />
              </div>
            </div>

            {/* Audience Summary */}
            {(selectedCand.audience_summary || (selectedCand.topic_gaps && selectedCand.topic_gaps.length > 0)) && (
              <div className="space-y-2 text-xs">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5E625D]">
                  Audience &amp; Editorial Angle
                </div>
                {selectedCand.audience_summary && (
                  <p className="text-[13px] text-[#161816] leading-relaxed">
                    {selectedCand.audience_summary}
                  </p>
                )}
                {selectedCand.topic_gaps && selectedCand.topic_gaps.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {selectedCand.topic_gaps.map((gap, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-md bg-[#FAF9F7] border border-[#E6E4DF] text-[#161816] text-[11.5px]"
                      >
                        {gap}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Verified Verbatim Excerpts */}
            <div className="space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5E625D]">
                Verified Feed Excerpts ({dossierClaims.verified.length})
              </div>

              {dossierClaims.verified.length === 0 ? (
                <div className="p-4 rounded-md bg-[#FAF9F7] border border-dashed border-[#D5D2CB] text-xs text-[#5E625D]">
                  No verified verbatim claims stored for this channel.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {dossierClaims.verified.map((cl, i) => {
                    const highlightTerms = [
                      ...(cl.competitor_mentioned ? [cl.competitor_mentioned] : []),
                      ...(selectedCand.competitor_overlap || []),
                      ...competitors,
                      ...nicheKeywordsList,
                    ];
                    return (
                      <div
                        key={i}
                        className="p-3.5 rounded-md border border-[#E6E4DF] border-l-[3px] border-l-[#0D7A52] bg-white space-y-2 text-xs"
                      >
                        <blockquote className="text-[13px] text-[#161816] leading-relaxed">
                          “{renderHighlightedQuote(cl.quote, highlightTerms)}”
                        </blockquote>
                        <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] font-mono text-[#5E625D]">
                          <div className="flex items-center gap-3 flex-wrap">
                            <span>HTTP {cl.http_status || selectedCand.http_status || "?"}</span>
                            <span>pub {formatTimestamp(cl.published_at)}</span>
                            <span>fetched {formatTimestamp(cl.fetched_at)}</span>
                          </div>
                          {cl.source_url && (
                            <a
                              href={cl.source_url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[#14453D] font-sans font-medium hover:underline inline-flex items-center gap-1"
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
            </div>

            {/* Collapsible Unverified / Stripped Accordion */}
            {(dossierClaims.unverified.length > 0 || (selectedCand.stripped_claims_count ?? 0) > 0) && (
              <div className="rounded-md border border-[#E6E4DF] bg-[#FAF9F7] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowUnverifiedDrawer((p) => !p)}
                  className="w-full px-3.5 py-2 flex items-center justify-between text-xs font-medium text-[#5E625D] hover:text-[#161816] cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    {showUnverifiedDrawer ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                    Unverified / Stripped Records
                  </span>
                  <span className="font-mono text-[11px] tnum">
                    {dossierClaims.unverified.length} unverified · {selectedCand.stripped_claims_count ?? 0} stripped
                  </span>
                </button>
                {showUnverifiedDrawer && (
                  <div className="px-3.5 pb-3.5 pt-1 space-y-2 border-t border-[#E6E4DF]">
                    {dossierClaims.unverified.map((cl, idx) => (
                      <div key={idx} className="p-2.5 rounded bg-white border border-[#FECDD3] text-xs space-y-1">
                        <div className="text-[#161816]">“{cl.quote}”</div>
                        <div className="font-mono text-[10.5px] text-[#9F1239]">
                          HTTP {cl.http_status || "?"} · {cl.verification_note}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
