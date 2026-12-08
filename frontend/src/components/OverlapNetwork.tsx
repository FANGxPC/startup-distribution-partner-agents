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
import { Mic, Mail, Sparkles, Swords, CheckCircle2, Clock, XCircle } from "lucide-react";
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
      className={`px-4 py-2.5 rounded-xl border text-center min-w-[164px] shadow-md transition-all ${
        isStartup
          ? "bg-[#0C2422] border-[#143633] text-[#F8F5EE]"
          : data.selected
          ? "bg-[#D9482B] border-[#982510] text-white ring-3 ring-[#D9482B]/35 scale-[1.03]"
          : "bg-[#F8F5EE] border-[#0C2422]/30 text-[#0C2422] hover:border-[#D9482B]"
      } ${data.clickable ? "cursor-pointer" : ""} ${data.dimmed ? "opacity-55" : ""}`}
    >
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <div className="flex items-center justify-center gap-1.5 text-xs font-bold tracking-tight">
        {isStartup ? (
          <Sparkles className="w-3.5 h-3.5 text-[#D9482B]" />
        ) : (
          <Swords className={`w-3.5 h-3.5 ${data.selected ? "text-white" : "text-[#24528A]"}`} />
        )}
        <span className="truncate max-w-[140px]">{data.label}</span>
      </div>
      <div
        className={`text-[10px] mt-0.5 font-semibold flex items-center justify-center gap-1.5 ${
          isStartup ? "text-[#D3C9B8]" : data.selected ? "text-[#FED7AA]" : "text-[#455956]"
        }`}
      >
        <span>{isStartup ? "Your Brand" : "Competitor Pill"}</span>
        {!isStartup && typeof data.matchCount === "number" && (
          <span
            className={`px-1.5 py-0.2 rounded font-mono text-[9.5px] border ${
              data.selected
                ? "bg-white/20 border-white/35 text-white"
                : "bg-white border-[#D3C9B8] text-[#0C2422]"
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
    green: "bg-[#EEF8F2] border-[#157A52] text-[#0D4A31]",
    amber: "bg-[#FCF6E8] border-[#C47D18] text-[#78490A]",
    red: "bg-[#FDF1F3] border-[#B91C3C] text-[#881337] opacity-90",
  }[tier];

  return (
    <div
      className={`px-3.5 py-2.5 rounded-xl border w-[198px] cursor-pointer transition-all duration-150 shadow-xs hover:shadow-md hover:-translate-y-0.5 ${palette} ${
        selected ? "ring-3 ring-[#D9482B] scale-[1.03] shadow-lg" : ""
      }`}
    >
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon className="w-3.5 h-3.5 shrink-0" />
          <span className="text-[11.5px] font-bold truncate">{cand.name}</span>
        </div>
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/95 border border-black/10 font-bold shrink-0">
          {cand.competitor_overlap?.length ? `${cand.competitor_overlap.length} hit` : "adj"}
        </span>
      </div>
      <div className="text-[10px] opacity-80 mt-1 truncate font-medium">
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
      const isSelectedComp = Boolean(selectedCompetitor && selectedCompetitor.toLowerCase() === comp.toLowerCase());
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
          stroke: isSelectedComp ? "#D9482B" : "#24528A",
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
          stroke: tier === "red" ? "#B91C3C" : tier === "amber" ? "#C47D18" : "#D3C9B8",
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
            animated: true,
            style: { stroke: "#157A52", strokeWidth: 2.2 },
          });
        }
      });
    });

    return { nodes: nList, edges: eList };
  }, [startupName, competitors, candidates, filtered, selectedId, selectedCompetitor, onSelectCompetitor]);

  if (!candidates.length) {
    return (
      <div className="h-[416px] rounded-xl border border-dashed border-[#D3C9B8] bg-[#F8F5EE] flex flex-col items-center justify-center text-center p-8">
        <div className="w-12 h-12 rounded-2xl bg-[#FDF2EE] border border-[#F5C7BA] flex items-center justify-center mb-3.5 shadow-xs">
          <Sparkles className="w-5 h-5 text-[#D9482B]" />
        </div>
        <p className="font-display text-lg font-bold text-[#112220]">Ready to Map Verified Channels</p>
        <p className="text-xs text-[#455956] max-w-md mt-1.5 leading-relaxed">
          Launch <strong>Run Verification Scan</strong> above to crawl live iTunes Podcast RSS feeds, editorial newsletters, and Hacker News blogs for active competitor citations.
        </p>
        <div className="mt-5 flex items-center justify-center gap-2 flex-wrap text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EEF8F2] border border-[#B8DFC9] text-[#0D4A31]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#157A52]" /> Competitor Overlap
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FCF6E8] border border-[#EAD29C] text-[#78490A]">
            <Clock className="w-3.5 h-3.5 text-[#C47D18]" /> Active Niche Adjacent
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FDF1F3] border border-[#F5C2CC] text-[#881337]">
            <XCircle className="w-3.5 h-3.5 text-[#B91C3C]" /> Eliminated / Stale
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-[440px] w-full rounded-xl border border-[#DFD6C7] bg-[#F8F5EE] overflow-hidden">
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
        <Background color="rgba(12, 36, 34, 0.065)" gap={20} size={1} />
        <Controls showInteractive={false} />
      </ReactFlow>

      {filtered.length === 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-14 flex justify-center px-4">
          <div className="pointer-events-auto px-4 py-2.5 rounded-xl bg-white/95 border border-[#DFD6C7] shadow-sm text-xs text-[#455956] text-center">
            No channels match the active{" "}
            <strong className="text-[#0C2422]">
              {selectedCompetitor ? `${filter} · ${selectedCompetitor}` : filter}
            </strong>{" "}
            filter.
            {selectedCompetitor && onSelectCompetitor && (
              <button
                onClick={() => onSelectCompetitor(null)}
                className="ml-2 text-[#C0391E] font-bold hover:underline cursor-pointer"
              >
                Clear competitor
              </button>
            )}
          </div>
        </div>
      )}

      {/* Compact Legend Pill */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 bg-white/95 backdrop-blur-xs border border-[#E5DDD0] px-3 py-1.5 rounded-lg shadow-xs text-[10.5px] font-semibold text-[#455956]">
        <span className="flex items-center gap-1 text-[#0D4A31]">
          <span className="w-2 h-2 rounded-full bg-[#157A52]" /> Overlap
        </span>
        <span className="text-[#D3C9B8]">·</span>
        <span className="flex items-center gap-1 text-[#78490A]">
          <span className="w-2 h-2 rounded-full bg-[#C47D18]" /> Adjacent
        </span>
        <span className="text-[#D3C9B8]">·</span>
        <span className="flex items-center gap-1 text-[#881337]">
          <span className="w-2 h-2 rounded-full bg-[#B91C3C]" /> Eliminated
        </span>
      </div>
    </div>
  );
};
