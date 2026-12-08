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
  { id: "scout", title: "1. Scout", sub: "iTunes · RSS · Blogs", Icon: Radar },
  { id: "filter", title: "2. Firewall", sub: "0-Tok Recency & Paths", Icon: ShieldCheck },
  { id: "analyst", title: "3. Analyst", sub: "Verbatim Claim Check", Icon: Microscope },
  { id: "strategist", title: "4. Strategist", sub: "Offers & Outreach Kits", Icon: PenTool },
  { id: "critic", title: "5. Critic", sub: "Anti-Slop & Margin Cap", Icon: Flame },
  { id: "checkpoint", title: "6. Human Gate", sub: "Briefs & Sign-off", Icon: UserCheck },
];

function DagStepNode({ data }: { data: { title: string; sub: string; state: string; Icon: React.ElementType } }) {
  const { title, sub, state, Icon } = data;
  const styles: Record<string, string> = {
    idle: "bg-white border-slate-200 text-slate-700 shadow-xs",
    running: "bg-blue-50 border-blue-600 text-slate-900 shadow-sm ring-2 ring-blue-100",
    done: "bg-emerald-50/80 border-emerald-500 text-slate-900 shadow-xs",
    paused: "bg-amber-50 border-amber-500 text-slate-900 shadow-sm ring-2 ring-amber-100",
  };
  const iconCol: Record<string, string> = {
    idle: "text-slate-400",
    running: "text-blue-600 animate-pulse",
    done: "text-emerald-600",
    paused: "text-amber-600",
  };

  return (
    <div className={`px-3.5 py-2.5 rounded-lg border min-w-[164px] cursor-pointer transition-colors ${styles[state] || styles.idle}`}>
      <Handle type="target" position={Position.Left} className="!bg-slate-400 !w-2 !h-2" />
      <div className="flex items-center gap-2">
        <Icon className={`w-4 h-4 shrink-0 ${iconCol[state] || iconCol.idle}`} />
        <div className="text-xs font-semibold tracking-tight">{title}</div>
      </div>
      <div className="text-[11px] text-slate-500 mt-0.5">{sub}</div>
      <Handle type="source" position={Position.Right} className="!bg-slate-400 !w-2 !h-2" />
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
        position: { x: idx * 206, y: 20 },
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
          stroke: active ? "#2563eb" : done ? "#10b981" : "#cbd5e1",
          strokeWidth: active ? 2 : 1.5,
        },
        markerEnd: { type: MarkerType.ArrowClosed, color: active ? "#2563eb" : done ? "#10b981" : "#94a3b8" },
      });
    }
    const loopTriggered = revisionCount > 1 || (status === "running" && stage === "critic");
    base.push({
      id: "e-cyclic",
      source: "critic",
      target: "strategist",
      label: `Revision Loop (${revisionCount})`,
      labelStyle: { fill: loopTriggered ? "#b45309" : "#64748b", fontSize: 10, fontWeight: 600 },
      labelBgStyle: { fill: "#ffffff", fillOpacity: 0.95 },
      animated: loopTriggered,
      style: {
        stroke: loopTriggered ? "#d97706" : "#cbd5e1",
        strokeWidth: 1.5,
        strokeDasharray: "5 4",
      },
      type: "smoothstep",
    });
    return base;
  }, [status, curIdx, revisionCount, stage]);

  return (
    <div className="h-[146px] w-full rounded-lg border border-slate-200 bg-slate-50/70 overflow-hidden">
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
        <Background color="#e2e8f0" gap={20} />
      </ReactFlow>
    </div>
  );
};
