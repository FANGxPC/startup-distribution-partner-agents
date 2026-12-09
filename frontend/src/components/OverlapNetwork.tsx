import React, { useMemo, useState } from "react";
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
import { candidateMatchesCompetitor, classifyTier } from "../utils/networkHelpers";

export { candidateMatchesCompetitor, classifyTier };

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
    onActivate?: () => void;
  };
}) {
  const isStartup = data.kind === "startup";
  const interactive = Boolean(data.clickable && data.onActivate);
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      data.onActivate?.();
    }
  };
  return (
    <div
      tabIndex={interactive ? 0 : -1}
      role={interactive ? "button" : undefined}
      aria-pressed={interactive ? Boolean(data.selected) : undefined}
      aria-label={
        interactive
          ? `${data.label}, competitor, ${data.matchCount ?? 0} matching channels${data.selected ? ", filter on" : ""}`
          : undefined
      }
      onKeyDown={interactive ? handleKeyDown : undefined}
      className={`px-4 py-2.5 rounded-xl border text-center min-w-[162px] transition-[border-color,background-color,opacity] duration-200 ${
        isStartup
          ? "bg-[#1D1E22] border-[#0E7C86]/55 text-[#102E33] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_10px_26px_-14px_rgba(0,0,0,0.85)]"
          : data.selected
          ? "bg-[#0E7C86]/12 border-[#0E7C86]/70 text-[#12808C]"
          : "bg-[#151619]/95 border-slate-700/[0.23] text-[#27444A] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] hover:border-[#0E7C86]/60"
      } ${data.clickable ? "cursor-pointer" : ""} ${data.dimmed ? "opacity-40" : ""} ${
        interactive
          ? "outline-none focus-visible:ring-2 focus-visible:ring-[#0B6B78] focus-visible:ring-offset-1 focus-visible:ring-offset-[#FFFFFF]"
          : ""
      }`}
    >
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <div className="flex items-center justify-center gap-1.5 text-xs font-semibold">
        {isStartup ? (
          <span className="w-2 h-2 rounded-full bg-[#0E7C86]" aria-hidden="true" />
        ) : (
          <Swords className={`w-3.5 h-3.5 ${data.selected ? "text-[#0B6B78]" : "text-[#54706A]"}`} />
        )}
        <span className="truncate max-w-[136px]">{data.label}</span>
      </div>
      <div
        className={`font-mono text-[9.5px] uppercase mt-1 flex items-center justify-center gap-1.5 ${
          isStartup ? "text-[#0B6B78]" : data.selected ? "text-[#12808C]" : "text-[#54706A]"
        }`}
      >
        <span>{isStartup ? "Target Startup" : "Competitor"}</span>
        {!isStartup && typeof data.matchCount === "number" && (
          <span
            className={`px-1.5 py-0.5 rounded font-semibold tnum ${
              data.selected
                ? "bg-[#0E7C86] text-[#FFFFFF]"
                : "bg-slate-700/[0.1] text-[#27444A]"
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
  data: {
    cand: PartnerCandidate;
    tier: "green" | "amber" | "red";
    selected: boolean;
    onActivate?: () => void;
  };
}) {
  const { cand, tier, selected } = data;
  const Icon = cand.channel_type === "podcast" ? Mic : Mail;

  const palette = {
    green: "bg-[#1FA36B]/10 border-[#1FA36B]/35 text-[#0B7A55]",
    amber: "bg-[#9A621F]/10 border-[#9A621F]/35 text-[#8A551C]",
    red: "bg-[#D63A2A]/10 border-[#D63A2A]/35 text-[#C22E1E]",
  }[tier];

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      data.onActivate?.();
    }
  };

  return (
    <div
      tabIndex={0}
      role="button"
      aria-pressed={selected}
      aria-label={`${cand.name}, ${tier} tier ${cand.channel_type}${tier === "red" ? `, dropped: ${cand.status}` : ""}${selected ? ", selected" : ""}`}
      onKeyDown={handleKeyDown}
      className={`lift-card px-3 py-2.5 rounded-xl border w-[198px] cursor-pointer transition-[border-color,background-color,box-shadow,transform,opacity] duration-200 outline-none backdrop-blur-md shadow-[0_8px_20px_-12px_rgba(14,42,46,0.25)] focus-visible:ring-2 focus-visible:ring-[#0B6B78] ${palette} ${
        selected
          ? "ring-1 ring-[#0E7C86]/60 bg-[#E2EDEA] shadow-[0_6px_18px_-14px_rgba(0,0,0,0.55)]"
          : "hover:bg-[#E2EDEA]/90"
      }`}
    >
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon className="w-3.5 h-3.5 shrink-0" />
          <span className="text-[11.5px] font-semibold text-[#102E33] truncate" title={cand.name}>
            {cand.name}
          </span>
        </div>
        <span className="font-mono text-[9.5px] px-1.5 py-0.5 rounded bg-slate-700/[0.23] border border-slate-700/[0.19] font-semibold shrink-0 tnum">
          {cand.competitor_overlap?.length ? `${cand.competitor_overlap.length} hit` : "adj"}
        </span>
      </div>
      <div className="font-mono text-[11px] opacity-85 mt-1 truncate tnum">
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
  const toggleCompetitor = (compName: string) => {
    if (!onSelectCompetitor) return;
    onSelectCompetitor(
      selectedCompetitor && selectedCompetitor.toLowerCase() === compName.toLowerCase()
        ? null
        : compName
    );
  };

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

  const [showAll, setShowAll] = useState(false);
  const graphCandidates = useMemo(() => {
    const sorted = [...filtered].sort(
      (a, b) =>
        (b.competitor_overlap?.length || 0) - (a.competitor_overlap?.length || 0) ||
        (a.days_inactive ?? 999) - (b.days_inactive ?? 999)
    );
    return showAll ? sorted : sorted.slice(0, 6);
  }, [filtered, showAll]);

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
        position: { x, y: 125 },
        data: {
          label: comp,
          kind: "competitor",
          selected: isSelectedComp,
          dimmed: Boolean(selectedCompetitor && !isSelectedComp),
          matchCount,
          clickable: Boolean(onSelectCompetitor),
          onActivate: () => toggleCompetitor(comp),
        },
      });
      eList.push({
        id: `e-start-${cid}`,
        source: "START",
        target: cid,
        style: {
          stroke: isSelectedComp ? "#0E7C86" : "rgba(14, 42, 46, 0.3)",
          strokeWidth: isSelectedComp ? 2.2 : 1.4,
          strokeDasharray: isSelectedComp ? undefined : "5 4",
          opacity: selectedCompetitor && !isSelectedComp ? 0.25 : 0.9,
        },
      });
    });

    const cols = graphCandidates.length <= 2 ? Math.max(1, graphCandidates.length) : graphCandidates.length <= 6 ? 2 : 3;
    const colGap = 216;

    graphCandidates.forEach((cand, idx) => {
      const tier = classifyTier(cand);
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const rowItems = Math.min(cols, graphCandidates.length - row * cols);
      const rowWidth = (rowItems - 1) * colGap;
      const x = centerX - rowWidth / 2 + col * colGap - 18;

      nList.push({
        id: cand.id,
        type: "partner",
        position: { x, y: 256 + row * 108 },
        data: { cand, tier, selected: selectedId === cand.id, onActivate: () => onSelectCandidate(cand) },
      });

      eList.push({
        id: `e-start-${cand.id}`,
        source: "START",
        target: cand.id,
        style: {
          stroke:
            tier === "red"
              ? "rgba(214, 58, 42, 0.55)"
              : tier === "amber"
              ? "rgba(240, 184, 126, 0.5)"
              : "rgba(14, 42, 46, 0.24)",
          strokeWidth: 1.4,
        },
      });

      (cand.competitor_overlap || []).forEach((ov) => {
        const compId = compMap[ov.toLowerCase()];
        if (compId) {
          eList.push({
            id: `e-${compId}-${cand.id}`,
            source: compId,
            target: cand.id,
            style: { stroke: "#1FA36B", strokeWidth: 2.2 },
          });
        }
      });
    });

    return { nodes: nList, edges: eList };
  }, [startupName, competitors, candidates, graphCandidates, selectedId, selectedCompetitor, onSelectCompetitor, onSelectCandidate]);

  if (!candidates.length) {
    return (
      <div className="h-[360px] rounded-xl border border-dashed border-slate-700/[0.27] bg-[#EDF4F2] flex flex-col items-center justify-center text-center p-6">
        <p className="text-sm font-semibold text-[#102E33]">No Channel Graph Yet</p>
        <p className="text-xs text-[#56726B] max-w-xs mt-1">
          Click <strong>Find verified partners</strong> above to crawl feeds and build the competitor overlap graph.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-[540px] w-full rounded-xl border border-slate-700/[0.19] bg-[#E3EFEC]/80 backdrop-blur-md overflow-hidden shadow-[inset_0_0_24px_rgba(0,0,0,0.35)]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        nodesFocusable={false}
        fitView
        fitViewOptions={{ padding: 0.1 }}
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
        <Background color="rgba(14, 42, 46, 0.12)" gap={22} size={1} />
        <Controls showInteractive={false} />
      </ReactFlow>

      {filtered.length > 6 && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          aria-pressed={showAll}
          className="btn-secondary absolute top-3 right-3 z-10 px-2.5 py-1 text-[11px] font-medium cursor-pointer backdrop-blur-md"
        >
          {showAll ? "Show top 6" : `Show all ${filtered.length}`}
        </button>
      )}

      <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2.5 bg-[#FFFFFF]/90 backdrop-blur-md border border-slate-700/[0.19] rounded-lg px-3 py-1.5 text-[11.5px] font-medium text-[#4E6B66]">
        <span className="flex items-center gap-1.5 text-[#0E7A52]">
          <span className="w-2 h-2 rounded-full bg-[#1FA36B]" /> Overlap
        </span>
        <span className="text-slate-700/35">·</span>
        <span className="flex items-center gap-1.5 text-[#9A621F]">
          <span className="w-2 h-2 rounded-full bg-[#9A621F]" /> Adjacent
        </span>
        <span className="text-slate-700/35">·</span>
        <span className="flex items-center gap-1.5 text-[#C22E1E]">
          <span className="w-2 h-2 rounded-full bg-[#D63A2A]" /> Dropped
        </span>
      </div>
    </div>
  );
};
