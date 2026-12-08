import React from "react";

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
}

const NODE_META: PipelineNodeMeta[] = [
  { id: "scout", step: "01", title: "Scout", sub: "iTunes · RSS · Blogs" },
  { id: "filter", step: "02", title: "Firewall", sub: "0-Tok Recency" },
  { id: "analyst", step: "03", title: "Analyst", sub: "Claim Audit" },
  { id: "strategist", step: "04", title: "Strategist", sub: "Deal & Pitch" },
  { id: "critic", step: "05", title: "Critic", sub: "Margin Check" },
  { id: "checkpoint", step: "06", title: "Human Gate", sub: "Founder Verdict" },
  { id: "finalize", step: "07", title: "Finalize", sub: "Commit & Export" },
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

  if (compact) {
    return (
      <div className="flex items-center border border-[#CFC8B8] bg-white divide-x divide-[#CFC8B8] overflow-x-auto">
        {NODE_META.map((m, idx) => {
          const state = getNodeState(m, idx);
          const barClass =
            state === "done"
              ? "border-t-2 border-t-[#0E5A3E] text-[#0E5A3E] bg-[#EEF6F2]"
              : state === "running"
              ? "border-t-2 border-t-[#C83214] text-[#9C230C] bg-[#FCF0EE]"
              : state === "paused"
              ? "border-t-2 border-t-[#8F5105] text-[#7C4706] bg-[#FCF5E6]"
              : state === "failed"
              ? "border-t-2 border-t-[#9E1B32] text-[#9E1B32] bg-[#FCF0F2]"
              : "border-t-2 border-t-transparent text-[#47524E] bg-white hover:bg-[#F4F0E8]";

          return (
            <button
              key={m.id}
              type="button"
              onClick={() => handleNodeClick(m)}
              title={`Inspect ${m.step} ${m.title} (${m.sub})`}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono font-semibold shrink-0 cursor-pointer ${barClass}`}
            >
              <span className="opacity-70">{m.step}</span>
              <span>{m.title}</span>
              {m.id === "critic" && revisionCount > 0 && (
                <span className="text-[9.5px] font-bold">[{revisionCount}r]</span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="w-full border border-[#CFC8B8] bg-white overflow-x-auto">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#F4F0E8] border-b border-[#CFC8B8] text-[10.5px] font-mono text-[#47524E]">
        <span className="uppercase tracking-[0.14em] font-bold text-[#111816]">
          State Graph Trace ({NODE_META.length} stages · click any stage for logs)
        </span>
        <span className="tnum">
          Strategist/Critic cycles: <strong>{revisionCount}</strong>
        </span>
      </div>

      <div className="min-w-[820px] grid grid-cols-7 divide-x divide-[#CFC8B8]">
        {NODE_META.map((m, idx) => {
          const state = getNodeState(m, idx);
          const cellClass: Record<typeof state, string> = {
            idle: "bg-white border-t-[3px] border-t-transparent text-[#47524E] hover:bg-[#F4F0E8]",
            running: "bg-[#FCF0EE] border-t-[3px] border-t-[#C83214] text-[#9C230C]",
            done: "bg-[#EEF6F2]/60 border-t-[3px] border-t-[#0E5A3E] text-[#111816]",
            paused: "bg-[#FCF5E6] border-t-[3px] border-t-[#8F5105] text-[#7C4706]",
            failed: "bg-[#FCF0F2] border-t-[3px] border-t-[#9E1B32] text-[#9E1B32]",
          };

          let contextTag: string | null = null;
          if (m.id === "scout" && typeof candidatesCount === "number" && candidatesCount > 0) {
            contextTag = `${candidatesCount}`;
          } else if (m.id === "critic" && typeof flaggedCount === "number" && flaggedCount > 0) {
            contextTag = `${flaggedCount} flag`;
          } else if (m.id === "checkpoint" && state === "paused") {
            contextTag = "GATE";
          }

          return (
            <button
              key={m.id}
              type="button"
              onClick={() => handleNodeClick(m)}
              className={`text-left px-3 py-2 cursor-pointer transition-colors ${cellClass[state]}`}
            >
              <div className="flex items-center justify-between gap-1 font-mono text-[10px]">
                <span className="font-bold opacity-80">{m.step}</span>
                {contextTag && (
                  <span className="px-1 border border-current/30 text-[9.5px] font-bold tnum">
                    {contextTag}
                  </span>
                )}
              </div>
              <div className="text-[12px] font-bold tracking-tight mt-0.5 truncate">{m.title}</div>
              <div className="text-[10px] opacity-75 truncate">{m.sub}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
