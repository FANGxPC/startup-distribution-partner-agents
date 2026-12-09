import React from "react";

export interface DagProps {
  stage: string;
  activeStage?: string;
  status: string;
  revisionCount: number;
  selectedNodeId?: string;
  onSelectNode?: (nodeId: string) => void;
  onInspectNode?: (nodeId: string, label: string) => void;
  candidatesCount?: number;
  flaggedCount?: number;
}

interface PipelineNodeMeta {
  id: "scout" | "filter" | "analyst" | "strategist" | "critic" | "checkpoint" | "finalize";
  step: string;
  title: string;
  sub: string;
}

const NODE_META: PipelineNodeMeta[] = [
  { id: "scout", step: "01", title: "Scout", sub: "iTunes · RSS" },
  { id: "filter", step: "02", title: "Firewall", sub: "0-Tok Recency" },
  { id: "analyst", step: "03", title: "Analyst", sub: "Claim Audit" },
  { id: "strategist", step: "04", title: "Strategist", sub: "Offers & Copy" },
  { id: "critic", step: "05", title: "Critic", sub: "Anti-Slop" },
  { id: "checkpoint", step: "06", title: "Gate", sub: "Human Verdict" },
  { id: "finalize", step: "07", title: "Finalize", sub: "Export Pack" },
];

const ORDER = NODE_META.map((n) => n.id);

export const LangGraphFlow: React.FC<DagProps> = ({
  stage,
  activeStage,
  status,
  revisionCount,
  selectedNodeId,
  onSelectNode,
  onInspectNode,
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
    if (onInspectNode) onInspectNode(m.id, `${m.step} ${m.title}`);
    else onSelectNode?.(m.id);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-[11px] font-mono text-[#56726B]">
        <span>Select any stage to inspect execution trace</span>
        <span className="tnum text-[#0B6B78]">Critic revisions: {revisionCount}</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {NODE_META.map((m, idx) => {
          const state = getNodeState(m, idx);
          const isSelected = selectedNodeId === m.id;
          const badge =
            state === "done"
              ? "text-[#0B7A55] bg-[#1FA36B]/10 border-[#1FA36B]/35"
              : state === "running"
              ? "text-[#12808C] bg-[#0E7C86]/16 border-[#0E7C86]"
              : state === "paused"
              ? "text-[#12808C] bg-[#0E7C86]/12 border-[#0E7C86]/45"
              : state === "failed"
              ? "text-[#C22E1E] bg-[#D63A2A]/12 border-[#D63A2A]/40"
              : "text-[#54706A] bg-slate-700/[0.06] border-slate-700/[0.15]";

          let countTag = "";
          if (m.id === "scout" && candidatesCount) countTag = `${candidatesCount}`;
          if (m.id === "critic" && flaggedCount) countTag = `${flaggedCount} flag`;

          return (
            <button
              key={m.id}
              type="button"
              onClick={() => handleNodeClick(m)}
              className={`relative text-left px-3 py-2.5 rounded-xl border cursor-pointer transition-[border-color,background-color,box-shadow,transform,opacity] hover:border-[#0E7C86]/60 ${badge} ${
                isSelected ? "ring-2 ring-[#0E7C86] shadow-[0_0_16px_-4px_rgba(20, 164, 178, 0.5)]" : ""
              }`}
            >
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span className="font-semibold flex items-center gap-1.5">
                  {(state === "running" || state === "paused") && (
                    <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#0E7C86] opacity-75" />
                      <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#0E7C86]" />
                    </span>
                  )}
                  {m.step}
                </span>
                {countTag && <span className="font-bold tnum">{countTag}</span>}
              </div>
              <div className="text-xs font-semibold text-[#102E33] truncate mt-0.5">{m.title}</div>
              <div className="text-[11px] opacity-80 truncate">{m.sub}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
