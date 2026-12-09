import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  ChevronDown,
  ExternalLink,
  Gauge,
  List,
  Loader2,
  Mail,
  Mic,
  Network,
  Radio,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import {
  candidateMatchesCompetitor,
  classifyTier,
} from "../utils/networkHelpers";
import { AnimatedNumber } from "../components/motion/AnimatedNumber";
import { SpotlightCard } from "../components/motion/SpotlightCard";
import { VerificationSeal } from "../components/motion/VerificationSeal";
import { runWithViewTransition } from "../utils/viewTransition";
import type {
  GraphFilter,
  PartnerCandidate,
  ReachOverrides,
  RunDataPayload,
} from "../types";

const OverlapNetwork = React.lazy(() =>
  import("../components/OverlapNetwork").then((m) => ({ default: m.OverlapNetwork }))
);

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
  onOpenCheckpoint?: () => void;
  maxSafeCpa?: number;
}

type DiscoveryViewMode = "list" | "map";
type SortOrder = "tier" | "recent" | "claims";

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
  onOpenCheckpoint,
  maxSafeCpa,
}) => {
  const [localFilter, setLocalFilter] = useState<GraphFilter>("viable");
  const effectiveFilter: GraphFilter = onGraphFilterChange ? graphFilter : localFilter;

  const [viewMode, setViewMode] = useState<DiscoveryViewMode>("list");
  const [selectedCompetitor, setSelectedCompetitor] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sortOrder, setSortOrder] = useState<SortOrder>("tier");
  const [showUnverifiedDrawer, setShowUnverifiedDrawer] = useState<boolean>(false);

  const handleSelectFilter = (next: GraphFilter) => {
    if (onGraphFilterChange) onGraphFilterChange(next);
    else {
      setLocalFilter(next);
      if (next !== "viable") setGraphFilter(next);
    }
  };

  const handleViewModeChange = (next: DiscoveryViewMode) => {
    if (next === viewMode) return;
    runWithViewTransition(() => {
      setViewMode(next);
    });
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
    const needle = searchQuery.trim().toLowerCase();
    const filtered = activeCandidates.filter((c) => {
      const tier = classifyTier(c);
      const tierOk =
        effectiveFilter === "all"
          ? true
          : effectiveFilter === "viable"
          ? tier !== "red"
          : tier === effectiveFilter;
      if (!tierOk) return false;
      if (selectedCompetitor && !candidateMatchesCompetitor(c, selectedCompetitor)) return false;
      if (needle) {
        const hay = `${c.name} ${c.channel_type} ${(c.competitor_overlap || []).join(" ")} ${c.audience_summary || ""}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
    const tierRank = (c: PartnerCandidate) =>
      classifyTier(c) === "green" ? 0 : classifyTier(c) === "amber" ? 1 : 2;
    return filtered.sort((a, b) => {
      if (sortOrder === "recent") {
        return (a.days_inactive ?? 999) - (b.days_inactive ?? 999) || tierRank(a) - tierRank(b);
      }
      if (sortOrder === "claims") {
        return getVerifiedClaimsCount(b) - getVerifiedClaimsCount(a) || tierRank(a) - tierRank(b);
      }
      return tierRank(a) - tierRank(b) || (a.days_inactive ?? 999) - (b.days_inactive ?? 999);
    });
  }, [activeCandidates, effectiveFilter, selectedCompetitor, searchQuery, sortOrder]);

  const selectedCandEffectiveReach = selectedCand ? getEffectiveReach(selectedCand) : null;

  const strippedTotal = useMemo(
    () => activeCandidates.reduce((sum, c) => sum + (c.stripped_claims_count ?? 0), 0),
    [activeCandidates]
  );

  // Land with evidence on screen: pre-select the strongest candidate
  // (first overlap, else first viable) so the dossier is never blank on load.
  useEffect(() => {
    if (selectedCand || activeCandidates.length === 0) return;
    const first =
      activeCandidates.find((c) => classifyTier(c) === "green") ??
      activeCandidates.find((c) => classifyTier(c) !== "red") ??
      activeCandidates[0];
    if (first) setSelectedCand(first);
  }, [activeCandidates, selectedCand, setSelectedCand]);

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

  const sealVerified = dossierClaims.verified.length;
  const sealTotal = sealVerified + dossierClaims.unverified.length + (selectedCand?.stripped_claims_count ?? 0);
  const dossierSerial = selectedCand
    ? selectedCand.id.replace(/[^a-zA-Z0-9]/g, "").slice(-4).toUpperCase() || "0000"
    : "0000";

  const listSectionRef = useRef<HTMLElement | null>(null);
  const dossierSectionRef = useRef<HTMLElement | null>(null);
  const dossierHeaderRef = useRef<HTMLDivElement | null>(null);

  const isCompactLayout = () =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 1023px)").matches;

  const revealDossier = () => {
    if (!isCompactLayout()) return;
    requestAnimationFrame(() => {
      (dossierHeaderRef.current ?? dossierSectionRef.current)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  };

  const selectCandidate = (cand: PartnerCandidate) => {
    setSelectedCand(cand);
    revealDossier();
  };

  const backToChannels = () => {
    listSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleListKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === "ArrowDown" && idx < visibleCandidates.length - 1) {
      e.preventDefault();
      selectCandidate(visibleCandidates[idx + 1]);
    } else if (e.key === "ArrowUp" && idx > 0) {
      e.preventDefault();
      selectCandidate(visibleCandidates[idx - 1]);
    }
  };

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
      {/* LEFT COLUMN (42%): Smoked-Obsidian Index & Overlap Graph */}
      <section ref={listSectionRef} className="paper-pane lg:col-span-5 border-b lg:border-b-0 lg:border-r border-black/[0.08] flex flex-col min-h-0 lg:h-full">
        {/* Command Filter Header */}
        <div className="px-4 py-3.5 border-b border-black/[0.08] bg-[#FBF8F2]/90 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[20px] font-bold tracking-tight text-[#18160F]">
              Verified Channels
            </h2>
            <div className="inline-flex rounded-lg border border-black/[0.10] bg-[#F6F3EB] p-0.5">
              {(
                [
                  { id: "list", label: "List", Icon: List },
                  { id: "map", label: "Graph", Icon: Network },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = viewMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleViewModeChange(id)}
                    className={`relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                      active ? "text-[#18160F]" : "text-[#6F695B] hover:text-[#2C2922]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="discovery-view-pill"
                        transition={{ type: "spring", stiffness: 450, damping: 35 }}
                        className="absolute inset-0 rounded-md bg-black/[0.06] border border-black/[0.12]"
                        aria-hidden="true"
                      />
                    )}
                    <Icon className={`relative z-10 w-3 h-3 ${active ? "text-[#1C3F7C]" : ""}`} />
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {competitors.length > 0 && maxSafeCpa !== undefined && (
            <p className="font-mono text-[10.5px] text-[#625C4F] tnum truncate">
              {startupName} vs <span className="text-[#2C2922]">{competitors.join(" · ")}</span> · Max CPA{" "}
              <span className="text-[#17356C] font-semibold">€{maxSafeCpa}</span>
            </p>
          )}

          {/* Search & Sort Controls */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-[#6F695B] absolute left-2.5 top-2 pointer-events-none" />
              <input
                type="search"
                aria-label="Filter channels by name or competitor"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search channels, competitors…"
                className="input-clean w-full h-7.5 pl-8 pr-7 text-xs outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1.5 text-[#6F695B] hover:text-[#18160F] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <select
              aria-label="Sort channels"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              className="input-clean h-7.5 px-2 text-[11px] font-medium outline-none shrink-0"
            >
              <option value="tier">Sort: Tier</option>
              <option value="recent">Sort: Recent</option>
              <option value="claims">Sort: Claims</option>
            </select>
          </div>

          {/* Tier Filter Pills with Spring Indicator */}
          <div className="flex items-center gap-1 flex-wrap">
            {(
              [
                { id: "viable", title: "Active channels that passed the firewall", label: `Viable ${counts.viable}` },
                { id: "green", title: "Channels with a verified competitor citation", label: `Overlap ${counts.green}` },
                { id: "amber", title: "Active, no verified competitor citation yet — fit is your call", label: `Adjacent ${counts.amber}` },
                { id: "all", title: "Every channel found this run", label: `All ${counts.all}` },
                { id: "red", title: "Dropped: inactive, unreachable, or critic-killed", label: `Dropped ${counts.red}` },
              ] as const
            ).map((f) => {
              const active = effectiveFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  title={f.title}
                  aria-pressed={active}
                  onClick={() => handleSelectFilter(f.id)}
                  className={`relative px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer tnum transition-colors ${
                    active ? "text-[#FFFFFF] font-semibold" : "text-[#625C4F] hover:text-[#18160F]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="discovery-filter-pill"
                      transition={{ type: "spring", stiffness: 450, damping: 35 }}
                      className="absolute inset-0 rounded-md bg-[#1C3F7C] shadow-[0_4px_14px_-4px_rgba(28, 63, 124, 0.65)]"
                      aria-hidden="true"
                    />
                  )}
                  {!active && (
                    <span
                      className="absolute inset-0 rounded-md bg-black/[0.035] border border-black/[0.06]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{f.label}</span>
                </button>
              );
            })}
          </div>

          {/* Competitor quick-filter pills when overlap hits exist */}
          {matrixEntries.some(([, m]) => (m.podcast || 0) + (m.newsletter || 0) > 0) && (
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5 text-[11px]">
              <span className="text-[#6F695B]">Competitor hits:</span>
              {matrixEntries.map(([comp, mat]) => {
                const count = (mat.podcast || 0) + (mat.newsletter || 0);
                if (count === 0) return null;
                const active = selectedCompetitor?.toLowerCase() === comp.toLowerCase();
                return (
                  <button
                    key={comp}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedCompetitor(active ? null : comp)}
                    className={`px-2 py-0.5 rounded-md border text-[11px] font-medium cursor-pointer transition-colors ${
                      active
                        ? "bg-[#0E7A5A]/20 border-[#0E7A5A]/50 text-[#0A5C45]"
                        : "bg-black/[0.035] border-black/[0.10] text-[#484337] hover:border-[#1C3F7C]/50 hover:text-[#18160F]"
                    }`}
                  >
                    {comp} ({count})
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Scrollable Channel List OR Topology Map */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
          {viewMode === "map" ? (
            <Suspense
              fallback={
                <div className="h-[540px] rounded-xl border border-black/[0.10] bg-[#F7F4EC] flex items-center justify-center gap-2 text-xs text-[#625C4F]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#1C3F7C]" />
                  Loading overlap graph…
                </div>
              }
            >
              <OverlapNetwork
                startupName={startupName}
                competitors={competitors}
                candidates={activeCandidates}
                filter={effectiveFilter}
                selectedId={selectedCand?.id || null}
                onSelectCandidate={selectCandidate}
                selectedCompetitor={selectedCompetitor}
                onSelectCompetitor={setSelectedCompetitor}
              />
            </Suspense>
          ) : visibleCandidates.length === 0 ? (
            <div className="p-8 rounded-xl border border-dashed border-black/[0.12] bg-black/[0.02] text-center text-xs text-[#625C4F]">
              {activeCandidates.length === 0
                ? "Enter a startup URL above and click Find verified partners to verify live feeds."
                : "No channels match the selected filters."}
            </div>
          ) : (
            <div className="space-y-2">
              {visibleCandidates.map((cand, idx) => {
                const tier = classifyTier(cand);
                const isSelected = selectedCand?.id === cand.id;
                const verifiedN = getVerifiedClaimsCount(cand);
                const effReach = getEffectiveReach(cand);
                const dotColor =
                  tier === "green"
                    ? "bg-[#0E7A5A] shadow-[0_0_8px_rgba(14,122,90,0.75)]"
                    : tier === "amber"
                    ? "bg-[#B45309] shadow-[0_0_8px_rgba(180,83,9,0.4)]"
                    : "bg-[#B02A1F]";

                return (
                  <SpotlightCard
                    key={cand.id}
                    spotColor={
                      tier === "green"
                        ? "rgba(14, 122, 90, 0.1)"
                        : tier === "red"
                        ? "rgba(176, 42, 31, 0.1)"
                        : "rgba(180, 83, 9, 0.1)"
                    }
                    style={{ animationDelay: `${Math.min(idx, 8) * 38}ms` }}
                    className={`rise-in lift-card transition-all ${
                      isSelected
                        ? "!border-[#1C3F7C]/40 !bg-[#F6F3EB] shadow-[inset_2px_0_0_#1C3F7C]"
                        : "hover:!border-black/[0.18]"
                    }`}
                  >
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={`${cand.name}, ${tier} tier, ${verifiedN} verified claims`}
                      onKeyDown={(e) => handleListKeyDown(e, idx)}
                      onClick={() => selectCandidate(cand)}
                      className="w-full text-left p-3.5 cursor-pointer outline-none"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
                          <span className="text-[13.5px] font-semibold text-[#18160F] truncate">
                            {cand.name}
                          </span>
                        </div>
                        <span className="font-mono text-[10.5px] text-[#625C4F] shrink-0 tnum">
                          {verifiedN} claims
                        </span>
                      </div>

                      <div className="mt-2 pl-4 flex items-center justify-between gap-2 text-[11px] text-[#625C4F] font-mono tnum">
                        <span className="truncate">
                          {cand.channel_type} ·{" "}
                          {cand.days_inactive !== null && cand.days_inactive !== undefined
                            ? `${cand.days_inactive}d`
                            : "n/a"}{" "}
                          · {cand.posts_per_month}/mo
                        </span>
                        {tier === "green" ? (
                          <span className="text-[#0B6B4F] font-semibold shrink-0 uppercase">
                            Overlap{cand.competitor_overlap?.length ? ` · ${cand.competitor_overlap.join(", ")}` : ""}
                          </span>
                        ) : tier === "amber" ? (
                          <span className="text-[#9A5B00] font-semibold shrink-0 uppercase">
                            Adjacent{effReach ? ` · ${effReach.toLocaleString()}` : ""}
                          </span>
                        ) : (
                          <span className="text-[#9E2418] font-semibold truncate max-w-[155px] uppercase shrink-0">
                            Dropped · {cand.status}
                          </span>
                        )}
                      </div>
                    </button>
                  </SpotlightCard>
                );
              })}
            </div>
          )}

          {/* Live Execution Stream shown ONLY during active crawl */}
          {status === "running" && logs.length > 0 && (
            <div className="mt-3 p-3.5 rounded-xl paper-card border-[#1C3F7C]/35 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#17356C]">
                <span>Live Crawl Telemetry</span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#0B6B4F]">Active</span>
              </div>
              <div className="h-1.5 rounded-full bg-black/[0.05] overflow-hidden" aria-hidden="true">
                <div className="scan-bar h-full w-1/3 rounded-full bg-[#1C3F7C]" />
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1 text-[11px] font-mono text-[#484337]">
                {logs.slice(-6).map((l, i) => (
                  <div key={i} className="truncate">
                    <span className="text-[#1C3F7C]">[{l.stage}]</span> {l.message}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* RIGHT COLUMN (58%): Spotlight-Lit Channel Evidence Dossier */}
      <section
        ref={dossierSectionRef}
        className="dossier-stage lg:col-span-7 flex flex-col min-h-0 lg:h-full lg:overflow-y-auto p-5 sm:p-6"
      >
        <button
          type="button"
          onClick={backToChannels}
          className="lg:hidden self-start mb-3 inline-flex items-center gap-1 text-[11px] font-semibold text-[#17356C] cursor-pointer"
        >
          ← All channels
        </button>

        {status === "awaiting_human" && onOpenCheckpoint && (
          <SpotlightCard
            spotColor="rgba(180, 83, 9, 0.14)"
            className="mb-5 p-4 border-[#B45309]/35 bg-gradient-to-r from-[#FFF9EE] via-[#FCF5E7] to-[#F9F7F0] shrink-0"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#7A4700]">
                  <span className="relative flex h-2 w-2" aria-hidden="true">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#B45309] opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[#B45309]" />
                  </span>
                  Paused at Human Decision Gate
                </div>
                <div className="text-sm font-semibold text-[#18160F] mt-1 tnum">
                  <AnimatedNumber value={counts.viable} /> viable channels verified ·{" "}
                  <AnimatedNumber value={counts.green} className="text-[#0B6B4F]" /> with competitor overlap
                  {strippedTotal > 0 ? ` · ${strippedTotal} unverified claims stripped` : ""}
                </div>
                <div className="text-xs text-[#484337] mt-0.5">
                  Agents verified the evidence. Nothing is sent until you approve, reject, or override.
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenCheckpoint}
                className="btn-primary h-9 px-4 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                Open Decision Gate <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </SpotlightCard>
        )}

        {!selectedCand ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-[#625C4F]">
            <p className="font-display text-[22px] font-bold tracking-tight text-[#18160F]">
              Select a Channel
            </p>
            <p className="text-xs max-w-xs mt-1.5 leading-relaxed">
              Click any channel on the left to inspect verified episode quotes, HTTP fetch timestamps, and sponsorship paths.
            </p>
            <div className="mt-6 w-full max-w-sm space-y-2 text-left">
              <div className="flex items-center gap-2.5 p-3 rounded-xl border bg-[#0E7A5A]/10 border-[#0E7A5A]/30 text-[#0A5C45] text-xs">
                <span className="w-2 h-2 rounded-full bg-[#0E7A5A] shrink-0" />
                <span>
                  <strong>Overlap</strong> — competitor cited in verified content
                </span>
              </div>
              <div className="flex items-center gap-2.5 p-3 rounded-xl border bg-[#B45309]/10 border-[#B45309]/30 text-[#7A4700] text-xs">
                <span className="w-2 h-2 rounded-full bg-[#B45309] shrink-0" />
                <span>
                  <strong>Adjacent</strong> — active channel, fit is your call
                </span>
              </div>
              <div className="flex items-center gap-2.5 p-3 rounded-xl border bg-[#B02A1F]/10 border-[#B02A1F]/30 text-[#9E2418] text-xs">
                <span className="w-2 h-2 rounded-full bg-[#B02A1F] shrink-0" />
                <span>
                  <strong>Dropped</strong> — inactive, unreachable, or critic-killed
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div key={selectedCand.id} className="max-w-3xl space-y-5 dossier-in">
            {/* Dossier Masthead — verification instrument, oversized title, ghost serial */}
            <div ref={dossierHeaderRef} className="relative overflow-hidden pb-5 masthead-glow">
              <span aria-hidden="true" className="ghost-serial">
                {dossierSerial}
              </span>
              <span aria-hidden="true" className="scan-sweep" />

              <div className="relative flex flex-col xl:flex-row xl:items-start justify-between gap-4">
                <div className="flex items-start gap-3.5 sm:gap-4 min-w-0 flex-1">
                  <VerificationSeal
                    verified={sealVerified}
                    total={sealTotal}
                    tier={classifyTier(selectedCand)}
                    className="mt-0.5"
                  />

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.24em] text-[#1C3F7C]">
                      {selectedCand.channel_type === "podcast" ? (
                        <Mic className="w-3 h-3" />
                      ) : (
                        <Mail className="w-3 h-3" />
                      )}
                      <span>Channel dossier</span>
                      <span className="text-black/25">/</span>
                      <span className="text-[#6F695B]">CH-{dossierSerial}</span>
                    </div>

                    <h2 className="font-display text-[clamp(25px,2.3vw,37px)] leading-[1.01] font-bold tracking-[-0.035em] text-[#18160F] mt-1.5 text-balance">
                      {selectedCand.name}
                    </h2>

                    <div className="flex items-center gap-2 flex-wrap text-[11px] font-mono text-[#625C4F] tnum mt-2.5">
                      <span className="px-1.5 py-0.5 rounded bg-black/[0.045] border border-black/[0.08] text-[#2C2922]">
                        HTTP {selectedCand.http_status || "?"}
                      </span>
                      <span className="text-black/20">·</span>
                      <span>{selectedCand.days_inactive ?? "?"}d ago</span>
                      <span className="text-black/20">·</span>
                      <span>{selectedCand.posts_per_month}/mo</span>
                      <span className="text-black/20">·</span>
                      <span className="uppercase tracking-wider">{selectedCand.channel_type}</span>
                      {selectedCand.feed_url && (
                        <>
                          <span className="text-black/20">·</span>
                          <a
                            href={selectedCand.feed_url}
                            target="_blank"
                            rel="noreferrer"
                            className="link-draw inline-flex items-center gap-1 text-[#17356C] hover:text-[#2B56A0]"
                          >
                            <Radio className="w-3 h-3" /> Feed
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap shrink-0 xl:pt-1 pl-0 sm:pl-[108px] xl:pl-0">
                  {selectedCand.submission_url && (
                    <a
                      href={selectedCand.submission_url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-secondary h-8.5 px-3 text-xs font-medium inline-flex items-center gap-1.5"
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
                      className="btn-primary h-8.5 px-3.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Gauge className="w-3.5 h-3.5" /> Stress-Test Quote
                    </button>
                  )}
                </div>
              </div>
            </div>

            {classifyTier(selectedCand) === "green" ? (
              <div className="p-3.5 rounded-xl bg-[#0E7A5A]/10 border border-[#0E7A5A]/30 text-[#0A5C45] flex items-center gap-2.5 flex-wrap">
                <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#0E7A5A]/20 shrink-0">
                  Overlap
                </span>
                <span className="text-xs leading-relaxed">
                  Cited <strong className="text-[#0A5C45]">{selectedCand.competitor_overlap.join(", ")}</strong> in verified feed content —
                  this audience has already listened to a competitor.
                </span>
              </div>
            ) : classifyTier(selectedCand) === "amber" ? (
              <div className="p-3.5 rounded-xl bg-[#B45309]/10 border border-[#B45309]/30 text-[#7A4700] flex items-center gap-2.5 flex-wrap">
                <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#B45309]/20 shrink-0">
                  Adjacent
                </span>
                <span className="text-xs leading-relaxed">
                  Active channel with no verified competitor citation yet — fit is your judgment call.
                </span>
              </div>
            ) : null}

            {selectedCand.kill_reason && (
              <div className="p-3.5 rounded-xl bg-[#B02A1F]/10 border border-[#B02A1F]/30 text-xs text-[#9E2418] flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 text-[#B02A1F]" />
                <span>
                  <strong>Eliminated:</strong> {selectedCand.kill_reason}
                </span>
              </div>
            )}

            {/* Key Signal Row inside Spotlight Card */}
            <SpotlightCard className="p-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-0 text-xs">
                <div className="sm:pr-4">
                  <div className="text-[11px] font-medium text-[#6F695B]">Competitor Overlap</div>
                  <div className="font-semibold text-[#18160F] mt-1 truncate">
                    {selectedCand.competitor_overlap.length > 0
                      ? selectedCand.competitor_overlap.join(", ")
                      : "Adjacent Fit"}
                  </div>
                </div>

                <div className="sm:px-4 sm:border-l sm:border-black/[0.08]">
                  <div className="text-[11px] font-medium text-[#6F695B]">Verified Claims</div>
                  <div className="font-mono font-semibold text-[#18160F] mt-1 tnum">
                    <AnimatedNumber value={dossierClaims.verified.length} className="text-[#0B6B4F]" /> verified ·{" "}
                    <span className="text-[#625C4F]">{selectedCand.stripped_claims_count ?? 0} stripped</span>
                  </div>
                </div>

                <div className="sm:pl-4 sm:border-l sm:border-black/[0.08]">
                  <label
                    htmlFor="dossier-reach-input"
                    className="block text-[11px] font-medium text-[#6F695B] mb-1"
                  >
                    Audience Reach ({selectedCandEffectiveReach ? selectedCandEffectiveReach.toLocaleString() : "unknown"})
                  </label>
                  <input
                    id="dossier-reach-input"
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
                    className="input-clean w-full px-2.5 py-1.5 text-xs font-mono outline-none"
                  />
                </div>
              </div>
            </SpotlightCard>

            {/* Verified Verbatim Excerpts */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[11.5px] font-semibold uppercase tracking-wider text-[#625C4F]">
                  Verified Feed Excerpts ({dossierClaims.verified.length})
                </h3>
                <span className="font-mono text-[10.5px] text-[#0B6B4F]">HTTP Source Grounded</span>
              </div>

              {dossierClaims.verified.length === 0 ? (
                <div className="p-5 rounded-xl bg-black/[0.02] border border-dashed border-black/[0.12] text-xs text-[#625C4F]">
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
                      <SpotlightCard
                        key={i}
                        style={{ animationDelay: `${Math.min(i, 6) * 55}ms` }}
                        className="excerpt-in p-4 space-y-2.5 text-xs"
                      >
                        <blockquote className="text-[14.5px] font-normal text-[#18160F] leading-relaxed">
                          “{renderHighlightedQuote(cl.quote, highlightTerms)}”
                        </blockquote>
                        <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] font-mono text-[#6F695B] pt-1 border-t border-black/[0.06]">
                          <div className="flex items-center gap-3 flex-wrap">
                            <span className="text-[#0B6B4F]">HTTP {cl.http_status || selectedCand.http_status || "?"}</span>
                            <span>pub {formatTimestamp(cl.published_at)}</span>
                            <span>fetched {formatTimestamp(cl.fetched_at)}</span>
                          </div>
                          {cl.source_url && (
                            <a
                              href={cl.source_url}
                              target="_blank"
                              rel="noreferrer"
                              className="link-draw text-[#17356C] font-sans font-medium inline-flex items-center gap-1"
                            >
                              Source <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </SpotlightCard>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Audience Summary — clearly labeled AI synthesis beneath primary verbatim evidence */}
            {(selectedCand.audience_summary || (selectedCand.topic_gaps && selectedCand.topic_gaps.length > 0)) && (
              <div className="p-4 rounded-xl bg-black/[0.03] border border-black/[0.08] space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#625C4F]">
                    <Sparkles className="w-3 h-3 text-[#1C3F7C]" />
                    Audience &amp; Editorial Angle
                  </span>
                  <span className="font-mono text-[10px] text-[#6F695B]">AI synthesis from feed</span>
                </div>
                {selectedCand.audience_summary && (
                  <p className="text-[13px] text-[#2C2922] leading-relaxed">
                    {selectedCand.audience_summary}
                  </p>
                )}
                {selectedCand.topic_gaps && selectedCand.topic_gaps.length > 0 && (
                  <p className="text-[12.5px] text-[#484337] leading-relaxed pt-1">
                    {selectedCand.topic_gaps.join(" · ")}
                  </p>
                )}
              </div>
            )}

            {/* Collapsible Unverified / Stripped Accordion with Spring Height */}
            {(dossierClaims.unverified.length > 0 || (selectedCand.stripped_claims_count ?? 0) > 0) && (
              <div className="rounded-xl border border-black/[0.10] bg-black/[0.03] overflow-hidden">
                <button
                  type="button"
                  aria-expanded={showUnverifiedDrawer}
                  onClick={() => setShowUnverifiedDrawer((p) => !p)}
                  className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-medium text-[#484337] hover:text-[#18160F] cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <motion.span
                      animate={{ rotate: showUnverifiedDrawer ? 180 : 0 }}
                      transition={{ duration: 0.2 }}
                      className="inline-flex"
                    >
                      <ChevronDown className="w-3.5 h-3.5 text-[#1C3F7C]" />
                    </motion.span>
                    Unverified / Stripped Records
                  </span>
                  <span className="font-mono text-[11px] tnum text-[#9E2418]">
                    {dossierClaims.unverified.length} unverified · {selectedCand.stripped_claims_count ?? 0} stripped
                  </span>
                </button>
                <AnimatePresence initial={false}>
                  {showUnverifiedDrawer && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-4 pt-2 space-y-2 border-t border-black/[0.08]">
                        {dossierClaims.unverified.map((cl, idx) => (
                          <div
                            key={idx}
                            className="p-3 rounded-lg bg-[#B02A1F]/10 border border-[#B02A1F]/30 text-xs space-y-1"
                          >
                            <div className="text-[#18160F]">“{cl.quote}”</div>
                            <div className="font-mono text-[10.5px] text-[#9E2418]">
                              HTTP {cl.http_status || "?"} · {cl.verification_note}
                            </div>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
