import React, { useMemo } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  Handle,
  Position,
  type Node,
  type Edge,
} from "@xyflow/react";
import { Mic, Mail, Sparkles, Swords } from "lucide-react";
import type { PartnerCandidate } from "../types";

interface OverlapProps {
  startupName: string;
  competitors: string[];
  candidates: PartnerCandidate[];
  filter: "all" | "green" | "amber" | "red";
  selectedId: string | null;
  onSelectCandidate: (cand: PartnerCandidate) => void;
}

export function classifyTier(c: PartnerCandidate): "green" | "amber" | "red" {
  if (["killed_inactive", "killed_unreachable", "killed_critic", "rejected_human"].includes(c.status)) return "red";
  if ((c.competitor_overlap && c.competitor_overlap.length > 0) || c.status === "approved") return "green";
  return "amber";
}

function HubNode({ data }: { data: { label: string; kind: "startup" | "competitor" } }) {
  const isStartup = data.kind === "startup";
  return (
    <div
      className={`px-3.5 py-2 rounded-lg border text-center shadow-sm ${
        isStartup
          ? "bg-[#221611] border-[#D97757] text-[#F8EAE3]"
          : "bg-[#131C1B] border-[#3E7B73] text-[#DCF2EE]"
      }`}
    >
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <div className="flex items-center justify-center gap-1.5 text-xs font-semibold">
        {isStartup ? <Sparkles className="w-3.5 h-3.5 text-[#E8987D]" /> : <Swords className="w-3.5 h-3.5 text-[#67C2B6]" />}
        <span>{data.label}</span>
      </div>
      <div className={`text-[10px] ${isStartup ? "text-[#CBA99B]" : "text-[#8CB9B2]"}`}>
        {isStartup ? "Your Startup" : "Competitor"}
      </div>
      <Handle type="source" position={Position.Bottom} className="!opacity-0" />
    </div>
  );
}

function PartnerFlowNode({ data }: { data: { cand: PartnerCandidate; tier: "green" | "amber" | "red"; selected: boolean } }) {
  const { cand, tier, selected } = data;
  const Icon = cand.channel_type === "podcast" ? Mic : Mail;

  const palette = {
    green: "bg-[#112017] border-[#3E8458] text-[#E4F2E8]",
    amber: "bg-[#1F190F] border-[#9C7329] text-[#F7EBD2]",
    red: "bg-[#211314] border-[#8D4145] text-[#F5D6D8] opacity-80",
  }[tier];

  return (
    <div
      className={`px-3 py-2 rounded-lg border max-w-[184px] cursor-pointer transition-all ${palette} ${
        selected ? "ring-2 ring-[#D97757] shadow-lg scale-[1.02]" : ""
      }`}
    >
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon className="w-3.5 h-3.5 shrink-0" />
          <span className="text-[11.5px] font-semibold truncate">{cand.name}</span>
        </div>
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/35 border border-white/10">
          {cand.competitor_overlap?.length ? `${cand.competitor_overlap.length} hit` : "adj"}
        </span>
      </div>
      <div className="text-[10px] text-[#AEB4AD] mt-0.5 truncate">
        {tier === "red" ? cand.kill_reason || cand.status : `${cand.days_inactive ?? "?"}d ago · ${cand.channel_type}`}
      </div>
      <Handle type="source" position={Position.Bottom} className="!opacity-0" />
    </div>
  );
}

const nodeTypes = { hub: HubNode, partner: PartnerFlowNode };

export const OverlapNetwork: React.FC<OverlapProps> = ({
  startupName,
  competitors,
  candidates,
  filter,
  selectedId,
  onSelectCandidate,
}) => {
  const filtered = useMemo(
    () => candidates.filter((c) => filter === "all" || classifyTier(c) === filter),
    [candidates, filter]
  );

  const { nodes, edges } = useMemo(() => {
    const nList: Node[] = [
      {
        id: "START",
        type: "hub",
        position: { x: 320, y: 10 },
        data: { label: startupName || "Your Startup", kind: "startup" },
      },
    ];
    const eList: Edge[] = [];
    const compMap: Record<string, string> = {};

    competitors.forEach((comp, idx) => {
      const cid = `COMP:${comp}`;
      compMap[comp.toLowerCase()] = cid;
      const spread = competitors.length === 1 ? 320 : 140 + idx * (360 / Math.max(1, competitors.length - 1));
      nList.push({
        id: cid,
        type: "hub",
        position: { x: spread, y: 115 },
        data: { label: comp, kind: "competitor" },
      });
      eList.push({
        id: `e-start-${cid}`,
        source: "START",
        target: cid,
        style: { stroke: "#58A69C", strokeWidth: 1.5 },
      });
    });

    filtered.forEach((cand, idx) => {
      const tier = classifyTier(cand);
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      nList.push({
        id: cand.id,
        type: "partner",
        position: { x: col * 198 - 40, y: 245 + row * 95 },
        data: { cand, tier, selected: selectedId === cand.id },
      });

      eList.push({
        id: `e-start-${cand.id}`,
        source: "START",
        target: cand.id,
        style: {
          stroke: tier === "red" ? "rgba(216,108,112,0.28)" : "rgba(156,163,155,0.25)",
          strokeWidth: 1.2,
        },
      });

      (cand.competitor_overlap || []).forEach((ov) => {
        const compId = compMap[ov.toLowerCase()];
        if (compId) {
          eList.push({
            id: `e-${compId}-${cand.id}`,
            source: compId,
            target: cand.id,
            animated: true,
            style: { stroke: "#52A472", strokeWidth: 2 },
          });
        }
      });
    });

    return { nodes: nList, edges: eList };
  }, [startupName, competitors, filtered, selectedId]);

  if (!candidates.length) {
    return (
      <div className="h-[340px] rounded-lg border border-dashed border-[#2C342F] bg-[#0D100E] flex flex-col items-center justify-center text-center p-6">
        <Sparkles className="w-7 h-7 text-[#D97757]/75 mb-2" />
        <p className="text-sm font-semibold text-[#ECE9E2]">No Channel Verification Graph Yet</p>
        <p className="text-xs text-[#8D948D] max-w-sm mt-1">
          Select a startup preset or enter a live URL above, then run a verification scan to map active podcasts and newsletters with competitor mentions.
        </p>
      </div>
    );
  }

  return (
    <div className="h-[360px] w-full rounded-lg border border-[#242B27] bg-[#0D100E] overflow-hidden">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.18 }}
        onNodeClick={(_, node) => {
          const cand = candidates.find((c) => c.id === node.id);
          if (cand) onSelectCandidate(cand);
        }}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="rgba(160, 174, 162, 0.08)" gap={18} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
};
