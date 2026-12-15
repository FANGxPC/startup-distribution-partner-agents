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

export function comparePartnerPriority(a: PartnerCandidate, b: PartnerCandidate): number {
  const tierRank = (candidate: PartnerCandidate) =>
    classifyTier(candidate) === "green" ? 0 : classifyTier(candidate) === "amber" ? 1 : 2;
  const overlapCount = (candidate: PartnerCandidate) =>
    candidate.signal_breakdown?.verified_competitor_overlap_count ?? candidate.competitor_overlap.length;
  const publicSubmission = (candidate: PartnerCandidate) =>
    Number(Boolean(candidate.signal_breakdown?.has_public_submission_url || candidate.submission_url));
  const historyAdjustment = (candidate: PartnerCandidate) =>
    candidate.signal_breakdown?.historical_rank_adjustment ?? 0;

  return (
    tierRank(a) - tierRank(b) ||
    overlapCount(b) - overlapCount(a) ||
    publicSubmission(b) - publicSubmission(a) ||
    historyAdjustment(b) - historyAdjustment(a) ||
    (a.days_inactive ?? 999) - (b.days_inactive ?? 999)
  );
}

export function candidateMatchesCompetitor(c: PartnerCandidate, competitor: string): boolean {
  const needle = competitor.trim().toLowerCase();
  if (!needle) return true;
  if ((c.competitor_overlap || []).some((o) => o.toLowerCase() === needle)) return true;
  if ((c.evidence_items || []).some((e) => (e.competitor_mentioned || "").toLowerCase() === needle)) return true;
  if ((c.claims || []).some((cl) => (cl.competitor_mentioned || "").toLowerCase() === needle)) return true;
  return false;
}
