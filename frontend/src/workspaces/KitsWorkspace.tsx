import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Mail,
  MessageSquareQuote,
} from "lucide-react";
import {
  DEFAULT_PARAMETERS,
  type DealProposal,
  type HumanDecision,
  type PartnerCandidate,
} from "../types";

type KitSequenceTab = "day0" | "blurb" | "followups";

interface KitsWorkspaceProps {
  approvedPairs: Array<{ cand: PartnerCandidate; prop: DealProposal; dec: HumanDecision }>;
  threadId: string;
  startupUrl: string;
  copiedId: string;
  onCopy: (id: string, text: string) => void;
  onLogOutcomes?: () => void;
  maxPitchWords?: number;
}

export const KitsWorkspace: React.FC<KitsWorkspaceProps> = ({
  approvedPairs,
  threadId,
  startupUrl,
  copiedId,
  onCopy,
  onLogOutcomes,
  maxPitchWords = DEFAULT_PARAMETERS.max_pitch_words,
}) => {
  const [selectedId, setSelectedId] = useState<string>(approvedPairs[0]?.cand.id || "");
  const [activeTab, setActiveTab] = useState<KitSequenceTab>("day0");

  useEffect(() => {
    if (!approvedPairs.length) {
      setSelectedId("");
      return;
    }
    if (!approvedPairs.some((p) => p.cand.id === selectedId)) {
      setSelectedId(approvedPairs[0].cand.id);
    }
  }, [approvedPairs, selectedId]);

  const hasThread = Boolean(threadId);
  const canExportPacks = hasThread && approvedPairs.length > 0;
  const activePair = approvedPairs.find((p) => p.cand.id === selectedId) || approvedPairs[0] || null;

  if (approvedPairs.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-white">
        <p className="text-sm font-semibold text-[#161816]">No Approved Outreach Kits Yet</p>
        <p className="text-xs text-[#5E625D] max-w-sm mt-1.5 leading-relaxed">
          Approve partner proposals in the Approvals tab to generate Day 0 correspondence, sponsor blurbs, and CSV/Markdown exports.
        </p>
      </div>
    );
  }

  const { cand, prop, dec } = activePair!;
  const base = startupUrl || "https://example.com";
  const utmSlug = prop.utm_campaign || `reachbridge-${cand.id}`;
  const utmUrl = `${base}${base.includes("?") ? "&" : "?"}utm_source=reachbridge&utm_medium=partner&utm_campaign=${encodeURIComponent(
    utmSlug
  )}`;
  const pitchWords = dec.edited_pitch.trim().split(/\s+/).filter(Boolean).length;
  const pitchWithinLimit = pitchWords <= maxPitchWords;

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
      {/* LEFT COLUMN (32%): Approved Partner List + Exports */}
      <section className="lg:col-span-4 bg-[#FAF9F7] border-b lg:border-b-0 lg:border-r border-[#E6E4DF] flex flex-col min-h-0 lg:h-full">
        <div className="px-4 py-3 bg-white border-b border-[#E6E4DF] space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[14px] font-bold text-[#161816]">Outreach Kits ({approvedPairs.length})</h2>
            <button
              type="button"
              onClick={() => onLogOutcomes?.()}
              className="text-xs font-medium text-[#14453D] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              Log Outcomes <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {canExportPacks && (
              <>
                <a
                  href={`/api/threads/${threadId}/export/md`}
                  className="px-2.5 py-1 rounded-md bg-white border border-[#D5D2CB] hover:bg-[#F3F2EE] text-[11px] font-medium text-[#161816] inline-flex items-center gap-1"
                >
                  <FileText className="w-3 h-3" /> Pack (.md)
                </a>
                <a
                  href={`/api/threads/${threadId}/export/csv`}
                  className="px-2.5 py-1 rounded-md bg-white border border-[#D5D2CB] hover:bg-[#F3F2EE] text-[11px] font-medium text-[#161816] inline-flex items-center gap-1"
                >
                  <FileSpreadsheet className="w-3 h-3" /> Tracker (.csv)
                </a>
              </>
            )}
            {hasThread && (
              <a
                href={`/api/threads/${threadId}/export/disclosure`}
                className="px-2.5 py-1 rounded-md bg-white border border-[#D5D2CB] hover:bg-[#F3F2EE] text-[11px] font-medium text-[#5E625D] inline-flex items-center gap-1"
              >
                <Download className="w-3 h-3" /> Disclosure
              </a>
            )}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-1.5">
          {approvedPairs.map((pair) => {
            const active = pair.cand.id === cand.id;
            return (
              <button
                key={pair.cand.id}
                type="button"
                onClick={() => setSelectedId(pair.cand.id)}
                className={`w-full text-left p-3 rounded-lg border cursor-pointer transition-colors ${
                  active
                    ? "bg-white border-[#14453D] ring-1 ring-[#14453D]"
                    : "bg-white border-[#E6E4DF] hover:border-[#D5D2CB]"
                }`}
              >
                <div className="text-[13px] font-semibold text-[#161816] truncate">
                  {pair.cand.name}
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] font-mono text-[#5E625D]">
                  <span>{pair.dec.deal_format}</span>
                  <span>{pair.dec.offer_type}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* RIGHT COLUMN (68%): Correspondence Sequence Canvas */}
      <section className="lg:col-span-8 bg-white flex flex-col min-h-0 lg:h-full lg:overflow-y-auto p-5 sm:p-6">
        <div className="max-w-3xl space-y-5">
          <div className="flex items-start justify-between gap-3 flex-wrap pb-4 border-b border-[#E6E4DF]">
            <div className="min-w-0 space-y-1">
              <h1 className="text-lg font-bold tracking-tight text-[#161816]">{cand.name}</h1>
              <div className="text-xs font-mono text-[#5E625D]">
                {dec.offer_type}: {dec.offer_value}
              </div>
            </div>

            <a
              href={cand.submission_url || cand.homepage_url}
              target="_blank"
              rel="noreferrer"
              className="h-8 px-3 rounded-md border border-[#D5D2CB] bg-[#FAF9F7] hover:bg-[#F3F2EE] text-xs font-medium text-[#161816] inline-flex items-center gap-1.5 shrink-0"
            >
              Submission Page <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Tracked UTM Link */}
          <div className="p-3 rounded-md bg-[#FAF9F7] border border-[#E6E4DF] flex items-center justify-between gap-3 flex-wrap">
            <div className="min-w-0 flex-1">
              <div className="text-[10.5px] font-mono uppercase text-[#5E625D]">
                Tracked UTM Attribution Link
              </div>
              <div className="font-mono text-xs text-[#161816] truncate mt-0.5">{utmUrl}</div>
            </div>
            <button
              type="button"
              onClick={() => onCopy(`utm-${cand.id}`, utmUrl)}
              className="h-7 px-2.5 rounded bg-white border border-[#D5D2CB] hover:bg-[#F3F2EE] text-[11px] font-medium text-[#161816] inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              {copiedId === `utm-${cand.id}` ? <Check className="w-3 h-3 text-[#0D7A52]" /> : <Copy className="w-3 h-3" />}
              {copiedId === `utm-${cand.id}` ? "Copied" : "Copy UTM"}
            </button>
          </div>

          {/* Clean Message Sequence Tabs */}
          <div className="flex items-center gap-1 border-b border-[#E6E4DF]">
            {(
              [
                { id: "day0", label: "Day 0 Pitch", Icon: Mail },
                { id: "blurb", label: "Sponsor Blurb & Talking Points", Icon: MessageSquareQuote },
                { id: "followups", label: "Day 5 & 12 Follow-Ups", Icon: CalendarClock },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`px-3 py-2 text-xs font-medium border-b-2 inline-flex items-center gap-1.5 cursor-pointer ${
                    active
                      ? "border-[#14453D] text-[#161816] font-semibold"
                      : "border-transparent text-[#5E625D] hover:text-[#161816]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" /> {label}
                </button>
              );
            })}
          </div>

          {activeTab === "day0" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span
                    className={`px-2 py-0.5 rounded border ${
                      pitchWithinLimit
                        ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]"
                        : "bg-[#FFF1F2] border-[#FECDD3] text-[#9F1239]"
                    }`}
                  >
                    {pitchWords}/{maxPitchWords} words
                  </span>
                  <span className="text-[#5E625D] truncate max-w-md">
                    Cites: {prop.cited_episode_title}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onCopy(
                      `pitch-${cand.id}`,
                      `Subject: ${prop.pitch_subject}\n\n${dec.edited_pitch}`
                    )
                  }
                  className="btn-primary h-8 px-3 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedId === `pitch-${cand.id}` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedId === `pitch-${cand.id}` ? "Copied" : "Copy Email"}
                </button>
              </div>

              <div className="p-4 rounded-lg border border-[#E6E4DF] bg-[#FAF9F7] space-y-3">
                <div className="text-xs pb-2.5 border-b border-[#E6E4DF] text-[#161816]">
                  <span className="text-[#5E625D]">Subject:</span>{" "}
                  <strong>{prop.pitch_subject}</strong>
                </div>
                <div className="text-[13.5px] text-[#161816] whitespace-pre-wrap leading-relaxed">
                  {dec.edited_pitch}
                </div>
              </div>
            </div>
          )}

          {activeTab === "blurb" && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    onCopy(
                      `blurb-${cand.id}`,
                      `${prop.newsletter_blurb}\n\nTalking Points:\n${prop.talking_points
                        .map((tp) => `- ${tp}`)
                        .join("\n")}`
                    )
                  }
                  className="btn-primary h-8 px-3 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedId === `blurb-${cand.id}` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedId === `blurb-${cand.id}` ? "Copied" : "Copy Blurb"}
                </button>
              </div>
              <div className="p-4 rounded-lg bg-[#FAF9F7] border border-[#E6E4DF] text-[13px] text-[#161816] leading-relaxed">
                {prop.newsletter_blurb}
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5E625D]">
                  Episode Talking Points
                </div>
                <ul className="list-disc pl-5 text-[13px] text-[#161816] space-y-1.5 leading-relaxed">
                  {prop.talking_points.map((tp, i) => (
                    <li key={i}>{tp}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {activeTab === "followups" && (
            <div className="space-y-3">
              {[
                { key: `day5-${cand.id}`, title: "Day 5 Follow-Up", body: prop.day5_followup },
                { key: `day12-${cand.id}`, title: "Day 12 Follow-Up", body: prop.day12_followup },
              ].map((item) => (
                <div key={item.key} className="p-4 rounded-lg bg-[#FAF9F7] border border-[#E6E4DF] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#161816]">{item.title}</span>
                    <button
                      type="button"
                      onClick={() => onCopy(item.key, item.body)}
                      className="h-7 px-2.5 rounded bg-white border border-[#D5D2CB] text-[11px] font-medium text-[#161816] inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId === item.key ? <Check className="w-3 h-3 text-[#0D7A52]" /> : <Copy className="w-3 h-3" />}
                      {copiedId === item.key ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <p className="text-[13px] text-[#161816] whitespace-pre-wrap leading-relaxed">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
