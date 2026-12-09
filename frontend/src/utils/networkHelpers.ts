import type { PartnerCandidate } from "../types";

export function classifyTier(c: PartnerCandidate): "green" | "amber" | "red" {
  if (["killed_inactive", "killed_unreachable", "killed_critic", "rejected_human"].includes(c.status)) {
    return "red";
  }
  if ((c.competitor_overlap && c.competitor_overlap.length > 0) || c.status === "approved") {
    return "green";
  }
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
