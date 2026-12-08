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
    idle: "bg-[#121614] border-[#262E29] text-[#C8CBC4]",
    running: "bg-[#221611] border-[#D97757] text-[#FBF2EE] ring-2 ring-[#D97757]/25 shadow-lg shadow-[#D97757]/15",
    done: "bg-[#101F16] border-[#3F7D58] text-[#E6F2EA]",
    paused: "bg-[#201A0F] border-[#D49B38] text-[#FBF2DF] ring-2 ring-[#D49B38]/25",
  };
  const iconCol: Record<string, string> = {
    idle: "text-[#6D756E]",
    running: "text-[#E69374] animate-pulse",
    done: "text-[#6ED092]",
    paused: "text-[#ECC26C]",
  };

  return (
    <div
      className={`px-4 py-2.5 rounded-xl border min-w-[172px] cursor-pointer transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] ${styles[state] || styles.idle}`}
    >
      <Handle type="target" position={Position.Left} className="!bg-[#46514A] !w-2 !h-2 !border-0" />
      <div className="flex items-center gap-2">
        <Icon className={`w-4 h-4 shrink-0 ${iconCol[state] || iconCol.idle}`} />
        <div className="text-xs font-semibold tracking-tight">{title}</div>
      </div>
      <div className="text-[11px] text-[#8E968F] mt-1">{sub}</div>
      <Handle type="source" position={Position.Right} className="!bg-[#46514A] !w-2 !h-2 !border-0" />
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
          stroke: active ? "#D97757" : done ? "#52A472" : "#2D3631",
          strokeWidth: active ? 2 : 1.5,
        },
        markerEnd: { type: MarkerType.ArrowClosed, color: active ? "#D97757" : done ? "#52A472" : "#434E47" },
      });
    }
    const loopTriggered = revisionCount > 1 || (status === "running" && stage === "critic");
    base.push({
      id: "e-cyclic",
      source: "critic",
      target: "strategist",
      label: `Critic Loop (${revisionCount})`,
      labelStyle: { fill: loopTriggered ? "#ECC26C" : "#7D857E", fontSize: 10, fontWeight: 600 },
      labelBgStyle: { fill: "#0B0E0C", fillOpacity: 0.94 },
      animated: loopTriggered,
      style: {
        stroke: loopTriggered ? "#D49B38" : "#2D3631",
        strokeWidth: 1.5,
        strokeDasharray: "5 4",
      },
      type: "smoothstep",
    });
    return base;
  }, [status, curIdx, revisionCount, stage]);

  return (
    <div className="h-[138px] w-full rounded-xl border border-[#222925] bg-[#0A0D0B] overflow-hidden">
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
        <Background color="rgba(160, 174, 162, 0.06)" gap={20} />
      </ReactFlow>
    </div>
  );
};
