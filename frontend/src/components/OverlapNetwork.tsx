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
      className={`px-4 py-2.5 rounded-xl border text-center shadow-md ${
        isStartup
          ? "bg-[#C83E25] border-[#9F2B16] text-white"
          : "bg-[#1E3A8A] border-[#172554] text-white"
      }`}
    >
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <div className="flex items-center justify-center gap-1.5 text-xs font-bold tracking-tight">
        {isStartup ? <Sparkles className="w-3.5 h-3.5 text-[#FDE047]" /> : <Swords className="w-3.5 h-3.5 text-[#93C5FD]" />}
        <span>{data.label}</span>
      </div>
      <div className={`text-[10px] mt-0.5 ${isStartup ? "text-[#FED7AA]" : "text-[#BFDBFE]"}`}>
        {isStartup ? "Your Brand" : "Competitor Tracked"}
      </div>
      <Handle type="source" position={Position.Bottom} className="!opacity-0" />
    </div>
  );
}

function PartnerFlowNode({ data }: { data: { cand: PartnerCandidate; tier: "green" | "amber" | "red"; selected: boolean } }) {
  const { cand, tier, selected } = data;
  const Icon = cand.channel_type === "podcast" ? Mic : Mail;

  const palette = {
    green: "bg-[#ECFDF5] border-[#059669] text-[#064E3B]",
    amber: "bg-[#FFFBEB] border-[#D97706] text-[#78350F]",
    red: "bg-[#FFF1F2] border-[#E11D48] text-[#881337] opacity-85",
  }[tier];

  return (
    <div
      className={`px-3.5 py-2.5 rounded-xl border max-w-[194px] cursor-pointer transition-all duration-200 shadow-sm hover:shadow-md ${palette} ${
        selected ? "ring-3 ring-[#E04F33] scale-[1.03] shadow-lg" : ""
      }`}
    >
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon className="w-3.5 h-3.5 shrink-0" />
          <span className="text-[11.5px] font-bold truncate">{cand.name}</span>
        </div>
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/90 border border-black/10 font-semibold">
          {cand.competitor_overlap?.length ? `${cand.competitor_overlap.length} hit` : "adj"}
        </span>
      </div>
      <div className="text-[10px] opacity-80 mt-1 truncate font-medium">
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
        style: { stroke: "#3B82F6", strokeWidth: 1.6 },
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
          stroke: tier === "red" ? "#FDA4AF" : "#CBD5E1",
          strokeWidth: 1.3,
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
            style: { stroke: "#059669", strokeWidth: 2.2 },
          });
        }
      });
    });

    return { nodes: nList, edges: eList };
  }, [startupName, competitors, filtered, selectedId]);

  if (!candidates.length) {
    return (
      <div className="h-[420px] rounded-xl border border-dashed border-[#D3CBB9] bg-[#F5F0E6] flex flex-col items-center justify-center text-center p-8">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#FFE8E2] to-[#FFF6E3] border border-[#F3B9AA] flex items-center justify-center mb-3 shadow-sm">
          <Sparkles className="w-6 h-6 text-[#C83E25]" />
        </div>
        <p className="font-display text-base font-bold text-[#14201E]">Ready to Map Verified Channels</p>
        <p className="text-xs text-[#546460] max-w-md mt-1.5 leading-relaxed">
          Click <strong>Run Verification Scan</strong> above to crawl live Apple Podcasts RSS feeds, editorial newsletters, and Hacker News blogs for active competitor citations.
        </p>
      </div>
    );
  }

  return (
    <div className="h-[440px] w-full rounded-xl border border-[#DFD7C8] bg-[#F4EFE6] overflow-hidden">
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
        <Background color="rgba(11, 37, 36, 0.08)" gap={18} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
};
