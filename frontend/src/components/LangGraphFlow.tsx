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
    idle: "bg-white border-[#DFD7C8] text-[#283B38] shadow-xs hover:border-[#B9AF9D]",
    running: "bg-[#FFF4F1] border-[#E04F33] text-[#7A2010] ring-3 ring-[#E04F33]/18 shadow-md",
    done: "bg-[#EDF8F2] border-[#15803D] text-[#0D4A27] shadow-xs",
    paused: "bg-[#FFF9E8] border-[#D97706] text-[#78350F] ring-3 ring-[#F59E0B]/20 shadow-sm",
  };
  const iconCol: Record<string, string> = {
    idle: "text-[#7A8A86]",
    running: "text-[#E04F33] animate-pulse",
    done: "text-[#15803D]",
    paused: "text-[#D97706]",
  };

  return (
    <div className={`px-4 py-2.5 rounded-xl border min-w-[172px] cursor-pointer transition-all duration-200 hover:-translate-y-0.5 ${styles[state] || styles.idle}`}>
      <Handle type="target" position={Position.Left} className="!bg-[#9CA7A3] !w-2 !h-2 !border-0" />
      <div className="flex items-center gap-2">
        <Icon className={`w-4 h-4 shrink-0 ${iconCol[state] || iconCol.idle}`} />
        <div className="text-xs font-bold tracking-tight">{title}</div>
      </div>
      <div className="text-[11px] opacity-75 mt-1">{sub}</div>
      <Handle type="source" position={Position.Right} className="!bg-[#9CA7A3] !w-2 !h-2 !border-0" />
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
        position: { x: idx * 212, y: 18 },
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
          stroke: active ? "#E04F33" : done ? "#15803D" : "#C5BEB0",
          strokeWidth: active ? 2.2 : 1.6,
        },
        markerEnd: { type: MarkerType.ArrowClosed, color: active ? "#E04F33" : done ? "#15803D" : "#9A9385" },
      });
    }
    const loopTriggered = revisionCount > 1 || (status === "running" && stage === "critic");
    base.push({
      id: "e-cyclic",
      source: "critic",
      target: "strategist",
      label: `Critic Loop (${revisionCount})`,
      labelStyle: { fill: loopTriggered ? "#B45309" : "#6B7672", fontSize: 10, fontWeight: 700 },
      labelBgStyle: { fill: "#FAF7F2", fillOpacity: 0.95 },
      animated: loopTriggered,
      style: {
        stroke: loopTriggered ? "#D97706" : "#C5BEB0",
        strokeWidth: 1.6,
        strokeDasharray: "5 4",
      },
      type: "smoothstep",
    });
    return base;
  }, [status, curIdx, revisionCount, stage]);

  return (
    <div className="h-[140px] w-full rounded-xl border border-[#E5DED2] bg-[#F4EFE6] overflow-hidden">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.15 }}
        panOnDrag={false}
        zoomOnScroll={false}
        nodesConnectable={false}
        onNodeClick={(_, node) => onSelectNode(node.id)}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="rgba(11, 37, 36, 0.08)" gap={20} />
      </ReactFlow>
    </div>
  );
};
