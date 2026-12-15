import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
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
import { SpotlightCard } from "../components/motion/SpotlightCard";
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
  onOpenApprovals?: () => void;
  maxPitchWords?: number;
}

export const KitsWorkspace: React.FC<KitsWorkspaceProps> = ({
  approvedPairs,
  threadId,
  startupUrl,
  copiedId,
  onCopy,
  onLogOutcomes,
  onOpenApprovals,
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
      <div className="flex-1 min-h-0 overflow-y-auto bg-[#ffffff]">
        <div className="min-h-full flex flex-col items-center justify-center px-6 py-12 text-center">
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#9A621F]">
            Outreach / Awaiting verdict
          </span>
          <h2 className="font-display text-[28px] sm:text-[32px] leading-[1.05] font-bold tracking-[-0.035em] text-[#17243d] max-w-md mt-3 text-balance">
            No outreach drafts yet
          </h2>
          <p className="text-[13px] text-[#5c6770] max-w-sm mt-2.5 leading-relaxed">
            Approve a partner offer in Review offers and ReachBridge drafts the message here. You decide what to do with it; nothing is sent from the app.
          </p>

          {onOpenApprovals && (
            <button
              type="button"
              onClick={onOpenApprovals}
              className="btn-primary h-9 px-4 mt-5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              Review partner offers <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}

          <div className="mt-10 w-full max-w-md text-left border-t border-slate-700/[0.19]">
            {[
              ["01", "Day 0", "Proof-of-homework pitch citing real episodes, with a tracked UTM link"],
              ["02", "Blurb", "50-word sponsor blurb plus three interview talking points"],
              ["03", "Day 5 / 12", "Gentle follow-ups, CSV tracker, and calendar reminders"],
            ].map(([num, when, what]) => (
              <div
                key={num}
                className="grid grid-cols-[32px_86px_1fr] gap-3 items-baseline px-1 py-3 border-b border-slate-700/[0.15]"
              >
                <span className="font-mono text-[11px] text-[#7E7B73] tnum">{num}</span>
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#17243d]">
                  {when}
                </span>
                <span className="text-[11.5px] text-[#5c6770] leading-relaxed">{what}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const { cand, prop, dec } = activePair!;
  const trimmedUrl = startupUrl.trim();
  const hasStartupUrl = /^https?:\/\//i.test(trimmedUrl);
  const utmSlug = prop.utm_campaign || `reachbridge-${cand.id}`;
  const utmUrl = hasStartupUrl
    ? `${trimmedUrl}${trimmedUrl.includes("?") ? "&" : "?"}utm_source=reachbridge&utm_medium=partner&utm_campaign=${encodeURIComponent(
        utmSlug
      )}`
    : "";
  const pitchWords = dec.edited_pitch.trim().split(/\s+/).filter(Boolean).length;
  const pitchWithinLimit = pitchWords <= maxPitchWords;

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
      {/* LEFT COLUMN (32%): Approved Partner List + Exports */}
      <section className="paper-pane lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-700/[0.15] flex flex-col min-h-0 lg:h-full">
        <div className="px-4 py-3.5 border-b border-slate-700/[0.15] bg-[#ffffff] space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[17px] font-bold tracking-tight text-[#17243d]">
              Outreach Kits ({approvedPairs.length})
            </h2>
            <button
              type="button"
              onClick={() => onLogOutcomes?.()}
              className="text-xs font-medium text-[#17243d] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              Log Outcomes <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {canExportPacks && (
              <>
                <a
                  href={`/api/threads/${threadId}/export/md`}
                  className="btn-secondary px-2.5 py-1 text-[11px] font-medium inline-flex items-center gap-1"
                >
                  <FileText className="w-3 h-3 text-[#17243d]" /> Pack (.md)
                </a>
                <a
                  href={`/api/threads/${threadId}/export/csv`}
                  className="btn-secondary px-2.5 py-1 text-[11px] font-medium inline-flex items-center gap-1"
                >
                  <FileSpreadsheet className="w-3 h-3 text-[#0E7A52]" /> Tracker (.csv)
                </a>
                <a
                  href={`/api/threads/${threadId}/export/ics`}
                  className="btn-secondary px-2.5 py-1 text-[11px] font-medium inline-flex items-center gap-1"
                >
                  <CalendarClock className="w-3 h-3 text-[#5342BD]" /> Follow-ups (.ics)
                </a>
              </>
            )}
            {hasThread && (
              <a
                href={`/api/threads/${threadId}/export/disclosure`}
                className="btn-secondary px-2.5 py-1 text-[11px] font-medium text-[#5c6770] inline-flex items-center gap-1"
              >
                <Download className="w-3 h-3" /> Disclosure
              </a>
            )}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
          {approvedPairs.map((pair, idx) => {
            const active = pair.cand.id === cand.id;
            return (
              <SpotlightCard
                key={pair.cand.id}
                style={{ animationDelay: `${idx * 45}ms` }}
                className={`rise-in lift-card ${
                  active ? "!border-[#17243d]/40 !bg-[#f8f8f5] shadow-[inset_2px_0_0_#17243d]" : "hover:!border-slate-700/[0.34]"
                }`}
              >
                <button
                  type="button"
                  aria-current={active || undefined}
                  onClick={() => setSelectedId(pair.cand.id)}
                  className="w-full text-left p-3.5 cursor-pointer outline-none"
                >
                  <div className="text-[13px] font-semibold text-[#17243d] truncate" title={pair.cand.name}>
                    {pair.cand.name}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono text-[#5c6770]">
                    <span>{pair.dec.deal_format}</span>
                    <span className="text-[#0E7A52]">{pair.dec.offer_type}</span>
                  </div>
                </button>
              </SpotlightCard>
            );
          })}
        </div>
      </section>

      {/* RIGHT COLUMN (68%): Correspondence Sequence Canvas */}
      <section className="lg:col-span-8 bg-[#ffffff] flex flex-col min-h-0 lg:h-full lg:overflow-y-auto p-5 sm:p-6">
        <div key={cand.id} className="max-w-3xl space-y-5 dossier-in">
          <div className="flex items-start justify-between gap-3 flex-wrap pb-5 masthead-glow">
            <div className="min-w-0 space-y-1">
              <h2 className="font-display text-[26px] leading-[1.08] font-bold tracking-tight text-[#17243d]">
                {cand.name}
              </h2>
              <div className="text-xs font-mono text-[#5c6770] break-words">
                <span className="text-[#17243d]">{dec.offer_type}</span>: {dec.offer_value}
              </div>
            </div>

            <a
              href={cand.submission_url || cand.homepage_url}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary h-8.5 px-3 text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
            >
              Submission Page <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Tracked UTM Link */}
          <SpotlightCard className="p-3.5 flex items-center justify-between gap-3 flex-wrap">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#5c6770]">
                Tracked UTM Attribution Link
              </div>
              <div
                className="font-mono text-xs text-[#17243d] truncate mt-0.5"
                title={utmUrl || "Add your startup website URL in Startup setup to generate a UTM link"}
              >
                {utmUrl || "Add your startup website URL in Startup setup to generate a live UTM link"}
              </div>
            </div>
            <button
              type="button"
              disabled={!utmUrl}
              onClick={() => onCopy(`utm-${cand.id}`, utmUrl)}
              className="btn-secondary h-8 px-2.5 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-45"
            >
              {copiedId === `utm-${cand.id}` ? <Check className="w-3 h-3 text-[#0E7A52]" /> : <Copy className="w-3 h-3" />}
              {copiedId === `utm-${cand.id}` ? "Copied" : "Copy UTM"}
            </button>
          </SpotlightCard>

          {/* Spring-Animated Message Sequence Tabs */}
          <div role="tablist" aria-label="Outreach sequence" className="flex items-center gap-1 border-b border-slate-700/[0.19] pb-2">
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
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(id)}
                  className={`relative px-3.5 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    active ? "text-[#3F3F46] font-semibold" : "text-[#52525B] hover:text-[#3F3F46]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="kits-seq-pill"
                      transition={{ type: "spring", stiffness: 450, damping: 35 }}
                      className="absolute inset-0 rounded-full bg-[#C8E0F4]"
                      style={{ boxShadow: "var(--neu-control-pressed)" }}
                      aria-hidden="true"
                    />
                  )}
                  <Icon className="relative z-10 w-3.5 h-3.5" />
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            {activeTab === "day0" && (
              <motion.div
                key="day0"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className="space-y-4"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <span
                      className={`px-2 py-0.5 rounded-md border tnum ${
                        pitchWithinLimit
                          ? "bg-[#1FA36B]/12 border-[#1FA36B]/35 text-[#0B7A55]"
                          : "bg-[#D63A2A]/12 border-[#D63A2A]/35 text-[#C22E1E]"
                      }`}
                    >
                      {pitchWords}/{maxPitchWords} words
                    </span>
                    <span className="text-[#5c6770] truncate max-w-md" title={prop.cited_episode_title}>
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
                    className="btn-primary h-8.5 px-3.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === `pitch-${cand.id}` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedId === `pitch-${cand.id}` ? "Copied" : "Copy Email"}
                  </button>
                </div>

                <SpotlightCard className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-700/[0.15] font-mono text-[11px] uppercase tracking-wider text-[#5c6770]">
                    <span className="truncate">ReachBridge partner kit · {utmSlug}</span>
                    <span className="shrink-0 text-[#17243d]">Day 0</span>
                  </div>
                  <div className="text-xs pb-2.5 border-b border-slate-700/[0.15] text-[#17243d]">
                    <span className="text-[#5c6770]">Subject:</span>{" "}
                    <strong>{prop.pitch_subject}</strong>
                  </div>
                  <div className="text-[13.5px] text-[#101c30] whitespace-pre-wrap leading-relaxed">
                    {dec.edited_pitch}
                  </div>
                </SpotlightCard>
              </motion.div>
            )}

            {activeTab === "blurb" && (
              <motion.div
                key="blurb"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className="space-y-4"
              >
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
                    className="btn-primary h-8.5 px-3.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === `blurb-${cand.id}` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedId === `blurb-${cand.id}` ? "Copied" : "Copy Blurb"}
                  </button>
                </div>
                <SpotlightCard className="p-4 text-[13.5px] text-[#101c30] leading-relaxed">
                  {prop.newsletter_blurb}
                </SpotlightCard>
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5c6770]">
                    Episode Talking Points
                  </div>
                  <ul className="list-disc pl-5 text-[13px] text-[#101c30] space-y-1.5 leading-relaxed">
                    {prop.talking_points.map((tp, i) => (
                      <li key={i}>{tp}</li>
                    ))}
                  </ul>
                </div>
              </motion.div>
            )}

            {activeTab === "followups" && (
              <motion.div
                key="followups"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className="space-y-3"
              >
                {[
                  { key: `day5-${cand.id}`, title: "Day 5 Follow-Up", body: prop.day5_followup },
                  { key: `day12-${cand.id}`, title: "Day 12 Follow-Up", body: prop.day12_followup },
                ].map((item) => (
                  <SpotlightCard key={item.key} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#17243d]">{item.title}</span>
                      <button
                        type="button"
                        onClick={() => onCopy(item.key, item.body)}
                        className="btn-secondary h-7 px-2.5 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === item.key ? <Check className="w-3 h-3 text-[#0E7A52]" /> : <Copy className="w-3 h-3" />}
                        {copiedId === item.key ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <p className="text-[13px] text-[#101c30] whitespace-pre-wrap leading-relaxed">
                      {item.body}
                    </p>
                  </SpotlightCard>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>
    </div>
  );
};
