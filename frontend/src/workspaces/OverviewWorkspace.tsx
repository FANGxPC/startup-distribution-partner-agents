import React, { useMemo } from "react";
import {
  ArrowRight,
  Calculator,
  Check,
  ExternalLink,
  FileText,
  Mail,
  Pause,
  Play,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { classifyTier } from "../utils/networkHelpers";
import { AnimatedNumber } from "../components/motion/AnimatedNumber";
import type { PartnerCandidate, StartupProfile, WorkspaceId } from "../types";

export interface OverviewWorkspaceProps {
  profile: StartupProfile;
  competitors: string[];
  activeCandidates: PartnerCandidate[];
  status: string;
  proposalsCount: number;
  approvedCount: number;
  maxSafeCpa: number;
  agentDurationSecs: number | null;
  manualBaselineMins: number | null;
  onLaunchScan: () => void;
  onNavigate: (w: WorkspaceId) => void;
}

type StepState = "complete" | "active" | "paused" | "failed" | "upcoming";

const STEPS: Array<{ label: string; detail: string; Icon: React.ElementType }> = [
  { label: "Scout", detail: "Find channels", Icon: Search },
  { label: "Verify", detail: "Activity checks", Icon: ShieldCheck },
  { label: "Analyse", detail: "Content fit", Icon: FileText },
  { label: "Evaluate", detail: "Margin checks", Icon: Calculator },
  { label: "Critique", detail: "Red-team", Icon: ShieldAlert },
  { label: "Founder Decision", detail: "Your verdict", Icon: UserCheck },
  { label: "Partner Kit", detail: "Outreach drafts", Icon: Mail },
];

function stepStates(status: string): StepState[] {
  if (status === "completed") return STEPS.map(() => "complete");
  if (status === "awaiting_human")
    return STEPS.map((_, i) => (i < 5 ? "complete" : i === 5 ? "paused" : "upcoming"));
  if (status === "running")
    return STEPS.map((_, i) => (i === 0 ? "active" : "upcoming"));
  if (status === "failed")
    return STEPS.map((_, i) => (i === 0 ? "failed" : "upcoming"));
  return STEPS.map(() => "upcoming");
}

const STATE_WORD: Record<StepState, string> = {
  complete: "Complete",
  active: "Running",
  paused: "Paused — your move",
  failed: "Failed",
  upcoming: "Up next",
};

export const OverviewWorkspace: React.FC<OverviewWorkspaceProps> = ({
  profile,
  competitors,
  activeCandidates,
  status,
  proposalsCount,
  approvedCount,
  maxSafeCpa,
  agentDurationSecs,
  manualBaselineMins,
  onLaunchScan,
  onNavigate,
}) => {
  const counts = useMemo(() => {
    let green = 0;
    let amber = 0;
    let red = 0;
    for (const c of activeCandidates) {
      const tier = classifyTier(c);
      if (tier === "green") green++;
      else if (tier === "amber") amber++;
      else red++;
    }
    return { total: activeCandidates.length, green, amber, red };
  }, [activeCandidates]);

  const states = stepStates(status);
  const running = status === "running";
  const gpPerSignup = (profile.ltv_eur || 0) * ((profile.gross_margin_pct || 0) / 100);

  const timeSaved = useMemo(() => {
    if (!agentDurationSecs || agentDurationSecs <= 0 || !manualBaselineMins) return null;
    const savedSecs = Math.round(manualBaselineMins * 60 - agentDurationSecs);
    if (savedSecs <= 0) return null;
    const h = Math.floor(savedSecs / 3600);
    const m = Math.round((savedSecs % 3600) / 60);
    return h > 0 ? `~${h}h ${m}m saved` : `~${m}m saved`;
  }, [agentDurationSecs, manualBaselineMins]);

  const metrics: Array<{ label: string; value: number; sub: string; accent?: string }> = [
    { label: "Channels discovered", value: counts.total, sub: "last scan" },
    { label: "Verified overlaps", value: counts.green, sub: "competitor cited", accent: counts.green > 0 ? "text-[#0f766e]" : undefined },
    { label: "Adjacent opportunities", value: counts.amber, sub: "your judgment call" },
    { label: "Awaiting your review", value: proposalsCount, sub: "proposals at the gate", accent: proposalsCount > 0 ? "text-[#8A551C]" : undefined },
    { label: "Partners approved", value: approvedCount, sub: "kits drafted", accent: approvedCount > 0 ? "text-[#0f766e]" : undefined },
  ];

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-6 sm:py-8 space-y-6">
        {/* Mission header */}
        <div className="rise-in flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 max-w-xl">
            <h2 className="font-display text-[24px] leading-tight font-bold tracking-tight text-[#17243d]">
              {profile.name || "Your startup"} — distribution mission
            </h2>
            <p className="text-[13px] leading-relaxed text-[#5c6770] mt-1.5">
              Find where your competitors already won attention, verify it with evidence,
              and approve outreach you can defend — within a{" "}
              <span className="font-semibold text-[#17243d]">{profile.weekly_hours}h/week</span>{" "}
              budget.
            </p>
          </div>
          <button
            type="button"
            onClick={onLaunchScan}
            disabled={running}
            className="btn-secondary h-10 px-5 text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 shrink-0"
          >
            {running ? (
              <span className="w-2 h-2 rounded-full bg-white animate-pulse" aria-hidden="true" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            )}
            {running ? "Discovery running…" : "Run Weekly Discovery"}
          </button>
        </div>

        {/* Status banner — only when the workflow needs the founder */}
        {status === "awaiting_human" && proposalsCount > 0 && (
          <div className="rise-in flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#9A621F]/35 bg-[#9A621F]/10 px-4 py-3.5" style={{ animationDelay: "100ms" }}>
            <p className="text-[13px] text-[#8A551C] max-w-xl">
              <strong className="font-semibold">Paused at the Founder Decision Gate.</strong>{" "}
              {proposalsCount} proposal{proposalsCount === 1 ? "" : "s"} need{proposalsCount === 1 ? "s" : ""} your verdict — nothing is sent until you commit.
            </p>
            <button
              type="button"
              onClick={() => onNavigate("checkpoint")}
              className="btn-primary h-9 px-4 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              Open Decision Desk <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
        {status === "completed" && (
          <div className="rise-in flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1FA36B]/35 bg-[#1FA36B]/10 px-4 py-3.5" style={{ animationDelay: "100ms" }}>
            <p className="text-[13px] text-[#0B7A55] max-w-xl">
              <strong className="font-semibold">Workflow complete.</strong> Approved partner kits are drafted and ready to review.
            </p>
            <button
              type="button"
              onClick={() => onNavigate("kits")}
              className="btn-secondary h-9 px-4 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              View Partner Kits <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
        {status === "failed" && (
          <div className="rise-in rounded-xl border border-[#D63A2A]/35 bg-[#D63A2A]/10 px-4 py-3.5 text-[13px] text-[#C22E1E]" style={{ animationDelay: "100ms" }}>
            <strong className="font-semibold">The last scan failed.</strong> Check your providers in AI Usage &amp; Disclosure, then run discovery again.
          </div>
        )}

        {/* Metrics strip — real state only */}
        <section aria-label="Mission metrics" className="vault-panel rise-in grid grid-cols-2 lg:grid-cols-5 overflow-hidden" style={{ animationDelay: "200ms" }}>
          {metrics.map((m, i) => (
            <div
              key={m.label}
              className={`px-5 py-4 ${i > 0 ? "border-l border-[rgba(23,36,61,0.08)]" : ""} ${i >= 2 ? "border-t lg:border-t-0 border-[rgba(23,36,61,0.08)]" : ""} ${i === 4 ? "col-span-2 lg:col-span-1" : ""}`}
            >
              <div className="text-[11px] font-medium text-[#5c6770]">{m.label}</div>
              <div className={`font-display text-[26px] leading-none font-bold tracking-tight mt-1.5 ${m.accent ?? "text-[#17243d]"}`}>
                <AnimatedNumber value={m.value} />
              </div>
              <div className="text-[11px] text-[#5c6770] mt-1">{m.sub}</div>
            </div>
          ))}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
          {/* Mission identity */}
          <section aria-label="Mission profile" className="vault-panel rise-in lg:col-span-2 p-5 sm:p-6" style={{ animationDelay: "300ms" }}>
            <h3 className="font-display text-[15px] font-bold tracking-tight text-[#17243d]">Mission profile</h3>
            <div className="mt-3 space-y-4 text-[13px]">
              <div>
                <div className="text-[11px] font-medium text-[#5c6770]">Startup</div>
                <p className="font-semibold text-[#17243d] mt-0.5">
                  {profile.name || "—"}
                  {profile.url && (
                    <a
                      href={profile.url}
                      target="_blank"
                      rel="noreferrer"
                      className="link-draw ml-2 inline-flex items-center gap-1 font-mono text-[11px] font-normal text-[#0f766e]"
                    >
                      {profile.url.replace(/^https?:\/\//, "")} <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}
                </p>
                {profile.one_liner && <p className="text-[#5c6770] leading-relaxed mt-1">{profile.one_liner}</p>}
              </div>
              {profile.target_icp && (
                <div>
                  <div className="text-[11px] font-medium text-[#5c6770]">Target audience</div>
                  <p className="text-[#353736] leading-relaxed mt-0.5">{profile.target_icp}</p>
                </div>
              )}
              <div>
                <div className="text-[11px] font-medium text-[#5c6770]">Competitors we scout against</div>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {competitors.length > 0 ? (
                    competitors.map((c) => (
                      <span key={c} className="px-2 py-0.5 rounded-md bg-[#e9e6dd] border border-[rgba(23,36,61,0.10)] text-[11.5px] font-medium text-[#353736]">
                        {c}
                      </span>
                    ))
                  ) : (
                    <span className="text-[#5c6770]">None set — add competitors in Target &amp; Limits.</span>
                  )}
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 pt-1 border-t border-[rgba(23,36,61,0.08)]">
                <div>
                  <dt className="text-[11px] font-medium text-[#5c6770]">Weekly budget</dt>
                  <dd className="font-mono font-semibold text-[#17243d] mt-0.5 tnum">{profile.weekly_hours}h</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-[#5c6770]">GP / signup</dt>
                  <dd className="font-mono font-semibold text-[#17243d] mt-0.5 tnum">€{gpPerSignup.toFixed(2)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-[#5c6770]">Max safe CPA</dt>
                  <dd className="font-mono font-semibold text-[#0f766e] mt-0.5 tnum">€{maxSafeCpa.toFixed(2)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-[#5c6770]">Time saved (last scan)</dt>
                  <dd className="font-mono font-semibold text-[#17243d] mt-0.5 tnum">{timeSaved ?? "—"}</dd>
                </div>
              </dl>
              {timeSaved && manualBaselineMins && (
                <p className="text-[11px] text-[#5c6770]">Versus the {manualBaselineMins}m manual baseline configured for this desk.</p>
              )}
            </div>
          </section>

          {/* Agent workflow timeline */}
          <section aria-label="Agent workflow" className="vault-panel rise-in lg:col-span-3 p-5 sm:p-6" style={{ animationDelay: "300ms" }}>
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-display text-[15px] font-bold tracking-tight text-[#17243d]">Agent workflow</h3>
              <span className="text-[11px] text-[#5c6770]">What the desk is doing, step by step</span>
            </div>
            <ol className="mt-6 grid grid-cols-1 sm:grid-cols-7 gap-5 sm:gap-0" aria-label="Pipeline progress">
              {STEPS.map((step, i) => {
                const state = states[i];
                const Icon = step.Icon;
                return (
                  <li key={step.label} className="relative flex sm:flex-col items-center sm:text-center gap-3 sm:gap-0 min-w-0">
                    {i < STEPS.length - 1 && (
                      <span
                        aria-hidden="true"
                        className={`hidden sm:block absolute top-5 left-[calc(50%+22px)] w-[calc(100%-44px)] h-px ${states[i + 1] === "paused" || states[i + 1] === "active" ? "timeline-flow" : state === "complete" ? "bg-[#0f766e]/50" : "bg-[rgba(23,36,61,0.15)]"}`}
                      />
                    )}
                    <span
                      aria-hidden="true"
                      className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border ${
                        state === "complete"
                          ? "bg-[#0f766e] border-[#0f766e] text-white"
                          : state === "active"
                          ? "bg-white border-[#0f766e] text-[#0f766e] shadow-[0_0_0_4px_rgba(15,118,110,0.15)]"
                          : state === "paused"
                          ? "bg-[#9A621F] border-[#9A621F] text-white"
                          : state === "failed"
                          ? "bg-[#D63A2A] border-[#D63A2A] text-white"
                          : "bg-white border-[rgba(23,36,61,0.20)] text-[#5c6770]"
                      }`}
                    >
                      {state === "complete" ? (
                        <Check className="w-4 h-4" strokeWidth={3} />
                      ) : state === "paused" ? (
                        <Pause className="w-4 h-4 fill-current" />
                      ) : (
                        <Icon className={`w-4 h-4 ${state === "active" ? "animate-pulse" : ""}`} />
                      )}
                    </span>
                    <div className="sm:mt-2.5 min-w-0 sm:px-1">
                      <div className={`text-[12px] font-semibold leading-tight ${state === "upcoming" ? "text-[#5c6770]" : "text-[#17243d]"}`}>
                        {step.label}
                      </div>
                      <div className="text-[10.5px] leading-normal text-[#5c6770] mt-0.5 hidden xl:block">{step.detail}</div>
                      <div
                        className={`text-[10px] font-mono mt-0.5 ${
                          state === "complete"
                            ? "text-[#0f766e]"
                            : state === "paused"
                            ? "text-[#8A551C] font-semibold"
                            : state === "failed"
                            ? "text-[#C22E1E] font-semibold"
                            : state === "active"
                            ? "text-[#0f766e] font-semibold"
                            : "text-[#5c6770]"
                        }`}
                      >
                        {STATE_WORD[state]}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
            <div className="mt-6 pt-4 border-t border-[rgba(23,36,61,0.08)] flex flex-wrap gap-x-5 gap-y-2 text-[12px]">
              <button type="button" onClick={() => onNavigate("discovery")} className="link-draw font-semibold text-[#17243d] inline-flex items-center gap-1 cursor-pointer">
                Review discovered channels <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => onNavigate("checkpoint")} className="link-draw font-semibold text-[#17243d] inline-flex items-center gap-1 cursor-pointer">
                Open Decision Desk <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => onNavigate("breakeven")} className="link-draw font-semibold text-[#17243d] inline-flex items-center gap-1 cursor-pointer">
                Check unit economics <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
