import React from "react";
import { BarChart3, Bot, Compass, ExternalLink, Mic, Mail, Radio } from "lucide-react";
import { OverlapNetwork, classifyTier } from "../components/OverlapNetwork";
import type { PartnerCandidate, RunDataPayload } from "../types";

interface DiscoveryWorkspaceProps {
  runData: RunDataPayload | null;
  startupName: string;
  competitors: string[];
  activeCandidates: PartnerCandidate[];
  graphFilter: "all" | "green" | "amber" | "red";
  setGraphFilter: (f: "all" | "green" | "amber" | "red") => void;
  selectedCand: PartnerCandidate | null;
  setSelectedCand: (c: PartnerCandidate | null) => void;
  onSyncReach: (reachStr: string) => void;
  logs: Array<{ stage: string; message: string }>;
}

export const DiscoveryWorkspace: React.FC<DiscoveryWorkspaceProps> = ({
  runData,
  startupName,
  competitors,
  activeCandidates,
  graphFilter,
  setGraphFilter,
  selectedCand,
  setSelectedCand,
  onSyncReach,
  logs,
}) => {
  const counts = {
    all: activeCandidates.length,
    green: activeCandidates.filter((c) => classifyTier(c) === "green").length,
    amber: activeCandidates.filter((c) => classifyTier(c) === "amber").length,
    red: activeCandidates.filter((c) => classifyTier(c) === "red").length,
  };

  return (
    <div className="space-y-4 animate-enter">
      {runData?.competitor_matrix && Object.keys(runData.competitor_matrix).length > 0 && (
        <section className="editorial-card rounded-xl px-4 py-3 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0C2422]">
            <BarChart3 className="w-4 h-4 text-[#24528A]" />
            <span>Verified Competitor Citations Observed Live:</span>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            {Object.entries(runData.competitor_matrix).map(([comp, mat]) => (
              <div key={comp} className="px-3 py-1 rounded-lg bg-[#F2F5FA] border border-[#C6D5E8] text-xs">
                <strong className="text-[#1C3F6E]">{comp}:</strong>{" "}
                <span className="text-[#24528A] font-mono font-semibold">
                  {mat.podcast || 0} Podcasts · {mat.newsletter || 0} Newsletters
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left 7 Cols: Channel Overlap Map + Execution Stream */}
        <div className="xl:col-span-7 editorial-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0C2422]">Verified Channel Overlap Map</h3>
              <p className="text-xs text-[#455956]">
                Click any podcast or newsletter node to audit verbatim claims &amp; HTTP fetch provenance
              </p>
            </div>
            <div className="flex gap-1.5 flex-wrap">
              {(["all", "green", "amber", "red"] as const).map((f) => {
                const label =
                  f === "green" ? "Overlap" : f === "amber" ? "Adjacent" : f === "red" ? "Eliminated" : "All";
                return (
                  <button
                    key={f}
                    onClick={() => setGraphFilter(f)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      graphFilter === f
                        ? "bg-[#0C2422] border-[#0C2422] text-[#F8F5EE]"
                        : "border-[#DFD6C7] bg-[#F8F5EE] text-[#455956] hover:text-[#112220]"
                    }`}
                  >
                    {label}
                    {activeCandidates.length > 0 ? ` (${counts[f]})` : ""}
                  </button>
                );
              })}
            </div>
          </div>

          <OverlapNetwork
            startupName={startupName}
            competitors={competitors}
            candidates={activeCandidates}
            filter={graphFilter}
            selectedId={selectedCand?.id || null}
            onSelectCandidate={(c) => setSelectedCand(c)}
          />

          {logs.length > 0 && (
            <div className="pt-3 border-t border-[#EAE2D4] space-y-2">
              <div className="text-[10.5px] uppercase tracking-[0.12em] font-bold text-[#455956]">
                Live Execution Stream
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                {logs.slice(-6).map((l, idx) => (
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

        {/* Right 5 Cols: Partner Evidence Dossier */}
        <div className="xl:col-span-5 editorial-card rounded-2xl p-5 min-h-[540px] flex flex-col">
          {!selectedCand ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6">
              <div className="w-12 h-12 rounded-2xl bg-[#F2EDE3] border border-[#DFD6C7] flex items-center justify-center mb-3.5">
                <Compass className="w-5 h-5 text-[#0C2422]" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#0C2422]">Partner Evidence Dossier</h3>
              <p className="text-xs text-[#455956] max-w-xs mt-1.5 leading-relaxed">
                Run a verification scan and select any node from the Overlap Map to inspect verbatim excerpts, publish dates, HTTP timestamps, and signal telemetry.
              </p>
              <div className="mt-5 w-full max-w-xs rounded-xl bg-[#F8F5EE] border border-[#E5DDD0] p-3.5 text-left space-y-2 text-[11px] text-[#455956]">
                <div className="font-bold text-[#112220] uppercase tracking-wider text-[10px]">Audit Guarantees</div>
                <div>• Zero invented reach metrics (“unknown” until entered)</div>
                <div>• Every quote strictly paired to HTTP source &amp; timestamp</div>
                <div>• Ungrounded LLM assertions stripped automatically</div>
              </div>
            </div>
          ) : (
            <div className="space-y-4 overflow-y-auto max-h-[700px] pr-1">
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#EAE2D4]">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-md bg-[#F2EDE3] border border-[#DED5C5] flex items-center justify-center text-[#0C2422] shrink-0">
                      {selectedCand.channel_type === "podcast" ? (
                        <Mic className="w-3.5 h-3.5" />
                      ) : (
                        <Mail className="w-3.5 h-3.5" />
                      )}
                    </span>
                    <h3 className="font-display text-lg font-bold text-[#0C2422] truncate">{selectedCand.name}</h3>
                  </div>
                  <p className="text-xs text-[#455956] mt-1 font-mono flex items-center gap-2 flex-wrap">
                    <span>{selectedCand.channel_type.toUpperCase()}</span>
                    <span>· {selectedCand.days_inactive ?? "?"}d ago</span>
                    <span>· {selectedCand.posts_per_month}/mo</span>
                    <span>· HTTP {selectedCand.http_status || "?"}</span>
                    {selectedCand.feed_url && (
                      <a
                        href={selectedCand.feed_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-0.5 text-[#C0391E] hover:underline"
                      >
                        <Radio className="w-3 h-3" /> Feed
                      </a>
                    )}
                  </p>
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

              {selectedCand.kill_reason && (
                <div className="p-3 rounded-xl bg-[#FDF1F3] border border-[#F5C2CC] text-xs text-[#881337] font-medium">
                  {selectedCand.kill_reason}
                </div>
              )}

              {/* Verifiable Signal Breakdown */}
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
                  <strong className="text-[#0C2422] font-mono mt-0.5 block">{selectedCand.posts_per_month}/mo</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F8F5EE] border border-[#DFD6C7]">
                  <label className="text-[#455956] block text-[10px] uppercase font-bold mb-0.5">
                    Reach (Optional)
                  </label>
                  <input
                    type="number"
                    placeholder="unknown"
                    value={selectedCand.estimated_reach ?? ""}
                    onChange={(e) => {
                      const val = e.target.value.trim() === "" ? null : Number(e.target.value);
                      setSelectedCand({ ...selectedCand, estimated_reach: val });
                      if (val && val > 0) onSyncReach(String(val));
                    }}
                    className="w-full px-1.5 py-0.5 rounded bg-white border border-[#D7CEBF] text-xs text-[#112220] font-mono outline-none focus:border-[#D9482B]"
                  />
                </div>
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

              {selectedCand.audience_summary && (
                <div className="text-xs text-[#112220] leading-relaxed bg-[#F8F5EE] p-3 rounded-xl border border-[#E5DDD0]">
                  <strong className="text-[#0C2422]">Audience Profile:</strong> {selectedCand.audience_summary}
                </div>
              )}

              {/* Grounding Integrity Bar */}
              <div className="p-2.5 rounded-xl bg-[#F8F5EE] border border-[#DFD6C7] text-xs flex items-center justify-between flex-wrap gap-2">
                <span className="text-[#455956]">
                  Verified:{" "}
                  <strong className="text-[#157A52] font-mono">
                    {selectedCand.claims?.filter((cl) => cl.verified).length ??
                      selectedCand.evidence_items.filter((e) => e.http_status >= 200 && e.http_status < 400).length}
                  </strong>{" "}
                  · Unverified:{" "}
                  <strong className="text-[#C47D18] font-mono">
                    {selectedCand.claims?.filter((cl) => !cl.verified).length ?? 0}
                  </strong>{" "}
                  · Stripped:{" "}
                  <strong className="text-[#B91C3C] font-mono">{selectedCand.stripped_claims_count ?? 0}</strong>
                </span>
                <span className="font-mono text-[10.5px] font-bold px-2 py-0.5 rounded bg-white border border-[#DED5C5] text-[#0C2422]">
                  {selectedCand.fetch_status || "live"}
                </span>
              </div>

              {/* Editorial Pull-Quote Evidence Cards */}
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
                    className={`p-3.5 rounded-xl border border-l-4 text-xs transition-shadow hover:shadow-xs ${
                      cl.verified
                        ? "bg-white border-[#E5DDD0] border-l-[#157A52]"
                        : "bg-[#FDF1F3] border-[#F5C2CC] border-l-[#B91C3C]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                          cl.verified
                            ? "bg-[#EEF8F2] text-[#0D4A31] border-[#B8DFC9]"
                            : "bg-white text-[#881337] border-[#F5C2CC]"
                        }`}
                      >
                        {cl.verified ? "VERIFIED" : "UNVERIFIED"}
                      </span>
                      <span className="text-[10.5px] font-mono text-[#6B7C78]">
                        {cl.fetch_source === "cached_live" ? "cached_live" : cl.fetch_source}
                      </span>
                    </div>
                    <blockquote className="text-[#112220] text-[12.5px] leading-relaxed font-medium">
                      “{cl.quote}”
                    </blockquote>
                    <div className="text-[10.5px] text-[#455956] mt-2.5 flex items-center gap-3 flex-wrap font-mono">
                      <span>pubDate: {cl.published_at ? cl.published_at.slice(0, 19) : "Unavailable"}</span>
                      <span>fetched: {cl.fetched_at ? cl.fetched_at.slice(0, 19) : "Unavailable"}</span>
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
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

