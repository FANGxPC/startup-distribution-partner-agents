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
      className={`px-3.5 py-2 rounded-lg border text-center shadow-xs ${
        isStartup
          ? "bg-slate-900 border-slate-900 text-white"
          : "bg-indigo-50 border-indigo-200 text-indigo-950"
      }`}
    >
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <div className="flex items-center justify-center gap-1.5 text-xs font-semibold">
        {isStartup ? <Sparkles className="w-3.5 h-3.5 text-blue-300" /> : <Swords className="w-3.5 h-3.5 text-indigo-600" />}
        <span>{data.label}</span>
      </div>
      <div className={`text-[10px] ${isStartup ? "text-slate-300" : "text-indigo-700"}`}>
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
    green: "bg-emerald-50 border-emerald-300 text-emerald-950",
    amber: "bg-amber-50 border-amber-300 text-amber-950",
    red: "bg-rose-50/90 border-rose-200 text-rose-900 opacity-85",
  }[tier];

  return (
    <div
      className={`px-3 py-2 rounded-lg border max-w-[184px] cursor-pointer transition-all shadow-xs ${palette} ${
        selected ? "ring-2 ring-blue-600 shadow-md" : ""
      }`}
    >
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon className="w-3.5 h-3.5 shrink-0" />
          <span className="text-[11.5px] font-semibold truncate">{cand.name}</span>
        </div>
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/80 border border-black/10">
          {cand.competitor_overlap?.length ? `${cand.competitor_overlap.length} hit` : "adj"}
        </span>
      </div>
      <div className="text-[10px] text-slate-600 mt-0.5 truncate">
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
        style: { stroke: "#818cf8", strokeWidth: 1.5 },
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
          stroke: tier === "red" ? "#fda4af" : "#cbd5e1",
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
            style: { stroke: "#10b981", strokeWidth: 2 },
          });
        }
      });
    });

    return { nodes: nList, edges: eList };
  }, [startupName, competitors, filtered, selectedId]);

  if (!candidates.length) {
    return (
      <div className="h-[340px] rounded-lg border border-dashed border-slate-300 bg-slate-50/70 flex flex-col items-center justify-center text-center p-6">
        <Sparkles className="w-7 h-7 text-slate-400 mb-2" />
        <p className="text-sm font-semibold text-slate-800">No Channel Verification Graph Yet</p>
        <p className="text-xs text-slate-500 max-w-sm mt-1">
          Select a startup preset or enter a live URL above, then run a verification scan to map active podcasts and newsletters with competitor mentions.
        </p>
      </div>
    );
  }

  return (
    <div className="h-[360px] w-full rounded-lg border border-slate-200 bg-slate-50/60 overflow-hidden">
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
        <Background color="#e2e8f0" gap={18} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
};
