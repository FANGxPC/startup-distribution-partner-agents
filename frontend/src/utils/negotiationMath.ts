import {
  DEFAULT_PARAMETERS,
  type NegotiationResult,
  type RunParameters,
  type SensitivityRow,
  type StartupProfile,
} from "../types";

export interface MarginLimitsResult {
  max_safe_cpa_eur: number;
  max_safe_rev_share_pct: number;
  gp_per_signup_eur: number;
}

export interface EvaluatePartnerQuoteInput {
  partnerName: string;
  askedFlatFeeEur: number;
  askedRevSharePct: number;
  estimatedReach: number | null | undefined;
  assumedCtrPct?: number | null;
  assumedSignupConvPct?: number | null;
  profile: Pick<StartupProfile, "ltv_eur" | "gross_margin_pct">;
  params?: Partial<RunParameters>;
}

export interface ReachFrontierInput {
  askedFlatFeeEur: number;
  assumedCtrPct: number;
  assumedSignupConvPct: number;
  gpPerSignupEur: number;
  riskBuffer: number;
}

export interface ReachFrontierPoint {
  reach: number;
  expectedSignups: number;
  expectedGpEur: number;
  netProfitEur: number;
  maxSafeFlatFeeEur: number;
}

export interface ReachFrontierResult {
  breakEvenReach: number | null;
  safeReach: number | null;
  points: ReachFrontierPoint[];
}

function sanitizeNonNegative(value: unknown, fallback = 0): number {
  if (value === null || value === undefined || value === "") return fallback;
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, num);
}

function sanitizeClamped(
  value: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  if (value === null || value === undefined || value === "") return fallback;
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function computeMarginLimits(
  profile: Pick<StartupProfile, "ltv_eur" | "gross_margin_pct">,
  params?: Partial<RunParameters>
): MarginLimitsResult {
  const ltv = sanitizeNonNegative(profile.ltv_eur, 0);
  const marginPct = sanitizeClamped(profile.gross_margin_pct, 0, 0, 100);

  const riskBuffer = sanitizeClamped(
    params?.risk_buffer,
    DEFAULT_PARAMETERS.risk_buffer,
    0,
    1
  );
  const maxRevShareCapPct = sanitizeClamped(
    params?.max_rev_share_cap_pct,
    DEFAULT_PARAMETERS.max_rev_share_cap_pct,
    0,
    100
  );
  const marginRevShareFraction = sanitizeClamped(
    params?.margin_rev_share_fraction,
    DEFAULT_PARAMETERS.margin_rev_share_fraction,
    0,
    1
  );

  const grossMarginRatio = marginPct / 100.0;
  const gp_per_signup_eur = roundTo(ltv * grossMarginRatio, 2);
  const max_safe_cpa_eur = roundTo(ltv * grossMarginRatio * riskBuffer, 2);
  const max_safe_rev_share_pct = roundTo(
    Math.min(maxRevShareCapPct, marginPct * marginRevShareFraction),
    1
  );

  return {
    max_safe_cpa_eur,
    max_safe_rev_share_pct,
    gp_per_signup_eur,
  };
}

export function buildSensitivityTable(
  estimatedReach: number,
  askedFlatFeeEur: number,
  gpPerSignupEur: number,
  riskBuffer: number
): SensitivityRow[] {
  const reach = sanitizeNonNegative(estimatedReach, 0);
  const askedFee = sanitizeNonNegative(askedFlatFeeEur, 0);
  const gpPerSignup = sanitizeNonNegative(gpPerSignupEur, 0);
  const safeRiskBuffer = sanitizeClamped(
    riskBuffer,
    DEFAULT_PARAMETERS.risk_buffer,
    0,
    1
  );

  const ctrs = [0.5, 1.0, 2.0, 3.5];
  const convs = [1.0, 2.0, 3.0, 5.0];
  const rows: SensitivityRow[] = [];
  const safeFactor = 1.0 - safeRiskBuffer;

  for (const ctr of ctrs) {
    const clicks = roundTo(reach * (ctr / 100.0), 1);
    for (const conv of convs) {
      const signups = roundTo(clicks * (conv / 100.0), 2);
      const gp = roundTo(signups * gpPerSignup, 2);
      const net = roundTo(gp - askedFee, 2);
      const roi =
        askedFee > 0 ? roundTo(((gp - askedFee) / askedFee) * 100.0, 1) : null;
      const within_safe_buffer = askedFee <= gp * safeFactor;
      rows.push({
        ctr_pct: ctr,
        conv_pct: conv,
        expected_clicks: clicks,
        expected_paid_signups: signups,
        expected_gross_profit_eur: gp,
        net_profit_eur: net,
        roi_pct: roi,
        within_safe_buffer,
      });
    }
  }

  return rows;
}

export function evaluatePartnerQuoteClient(
  input: EvaluatePartnerQuoteInput
): NegotiationResult {
  const riskBuffer = sanitizeClamped(
    input.params?.risk_buffer,
    DEFAULT_PARAMETERS.risk_buffer,
    0,
    1
  );
  const counterBaseRatio = sanitizeClamped(
    input.params?.counter_base_fee_ratio,
    DEFAULT_PARAMETERS.counter_base_fee_ratio,
    0,
    1
  );

  const askedFlatFee = sanitizeNonNegative(input.askedFlatFeeEur, 0);
  const askedRevShare = sanitizeNonNegative(input.askedRevSharePct, 0);
  const ctr = input.assumedCtrPct == null ? null : sanitizeNonNegative(input.assumedCtrPct, 0);
  const conv = input.assumedSignupConvPct == null ? null : sanitizeNonNegative(input.assumedSignupConvPct, 0);

  const limits = computeMarginLimits(input.profile, input.params);
  const gpPerSignup = limits.gp_per_signup_eur;
  const reqSignups =
    gpPerSignup > 0 ? roundTo(askedFlatFee / gpPerSignup, 2) : 0.0;

  const rawReach = input.estimatedReach;
  const reachKnown =
    rawReach !== null &&
    rawReach !== undefined &&
    Number.isFinite(rawReach) &&
    rawReach > 0;

  if (!reachKnown) {
    const revOk = askedRevShare <= limits.max_safe_rev_share_pct;
    const isProfitable = askedFlatFee > 0 || !revOk ? false : true;
    const recommendation =
      `REACH UNKNOWN: Cannot project expected clicks/signups without verified partner reach. ` +
      `At €${gpPerSignup.toFixed(2)} gross profit/signup, €${askedFlatFee.toFixed(0)} flat requires ` +
      `${reqSignups.toFixed(2)} paid signups just to break even (0% margin). Propose a performance bounty ` +
      `up to €${limits.max_safe_cpa_eur.toFixed(2)}/paid signup or ≤${limits.max_safe_rev_share_pct.toFixed(1)}% rev-share.`;

    return {
      partner_name: input.partnerName,
      asked_flat_fee_eur: askedFlatFee,
      asked_rev_share_pct: askedRevShare,
      estimated_reach: null,
      reach_known: false,
      reach_display: "unknown",
      assumed_ctr_pct: ctr,
      assumed_signup_conv_pct: conv,
      gp_per_signup_eur: gpPerSignup,
      required_break_even_signups: reqSignups,
      required_break_even_conv_pct: null,
      required_safe_conv_pct: null,
      expected_paid_signups: null,
      expected_gross_profit_eur: null,
      max_safe_flat_fee_eur: null,
      max_safe_bounty_per_signup_eur: limits.max_safe_cpa_eur,
      is_profitable_at_ask: isProfitable,
      recommendation,
      sensitivity_table: [],
      counter_draft: null,
    };
  }

  const reach = rawReach as number;
  const reachDisplay = reach.toLocaleString("en-US");

  if (ctr === null || conv === null) {
    return {
      partner_name: input.partnerName,
      asked_flat_fee_eur: askedFlatFee,
      asked_rev_share_pct: askedRevShare,
      estimated_reach: reach,
      reach_known: true,
      reach_display: reachDisplay,
      assumed_ctr_pct: ctr,
      assumed_signup_conv_pct: conv,
      gp_per_signup_eur: gpPerSignup,
      required_break_even_signups: reqSignups,
      required_break_even_conv_pct: null,
      required_safe_conv_pct: null,
      expected_paid_signups: null,
      expected_gross_profit_eur: null,
      max_safe_flat_fee_eur: null,
      max_safe_bounty_per_signup_eur: limits.max_safe_cpa_eur,
      is_profitable_at_ask: null,
      recommendation:
        "Reach is known, but click-through and signup conversion assumptions are missing. Add both before estimating clicks, signups, or return.",
      sensitivity_table: [],
      counter_draft: null,
    };
  }

  const expectedClicks = reach * (ctr / 100.0);
  const expectedSignups = roundTo(expectedClicks * (conv / 100.0), 2);
  const expectedGp = roundTo(expectedSignups * gpPerSignup, 2);
  const maxSafeFlatFee = roundTo(
    Math.max(0.0, expectedGp * (1.0 - riskBuffer)),
    2
  );

  const reqConvPct =
    expectedClicks > 0
      ? roundTo((reqSignups / expectedClicks) * 100.0, 2)
      : null;
  const safeDenom = expectedClicks * (1.0 - riskBuffer);
  const reqSafeConvPct =
    safeDenom > 0 ? roundTo((reqSignups / safeDenom) * 100.0, 2) : null;

  const flatOk = askedFlatFee <= maxSafeFlatFee;
  const revOk = askedRevShare <= limits.max_safe_rev_share_pct;
  const isProfitableVal = flatOk && revOk;

  const sensitivityTable = buildSensitivityTable(
    reach,
    askedFlatFee,
    gpPerSignup,
    riskBuffer
  );

  let recommendation: string;
  if (isProfitableVal) {
    recommendation =
      `SAFE WITHIN MARGIN: Ask (€${askedFlatFee.toFixed(0)} flat / ${askedRevShare.toFixed(1)}% rev-share) ` +
      `fits under safe limits (€${maxSafeFlatFee.toFixed(0)} max flat, ${limits.max_safe_rev_share_pct.toFixed(1)}% max rev-share). ` +
      `Break-even requires ${reqSignups.toFixed(2)} signups (${(reqConvPct ?? 0).toFixed(2)}% click-to-paid conv).`;
  } else {
    const reasons: string[] = [];
    if (!flatOk) {
      reasons.push(
        `€${askedFlatFee.toFixed(0)} flat exceeds break-even safe cap of €${maxSafeFlatFee.toFixed(0)} ` +
          `(needs ${reqSignups.toFixed(2)} paid signups = ${(reqConvPct ?? 0).toFixed(2)}% conv break-even vs ${conv}% assumed)`
      );
    }
    if (!revOk) {
      reasons.push(
        `${askedRevShare.toFixed(1)}% rev-share exceeds ${limits.max_safe_rev_share_pct.toFixed(1)}% margin cap`
      );
    }
    const counterBase = Math.round(maxSafeFlatFee * counterBaseRatio);
    recommendation =
      `COUNTER-OFFER REQUIRED: ${reasons.join("; ")}. ` +
      `Propose €${counterBase.toFixed(0)} base + €${limits.max_safe_cpa_eur.toFixed(0)} per paid signup ` +
      `(or ≤${limits.max_safe_rev_share_pct.toFixed(1)}% capped rev-share).`;
  }

  return {
    partner_name: input.partnerName,
    asked_flat_fee_eur: askedFlatFee,
    asked_rev_share_pct: askedRevShare,
    estimated_reach: reach,
    reach_known: true,
    reach_display: reachDisplay,
    assumed_ctr_pct: ctr,
    assumed_signup_conv_pct: conv,
    gp_per_signup_eur: gpPerSignup,
    required_break_even_signups: reqSignups,
    required_break_even_conv_pct: reqConvPct,
    required_safe_conv_pct: reqSafeConvPct,
    expected_paid_signups: expectedSignups,
    expected_gross_profit_eur: expectedGp,
    max_safe_flat_fee_eur: maxSafeFlatFee,
    max_safe_bounty_per_signup_eur: limits.max_safe_cpa_eur,
    is_profitable_at_ask: isProfitableVal,
    recommendation,
    sensitivity_table: sensitivityTable,
    counter_draft: null,
  };
}

export function computeReachFrontier(
  input: ReachFrontierInput
): ReachFrontierResult {
  const askedFee = sanitizeNonNegative(input.askedFlatFeeEur, 0);
  const ctr = sanitizeNonNegative(input.assumedCtrPct, 0);
  const conv = sanitizeNonNegative(input.assumedSignupConvPct, 0);
  const gpPerSignup = sanitizeNonNegative(input.gpPerSignupEur, 0);
  const riskBuffer = sanitizeClamped(
    input.riskBuffer,
    DEFAULT_PARAMETERS.risk_buffer,
    0,
    1
  );

  const yieldPerReach = (ctr / 100.0) * (conv / 100.0) * gpPerSignup;
  const safeFactor = 1.0 - riskBuffer;

  const makePoint = (reach: number): ReachFrontierPoint => {
    const expectedSignups = roundTo(reach * (ctr / 100.0) * (conv / 100.0), 2);
    const expectedGpEur = roundTo(expectedSignups * gpPerSignup, 2);
    const netProfitEur = roundTo(expectedGpEur - askedFee, 2);
    const maxSafeFlatFeeEur = roundTo(
      Math.max(0.0, expectedGpEur * safeFactor),
      2
    );
    return {
      reach,
      expectedSignups,
      expectedGpEur,
      netProfitEur,
      maxSafeFlatFeeEur,
    };
  };

  if (yieldPerReach <= 0 || askedFee <= 0) {
    const points: ReachFrontierPoint[] = [];
    for (let i = 0; i <= 8; i += 1) {
      const reach = 1000 + i * 3000;
      points.push(makePoint(reach));
    }
    return {
      breakEvenReach: askedFee <= 0 ? 0 : null,
      safeReach: askedFee <= 0 ? 0 : null,
      points,
    };
  }

  const breakEvenReach = Math.ceil(askedFee / yieldPerReach);
  const safeReach =
    safeFactor > 0
      ? Math.ceil(askedFee / (yieldPerReach * safeFactor))
      : null;

  const maxReach = Math.max(
    20000,
    Math.ceil((((safeReach ?? breakEvenReach ?? 10000) * 1.35) / 1000)) * 1000
  );

  const points: ReachFrontierPoint[] = [];
  for (let i = 0; i <= 8; i += 1) {
    const reach = Math.round((maxReach * i) / 8);
    points.push(makePoint(reach));
  }

  return {
    breakEvenReach,
    safeReach,
    points,
  };
}
