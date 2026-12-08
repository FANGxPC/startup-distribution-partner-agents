import React from "react";
import {
  CheckCircle2,
  ChevronRight,
  Flame,
  Microscope,
  PackageCheck,
  PenTool,
  Radar,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from "lucide-react";

export interface DagProps {
  stage: string;
  activeStage?: string;
  status: string;
  revisionCount: number;
  onSelectNode?: (nodeId: string) => void;
  onInspectNode?: (nodeId: string, label: string) => void;
  compact?: boolean;
  candidatesCount?: number;
  flaggedCount?: number;
}

interface PipelineNodeMeta {
  id: "scout" | "filter" | "analyst" | "strategist" | "critic" | "checkpoint" | "finalize";
  step: string;
  title: string;
  sub: string;
  Icon: React.ElementType;
}

const NODE_META: PipelineNodeMeta[] = [
  { id: "scout", step: "01", title: "Scout", sub: "iTunes · RSS · Blogs", Icon: Radar },
  { id: "filter", step: "02", title: "Firewall", sub: "0-Tok Recency Gate", Icon: ShieldCheck },
  { id: "analyst", step: "03", title: "Analyst", sub: "Verbatim Claim Check", Icon: Microscope },
  { id: "strategist", step: "04", title: "Strategist", sub: "Offers & Kits", Icon: PenTool },
  { id: "critic", step: "05", title: "Critic", sub: "Anti-Slop & Margin", Icon: Flame },
  { id: "checkpoint", step: "06", title: "Human Gate", sub: "Briefs & Sign-off", Icon: UserCheck },
  { id: "finalize", step: "07", title: "Finalize", sub: "Commit & Export", Icon: PackageCheck },
];

const ORDER = NODE_META.map((n) => n.id);

export const LangGraphFlow: React.FC<DagProps> = ({
  stage,
  activeStage,
  status,
  revisionCount,
  onSelectNode,
  onInspectNode,
  compact = false,
  candidatesCount,
  flaggedCount,
}) => {
  const rawStage = activeStage ?? stage;
  const normStage = rawStage === "human_checkpoint" ? "checkpoint" : rawStage;
  const curIdx = ORDER.indexOf(normStage as PipelineNodeMeta["id"]);

  const getNodeState = (m: PipelineNodeMeta, idx: number): "idle" | "running" | "done" | "paused" | "failed" => {
    if (status === "completed") return "done";
    if (status === "awaiting_human") {
      if (idx < 5) return "done";
      if (m.id === "checkpoint") return "paused";
      return "idle";
    }
    if (status === "running") {
      if (normStage === m.id) return "running";
      if (curIdx > idx) return "done";
      return "idle";
    }
    if (status === "failed" && normStage === m.id) return "failed";
    return "idle";
  };

  const handleNodeClick = (m: PipelineNodeMeta) => {
    if (onInspectNode) {
      onInspectNode(m.id, `${m.step} ${m.title}`);
    } else if (onSelectNode) {
      onSelectNode(m.id);
    }
  };

  const loopTriggered = revisionCount > 0 || (status === "running" && (normStage === "critic" || normStage === "strategist"));

  if (compact) {
    return (
      <div className="flex items-center gap-1 overflow-x-auto py-0.5">
        {NODE_META.map((m, idx) => {
          const state = getNodeState(m, idx);
          const { Icon } = m;
          const pillStyle =
            state === "done"
              ? "bg-[#EEF8F2] border-[#B8DFC9] text-[#0D4A31]"
              : state === "running"
              ? "bg-[#FDF2EE] border-[#D9482B] text-[#8F240F] ring-2 ring-[#D9482B]/15"
              : state === "paused"
              ? "bg-[#FCF6E8] border-[#C47D18] text-[#78490A] ring-2 ring-[#C47D18]/20"
              : state === "failed"
              ? "bg-[#FDF1F3] border-[#B91C3C] text-[#881337]"
              : "bg-white border-[#DED5C5] text-[#455956] hover:border-[#B9AE9A]";

          return (
            <React.Fragment key={m.id}>
              <button
                type="button"
                onClick={() => handleNodeClick(m)}
                title={`Inspect ${m.step} ${m.title} (${m.sub})`}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-semibold transition-all cursor-pointer shrink-0 ${pillStyle}`}
              >
                <span className="font-mono text-[9.5px] opacity-75">{m.step}</span>
                <Icon className={`w-3 h-3 ${state === "running" ? "animate-pulse" : ""}`} />
                <span>{m.title}</span>
                {state === "done" && <CheckCircle2 className="w-3 h-3 text-[#157A52]" />}
                {state === "paused" && <span className="w-1.5 h-1.5 rounded-full bg-[#C47D18] animate-ping" />}
              </button>

              {idx === 3 ? (
                <span
                  title={`Strategist ↔ Critic cyclic feedback loop (${revisionCount} revision${revisionCount === 1 ? "" : "s"})`}
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-mono text-[9.5px] font-bold shrink-0 border ${
                    loopTriggered
                      ? "bg-[#FCF6E8] border-[#EAD29C] text-[#78490A]"
                      : "bg-[#F8F5EE] border-[#E5DDD0] text-[#6B7C78]"
                  }`}
                >
                  ↺{revisionCount}
                </span>
              ) : (
                idx < NODE_META.length - 1 && (
                  <ChevronRight className="w-3 h-3 text-[#BFB5A4] shrink-0" />
                )
              )}
            </React.Fragment>
          );
        })}
      </div>
    );
  }

  return (
    <div className="w-full rounded-xl border border-[#E5DDD0] bg-[#F8F5EE] px-2.5 py-2 overflow-x-auto">
      <div className="min-w-[820px] grid grid-cols-7 gap-2 items-stretch relative">
        {NODE_META.map((m, idx) => {
          const state = getNodeState(m, idx);
          const { Icon } = m;

          const cardClass: Record<typeof state, string> = {
            idle: "bg-white border-[#DED5C5] text-[#112220] hover:border-[#B9AE9A]",
            running: "bg-[#FDF2EE] border-[#D9482B] text-[#8F240F] ring-2 ring-[#D9482B]/18 shadow-sm",
            done: "bg-[#EEF8F2] border-[#157A52]/65 text-[#0D4A31]",
            paused: "bg-[#FCF6E8] border-[#C47D18] text-[#78490A] ring-2 ring-[#C47D18]/20 shadow-sm",
            failed: "bg-[#FDF1F3] border-[#B91C3C] text-[#881337]",
          };

          const badgeClass: Record<typeof state, string> = {
            idle: "bg-[#F2EDE3] text-[#455956]",
            running: "bg-[#D9482B] text-white",
            done: "bg-[#157A52] text-white",
            paused: "bg-[#C47D18] text-white",
            failed: "bg-[#B91C3C] text-white",
          };

          const iconColor: Record<typeof state, string> = {
            idle: "text-[#6B7C78]",
            running: "text-[#D9482B] animate-pulse",
            done: "text-[#157A52]",
            paused: "text-[#C47D18]",
            failed: "text-[#B91C3C]",
          };

          let contextTag: string | null = null;
          if (m.id === "scout" && typeof candidatesCount === "number" && candidatesCount > 0) {
            contextTag = `${candidatesCount} found`;
          } else if (m.id === "critic" && typeof flaggedCount === "number" && flaggedCount > 0) {
            contextTag = `${flaggedCount} flagged`;
          }

          return (
            <div key={m.id} className="relative flex items-center">
              <button
                type="button"
                onClick={() => handleNodeClick(m)}
                className={`w-full text-left px-2.5 py-2 rounded-lg border transition-all duration-150 hover:-translate-y-0.5 cursor-pointer ${cardClass[state]}`}
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${iconColor[state]}`} />
                    <span className="text-[11.5px] font-bold tracking-tight truncate">{m.title}</span>
                  </div>
                  <span className={`font-mono text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 ${badgeClass[state]}`}>
                    {m.step}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1 mt-1">
                  <span className="text-[10px] opacity-80 truncate">{m.sub}</span>
                  {contextTag && (
                    <span className="font-mono text-[9px] font-bold px-1 rounded bg-white/80 border border-current/20 shrink-0">
                      {contextTag}
                    </span>
                  )}
                </div>
              </button>

              {/* Edge connector or Cyclic Revision Badge between Strategist (3) and Critic (4) */}
              {idx < NODE_META.length - 1 && (
                <div className="absolute -right-2.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none flex items-center justify-center">
                  {idx === 3 ? (
                    <span
                      title={`Cyclic revision loop: ${revisionCount} pass(es)`}
                      className={`inline-flex items-center gap-0.5 px-1 py-0.5 rounded-full border font-mono text-[9px] font-extrabold shadow-2xs ${
                        loopTriggered
                          ? "bg-[#FCF6E8] border-[#C47D18] text-[#78490A]"
                          : "bg-white border-[#D7CEBF] text-[#5B6C68]"
                      }`}
                    >
                      <RefreshCw className={`w-2.5 h-2.5 ${status === "running" && normStage === "critic" ? "animate-spin" : ""}`} />
                      {revisionCount}
                    </span>
                  ) : (
                    <svg width="10" height="10" viewBox="0 0 10 10" className="text-[#A69C8B]">
                      <path
                        d="M2 2 L7 5 L2 8"
                        fill="none"
                        stroke={state === "done" ? "#157A52" : state === "running" ? "#D9482B" : "#A69C8B"}
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
