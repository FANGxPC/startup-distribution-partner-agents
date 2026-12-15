import React, { useMemo } from "react";
import { ArrowRight, ExternalLink, Play } from "lucide-react";
import type { DealProposal, PartnerCandidate, StartupProfile, WorkspaceId } from "../types";
import { comparePartnerPriority } from "../utils/networkHelpers";

export interface OverviewWorkspaceProps {
  profile: StartupProfile;
  activeCandidates: PartnerCandidate[];
  proposals: Record<string, DealProposal>;
  inactiveCutoffDays: number;
  status: string;
  isFirstRun: boolean;
  hasModelProvider: boolean;
  proposalsCount: number;
  onLaunchScan: () => void;
  onNavigate: (w: WorkspaceId) => void;
  onOpenGuardrails: () => void;
  onOpenProviderSetup: () => void;
}

function isActive(candidate: PartnerCandidate, cutoffDays: number) {
  const withinCutoff =
    candidate.signal_breakdown?.active_within_cutoff ??
    (candidate.days_inactive != null && candidate.days_inactive <= cutoffDays);
  return (
    withinCutoff &&
    !candidate.status.startsWith("killed") &&
    candidate.status !== "rejected_human"
  );
}

function verifiedMentions(candidate: PartnerCandidate): string[] {
  const fromSignals = candidate.signal_breakdown?.verified_competitor_overlap ?? [];
  const fromEvidence = (candidate.evidence_items ?? [])
    .filter(
      (item) =>
        item.quote_verified &&
        Boolean(item.competitor_mentioned) &&
        Boolean(item.source_url) &&
        item.http_status >= 200 &&
        item.http_status < 400
    )
    .map((item) => String(item.competitor_mentioned));
  return [...new Set([...fromSignals, ...fromEvidence].filter(Boolean))];
}

function verifiedEvidence(candidate: PartnerCandidate, mentions: string[] = verifiedMentions(candidate)) {
  const mentionSet = new Set(mentions.map((name) => name.toLowerCase()));
  return (candidate.evidence_items ?? []).find(
    (item) =>
      item.quote_verified &&
      item.verified_quote.trim() &&
      item.source_url &&
      item.http_status >= 200 &&
      item.http_status < 400 &&
      (!mentionSet.size || (item.competitor_mentioned && mentionSet.has(item.competitor_mentioned.toLowerCase())))
  );
}

function displayDate(value: string) {
  if (!value) return "Date not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

export const OverviewWorkspace: React.FC<OverviewWorkspaceProps> = ({
  profile,
  activeCandidates,
  proposals,
  inactiveCutoffDays,
  status,
  isFirstRun,
  hasModelProvider,
  proposalsCount,
  onLaunchScan,
  onNavigate,
  onOpenGuardrails,
  onOpenProviderSetup,
}) => {
  const running = status === "running";
  const opportunities = useMemo(
    () =>
      activeCandidates
        .filter((candidate) => isActive(candidate, inactiveCutoffDays))
        .sort((a, b) => {
          const aMentions = verifiedMentions(a).length;
          const bMentions = verifiedMentions(b).length;
          const aEvidence = verifiedEvidence(a) ? 1 : 0;
          const bEvidence = verifiedEvidence(b) ? 1 : 0;
          return bMentions - aMentions || bEvidence - aEvidence || comparePartnerPriority(a, b);
        })
        .slice(0, 3),
    [activeCandidates, inactiveCutoffDays]
  );
  const activeCount = activeCandidates.filter((candidate) =>
    isActive(candidate, inactiveCutoffDays)
  ).length;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 xl:px-10 py-6 sm:py-8 space-y-6">
        {isFirstRun && (
          <aside
            aria-label="Get started"
            className="status-callout rise-in flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
          >
            <div className="max-w-2xl text-[13px] leading-relaxed">
              <strong className="status-callout__title font-semibold">Start with your real company details.</strong>
              <p className="mt-1">
                ReachBridge looks for active podcasts and newsletters that mention your competitors, then helps you assess a partnership. It prepares drafts for your review; it never sends them.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onOpenGuardrails}
                className="btn-secondary h-9 px-4 text-xs font-semibold cursor-pointer"
              >
                Set up your startup
              </button>
              {!hasModelProvider && (
                <button
                  type="button"
                  onClick={onOpenProviderSetup}
                  className="btn-primary h-9 px-4 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  Connect a model <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </aside>
        )}

        <header className="rise-in flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#68727D]">
              {profile.name ? `Partner search for ${profile.name}` : "Partner search"}
            </p>
            <h2 className="font-display text-[28px] sm:text-[34px] leading-[1.08] font-semibold tracking-[-0.035em] text-[#17243d] mt-1.5">
              Find media partners already talking about your competitors.
            </h2>
            <p className="text-[14px] leading-relaxed text-[#5c6770] mt-2 max-w-2xl">
              See the public source behind each match, decide whether the audience fits, and review a margin-safe offer before anything leaves your workspace.
            </p>
          </div>
          <button
            type="button"
            onClick={onLaunchScan}
            disabled={running}
            className="btn-primary h-11 px-5 text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer shrink-0 disabled:opacity-60"
          >
            {running ? (
              <span className="w-2 h-2 rounded-full bg-[#5342BD] animate-pulse" aria-hidden="true" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current text-[#5342BD]" aria-hidden="true" />
            )}
            {running ? "Searching public sources…" : isFirstRun ? "Start partner search" : "Find partners"}
          </button>
        </header>

        {status === "awaiting_human" && proposalsCount > 0 && (
          <div className="status-callout status-callout--caution rise-in flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
            <p className="text-[13px] max-w-xl">
              <strong className="status-callout__title font-semibold">Your decision is needed.</strong>{" "}
              {proposalsCount} offer{proposalsCount === 1 ? " is" : "s are"} ready for your review. Approval prepares an outreach draft; it does not send it.
            </p>
            <button
              type="button"
              onClick={() => onNavigate("checkpoint")}
              className="btn-primary h-9 px-4 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              Review offers <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
        {status === "completed" && (
          <div className="status-callout status-callout--verified rise-in flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
            <p className="text-[13px] max-w-xl">
              {proposalsCount > 0 ? (
                <>
                  <strong className="status-callout__title font-semibold">Your review is complete.</strong> Your outreach drafts are ready to inspect.
                </>
              ) : (
                <>
                  <strong className="status-callout__title font-semibold">Channel discovery complete.</strong>{" "}
                  No AI offers were drafted (0 model APIs connected or quota reached). Review verified channels below, or connect a model key.
                </>
              )}
            </p>
            <button
              type="button"
              onClick={() => onNavigate(proposalsCount > 0 ? "kits" : "discovery")}
              className="btn-secondary h-9 px-4 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              {proposalsCount > 0 ? "Open drafts" : "View channels"} <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
        {status === "failed" && (
          <div className="status-callout status-callout--blocked rise-in flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-[13px]">
            <p><strong className="status-callout__title font-semibold">The partner search stopped.</strong> Check your model connection, then try again.</p>
            <button type="button" onClick={onOpenProviderSetup} className="btn-secondary h-9 px-4 text-xs font-semibold cursor-pointer">
              Model setup
            </button>
          </div>
        )}

        <section aria-labelledby="opportunities-heading" className="vault-panel rise-in p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[rgba(23,36,61,0.08)]">
            <div>
              <h2 id="opportunities-heading" className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[#17243d]">
                Partner opportunities
              </h2>
              <p className="text-[12px] leading-relaxed text-[#5c6770] mt-1">
                {activeCount > 0
                  ? `${activeCount} active public channel${activeCount === 1 ? "" : "s"} found. Showing the strongest source-backed matches first.`
                  : "Run a search to find active podcasts and newsletters that may fit your startup."}
              </p>
            </div>
            {activeCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate("discovery")}
                className="link-draw inline-flex items-center gap-1 text-[12px] font-semibold text-[#17243d] cursor-pointer"
              >
                See all channels <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {opportunities.length > 0 ? (
            <ol className="divide-y divide-[rgba(23,36,61,0.08)]">
              {opportunities.map((candidate, index) => {
                const mentions = verifiedMentions(candidate);
                const evidence = verifiedEvidence(candidate, mentions);
                const proposal = proposals[candidate.id];
                const partnerUrl = candidate.submission_url || candidate.homepage_url;
                const reach = candidate.estimated_reach ?? candidate.signal_breakdown?.estimated_reach ?? null;
                return (
                  <li key={candidate.id} className="py-4 first:pt-5 last:pb-0">
                    <article className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto] gap-3 lg:gap-6 items-start">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-[15px] font-semibold text-[#17243d]">{candidate.name}</span>
                          <span className="rounded-full border border-[#D8DEDA] bg-[#F5F6F3] px-2 py-0.5 text-[10px] font-medium text-[#596371]">
                            {candidate.channel_type === "podcast" ? "Podcast" : "Newsletter"}
                          </span>
                          {mentions.length > 0 ? (
                            <span className="rounded-full border border-[#C7D8D1] bg-[#EEF4F0] px-2 py-0.5 text-[10px] font-medium text-[#355B50]">
                              Verified competitor mention
                            </span>
                          ) : (
                            <span className="rounded-full border border-[#DED9CC] bg-[#F7F4EC] px-2 py-0.5 text-[10px] font-medium text-[#716343]">
                              Check audience fit
                            </span>
                          )}
                        </div>

                        <p className="mt-2 text-[12px] leading-relaxed text-[#5c6770]">
                          {mentions.length > 0
                            ? `Verified mention${mentions.length === 1 ? "" : "s"} of ${mentions.join(", ")}.`
                            : "This channel is active, but no competitor mention is verified in the available evidence."}
                        </p>
                        <p className="mt-1.5 text-[10.5px] text-[#68727D]">
                          Latest activity: {candidate.days_inactive == null ? "unknown" : candidate.days_inactive === 0 ? "today" : `${candidate.days_inactive} days ago`}
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          Audience reach: {reach != null && reach > 0 ? reach.toLocaleString() : "unknown"}
                        </p>

                        {evidence ? (
                          <blockquote className="mt-3 border-l-2 border-[#B6C8BF] pl-3 text-[12px] leading-relaxed text-[#353736]">
                            “{evidence.verified_quote.length > 240 ? `${evidence.verified_quote.slice(0, 237).trimEnd()}…` : evidence.verified_quote}”
                            <a
                              href={evidence.source_url}
                              target="_blank"
                              rel="noreferrer"
                              className="link-draw ml-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#17243d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6251c9] focus-visible:ring-offset-2 rounded-sm"
                            >
                              View source <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </a>
                          </blockquote>
                        ) : (
                          <p className="mt-3 text-[11px] leading-relaxed text-[#68727D]">
                            No verified quote is available yet. Review the channel evidence before deciding.
                          </p>
                        )}

                        {evidence?.published_at && (
                          <p className="mt-2 text-[10.5px] text-[#68727D]">
                            Source date: <time dateTime={evidence.published_at}>{displayDate(evidence.published_at)}</time>
                          </p>
                        )}

                        {proposal && (
                          <div className="mt-3 vault-inset p-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#596371]">Draft offer</p>
                              <p className="text-[10.5px] text-[#68727D]">Founder review required</p>
                            </div>
                            <p className="mt-1.5 text-[12px] leading-relaxed text-[#353736]">{proposal.offer_summary}</p>
                            <p className="mt-2 text-[10.5px] font-medium text-[#596371]">
                              €{Number(proposal.proposed_cpa_eur || 0).toFixed(2)} per signup · {Number(proposal.proposed_rev_share_pct || 0).toFixed(1)}% revenue share
                            </p>
                            <button
                              type="button"
                              onClick={() => onNavigate("checkpoint")}
                              className="link-draw mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#17243d] cursor-pointer"
                            >
                              Review offer <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap lg:flex-col items-start lg:items-end gap-2">
                        {partnerUrl && (
                          <a
                            href={partnerUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="btn-secondary h-8 px-3 text-[11px] font-semibold inline-flex items-center gap-1.5"
                          >
                            {candidate.submission_url ? "Submission details" : "Partner website"}
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                        {index === 0 && mentions.length > 0 && (
                          <span className="text-[10.5px] text-[#68727D] lg:text-right">Strongest verified match</span>
                        )}
                      </div>
                    </article>
                  </li>
                );
              })}
            </ol>
          ) : (
            <div className="py-8 text-center">
              <p className="font-display text-[15px] font-semibold text-[#17243d]">No partner channels to review yet.</p>
              <p className="mt-1.5 text-[12px] text-[#5c6770]">
                Add your startup details and competitors, then search public sources. Reach and audience size stay unknown unless a source reports them.
              </p>
              <button
                type="button"
                onClick={isFirstRun ? onOpenGuardrails : onLaunchScan}
                className="btn-primary mt-4 h-9 px-4 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isFirstRun ? "Set up your startup" : "Find partners"}
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
