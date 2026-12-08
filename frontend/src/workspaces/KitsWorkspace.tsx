import React, { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Mail,
  MessageSquareQuote,
  ShieldCheck,
  Tag,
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
  const [activeTabByPartner, setActiveTabByPartner] = useState<Record<string, KitSequenceTab>>({});

  const getTab = (partnerId: string): KitSequenceTab => activeTabByPartner[partnerId] || "day0";
  const setTab = (partnerId: string, tab: KitSequenceTab) =>
    setActiveTabByPartner((prev) => ({ ...prev, [partnerId]: tab }));

  const hasThread = Boolean(threadId);
  const hasApproved = approvedPairs.length > 0;
  const canExportPacks = hasThread && hasApproved;

  return (
    <section className="editorial-card rounded-[2px] p-6 space-y-5">
      {/* Header + Unified 3-Button Export Bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap pb-4 border-b border-[#CFC8B8]">
        <div>
          <h3 className="font-display text-xl font-bold text-[#111816]">
            Outreach &amp; Partner Kit Studio
          </h3>
          <p className="text-xs text-[#47524E] mt-0.5">
            Signed-off Day 0 pitches, sponsor newsletter blurbs, talking points, Day 5/12 follow-ups, UTM attribution &amp; exports
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {canExportPacks ? (
            <a
              href={`/api/threads/${threadId}/export/md`}
              className="px-3.5 py-2 rounded-[2px] bg-[#F4F0E8] hover:bg-[#EFE9DD] border border-[#BFB7A6] text-xs font-bold text-[#111816] flex items-center gap-1.5 transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-[#C83214]" /> Outreach Pack (.md)
            </a>
          ) : (
            <button
              type="button"
              disabled
              title={
                !hasThread
                  ? "Run or load a verification thread first"
                  : "Approve at least one partner in Decision Gate to export Outreach Pack (.md)"
              }
              className="px-3.5 py-2 rounded-[2px] bg-[#EAE4D7] border border-[#CFC8B8] text-xs font-bold text-[#6B7571] flex items-center gap-1.5 opacity-60 cursor-not-allowed"
            >
              <FileText className="w-3.5 h-3.5" /> Outreach Pack (.md)
            </button>
          )}

          {canExportPacks ? (
            <a
              href={`/api/threads/${threadId}/export/csv`}
              className="px-3.5 py-2 rounded-[2px] bg-[#111816] hover:bg-[#1C2623] text-xs font-bold text-white flex items-center gap-1.5 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#34D399]" /> Partner Tracker (.csv)
            </a>
          ) : (
            <button
              type="button"
              disabled
              title={
                !hasThread
                  ? "Run or load a verification thread first"
                  : "Approve at least one partner in Decision Gate to export Partner Tracker (.csv)"
              }
              className="px-3.5 py-2 rounded-[2px] bg-[#EAE4D7] border border-[#CFC8B8] text-xs font-bold text-[#6B7571] flex items-center gap-1.5 opacity-60 cursor-not-allowed"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> Partner Tracker (.csv)
            </button>
          )}

          {hasThread ? (
            <a
              href={`/api/threads/${threadId}/export/disclosure`}
              className="px-3.5 py-2 rounded-[2px] bg-[#EEF6F2] hover:bg-[#E1F3E8] border border-[#9BCBB7] text-xs font-bold text-[#0E5A3E] flex items-center gap-1.5 transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#0E5A3E]" /> AI Disclosure (.md)
              <Download className="w-3 h-3 opacity-75" />
            </a>
          ) : (
            <button
              type="button"
              disabled
              title="Run or load a verification thread to export AI Disclosure (.md)"
              className="px-3.5 py-2 rounded-[2px] bg-[#EAE4D7] border border-[#CFC8B8] text-xs font-bold text-[#6B7571] flex items-center gap-1.5 opacity-60 cursor-not-allowed"
            >
              <ShieldCheck className="w-3.5 h-3.5" /> AI Disclosure (.md)
            </button>
          )}

          {hasApproved && (
            <button
              type="button"
              onClick={() => onLogOutcomes?.()}
              className="px-3.5 py-2 rounded-[2px] bg-[#C83214] hover:bg-[#9C230C] text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              Log Outcome in Audit <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Empty State vs Tabbed Sequence Cards */}
      {approvedPairs.length === 0 ? (
        <div className="h-[260px] border border-dashed border-[#BFB7A6] bg-[#F4F0E8] flex flex-col items-start justify-center p-8">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#C83214] font-bold mb-1">
            03 Outreach Kits Locked
          </div>
          <p className="font-display text-lg font-bold text-[#111816]">
            No Approved Partner Correspondence Yet
          </p>
          <p className="text-xs text-[#47524E] max-w-md mt-1.5 leading-relaxed">
            Commit partner verdicts in 02 Decision Gate to unlock Day 0 outreach pitches, sponsor blurbs, Day 5/12 follow-up sequences, and tracked CSV/Markdown exports.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {approvedPairs.map(({ cand, prop, dec }) => {
            const base = startupUrl || "https://example.com";
            const utmSlug = prop.utm_campaign || `reachbridge-${cand.id}`;
            const utmUrl = `${base}${base.includes("?") ? "&" : "?"}utm_source=reachbridge&utm_medium=partner&utm_campaign=${encodeURIComponent(
              utmSlug
            )}`;
            const tab = getTab(cand.id);
            const pitchWords = dec.edited_pitch.trim().split(/\s+/).filter(Boolean).length;
            const pitchWithinLimit = pitchWords <= maxPitchWords;

            return (
              <div
                key={cand.id}
                className="rounded-[2px] border border-[#CFC8B8] bg-[#F4F0E8] overflow-hidden flex flex-col "
              >
                {/* Card Header */}
                <div className="px-4 py-3 bg-[#111816] text-white flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 text-xs font-bold min-w-0">
                    <Mail className="w-3.5 h-3.5 text-[#E09B32] shrink-0" />
                    <span className="truncate">{cand.name}</span>
                    <span className="px-2 py-0.5 rounded bg-[#1C2623] border border-[#245651] text-[#A7F3D0] text-[10px] shrink-0">
                      {dec.deal_format}
                    </span>
                  </div>

                  <a
                    href={cand.submission_url || cand.homepage_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F4F0E8] hover:text-[#E09B32] transition-colors shrink-0"
                    title={cand.submission_url || cand.homepage_url}
                  >
                    Submission Path <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                {/* UTM Campaign Copy Pill + Prediction Metadata */}
                <div className="px-4 py-3 border-b border-[#CFC8B8] bg-white text-xs text-[#47524E] space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-[2px] bg-[#EFF4FA] border border-[#B6C9E4] text-[#1B4378] font-mono text-[11px] font-bold">
                        <Tag className="w-3 h-3 shrink-0" />
                        <span>utm_campaign={utmSlug}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onCopy(`utm-${cand.id}`, utmUrl)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-[2px] bg-[#F4F0E8] hover:bg-[#EFE9DD] border border-[#BFB7A6] text-[11px] font-bold text-[#111816] cursor-pointer"
                        title={`Copy full tracked URL: ${utmUrl}`}
                      >
                        {copiedId === `utm-${cand.id}` ? (
                          <>
                            <Check className="w-3 h-3 text-[#0E5A3E]" /> Copied UTM URL
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" /> Copy UTM URL
                          </>
                        )}
                      </button>
                    </div>

                    <span className="font-mono text-[11px] text-[#0E5A3E] bg-[#EEF6F2] border border-[#9BCBB7] px-2 py-0.5 rounded font-semibold">
                      Pred: {dec.predicted_outcome} · {dec.predicted_signups} signups
                    </span>
                  </div>

                  <div className="text-[11px] font-mono text-[#6B7571] truncate" title={utmUrl}>
                    {utmUrl}
                  </div>
                </div>

                {/* 3 Sequence Tabs */}
                <div className="px-4 pt-3 bg-[#F4F0E8] border-b border-[#CFC8B8] flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setTab(cand.id, "day0")}
                    className={`px-3 py-1.5 rounded-t-[2px] text-[11.5px] font-bold flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                      tab === "day0"
                        ? "bg-white text-[#111816] border-[#C83214]"
                        : "text-[#47524E] hover:text-[#111816] border-transparent"
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5" /> Day 0 Pitch
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab(cand.id, "blurb")}
                    className={`px-3 py-1.5 rounded-t-[2px] text-[11.5px] font-bold flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                      tab === "blurb"
                        ? "bg-white text-[#111816] border-[#C83214]"
                        : "text-[#47524E] hover:text-[#111816] border-transparent"
                    }`}
                  >
                    <MessageSquareQuote className="w-3.5 h-3.5" /> Blurb &amp; Talking Points
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab(cand.id, "followups")}
                    className={`px-3 py-1.5 rounded-t-[2px] text-[11.5px] font-bold flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                      tab === "followups"
                        ? "bg-white text-[#111816] border-[#C83214]"
                        : "text-[#47524E] hover:text-[#111816] border-transparent"
                    }`}
                  >
                    <CalendarClock className="w-3.5 h-3.5" /> Day 5 &amp; 12 Follow-Ups
                  </button>
                </div>

                {/* Tab Body */}
                <div className="p-4 bg-white flex-1 space-y-3 text-xs">
                  {tab === "day0" && (
                    <>
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded font-mono text-[10.5px] font-bold border ${
                              pitchWithinLimit
                                ? "bg-[#EEF6F2] border-[#9BCBB7] text-[#0E5A3E]"
                                : "bg-[#FCF0F2] border-[#E2A3AF] text-[#9E1B32]"
                            }`}
                          >
                            {pitchWords}/{maxPitchWords} words
                          </span>
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FCF5E6] border border-[#DEC07D] text-[#7C4706] text-[10.5px] font-semibold max-w-[260px] truncate"
                            title={`Cited Episode: ${prop.cited_episode_title}`}
                          >
                            <BookOpen className="w-3 h-3 shrink-0" />
                            <span className="truncate">{prop.cited_episode_title}</span>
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
                          className="flex items-center gap-1 px-2.5 py-1 rounded-[2px] bg-[#C83214] hover:bg-[#9C230C] text-[11px] font-bold text-white cursor-pointer shrink-0"
                        >
                          {copiedId === `pitch-${cand.id}` ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          {copiedId === `pitch-${cand.id}` ? "Copied" : "Copy Pitch"}
                        </button>
                      </div>

                      <div className="p-2.5 rounded-[2px] bg-[#F4F0E8] border border-[#CFC8B8] text-[#111816]">
                        <span className="font-bold">Subject:</span> {prop.pitch_subject}
                      </div>

                      <div className="text-[#111816] whitespace-pre-wrap leading-relaxed">
                        {dec.edited_pitch}
                      </div>
                    </>
                  )}

                  {tab === "blurb" && (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#9C230C]">
                          Sponsor Newsletter Blurb &amp; Talking Points
                        </span>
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
                          className="flex items-center gap-1 px-2.5 py-1 rounded-[2px] bg-[#111816] hover:bg-[#1C2623] text-[11px] font-bold text-white cursor-pointer shrink-0"
                        >
                          {copiedId === `blurb-${cand.id}` ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          {copiedId === `blurb-${cand.id}` ? "Copied" : "Copy Blurb"}
                        </button>
                      </div>

                      <div className="p-3 rounded-[2px] bg-[#F4F0E8] border border-[#CFC8B8] text-[#111816] leading-relaxed">
                        {prop.newsletter_blurb}
                      </div>

                      <div>
                        <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#47524E] mb-1.5">
                          Podcast / Editorial Talking Points
                        </div>
                        <ul className="list-disc pl-4 text-[#111816] space-y-1 leading-relaxed">
                          {prop.talking_points.map((tp, i) => (
                            <li key={i}>{tp}</li>
                          ))}
                        </ul>
                      </div>
                    </>
                  )}

                  {tab === "followups" && (
                    <div className="space-y-3">
                      <div className="p-3 rounded-[2px] bg-[#F4F0E8] border border-[#CFC8B8] space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#111816]">
                            Day 5 Follow-Up
                          </span>
                          <button
                            type="button"
                            onClick={() => onCopy(`day5-${cand.id}`, prop.day5_followup)}
                            className="flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-[#BFB7A6] hover:bg-[#EFE9DD] text-[10.5px] font-bold text-[#111816] cursor-pointer"
                          >
                            {copiedId === `day5-${cand.id}` ? (
                              <Check className="w-3 h-3 text-[#0E5A3E]" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            {copiedId === `day5-${cand.id}` ? "Copied" : "Copy"}
                          </button>
                        </div>
                        <p className="text-[#111816] whitespace-pre-wrap leading-relaxed">
                          {prop.day5_followup}
                        </p>
                      </div>

                      <div className="p-3 rounded-[2px] bg-[#F4F0E8] border border-[#CFC8B8] space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#111816]">
                            Day 12 Follow-Up
                          </span>
                          <button
                            type="button"
                            onClick={() => onCopy(`day12-${cand.id}`, prop.day12_followup)}
                            className="flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-[#BFB7A6] hover:bg-[#EFE9DD] text-[10.5px] font-bold text-[#111816] cursor-pointer"
                          >
                            {copiedId === `day12-${cand.id}` ? (
                              <Check className="w-3 h-3 text-[#0E5A3E]" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            {copiedId === `day12-${cand.id}` ? "Copied" : "Copy"}
                          </button>
                        </div>
                        <p className="text-[#111816] whitespace-pre-wrap leading-relaxed">
                          {prop.day12_followup}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Footer: Committed Offer Summary + Log Outcome Shortcut */}
                <div className="px-4 py-2.5 bg-[#EAE4D7] border-t border-[#CFC8B8] flex items-center justify-between gap-2 flex-wrap text-xs">
                  <div className="text-[11px] text-[#47524E] truncate">
                    <strong className="text-[#111816]">{dec.offer_type}:</strong> {dec.offer_value}
                  </div>
                  <button
                    type="button"
                    onClick={() => onLogOutcomes?.()}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9C230C] hover:text-[#9A2A14] hover:underline cursor-pointer shrink-0"
                  >
                    Log Outcome in Audit <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
