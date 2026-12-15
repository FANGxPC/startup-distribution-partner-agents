export type ChannelType = "podcast" | "newsletter";

export type WorkspaceId = "overview" | "discovery" | "checkpoint" | "kits" | "breakeven" | "audit";

export type GraphFilter = "viable" | "all" | "green" | "amber" | "red";

export type DrawerKind = "guardrails" | "tools";
export type ToolTab = "runs" | "disclosure" | "model";

export interface DrawerState {
  title: string;
  kind: DrawerKind;
  toolTab?: ToolTab;
}

export type ReachOverrides = Record<string, number | null>;

export interface ProviderCredentials {
  groq: string;
  gemini: string;
  openrouter: string;
  huggingface: string;
  ollama_url: string;
  use_local_ollama: boolean;
}

export interface StartupProfile {
  name: string;
  url: string;
  one_liner: string;
  target_icp: string;
  niche_keywords: string[] | string;
  verified_capabilities: string[];
  competitors: string[] | string;
  ltv_eur: number;
  gross_margin_pct: number;
  weekly_hours: number;
}

export interface EvidenceItem {
  source_url: string;
  title: string;
  published_at: string;
  fetched_at: string;
  fetch_source: string;
  raw_excerpt: string;
  verified_quote: string;
  quote_verified: boolean;
  competitor_mentioned?: string | null;
  http_status: number;
}

export interface ClaimRecord {
  quote: string;
  source_url: string;
  published_at: string;
  fetched_at: string;
  fetch_source: string;
  verified: boolean;
  http_status?: number;
  competitor_mentioned?: string | null;
  verification_note: string;
}

export interface SignalBreakdown {
  http_reachable: boolean;
  http_status: number;
  days_since_last_post?: number | null;
  active_within_cutoff: boolean;
  cutoff_days_used: number;
  posts_per_month: number;
  verified_competitor_overlap_count: number;
  verified_competitor_overlap: string[];
  has_public_submission_url: boolean;
  verified_claims_count: number;
  unverified_claims_count: number;
  logged_outcome_wins: number;
  historical_completed_outcomes?: number;
  historical_published?: number;
  historical_declined?: number;
  historical_published_rate_pct?: number | null;
  historical_rank_adjustment?: number;
  historical_rank_explanation?: string;
  estimated_reach?: number | null;
  reach_status: string;
}

export interface RunParameters {
  inactive_cutoff_days: number;
  risk_buffer: number;
  max_rev_share_cap_pct: number;
  margin_rev_share_fraction: number;
  max_pitch_words: number;
  max_critic_revisions: number;
  counter_base_fee_ratio: number;
  quota_mode?: "auto" | "minimal" | "full";
  manual_baseline_mins?: number | null;
}

export interface PartnerCandidate {
  id: string;
  name: string;
  channel_type: ChannelType;
  feed_url: string;
  homepage_url: string;
  submission_url: string;
  submission_guidelines?: string;
  fetch_status: string;
  http_status: number;
  last_published_at: string;
  days_inactive?: number | null;
  posts_per_month: number;
  competitor_overlap: string[];
  signal_breakdown?: SignalBreakdown;
  estimated_reach?: number | null;
  status: string;
  kill_reason: string;
  evidence_items: EvidenceItem[];
  claims?: ClaimRecord[];
  stripped_claims_count?: number;
  audience_summary: string;
  topic_gaps: string[];
}

export interface DealProposal {
  partner_id: string;
  deal_format: string;
  offer_summary: string;
  proposed_cpa_eur: number;
  proposed_rev_share_pct: number;
  cited_episode_title: string;
  pitch_subject: string;
  pitch_body: string;
  newsletter_blurb: string;
  talking_points: string[];
  day5_followup: string;
  day12_followup: string;
  utm_campaign: string;
  estimated_prep_minutes: number;
}

export interface CritiqueHistoryItem {
  partner_id: string;
  iteration: number;
  passed: boolean;
  deterministic_violations: string[];
  critic_issues: string[];
  revision_instructions: string;
  strategist_model: string;
  critic_model: string;
}

export interface DecisionBrief {
  partner_id: string;
  case_for: string[];
  case_against: string[];
  unverified_claims: string[];
}

export interface HumanDecision {
  partner_id: string;
  decision: "approve" | "override_approve" | "reject";
  deal_format: string;
  offer_type: string;
  offer_value: string;
  edited_pitch: string;
  evidence_reviewed?: boolean;
  offer_reviewed?: boolean;
  pitch_reviewed?: boolean;
  critic_flags_reviewed?: boolean;
  rationale: string;
  allocated_minutes: number;
  predicted_outcome: "no_reply" | "replied" | "published" | "declined" | null;
  predicted_signups: number | null;
  prediction_notes?: string;
}

export interface HumanDecisionDraft extends Omit<HumanDecision, "decision"> {
  decision: HumanDecision["decision"] | "";
  evidence_reviewed: boolean;
  offer_reviewed: boolean;
  pitch_reviewed: boolean;
  critic_flags_reviewed: boolean;
}

export interface UsageModelStats {
  calls: number;
  prompt_tokens: number;
  completion_tokens: number;
  cached_calls: number;
}

export interface UsageLogRow {
  id?: number;
  run_id?: string;
  provider: string;
  model: string;
  node_name: string;
  prompt_tokens: number;
  completion_tokens: number;
  cached: number | boolean;
  failover_from?: string;
  latency_ms: number;
  created_at?: string;
}

export interface UsageSummary {
  total_calls: number;
  live_calls: number;
  cache_hits: number;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  estimated_cost_usd: number;
  failovers: string[];
  by_model?: Record<string, UsageModelStats>;
  logs?: UsageLogRow[];
}

export interface SensitivityRow {
  ctr_pct: number;
  conv_pct: number;
  expected_clicks: number;
  expected_paid_signups: number;
  expected_gross_profit_eur: number;
  net_profit_eur: number;
  roi_pct?: number | null;
  within_safe_buffer: boolean;
}

export interface NegotiationResult {
  partner_name: string;
  asked_flat_fee_eur: number;
  asked_rev_share_pct: number;
  estimated_reach?: number | null;
  reach_known: boolean;
  reach_display: string;
  assumed_ctr_pct?: number | null;
  assumed_signup_conv_pct?: number | null;
  gp_per_signup_eur: number;
  required_break_even_signups: number;
  required_break_even_conv_pct?: number | null;
  required_safe_conv_pct?: number | null;
  expected_paid_signups?: number | null;
  expected_gross_profit_eur?: number | null;
  max_safe_flat_fee_eur?: number | null;
  max_safe_bounty_per_signup_eur: number;
  is_profitable_at_ask?: boolean | null;
  recommendation: string;
  sensitivity_table?: SensitivityRow[];
  counter_draft?: {
    counter_offer_summary: string;
    reply_subject: string;
    reply_body: string;
  } | null;
}

export interface RunDataPayload {
  run_id: string;
  thread_id: string;
  human_gate_pending?: boolean;
  decision_drafts?: Record<string, Partial<HumanDecisionDraft>>;
  state: {
    startup_profile?: StartupProfile;
    parameters?: RunParameters;
    margin_limits?: {
      max_safe_cpa_eur: number;
      max_safe_rev_share_pct: number;
      risk_buffer?: number;
      max_rev_share_cap_pct?: number;
      margin_rev_share_fraction?: number;
    };
    candidates?: PartnerCandidate[];
    proposals?: Record<string, DealProposal>;
    critiques?: Record<string, CritiqueHistoryItem>;
    strategist_meta?: Record<string, { provider: string; model_label: string }>;
    debate_history?: CritiqueHistoryItem[];
    revision_count?: number;
    stripped_quotes_count?: number;
    decision_briefs?: Record<string, DecisionBrief>;
    human_decisions?: HumanDecision[];
    status?: string;
  };
  usage?: UsageSummary;
  run_meta?: {
    agent_duration_secs?: number;
    manual_baseline_mins?: number;
    status?: string;
  };
  competitor_matrix?: Record<string, Record<string, number>>;
  override_logs?: Array<Record<string, unknown>>;
}

export const DEFAULT_PARAMETERS: RunParameters = {
  inactive_cutoff_days: 45,
  risk_buffer: 0.35,
  max_rev_share_cap_pct: 30.0,
  margin_rev_share_fraction: 0.4,
  max_pitch_words: 145,
  max_critic_revisions: 2,
  counter_base_fee_ratio: 0.7,
  quota_mode: "auto",
  manual_baseline_mins: null,
};

export const DEFAULT_CREDS: ProviderCredentials = {
  groq: "",
  gemini: "",
  openrouter: "",
  huggingface: "",
  ollama_url: "http://localhost:11434",
  use_local_ollama: true,
};
