import React, { useMemo, useState } from "react";
import {
  ArrowUpDown,
  BarChart3,
  Bot,
  ChevronDown,
  ChevronRight,
  Compass,
  ExternalLink,
  FilterX,
  Gauge,
  Mail,
  Map as MapIcon,
  Mic,
  Radio,
  ShieldAlert,
  Sparkles,
  Table2,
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
  reachOverrides?: ReachOverrides;
  onUpdateReachOverride?: (partnerId: string, reach: number | null) => void;
  onStressTestQuote?: (cand: PartnerCandidate) => void;
}

type DiscoveryViewMode = "map" | "ledger";
type LedgerSortKey =
  | "tier"
  | "name"
  | "posts_per_month"
  | "days_inactive"
  | "overlap"
  | "reach"
  | "claims";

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

function formatFetchSourceBadge(src?: string): { label: string; isCached: boolean } {
  const norm = (src || "live_ok").toLowerCase();
  if (norm === "cached_live") return { label: "CACHED LIVE", isCached: true };
  if (norm === "live_ok" || norm === "live") return { label: "LIVE", isCached: false };
  return { label: norm.toUpperCase().replace(/_/g, " "), isCached: false };
}

function formatTimestamp(ts?: string): string {
  if (!ts) return "Unavailable";
  return ts.length > 19 ? ts.slice(0, 19).replace("T", " ") : ts;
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
  reachOverrides,
  onUpdateReachOverride,
  onStressTestQuote,
}) => {
  // Wave-2 TS Guard: use local fallback defaulting to "viable" when onGraphFilterChange is not yet wired
  const [localFilter, setLocalFilter] = useState<GraphFilter>("viable");
  const effectiveFilter: GraphFilter = onGraphFilterChange ? graphFilter : localFilter;

  const [viewMode, setViewMode] = useState<DiscoveryViewMode>("map");
  const [selectedCompetitor, setSelectedCompetitor] = useState<string | null>(null);
  const [showUnverifiedDrawer, setShowUnverifiedDrawer] = useState<boolean>(false);
  const [sortKey, setSortKey] = useState<LedgerSortKey>("tier");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const handleSelectFilter = (next: GraphFilter) => {
    if (onGraphFilterChange) {
      onGraphFilterChange(next);
    } else {
      setLocalFilter(next);
      if (next !== "viable") {
        setGraphFilter(next);
      }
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
    return {
      viable: green + amber,
      all: activeCandidates.length,
      green,
      amber,
      red,
    };
  }, [activeCandidates]);

  const eliminatedCandidates = useMemo(
    () => activeCandidates.filter((c) => classifyTier(c) === "red"),
    [activeCandidates]
  );

  const firewallReasonGroups = useMemo(() => {
    const groups = new Map<string, number>();
    for (const c of eliminatedCandidates) {
      const reason = (c.kill_reason || c.status || "Eliminated by gate").trim();
      const shortReason = reason.length > 72 ? `${reason.slice(0, 69)}...` : reason;
      groups.set(shortReason, (groups.get(shortReason) || 0) + 1);
    }
    return Array.from(groups.entries()).sort((a, b) => b[1] - a[1]);
  }, [eliminatedCandidates]);

  const filteredCandidates = useMemo(() => {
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

  const sortedLedgerCandidates = useMemo(() => {
    const tierOrder = { green: 0, amber: 1, red: 2 };
    const copy = [...filteredCandidates];
    copy.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "tier":
          cmp = tierOrder[classifyTier(a)] - tierOrder[classifyTier(b)];
          if (cmp === 0) cmp = (b.competitor_overlap?.length || 0) - (a.competitor_overlap?.length || 0);
          break;
        case "name":
          cmp = a.name.localeCompare(b.name);
          break;
        case "posts_per_month":
          cmp = (a.posts_per_month || 0) - (b.posts_per_month || 0);
          break;
        case "days_inactive":
          cmp = (a.days_inactive ?? 9999) - (b.days_inactive ?? 9999);
          break;
        case "overlap":
          cmp = (a.competitor_overlap?.length || 0) - (b.competitor_overlap?.length || 0);
          break;
        case "reach":
          cmp = (getEffectiveReach(a) ?? -1) - (getEffectiveReach(b) ?? -1);
          break;
        case "claims":
          cmp = getVerifiedClaimsCount(a) - getVerifiedClaimsCount(b);
          break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [filteredCandidates, sortKey, sortDir, reachOverrides]);

  const toggleSort = (key: LedgerSortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "tier" || key === "name" || key === "days_inactive" ? "asc" : "desc");
    }
  };

  const nicheKeywordsList = useMemo(() => {
    const raw = runData?.state?.startup_profile?.niche_keywords;
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    return raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }, [runData?.state?.startup_profile?.niche_keywords]);

  const selectedCandEffectiveReach = selectedCand ? getEffectiveReach(selectedCand) : null;

  // Build normalized claims list + HTTP status lookup for selectedCand
  const dossierClaims = useMemo(() => {
    if (!selectedCand) return { verified: [], unverified: [] };

    const statusByUrl = new Map<string, number>();
    for (const ev of selectedCand.evidence_items || []) {
      if (ev.source_url && ev.http_status) {
        statusByUrl.set(ev.source_url, ev.http_status);
      }
    }

    const baseList =
      selectedCand.claims && selectedCand.claims.length > 0
        ? selectedCand.claims.map((cl) => ({
            quote: cl.quote,
            source_url: cl.source_url,
            published_at: cl.published_at,
            fetched_at: cl.fetched_at,
            fetch_source: cl.fetch_source || selectedCand.fetch_status || "live_ok",
            verified: cl.verified,
            competitor_mentioned: cl.competitor_mentioned,
            verification_note: cl.verification_note,
            http_status: statusByUrl.get(cl.source_url) || selectedCand.http_status || 200,
          }))
        : (selectedCand.evidence_items || []).map((ev) => ({
            quote: ev.verified_quote || ev.raw_excerpt || ev.title,
            source_url: ev.source_url,
            published_at: ev.published_at,
            fetched_at: ev.fetched_at,
            fetch_source: ev.fetch_source || selectedCand.fetch_status || "live_ok",
            verified: ev.http_status >= 200 && ev.http_status < 400,
            competitor_mentioned: ev.competitor_mentioned,
            verification_note: ev.quote_verified
              ? "Verbatim quote verified in HTTP-fetched feed"
              : `HTTP ${ev.http_status || "?"}`,
            http_status: ev.http_status || selectedCand.http_status || 0,
          }));

    return {
      verified: baseList.filter((c) => c.verified),
      unverified: baseList.filter((c) => !c.verified),
    };
  }, [selectedCand]);

  const matrixEntries = Object.entries(runData?.competitor_matrix || {});

  return (
    <div className="space-y-4 animate-enter">
      {(matrixEntries.length > 0 || selectedCompetitor) && (
        <section className="editorial-card rounded-xl px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0C2422]">
            <BarChart3 className="w-4 h-4 text-[#24528A]" />
            <span>Verified Competitor Citations Observed Live:</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {matrixEntries.map(([comp, mat]) => {
              const isActive =
                Boolean(selectedCompetitor && selectedCompetitor.toLowerCase() === comp.toLowerCase());
              return (
                <button
                  key={comp}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setSelectedCompetitor(isActive ? null : comp)}
                  className={`px-3 py-1 rounded-lg border text-xs transition-all cursor-pointer flex items-center gap-1.5 ${
                    isActive
                      ? "bg-[#0C2422] border-[#0C2422] text-[#F8F5EE] shadow-xs"
                      : "bg-[#F2F5FA] border-[#C6D5E8] text-[#1C3F6E] hover:border-[#24528A]"
                  }`}
                >
                  <strong>{comp}:</strong>
                  <span className={`font-mono font-semibold ${isActive ? "text-[#FDE047]" : "text-[#24528A]"}`}>
                    {mat.podcast || 0} Podcasts · {mat.newsletter || 0} Newsletters
                  </span>
                </button>
              );
            })}
            {selectedCompetitor && (
              <button
                type="button"
                onClick={() => setSelectedCompetitor(null)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FDF2EE] border border-[#F5C7BA] text-[#C0391E] text-xs font-bold hover:bg-[#FDE6DF] cursor-pointer"
              >
                <FilterX className="w-3.5 h-3.5" />
                Clear filter ({selectedCompetitor})
              </button>
            )}
          </div>
        </section>
      )}

      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left 7 Cols: Signal-First Overlap Map / Gate Ledger + Execution Stream */}
        <div className="xl:col-span-7 editorial-card rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0C2422]">
                {viewMode === "map" ? "Verified Channel Overlap Map" : "Discovery & Firewall Gate Ledger"}
              </h3>
              <p className="text-xs text-[#455956]">
                {viewMode === "map"
                  ? "Signal-first topology (viable channels shown by default) — click any node to audit claims"
                  : "Sortable evidence & deterministic gate table across all discovered feeds"}
              </p>
            </div>

            {/* Map | Ledger Toggle */}
            <div className="inline-flex rounded-xl border border-[#DFD6C7] bg-[#F8F5EE] p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("map")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  viewMode === "map"
                    ? "bg-[#0C2422] text-[#F8F5EE] shadow-xs"
                    : "text-[#455956] hover:text-[#112220]"
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" /> Map
              </button>
              <button
                type="button"
                onClick={() => setViewMode("ledger")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  viewMode === "ledger"
                    ? "bg-[#0C2422] text-[#F8F5EE] shadow-xs"
                    : "text-[#455956] hover:text-[#112220]"
                }`}
              >
                <Table2 className="w-3.5 h-3.5" /> Ledger
              </button>
            </div>
          </div>

          {/* Tier Filter Pills */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex gap-1.5 flex-wrap">
              {(
                [
                  { id: "viable", label: "Viable", count: counts.viable },
                  { id: "all", label: "All", count: counts.all },
                  { id: "green", label: "Overlap", count: counts.green },
                  { id: "amber", label: "Adjacent", count: counts.amber },
                  { id: "red", label: "Eliminated", count: counts.red },
                ] as const
              ).map((pill) => {
                const active = effectiveFilter === pill.id;
                const activePalette =
                  pill.id === "red"
                    ? "bg-[#B91C3C] border-[#B91C3C] text-white"
                    : pill.id === "green"
                    ? "bg-[#157A52] border-[#157A52] text-white"
                    : pill.id === "amber"
                    ? "bg-[#C47D18] border-[#C47D18] text-white"
                    : "bg-[#0C2422] border-[#0C2422] text-[#F8F5EE]";
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => handleSelectFilter(pill.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer tnum ${
                      active
                        ? activePalette
                        : "border-[#DFD6C7] bg-[#F8F5EE] text-[#455956] hover:text-[#112220]"
                    }`}
                  >
                    {pill.label}
                    {activeCandidates.length > 0 ? ` (${pill.count})` : ""}
                  </button>
                );
              })}
            </div>

            {selectedCompetitor && (
              <span className="text-[11px] font-semibold text-[#1C3F6E] bg-[#F2F5FA] border border-[#C6D5E8] px-2.5 py-1 rounded-lg flex items-center gap-1.5">
                Competitor: <strong>{selectedCompetitor}</strong>
                <button
                  type="button"
                  onClick={() => setSelectedCompetitor(null)}
                  className="text-[#C0391E] hover:underline font-bold cursor-pointer"
                >
                  Clear filter
                </button>
              </span>
            )}
          </div>

          {/* Deterministic Firewall Summary Strip */}
          {counts.red > 0 && (
            <div className="rounded-xl border border-[#F5C2CC] bg-[#FDF1F3] px-3.5 py-2.5 text-xs text-[#881337] flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-start gap-2 min-w-0">
                <ShieldAlert className="w-4 h-4 text-[#B91C3C] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="font-bold">
                    Deterministic Firewall eliminated {counts.red} channel{counts.red === 1 ? "" : "s"}
                  </span>
                  {effectiveFilter === "viable" && (
                    <span className="text-[#881337]/85"> (hidden from Viable view to reduce noise)</span>
                  )}
                  {firewallReasonGroups.length > 0 && (
                    <div className="mt-1 flex items-center gap-1.5 flex-wrap text-[11px]">
                      {firewallReasonGroups.slice(0, 3).map(([reason, n]) => (
                        <span
                          key={reason}
                          className="px-2 py-0.5 rounded bg-white/85 border border-[#F5C2CC] font-medium"
                        >
                          {n}× {reason}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleSelectFilter(effectiveFilter === "red" ? "viable" : "red")}
                className="px-2.5 py-1 rounded-lg bg-white border border-[#F5C2CC] text-[#881337] font-bold text-[11px] hover:bg-[#FCE6EA] shrink-0 cursor-pointer"
              >
                {effectiveFilter === "red" ? "Back to Viable" : `Inspect Eliminated (${counts.red})`}
              </button>
            </div>
          )}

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
          ) : (
            <div className="rounded-xl border border-[#DFD6C7] bg-white overflow-hidden">
              {sortedLedgerCandidates.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#455956] bg-[#F8F5EE]">
                  No candidates match the current filter criteria.
                </div>
              ) : (
                <div className="overflow-x-auto max-h-[440px] overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 z-10 bg-[#F2EDE3] border-b border-[#DFD6C7] text-[10.5px] uppercase tracking-wider text-[#455956]">
                      <tr>
                        {(
                          [
                            { key: "name", label: "Partner" },
                            { key: "tier", label: "Tier/Status" },
                            { key: "posts_per_month", label: "Posts/mo" },
                            { key: "days_inactive", label: "Days Inactive" },
                            { key: "overlap", label: "Competitor Overlap" },
                            { key: "reach", label: "Reach" },
                            { key: "claims", label: "Verified Claims" },
                          ] as const
                        ).map((col) => (
                          <th key={col.key} className="px-3 py-2.5 font-bold whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => toggleSort(col.key)}
                              className="inline-flex items-center gap-1 hover:text-[#0C2422] cursor-pointer"
                            >
                              {col.label}
                              <ArrowUpDown
                                className={`w-3 h-3 ${
                                  sortKey === col.key ? "text-[#D9482B]" : "opacity-45"
                                }`}
                              />
                            </button>
                          </th>
                        ))}
                        <th className="px-3 py-2.5 font-bold text-right whitespace-nowrap">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAE2D4]">
                      {sortedLedgerCandidates.map((cand) => {
                        const tier = classifyTier(cand);
                        const isSelected = selectedCand?.id === cand.id;
                        const effReach = getEffectiveReach(cand);
                        const verifiedN = getVerifiedClaimsCount(cand);
                        const strippedN = cand.stripped_claims_count ?? 0;
                        const tierBadge =
                          tier === "green"
                            ? "bg-[#EEF8F2] border-[#B8DFC9] text-[#0D4A31]"
                            : tier === "amber"
                            ? "bg-[#FCF6E8] border-[#EAD29C] text-[#78490A]"
                            : "bg-[#FDF1F3] border-[#F5C2CC] text-[#881337]";
                        return (
                          <tr
                            key={cand.id}
                            onClick={() => setSelectedCand(cand)}
                            className={`cursor-pointer transition-colors ${
                              isSelected ? "bg-[#FDF2EE]/75" : "hover:bg-[#F8F5EE]"
                            }`}
                          >
                            <td className="px-3 py-2.5 max-w-[190px]">
                              <div className="flex items-center gap-1.5 font-bold text-[#0C2422] truncate">
                                {cand.channel_type === "podcast" ? (
                                  <Mic className="w-3.5 h-3.5 text-[#D9482B] shrink-0" />
                                ) : (
                                  <Mail className="w-3.5 h-3.5 text-[#24528A] shrink-0" />
                                )}
                                <span className="truncate">{cand.name}</span>
                              </div>
                              <div className="text-[10px] font-mono text-[#6B7C78]">
                                HTTP {cand.http_status || "?"} · {formatFetchSourceBadge(cand.fetch_status).label}
                              </div>
                            </td>
                            <td className="px-3 py-2.5">
                              <span
                                className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold ${tierBadge}`}
                              >
                                {cand.status}
                              </span>
                              {tier === "red" && cand.kill_reason && (
                                <div className="text-[10px] text-[#881337] mt-0.5 max-w-[150px] truncate" title={cand.kill_reason}>
                                  {cand.kill_reason}
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-2.5 font-mono tnum text-[#112220]">
                              {cand.posts_per_month ?? 0}
                            </td>
                            <td className="px-3 py-2.5 font-mono tnum text-[#112220]">
                              {cand.days_inactive !== null && cand.days_inactive !== undefined
                                ? `${cand.days_inactive}d`
                                : "—"}
                            </td>
                            <td className="px-3 py-2.5">
                              {cand.competitor_overlap && cand.competitor_overlap.length > 0 ? (
                                <div className="flex flex-wrap gap-1">
                                  {cand.competitor_overlap.map((ov) => (
                                    <span
                                      key={ov}
                                      className="px-1.5 py-0.5 rounded bg-[#EEF8F2] border border-[#B8DFC9] text-[#0D4A31] text-[10px] font-bold"
                                    >
                                      {ov}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-[11px] text-[#6B7C78]">Adjacent</span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 font-mono tnum">
                              {effReach && effReach > 0 ? (
                                <span className="font-semibold text-[#0C2422]">
                                  {effReach.toLocaleString()}
                                </span>
                              ) : (
                                <span className="text-[#78490A] bg-[#FCF6E8] border border-[#EAD29C] px-1.5 py-0.5 rounded text-[10px]">
                                  unknown
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 font-mono tnum">
                              <span className="font-bold text-[#157A52]">{verifiedN}</span>
                              {strippedN > 0 && (
                                <span className="ml-1 text-[10px] text-[#B91C3C]">(-{strippedN})</span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedCand(cand);
                                  }}
                                  className="px-2 py-1 rounded border border-[#DFD6C7] bg-[#F8F5EE] hover:bg-white text-[10.5px] font-bold text-[#0C2422] cursor-pointer"
                                >
                                  Audit
                                </button>
                                {onStressTestQuote && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onStressTestQuote({ ...cand, estimated_reach: effReach });
                                    }}
                                    className="px-2 py-1 rounded bg-[#0C2422] text-[#F8F5EE] hover:bg-[#143633] text-[10.5px] font-bold cursor-pointer"
                                  >
                                    Stress-Test
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Un-capped Live Scan Execution Stream */}
          {logs.length > 0 && (
            <div className="pt-3 border-t border-[#EAE2D4] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] uppercase tracking-[0.12em] font-bold text-[#455956]">
                  Live Execution Stream
                </span>
                <span className="text-[10.5px] font-mono text-[#6B7C78] tnum">
                  {logs.length} event{logs.length === 1 ? "" : "s"}
                </span>
              </div>
              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                {logs.map((l, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2 p-2.5 rounded-lg bg-[#F8F5EE] border border-[#E5DDD0] text-xs"
                  >
                    <Bot className="w-3.5 h-3.5 text-[#D9482B] shrink-0 mt-0.5" />
                    <span className="font-mono text-[10.5px] uppercase font-bold text-[#C0391E] shrink-0">
                      {l.stage}:
                    </span>
                    <span className="text-[#112220]">{l.message}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right 5 Cols: Forensic Partner Evidence Dossier */}
        <div className="xl:col-span-5 editorial-card rounded-2xl p-5 min-h-[540px] flex flex-col">
          {!selectedCand ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6">
              <div className="w-12 h-12 rounded-2xl bg-[#F2EDE3] border border-[#DFD6C7] flex items-center justify-center mb-3.5">
                <Compass className="w-5 h-5 text-[#0C2422]" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#0C2422]">Partner Evidence Dossier</h3>
              <p className="text-xs text-[#455956] max-w-xs mt-1.5 leading-relaxed">
                Run a verification scan and select any node from the Overlap Map or Ledger to inspect verbatim excerpts, publish dates, HTTP timestamps, and topic gaps.
              </p>
              <div className="mt-5 w-full max-w-xs rounded-xl bg-[#F8F5EE] border border-[#E5DDD0] p-3.5 text-left space-y-2 text-[11px] text-[#455956]">
                <div className="font-bold text-[#112220] uppercase tracking-wider text-[10px]">
                  Audit Guarantees
                </div>
                <div>• Zero invented reach metrics (“unknown” until entered)</div>
                <div>• Every quote strictly paired to HTTP source &amp; timestamp</div>
                <div>• Ungrounded LLM assertions stripped automatically</div>
              </div>
            </div>
          ) : (
            <div className="space-y-4 overflow-y-auto max-h-[760px] pr-1">
              {/* Candidate Forensic Header */}
              <div className="space-y-2.5 pb-3 border-b border-[#EAE2D4]">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-md bg-[#F2EDE3] border border-[#DED5C5] flex items-center justify-center text-[#0C2422] shrink-0">
                        {selectedCand.channel_type === "podcast" ? (
                          <Mic className="w-3.5 h-3.5" />
                        ) : (
                          <Mail className="w-3.5 h-3.5" />
                        )}
                      </span>
                      <h3 className="font-display text-lg font-bold text-[#0C2422] truncate">
                        {selectedCand.name}
                      </h3>
                    </div>
                  </div>
                  <span
                    className={`text-[10.5px] font-bold px-2.5 py-1 rounded-md border shrink-0 ${
                      classifyTier(selectedCand) === "green"
                        ? "bg-[#EEF8F2] border-[#B8DFC9] text-[#0D4A31]"
                        : classifyTier(selectedCand) === "amber"
                        ? "bg-[#FCF6E8] border-[#EAD29C] text-[#78490A]"
                        : "bg-[#FDF1F3] border-[#F5C2CC] text-[#881337]"
                    }`}
                  >
                    {selectedCand.status}
                  </span>
                </div>

                {/* Forensic Provenance Stamps */}
                <div className="flex items-center gap-1.5 flex-wrap text-[10.5px] font-mono">
                  <span className="px-2 py-0.5 rounded bg-[#F2EDE3] border border-[#DED5C5] font-bold text-[#0C2422]">
                    {selectedCand.channel_type.toUpperCase()}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border font-bold ${
                      selectedCand.http_status >= 200 && selectedCand.http_status < 400
                        ? "bg-[#EEF8F2] border-[#B8DFC9] text-[#0D4A31]"
                        : "bg-[#FDF1F3] border-[#F5C2CC] text-[#881337]"
                    }`}
                  >
                    HTTP {selectedCand.http_status || "?"}
                  </span>
                  {(() => {
                    const badge = formatFetchSourceBadge(selectedCand.fetch_status);
                    return (
                      <span
                        className={`px-2 py-0.5 rounded border font-bold ${
                          badge.isCached
                            ? "bg-[#FCF6E8] border-[#EAD29C] text-[#78490A]"
                            : "bg-[#EEF8F2] border-[#B8DFC9] text-[#0D4A31]"
                        }`}
                      >
                        {badge.label}
                      </span>
                    );
                  })()}
                  <span className="px-2 py-0.5 rounded bg-[#F8F5EE] border border-[#E5DDD0] text-[#455956]">
                    {selectedCand.days_inactive ?? "?"}d ago · {selectedCand.posts_per_month}/mo
                  </span>
                  {selectedCand.feed_url && (
                    <a
                      href={selectedCand.feed_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-[#FDF2EE] border border-[#F5C7BA] text-[#C0391E] font-bold hover:underline"
                    >
                      <Radio className="w-3 h-3" /> Feed
                    </a>
                  )}
                </div>
              </div>

              {selectedCand.kill_reason && (
                <div className="p-3 rounded-xl bg-[#FDF1F3] border border-[#F5C2CC] text-xs text-[#881337] font-medium">
                  <strong>Firewall Reason:</strong> {selectedCand.kill_reason}
                </div>
              )}

              {/* Verifiable Signal Breakdown & Reach Sync */}
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-[#EEF8F2] border border-[#B8DFC9]">
                  <span className="text-[#0D4A31] block text-[10px] uppercase font-bold">Overlap</span>
                  <strong className="text-[#0D4A31] mt-0.5 block truncate">
                    {selectedCand.competitor_overlap.length > 0
                      ? selectedCand.competitor_overlap.join(", ")
                      : "None"}
                  </strong>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F8F5EE] border border-[#DFD6C7]">
                  <span className="text-[#455956] block text-[10px] uppercase font-bold">Cadence</span>
                  <strong className="text-[#0C2422] font-mono mt-0.5 block tnum">
                    {selectedCand.posts_per_month}/mo
                  </strong>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F8F5EE] border border-[#DFD6C7]">
                  <label className="text-[#455956] block text-[10px] uppercase font-bold mb-0.5">
                    Reach{" "}
                    <span className="font-mono lowercase text-[#0C2422]">
                      ({selectedCandEffectiveReach ? selectedCandEffectiveReach.toLocaleString() : "unknown"})
                    </span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="unknown"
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
                    className="w-full px-1.5 py-0.5 rounded bg-white border border-[#D7CEBF] text-xs text-[#112220] font-mono outline-none focus:border-[#D9482B]"
                  />
                </div>
              </div>

              {/* Stress-Test Quote Shortcut */}
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F8F5EE] border border-[#DFD6C7] text-xs">
                <div className="flex items-center gap-2 text-[#455956]">
                  <Gauge className="w-4 h-4 text-[#D9482B] shrink-0" />
                  <span>
                    Effective Reach:{" "}
                    <strong className="font-mono text-[#0C2422]">
                      {selectedCandEffectiveReach && selectedCandEffectiveReach > 0
                        ? selectedCandEffectiveReach.toLocaleString()
                        : "unknown (floor mode)"}
                    </strong>
                  </span>
                </div>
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
                    onStressTestQuote?.(syncedCand);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#0C2422] hover:bg-[#143633] text-[#F8F5EE] text-[11px] font-bold transition-colors shrink-0 cursor-pointer"
                >
                  Stress-Test Quote →
                </button>
              </div>

              {selectedCand.submission_url && (
                <div className="p-3 rounded-xl bg-[#F2EDE3] border border-[#DED5C5] text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#0C2422]">Submission / Partner Path Verified</span>
                    <a
                      href={selectedCand.submission_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#C0391E] font-bold hover:underline flex items-center gap-1"
                    >
                      Open <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  {selectedCand.submission_guidelines && (
                    <p className="text-[11px] text-[#455956] mt-1 line-clamp-2">
                      {selectedCand.submission_guidelines}
                    </p>
                  )}
                </div>
              )}

              {/* Audience & Topic Gaps */}
              {(selectedCand.audience_summary || (selectedCand.topic_gaps && selectedCand.topic_gaps.length > 0)) && (
                <div className="rounded-xl bg-[#F8F5EE] p-3.5 border border-[#E5DDD0] space-y-2.5 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-[#0C2422]">
                    <Sparkles className="w-3.5 h-3.5 text-[#C47D18]" />
                    <span>Audience &amp; Topic Gaps</span>
                  </div>
                  {selectedCand.audience_summary && (
                    <p className="text-[#112220] leading-relaxed">{selectedCand.audience_summary}</p>
                  )}
                  {selectedCand.topic_gaps && selectedCand.topic_gaps.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {selectedCand.topic_gaps.map((gap, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-1 rounded-lg bg-white border border-[#DFD6C7] text-[#0C2422] text-[11px] font-medium leading-snug"
                        >
                          {gap}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Grounding Integrity Bar */}
              <div className="p-2.5 rounded-xl bg-[#F8F5EE] border border-[#DFD6C7] text-xs flex items-center justify-between flex-wrap gap-2">
                <span className="text-[#455956] tnum">
                  Verified:{" "}
                  <strong className="text-[#157A52] font-mono">{dossierClaims.verified.length}</strong> ·
                  Unverified:{" "}
                  <strong className="text-[#C47D18] font-mono">{dossierClaims.unverified.length}</strong> ·
                  Stripped:{" "}
                  <strong className="text-[#B91C3C] font-mono">
                    {selectedCand.stripped_claims_count ?? 0}
                  </strong>
                </span>
                <span className="font-mono text-[10.5px] font-bold px-2 py-0.5 rounded bg-white border border-[#DED5C5] text-[#0C2422]">
                  {formatFetchSourceBadge(selectedCand.fetch_status).label}
                </span>
              </div>

              {/* Verified Editorial Pull-Quote Evidence Cards */}
              <div className="space-y-3">
                {dossierClaims.verified.length === 0 && (
                  <div className="p-3 rounded-xl bg-[#F8F5EE] border border-dashed border-[#D3C9B8] text-xs text-[#455956]">
                    No verified verbatim claims recorded for this channel.
                  </div>
                )}
                {dossierClaims.verified.map((cl, i) => {
                  const srcBadge = formatFetchSourceBadge(cl.fetch_source);
                  const highlightTerms = [
                    ...(cl.competitor_mentioned ? [cl.competitor_mentioned] : []),
                    ...(selectedCand.competitor_overlap || []),
                    ...competitors,
                    ...nicheKeywordsList,
                  ];
                  return (
                    <div
                      key={i}
                      className="p-3.5 rounded-xl border border-l-4 text-xs transition-shadow hover:shadow-xs bg-white border-[#E5DDD0] border-l-[#157A52]"
                    >
                      <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase border bg-[#EEF8F2] text-[#0D4A31] border-[#B8DFC9]">
                            VERIFIED
                          </span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold border bg-[#F8F5EE] border-[#DFD6C7] text-[#0C2422]">
                            HTTP {cl.http_status || selectedCand.http_status || "?"}
                          </span>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                            srcBadge.isCached
                              ? "bg-[#FCF6E8] border-[#EAD29C] text-[#78490A]"
                              : "bg-[#EEF8F2] border-[#B8DFC9] text-[#0D4A31]"
                          }`}
                        >
                          {srcBadge.label}
                        </span>
                      </div>
                      <blockquote className="text-[#112220] text-[12.5px] leading-relaxed font-medium">
                        “{renderHighlightedQuote(cl.quote, highlightTerms)}”
                      </blockquote>
                      <div className="text-[10.5px] text-[#455956] mt-2.5 flex items-center gap-3 flex-wrap font-mono">
                        <span>pubDate: {formatTimestamp(cl.published_at)}</span>
                        <span>fetched: {formatTimestamp(cl.fetched_at)}</span>
                        {cl.competitor_mentioned && (
                          <span className="px-1.5 py-0.5 rounded bg-[#EEF8F2] text-[#0D4A31] border border-[#B8DFC9] font-sans font-bold">
                            Mentions {cl.competitor_mentioned}
                          </span>
                        )}
                        {cl.source_url && (
                          <a
                            href={cl.source_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#C0391E] font-semibold hover:underline truncate max-w-[230px]"
                          >
                            {cl.source_url} ↗
                          </a>
                        )}
                      </div>
                      {cl.verification_note && (
                        <div className="text-[10.5px] text-[#6B7C78] mt-1">{cl.verification_note}</div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Collapsible Unverified / Stripped Claims Section */}
              {(dossierClaims.unverified.length > 0 || (selectedCand.stripped_claims_count ?? 0) > 0) && (
                <div className="rounded-xl border border-[#EAD29C] bg-[#FCF6E8]/60 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowUnverifiedDrawer((prev) => !prev)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-[#78490A] hover:bg-[#FCF6E8] cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      {showUnverifiedDrawer ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                      Unverified / Stripped Claims
                    </span>
                    <span className="font-mono text-[10.5px] tnum">
                      {dossierClaims.unverified.length} unverified ·{" "}
                      {selectedCand.stripped_claims_count ?? 0} stripped
                    </span>
                  </button>
                  {showUnverifiedDrawer && (
                    <div className="px-3.5 pb-3.5 pt-1 space-y-2 border-t border-[#EAD29C]/60">
                      {(selectedCand.stripped_claims_count ?? 0) > 0 && (
                        <div className="p-2.5 rounded-lg bg-[#FDF1F3] border border-[#F5C2CC] text-[11px] text-[#881337]">
                          <strong>{selectedCand.stripped_claims_count}</strong> ungrounded claim(s) were
                          automatically stripped because they could not be matched verbatim against the
                          HTTP-fetched source feed.
                        </div>
                      )}
                      {dossierClaims.unverified.map((cl, idx) => {
                        const srcBadge = formatFetchSourceBadge(cl.fetch_source);
                        return (
                          <div
                            key={idx}
                            className="p-3 rounded-xl border border-l-4 bg-[#FDF1F3] border-[#F5C2CC] border-l-[#B91C3C] text-xs"
                          >
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <div className="flex items-center gap-1.5">
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase border bg-white text-[#881337] border-[#F5C2CC]">
                                  UNVERIFIED
                                </span>
                                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold border bg-white border-[#F5C2CC] text-[#881337]">
                                  HTTP {cl.http_status || selectedCand.http_status || "?"}
                                </span>
                              </div>
                              <span className="text-[10px] font-mono text-[#881337]">{srcBadge.label}</span>
                            </div>
                            <blockquote className="text-[#112220] text-[12px] leading-relaxed">
                              “{cl.quote}”
                            </blockquote>
                            <div className="text-[10.5px] text-[#881337] mt-1.5 font-mono flex items-center gap-3 flex-wrap">
                              <span>pubDate: {formatTimestamp(cl.published_at)}</span>
                              <span>fetched: {formatTimestamp(cl.fetched_at)}</span>
                            </div>
                            {cl.verification_note && (
                              <div className="text-[10.5px] text-[#881337]/90 mt-1">
                                {cl.verification_note}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
