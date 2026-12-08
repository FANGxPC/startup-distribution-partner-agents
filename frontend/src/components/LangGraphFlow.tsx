import React, { useMemo } from "react";
import {
  ReactFlow,
  Background,
  Handle,
  Position,
  MarkerType,
  type Node,
  type Edge,
} from "@xyflow/react";
import { Radar, ShieldCheck, Microscope, PenTool, Flame, UserCheck } from "lucide-react";

interface DagProps {
  stage: string;
  status: string;
  revisionCount: number;
  onSelectNode: (nodeId: string) => void;
}

const NODE_META = [
  { id: "scout", title: "1. Scout", sub: "iTunes · RSS · YT · GH", Icon: Radar },
  { id: "filter", title: "2. Firewall", sub: "0-Tok >45d & Paths", Icon: ShieldCheck },
  { id: "analyst", title: "3. Analyst", sub: "Quotes & Topic Gaps", Icon: Microscope },
  { id: "strategist", title: "4. Strategist", sub: "Offers & Partner Kits", Icon: PenTool },
  { id: "critic", title: "5. Red-Team Critic", sub: "Anti-Slop & Margin", Icon: Flame },
  { id: "checkpoint", title: "6. Human Gate", sub: "LangGraph Interrupt", Icon: UserCheck },
];

function DagStepNode({ data }: { data: { title: string; sub: string; state: string; Icon: React.ElementType } }) {
  const { title, sub, state, Icon } = data;
  const styles: Record<string, string> = {
    idle: "bg-slate-950/90 border-white/10 text-slate-300",
    running: "bg-sky-950/80 border-sky-400 text-sky-100 shadow-[0_0_24px_rgba(56,189,248,0.35)] ring-2 ring-sky-400/40",
    done: "bg-emerald-950/60 border-emerald-500/70 text-emerald-100",
    paused: "bg-amber-950/70 border-amber-400 text-amber-100 shadow-[0_0_24px_rgba(245,158,11,0.3)] ring-2 ring-amber-400/40",
  };
  const iconCol: Record<string, string> = {
    idle: "text-slate-400",
    running: "text-sky-400 animate-pulse",
    done: "text-emerald-400",
    paused: "text-amber-400 animate-pulse",
  };

  return (
    <div className={`px-3.5 py-2.5 rounded-xl border min-w-[162px] transition-all ${styles[state] || styles.idle}`}>
      <Handle type="target" position={Position.Left} className="!bg-slate-600 !w-2 !h-2" />
      <div className="flex items-center gap-2">
        <Icon className={`w-4 h-4 shrink-0 ${iconCol[state] || iconCol.idle}`} />
        <div className="text-xs font-bold tracking-tight">{title}</div>
      </div>
      <div className="text-[10.5px] text-slate-400 mt-1">{sub}</div>
      <Handle type="source" position={Position.Right} className="!bg-slate-600 !w-2 !h-2" />
    </div>
  );
}

const nodeTypes = { dagStep: DagStepNode };

export const LangGraphFlow: React.FC<DagProps> = ({ stage, status, revisionCount, onSelectNode }) => {
  const order = ["scout", "filter", "analyst", "strategist", "critic", "checkpoint"];
  const curIdx = order.indexOf(stage);

  const nodes: Node[] = useMemo(() => {
    return NODE_META.map((m, idx) => {
      let nodeState = "idle";
      if (status === "completed" || (status === "awaiting_human" && idx < 5)) nodeState = "done";
      else if (status === "awaiting_human" && m.id === "checkpoint") nodeState = "paused";
      else if (status === "running" && stage === m.id) nodeState = "running";
      else if (status === "running" && curIdx > idx) nodeState = "done";

      return {
        id: m.id,
        type: "dagStep",
        position: { x: idx * 205, y: 20 },
        data: { title: m.title, sub: m.sub, state: nodeState, Icon: m.Icon },
        draggable: false,
      };
    });
  }, [stage, status, curIdx]);

  const edges: Edge[] = useMemo(() => {
    const base: Edge[] = [];
    for (let i = 0; i < NODE_META.length - 1; i++) {
      const active = status === "running" && curIdx === i;
      const done = status === "completed" || status === "awaiting_human" || (status === "running" && curIdx > i);
      base.push({
        id: `e-${i}`,
        source: NODE_META[i].id,
        target: NODE_META[i + 1].id,
        animated: active,
        style: {
          stroke: active ? "#38bdf8" : done ? "#22c55e" : "rgba(148,163,184,0.28)",
          strokeWidth: active ? 2.2 : 1.6,
        },
        markerEnd: { type: MarkerType.ArrowClosed, color: active ? "#38bdf8" : done ? "#22c55e" : "#475569" },
      });
    }
    const loopTriggered = revisionCount > 1 || (status === "running" && stage === "critic");
    base.push({
      id: "e-cyclic",
      source: "critic",
      target: "strategist",
      label: `Revision Loop (${revisionCount})`,
      labelStyle: { fill: loopTriggered ? "#fbbf24" : "#64748b", fontSize: 10, fontWeight: 600 },
      labelBgStyle: { fill: "#0b111e", fillOpacity: 0.9 },
      animated: loopTriggered,
      style: {
        stroke: loopTriggered ? "#f59e0b" : "rgba(148,163,184,0.25)",
        strokeWidth: 1.8,
        strokeDasharray: "5 4",
      },
      type: "smoothstep",
    });
    return base;
  }, [status, curIdx, revisionCount, stage]);

  return (
    <div className="h-[155px] w-full rounded-xl border border-white/10 bg-[#070b14]/90 overflow-hidden">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.16 }}
        panOnDrag={false}
        zoomOnScroll={false}
        nodesConnectable={false}
        onNodeClick={(_, node) => onSelectNode(node.id)}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="rgba(148,163,184,0.08)" gap={20} />
      </ReactFlow>
    </div>
  );
};
