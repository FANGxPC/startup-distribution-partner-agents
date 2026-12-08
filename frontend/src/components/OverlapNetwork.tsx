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
      className={`px-4 py-2.5 rounded-xl border text-center shadow-lg ${
        isStartup
          ? "bg-[#221611] border-[#D97757] text-[#FBF2EE]"
          : "bg-[#121C1A] border-[#3F7E75] text-[#DCF2EE]"
      }`}
    >
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <div className="flex items-center justify-center gap-1.5 text-xs font-bold tracking-tight">
        {isStartup ? <Sparkles className="w-3.5 h-3.5 text-[#E8987D]" /> : <Swords className="w-3.5 h-3.5 text-[#67C2B6]" />}
        <span>{data.label}</span>
      </div>
      <div className={`text-[10px] mt-0.5 ${isStartup ? "text-[#CFA596]" : "text-[#8CB9B2]"}`}>
        {isStartup ? "Target Brand" : "Competitor Tracked"}
      </div>
      <Handle type="source" position={Position.Bottom} className="!opacity-0" />
    </div>
  );
}

function PartnerFlowNode({ data }: { data: { cand: PartnerCandidate; tier: "green" | "amber" | "red"; selected: boolean } }) {
  const { cand, tier, selected } = data;
  const Icon = cand.channel_type === "podcast" ? Mic : Mail;

  const palette = {
    green: "bg-[#101F16] border-[#3E8458] text-[#E4F2E8]",
    amber: "bg-[#1F190F] border-[#9C7329] text-[#F7EBD2]",
    red: "bg-[#211314] border-[#8D4145] text-[#F5D6D8] opacity-80",
  }[tier];

  return (
    <div
      className={`px-3.5 py-2.5 rounded-xl border max-w-[192px] cursor-pointer transition-all shadow-md ${palette} ${
        selected ? "ring-2 ring-[#D97757] shadow-xl scale-[1.03]" : ""
      }`}
    >
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon className="w-3.5 h-3.5 shrink-0" />
          <span className="text-[11.5px] font-semibold truncate">{cand.name}</span>
        </div>
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/40 border border-white/10">
          {cand.competitor_overlap?.length ? `${cand.competitor_overlap.length} hit` : "adj"}
        </span>
      </div>
      <div className="text-[10px] text-[#AEB4AD] mt-1 truncate">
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
        position: { x: spread, y: 118 },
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
        position: { x: col * 204 - 40, y: 250 + row * 98 },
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
      <div className="h-[420px] rounded-xl border border-dashed border-[#2B332E] bg-[#0A0D0B] flex flex-col items-center justify-center text-center p-8">
        <div className="w-12 h-12 rounded-2xl bg-[#1A1410] border border-[#3E2A22] flex items-center justify-center mb-3">
          <Sparkles className="w-5 h-5 text-[#D97757]" />
        </div>
        <p className="text-sm font-semibold text-[#ECE9E2]">Awaiting Live Feed Verification</p>
        <p className="text-xs text-[#8E968F] max-w-md mt-1.5 leading-relaxed">
          Launch a verification scan above to crawl Apple Podcasts RSS feeds, editorial newsletters, and Hacker News blogs for active competitor citations.
        </p>
      </div>
    );
  }

  return (
    <div className="h-[440px] w-full rounded-xl border border-[#222925] bg-[#0A0D0B] overflow-hidden">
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
        <Background color="rgba(160, 174, 162, 0.06)" gap={18} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
};
