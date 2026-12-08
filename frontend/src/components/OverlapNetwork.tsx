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
      className={`px-3.5 py-2 rounded-[2px] border text-center min-w-[164px] transition-colors ${
        isStartup
          ? "bg-[#111816] border-[#111816] text-[#F4F0E8]"
          : data.selected
          ? "bg-[#C83214] border-2 border-[#111816] text-white"
          : "bg-white border-[#111816] text-[#111816] hover:bg-[#EAE4D7]"
      } ${data.clickable ? "cursor-pointer" : ""} ${data.dimmed ? "opacity-50" : ""}`}
    >
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <div className="flex items-center justify-center gap-1.5 text-xs font-bold tracking-tight">
        {!isStartup && (
          <Swords className={`w-3.5 h-3.5 ${data.selected ? "text-white" : "text-[#1B4378]"}`} />
        )}
        <span className="truncate max-w-[140px]">{data.label}</span>
      </div>
      <div
        className={`font-mono text-[9.5px] uppercase tracking-wider mt-0.5 flex items-center justify-center gap-1.5 ${
          isStartup ? "text-[#C83214]" : data.selected ? "text-[#F4F0E8]" : "text-[#47524E]"
        }`}
      >
        <span>{isStartup ? "TARGET BRAND" : "COMPETITOR"}</span>
        {!isStartup && typeof data.matchCount === "number" && (
          <span
            className={`px-1 border font-bold tnum ${
              data.selected
                ? "border-white/50 text-white"
                : "border-[#CFC8B8] bg-[#F4F0E8] text-[#111816]"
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
    green: "bg-[#EEF6F2] border-[#0E5A3E] text-[#0E5A3E]",
    amber: "bg-[#FCF5E6] border-[#8F5105] text-[#7C4706]",
    red: "bg-[#FCF0F2] border-[#9E1B32] text-[#9E1B32]",
  }[tier];

  return (
    <div
      className={`px-3 py-2 rounded-[2px] border w-[198px] cursor-pointer transition-colors ${palette} ${
        selected ? "outline-2 outline-[#C83214] outline-offset-1 bg-white" : ""
      }`}
    >
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon className="w-3.5 h-3.5 shrink-0" />
          <span className="text-[11.5px] font-bold text-[#111816] truncate">{cand.name}</span>
        </div>
        <span className="font-mono text-[9.5px] px-1 border border-current/25 bg-white font-bold uppercase shrink-0">
          {cand.competitor_overlap?.length ? `${cand.competitor_overlap.length} hit` : "adj"}
        </span>
      </div>
      <div className="font-mono text-[10px] opacity-85 mt-1 truncate tnum">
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
          stroke: isSelectedComp ? "#C83214" : "#1B4378",
          strokeWidth: isSelectedComp ? 2.2 : 1.4,
          strokeDasharray: isSelectedComp ? undefined : "4 3",
          opacity: selectedCompetitor && !isSelectedComp ? 0.35 : 0.85,
        },
      });
    });

    const cols = filtered.length <= 2 ? Math.max(1, filtered.length) : filtered.length <= 6 ? 3 : 4;
    const colGap = 216;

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
          stroke: tier === "red" ? "#9E1B32" : tier === "amber" ? "#8F5105" : "#BFB7A6",
          strokeOpacity: tier === "red" ? 0.45 : 0.75,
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
            style: { stroke: "#0E5A3E", strokeWidth: 2 },
          });
        }
      });
    });

    return { nodes: nList, edges: eList };
  }, [startupName, competitors, candidates, filtered, selectedId, selectedCompetitor, onSelectCompetitor]);

  if (!candidates.length) {
    return (
      <div className="h-[380px] border border-dashed border-[#BFB7A6] bg-[#F4F0E8] flex flex-col items-center justify-center text-center p-8">
        <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#C83214] font-bold mb-2">
          Awaiting Live Feed Crawl
        </div>
        <p className="font-display text-lg font-bold text-[#111816]">No Channel Topology Mapped</p>
        <p className="text-xs text-[#47524E] max-w-md mt-1.5 leading-relaxed">
          Run an audit above to crawl iTunes Podcast RSS feeds, editorial newsletters, and blogs for dated competitor sponsorship citations.
        </p>
        <div className="mt-5 grid grid-cols-3 border border-[#CFC8B8] bg-white divide-x divide-[#CFC8B8] text-[10.5px] font-mono">
          <div className="px-3 py-1.5 text-[#0E5A3E] font-bold">OVERLAP CITATION</div>
          <div className="px-3 py-1.5 text-[#7C4706] font-bold">ACTIVE ADJACENT</div>
          <div className="px-3 py-1.5 text-[#9E1B32] font-bold">ELIMINATED / STALE</div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-[440px] w-full border border-[#CFC8B8] bg-[#F4F0E8] overflow-hidden">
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
              selectedCompetitor && selectedCompetitor.toLowerCase() === compName.toLowerCase() ? null : compName
            );
            return;
          }
          const cand = candidates.find((c) => c.id === node.id);
          if (cand) onSelectCandidate(cand);
        }}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="rgba(17, 24, 22, 0.08)" gap={20} size={1} />
        <Controls showInteractive={false} />
      </ReactFlow>

      {filtered.length === 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-14 flex justify-center px-4">
          <div className="pointer-events-auto px-4 py-2.5 bg-white border border-[#111816] text-xs text-[#47524E] text-center">
            No channels match{" "}
            <strong className="font-mono text-[#111816]">
              {selectedCompetitor ? `${filter} · ${selectedCompetitor}` : filter}
            </strong>
            .
            {selectedCompetitor && onSelectCompetitor && (
              <button
                type="button"
                onClick={() => onSelectCompetitor(null)}
                className="ml-2 text-[#C83214] font-bold underline cursor-pointer"
              >
                Clear filter
              </button>
            )}
          </div>
        </div>
      )}

      {/* Flat Ruled Map Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2.5 bg-white border border-[#111816] px-2.5 py-1 font-mono text-[10px] font-bold text-[#111816]">
        <span className="flex items-center gap-1 text-[#0E5A3E]">
          <span className="w-2 h-2 bg-[#0E5A3E]" /> Overlap
        </span>
        <span className="text-[#CFC8B8]">|</span>
        <span className="flex items-center gap-1 text-[#7C4706]">
          <span className="w-2 h-2 bg-[#8F5105]" /> Adjacent
        </span>
        <span className="text-[#CFC8B8]">|</span>
        <span className="flex items-center gap-1 text-[#9E1B32]">
          <span className="w-2 h-2 bg-[#9E1B32]" /> Eliminated
        </span>
      </div>
    </div>
  );
};
