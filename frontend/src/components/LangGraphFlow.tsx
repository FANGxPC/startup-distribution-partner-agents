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
      <div className="flex items-center justify-between text-[11px] font-mono text-[#93ABA3]">
        <span>Select any stage to inspect execution trace</span>
        <span className="tnum text-[#5ED3CF]">Critic revisions: {revisionCount}</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {NODE_META.map((m, idx) => {
          const state = getNodeState(m, idx);
          const isSelected = selectedNodeId === m.id;
          const badge =
            state === "done"
              ? "text-[#3ECF8E] bg-[#2FBF71]/10 border-[#2FBF71]/35"
              : state === "running"
              ? "text-[#7FE3DC] bg-[#0E7C86]/16 border-[#0E7C86]"
              : state === "paused"
              ? "text-[#7FE3DC] bg-[#0E7C86]/12 border-[#0E7C86]/45"
              : state === "failed"
              ? "text-[#FF8A75] bg-[#FF5A45]/12 border-[#FF5A45]/40"
              : "text-[#7F9A92] bg-white/[0.03] border-white/[0.08]";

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
              <div className="flex items-center justify-between font-mono text-[10px]">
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
              <div className="text-xs font-semibold text-[#EFF6F4] truncate mt-0.5">{m.title}</div>
              <div className="text-[10px] opacity-80 truncate">{m.sub}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
