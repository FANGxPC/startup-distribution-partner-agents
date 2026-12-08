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
import { Mic, Mail, Swords } from "lucide-react";
import type { GraphFilter, PartnerCandidate } from "../types";

interface OverlapProps {
  startupName: string;
  competitors: string[];
  candidates: PartnerCandidate[];
  filter: GraphFilter;
  selectedId: string | null;
  onSelectCandidate: (cand: PartnerCandidate) => void;
  selectedCompetitor?: string | null;
  onSelectCompetitor?: (comp: string | null) => void;
}

export function classifyTier(c: PartnerCandidate): "green" | "amber" | "red" {
  if (["killed_inactive", "killed_unreachable", "killed_critic", "rejected_human"].includes(c.status)) return "red";
  if ((c.competitor_overlap && c.competitor_overlap.length > 0) || c.status === "approved") return "green";
  return "amber";
}

export function candidateMatchesCompetitor(c: PartnerCandidate, competitor: string): boolean {
  const needle = competitor.trim().toLowerCase();
  if (!needle) return true;
  if ((c.competitor_overlap || []).some((o) => o.toLowerCase() === needle)) return true;
  if ((c.evidence_items || []).some((e) => (e.competitor_mentioned || "").toLowerCase() === needle)) return true;
  if ((c.claims || []).some((cl) => (cl.competitor_mentioned || "").toLowerCase() === needle)) return true;
  return false;
}

function HubNode({
  data,
}: {
  data: {
    label: string;
    kind: "startup" | "competitor";
    selected?: boolean;
    dimmed?: boolean;
    matchCount?: number;
    clickable?: boolean;
  };
}) {
  const isStartup = data.kind === "startup";
  return (
    <div
      className={`px-3.5 py-2 rounded-md border text-center min-w-[156px] transition-colors ${
        isStartup
          ? "bg-[#161816] border-[#161816] text-white"
          : data.selected
          ? "bg-[#14453D] border-[#14453D] text-white"
          : "bg-white border-[#D5D2CB] text-[#161816] hover:border-[#14453D]"
      } ${data.clickable ? "cursor-pointer" : ""} ${data.dimmed ? "opacity-50" : ""}`}
    >
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <div className="flex items-center justify-center gap-1.5 text-xs font-semibold">
        {!isStartup && (
          <Swords className={`w-3.5 h-3.5 ${data.selected ? "text-white" : "text-[#5E625D]"}`} />
        )}
        <span className="truncate max-w-[136px]">{data.label}</span>
      </div>
      <div
        className={`font-mono text-[9.5px] uppercase mt-0.5 flex items-center justify-center gap-1.5 ${
          isStartup ? "text-[#9CA098]" : data.selected ? "text-[#D1FAE5]" : "text-[#8A8E88]"
        }`}
      >
        <span>{isStartup ? "Target" : "Competitor"}</span>
        {!isStartup && typeof data.matchCount === "number" && (
          <span
            className={`px-1 rounded font-semibold tnum ${
              data.selected ? "bg-white/20 text-white" : "bg-[#F3F2EE] text-[#161816]"
            }`}
          >
            {data.matchCount}
          </span>
        )}
      </div>
      <Handle type="source" position={Position.Bottom} className="!opacity-0" />
    </div>
  );
}

function PartnerFlowNode({
  data,
}: {
  data: { cand: PartnerCandidate; tier: "green" | "amber" | "red"; selected: boolean };
}) {
  const { cand, tier, selected } = data;
  const Icon = cand.channel_type === "podcast" ? Mic : Mail;

  const palette = {
    green: "bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]",
    amber: "bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]",
    red: "bg-[#FFF1F2] border-[#FECDD3] text-[#9F1239]",
  }[tier];

  return (
    <div
      className={`px-3 py-2 rounded-md border w-[192px] cursor-pointer transition-colors ${palette} ${
        selected ? "ring-2 ring-[#14453D] bg-white" : ""
      }`}
    >
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon className="w-3.5 h-3.5 shrink-0" />
          <span className="text-[11.5px] font-semibold text-[#161816] truncate">{cand.name}</span>
        </div>
        <span className="font-mono text-[9.5px] px-1 rounded bg-white/90 border border-black/10 font-semibold shrink-0">
          {cand.competitor_overlap?.length ? `${cand.competitor_overlap.length} hit` : "adj"}
        </span>
      </div>
      <div className="font-mono text-[10px] opacity-80 mt-1 truncate tnum">
        {tier === "red"
          ? cand.kill_reason || cand.status
          : `${cand.days_inactive ?? "?"}d ago · ${cand.channel_type}`}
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
  selectedCompetitor = null,
  onSelectCompetitor,
}) => {
  const filtered = useMemo(() => {
    return candidates.filter((c) => {
      const tier = classifyTier(c);
      const tierOk =
        filter === "all"
          ? true
          : filter === "viable"
          ? tier !== "red"
          : tier === filter;
      if (!tierOk) return false;
      if (selectedCompetitor && !candidateMatchesCompetitor(c, selectedCompetitor)) return false;
      return true;
    });
  }, [candidates, filter, selectedCompetitor]);

  const { nodes, edges } = useMemo(() => {
    const centerX = 330;
    const nList: Node[] = [
      {
        id: "START",
        type: "hub",
        position: { x: centerX, y: 12 },
        data: { label: startupName || "Your Startup", kind: "startup" },
      },
    ];
    const eList: Edge[] = [];
    const compMap: Record<string, string> = {};

    const compSpan = Math.min(480, Math.max(200, (competitors.length - 1) * 210));
    competitors.forEach((comp, idx) => {
      const cid = `COMP:${comp}`;
      compMap[comp.toLowerCase()] = cid;
      const x =
        competitors.length <= 1
          ? centerX
          : centerX - compSpan / 2 + (idx * compSpan) / (competitors.length - 1);
      const isSelectedComp = Boolean(
        selectedCompetitor && selectedCompetitor.toLowerCase() === comp.toLowerCase()
      );
      const matchCount = candidates.filter((c) => candidateMatchesCompetitor(c, comp)).length;
      nList.push({
        id: cid,
        type: "hub",
        position: { x, y: 120 },
        data: {
          label: comp,
          kind: "competitor",
          selected: isSelectedComp,
          dimmed: Boolean(selectedCompetitor && !isSelectedComp),
          matchCount,
          clickable: Boolean(onSelectCompetitor),
        },
      });
      eList.push({
        id: `e-start-${cid}`,
        source: "START",
        target: cid,
        style: {
          stroke: isSelectedComp ? "#14453D" : "#9CA098",
          strokeWidth: isSelectedComp ? 2 : 1.3,
          strokeDasharray: isSelectedComp ? undefined : "4 3",
          opacity: selectedCompetitor && !isSelectedComp ? 0.35 : 0.85,
        },
      });
    });

    const cols = filtered.length <= 2 ? Math.max(1, filtered.length) : filtered.length <= 6 ? 2 : 3;
    const colGap = 212;

    filtered.forEach((cand, idx) => {
      const tier = classifyTier(cand);
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const rowItems = Math.min(cols, filtered.length - row * cols);
      const rowWidth = (rowItems - 1) * colGap;
      const x = centerX - rowWidth / 2 + col * colGap - 18;

      nList.push({
        id: cand.id,
        type: "partner",
        position: { x, y: 248 + row * 102 },
        data: { cand, tier, selected: selectedId === cand.id },
      });

      eList.push({
        id: `e-start-${cand.id}`,
        source: "START",
        target: cand.id,
        style: {
          stroke: tier === "red" ? "#FECDD3" : tier === "amber" ? "#FDE68A" : "#D5D2CB",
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
            style: { stroke: "#0D7A52", strokeWidth: 2 },
          });
        }
      });
    });

    return { nodes: nList, edges: eList };
  }, [startupName, competitors, candidates, filtered, selectedId, selectedCompetitor, onSelectCompetitor]);

  if (!candidates.length) {
    return (
      <div className="h-[360px] rounded-md border border-dashed border-[#D5D2CB] bg-[#FAF9F7] flex flex-col items-center justify-center text-center p-6">
        <p className="text-sm font-semibold text-[#161816]">No Channel Graph Yet</p>
        <p className="text-xs text-[#5E625D] max-w-xs mt-1">
          Click <strong>Run Audit</strong> above to crawl feeds and build the competitor overlap graph.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-[460px] w-full rounded-md border border-[#E6E4DF] bg-[#FAF9F7] overflow-hidden">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.16 }}
        onNodeClick={(_, node) => {
          if (node.id.startsWith("COMP:") && onSelectCompetitor) {
            const compName = node.id.slice(5);
            onSelectCompetitor(
              selectedCompetitor && selectedCompetitor.toLowerCase() === compName.toLowerCase()
                ? null
                : compName
            );
            return;
          }
          const cand = candidates.find((c) => c.id === node.id);
          if (cand) onSelectCandidate(cand);
        }}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="rgba(22, 24, 22, 0.06)" gap={20} size={1} />
        <Controls showInteractive={false} />
      </ReactFlow>

      <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2.5 bg-white border border-[#E6E4DF] rounded-md px-2.5 py-1 text-[10.5px] font-medium text-[#5E625D]">
        <span className="flex items-center gap-1 text-[#065F46]">
          <span className="w-2 h-2 rounded-full bg-[#0D7A52]" /> Overlap
        </span>
        <span className="text-[#D5D2CB]">·</span>
        <span className="flex items-center gap-1 text-[#92400E]">
          <span className="w-2 h-2 rounded-full bg-[#B45309]" /> Adjacent
        </span>
        <span className="text-[#D5D2CB]">·</span>
        <span className="flex items-center gap-1 text-[#9F1239]">
          <span className="w-2 h-2 rounded-full bg-[#B91C3C]" /> Dropped
        </span>
      </div>
    </div>
  );
};
