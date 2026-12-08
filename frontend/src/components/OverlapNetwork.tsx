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
import { Mic, Mail, Video, Code2, Sparkles, Swords } from "lucide-react";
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
      className={`px-3.5 py-2 rounded-xl border text-center shadow-lg ${
        isStartup
          ? "bg-sky-500/20 border-sky-400 text-sky-100 shadow-sky-500/20"
          : "bg-purple-500/15 border-purple-400/70 text-purple-100"
      }`}
    >
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <div className="flex items-center justify-center gap-1.5 text-xs font-bold">
        {isStartup ? <Sparkles className="w-3.5 h-3.5 text-sky-400" /> : <Swords className="w-3.5 h-3.5 text-purple-400" />}
        <span>{data.label}</span>
      </div>
      <div className="text-[10px] text-slate-400">{isStartup ? "Your Startup" : "Competitor"}</div>
      <Handle type="source" position={Position.Bottom} className="!opacity-0" />
    </div>
  );
}

function PartnerFlowNode({ data }: { data: { cand: PartnerCandidate; tier: "green" | "amber" | "red"; selected: boolean } }) {
  const { cand, tier, selected } = data;
  const Icon =
    cand.channel_type === "podcast"
      ? Mic
      : cand.channel_type === "newsletter"
      ? Mail
      : cand.channel_type === "youtube"
      ? Video
      : Code2;

  const palette = {
    green: "bg-emerald-950/70 border-emerald-400/70 text-emerald-100",
    amber: "bg-amber-950/60 border-amber-400/70 text-amber-100",
    red: "bg-rose-950/60 border-rose-500/60 text-rose-200 opacity-80",
  }[tier];

  return (
    <div
      className={`px-3 py-2 rounded-xl border max-w-[178px] cursor-pointer transition-all ${palette} ${
        selected ? "ring-2 ring-white shadow-xl scale-[1.03]" : ""
      }`}
    >
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon className="w-3.5 h-3.5 shrink-0" />
          <span className="text-[11.5px] font-semibold truncate">{cand.name}</span>
        </div>
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/40">
          {cand.competitor_overlap?.length ? `${cand.competitor_overlap.length} overlap` : "adj"}
        </span>
      </div>
      <div className="text-[10px] text-slate-300/80 mt-0.5 truncate">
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
        style: { stroke: "rgba(168,85,247,0.45)", strokeWidth: 1.5 },
      });
    });

    filtered.forEach((cand, idx) => {
      const tier = classifyTier(cand);
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      nList.push({
        id: cand.id,
        type: "partner",
        position: { x: col * 195 - 40, y: 245 + row * 95 },
        data: { cand, tier, selected: selectedId === cand.id },
      });

      eList.push({
        id: `e-start-${cand.id}`,
        source: "START",
        target: cand.id,
        style: {
          stroke: tier === "red" ? "rgba(239,68,68,0.22)" : "rgba(148,163,184,0.22)",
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
            style: { stroke: "#22c55e", strokeWidth: 2 },
          });
        }
      });
    });

    return { nodes: nList, edges: eList };
  }, [startupName, competitors, filtered, selectedId]);

  if (!candidates.length) {
    return (
      <div className="h-[380px] rounded-xl border border-dashed border-white/15 bg-[#060a13] flex flex-col items-center justify-center text-center p-6">
        <Sparkles className="w-8 h-8 text-sky-400/70 mb-2" />
        <p className="text-sm font-medium text-slate-200">No Live Distribution Map Yet</p>
        <p className="text-xs text-slate-400 max-w-sm mt-1">
          Pick a startup preset above or enter your live URL, then click <strong>Launch Multi-Agent Scan</strong> to map active podcasts, newsletters, YouTube creators, and SaaS partners.
        </p>
      </div>
    );
  }

  return (
    <div className="h-[400px] w-full rounded-xl border border-white/10 bg-[#060a13] overflow-hidden">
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
        <Background color="rgba(148,163,184,0.08)" gap={18} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
};

