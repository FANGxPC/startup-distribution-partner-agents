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
    <div className="space-y-2">
      <div className="flex items-center justify-between text-[11px] font-mono text-[#5E625D]">
        <span>Select any stage to inspect execution trace</span>
        <span className="tnum">Critic revisions: {revisionCount}</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {NODE_META.map((m, idx) => {
          const state = getNodeState(m, idx);
          const isSelected = selectedNodeId === m.id;
          const badge =
            state === "done"
              ? "text-[#065F46] bg-[#ECFDF5] border-[#A7F3D0]"
              : state === "running"
              ? "text-[#14453D] bg-[#ECFDF5] border-[#14453D]"
              : state === "paused"
              ? "text-[#92400E] bg-[#FFFBEB] border-[#FDE68A]"
              : state === "failed"
              ? "text-[#9F1239] bg-[#FFF1F2] border-[#FECDD3]"
              : "text-[#5E625D] bg-[#FAF9F7] border-[#E6E4DF]";

          let countTag = "";
          if (m.id === "scout" && candidatesCount) countTag = `${candidatesCount}`;
          if (m.id === "critic" && flaggedCount) countTag = `${flaggedCount} flag`;

          return (
            <button
              key={m.id}
              type="button"
              onClick={() => handleNodeClick(m)}
              className={`text-left px-2.5 py-2 rounded-md border cursor-pointer transition-colors ${badge} ${
                isSelected ? "ring-2 ring-[#14453D]" : ""
              }`}
            >
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="font-semibold">{m.step}</span>
                {countTag && <span className="font-bold">{countTag}</span>}
              </div>
              <div className="text-xs font-semibold text-[#161816] truncate mt-0.5">{m.title}</div>
              <div className="text-[10px] opacity-75 truncate">{m.sub}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
