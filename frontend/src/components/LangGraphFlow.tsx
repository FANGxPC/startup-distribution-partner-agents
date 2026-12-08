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
  { id: "scout", step: "01", title: "Scout", sub: "iTunes · RSS · Blogs", Icon: Radar },
  { id: "filter", step: "02", title: "Firewall", sub: "0-Tok Recency Gate", Icon: ShieldCheck },
  { id: "analyst", step: "03", title: "Analyst", sub: "Verbatim Claim Check", Icon: Microscope },
  { id: "strategist", step: "04", title: "Strategist", sub: "Offers & Kits", Icon: PenTool },
  { id: "critic", step: "05", title: "Critic", sub: "Anti-Slop & Margin", Icon: Flame },
  { id: "checkpoint", step: "06", title: "Human Gate", sub: "Briefs & Sign-off", Icon: UserCheck },
];

function DagStepNode({
  data,
}: {
  data: { step: string; title: string; sub: string; state: string; isFirst: boolean; isLast: boolean; Icon: React.ElementType };
}) {
  const { step, title, sub, state, isFirst, isLast, Icon } = data;
  const styles: Record<string, string> = {
    idle: "bg-white border-[#DED5C5] text-[#112220] hover:border-[#B9AE9A] shadow-xs",
    running: "bg-[#FDF2EE] border-[#D9482B] text-[#8F240F] ring-4 ring-[#D9482B]/14 shadow-md",
    done: "bg-[#EEF8F2] border-[#157A52] text-[#0D4A31] shadow-xs",
    paused: "bg-[#FCF6E8] border-[#C47D18] text-[#78490A] ring-4 ring-[#C47D18]/16 shadow-sm",
  };
  const stepBadge: Record<string, string> = {
    idle: "bg-[#F2EDE3] text-[#455956]",
    running: "bg-[#D9482B] text-white",
    done: "bg-[#157A52] text-white",
    paused: "bg-[#C47D18] text-white",
  };
  const iconCol: Record<string, string> = {
    idle: "text-[#6B7C78]",
    running: "text-[#D9482B] animate-pulse",
    done: "text-[#157A52]",
    paused: "text-[#C47D18]",
  };

  return (
    <div
      className={`px-3.5 py-2.5 rounded-xl border w-[172px] cursor-pointer transition-all duration-200 hover:-translate-y-0.5 ${
        styles[state] || styles.idle
      }`}
    >
      {!isFirst && (
        <Handle type="target" position={Position.Left} id="left" className="!bg-[#A69C8B] !w-1.5 !h-1.5 !border-0" />
      )}
      <Handle type="target" position={Position.Bottom} id="bottom-in" className="!bg-transparent !w-2 !h-2 !border-0" />

      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon className={`w-3.5 h-3.5 shrink-0 ${iconCol[state] || iconCol.idle}`} />
          <span className="text-xs font-bold tracking-tight truncate">{title}</span>
        </div>
        <span className={`font-mono text-[9.5px] font-bold px-1.5 py-0.5 rounded ${stepBadge[state] || stepBadge.idle}`}>
          {step}
        </span>
      </div>
      <div className="text-[10.5px] opacity-80 mt-1 truncate">{sub}</div>

      {!isLast && (
        <Handle type="source" position={Position.Right} id="right" className="!bg-[#A69C8B] !w-1.5 !h-1.5 !border-0" />
      )}
      <Handle type="source" position={Position.Bottom} id="bottom-out" className="!bg-transparent !w-2 !h-2 !border-0" />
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
        position: { x: idx * 204, y: 14 },
        data: {
          step: m.step,
          title: m.title,
          sub: m.sub,
          state: nodeState,
          isFirst: idx === 0,
          isLast: idx === NODE_META.length - 1,
          Icon: m.Icon,
        },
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
        sourceHandle: "right",
        target: NODE_META[i + 1].id,
        targetHandle: "left",
        animated: active,
        style: {
          stroke: active ? "#D9482B" : done ? "#157A52" : "#C9C0B0",
          strokeWidth: active ? 2.2 : 1.6,
        },
        markerEnd: { type: MarkerType.ArrowClosed, color: active ? "#D9482B" : done ? "#157A52" : "#A69C8B" },
      });
    }
    const loopTriggered = revisionCount > 1 || (status === "running" && stage === "critic");
    base.push({
      id: "e-cyclic",
      source: "critic",
      sourceHandle: "bottom-out",
      target: "strategist",
      targetHandle: "bottom-in",
      label: `Critic Feedback Loop · ${revisionCount}`,
      labelStyle: { fill: loopTriggered ? "#8F4F06" : "#5B6C68", fontSize: 10, fontWeight: 700, fontFamily: "JetBrains Mono, monospace" },
      labelBgStyle: { fill: "#F8F5EE", fillOpacity: 0.96, rx: 4, ry: 4 },
      labelBgPadding: [6, 3],
      animated: loopTriggered,
      style: {
        stroke: loopTriggered ? "#C47D18" : "#BFB5A4",
        strokeWidth: 1.6,
        strokeDasharray: "5 4",
      },
      markerEnd: { type: MarkerType.ArrowClosed, color: loopTriggered ? "#C47D18" : "#A69C8B" },
      type: "smoothstep",
    });
    return base;
  }, [status, curIdx, revisionCount, stage]);

  return (
    <div className="h-[156px] w-full rounded-xl border border-[#E5DDD0] bg-[#F8F5EE] overflow-hidden">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.22, minZoom: 0.5, maxZoom: 1.02 }}
        panOnDrag={false}
        zoomOnScroll={false}
        nodesConnectable={false}
        onNodeClick={(_, node) => onSelectNode(node.id)}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="rgba(12, 36, 34, 0.065)" gap={20} size={1} />
      </ReactFlow>
    </div>
  );
};
