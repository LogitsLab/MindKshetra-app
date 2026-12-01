/**
 * Pure readers for the engine 2.3 chart payload fields the app shows:
 * chart.timeCertainty (which facts hold across the possible birth window) and
 * chart.claims (multi-method agreements). Free of React Native imports so they
 * are unit-testable in node.
 */

export type FactStatus = {
  status?: string;
  borderline?: boolean;
  transitions?: Array<{ atLocal?: string; from?: string; to?: string }>;
};
export type TimeCertainty = {
  precision?: "exact" | "approx" | "unknown";
  window?: { startLocal?: string; endLocal?: string };
  facts?: Record<string, FactStatus>;
  dashaDateSpreadDays?: number;
};
export type Bi = { en: string; hi: string };
export type Evidence = { ruleId: string; method: Bi; explain: Bi; sensitive?: boolean };
export type AppClaim = {
  claimId: string;
  domain: string;
  kind: "support" | "pressure";
  title: Bi;
  score: number;
  label: "one" | "two" | "several" | "hidden";
  supports: Evidence[];
  opposes: Evidence[];
  locked: Array<{ ruleId: string; method: Bi; needs: "needs_time" | "needs_exact_time" }>;
  activeNow: boolean;
};

export function timeCertaintyOf(chart: Record<string, unknown> | null | undefined): TimeCertainty | null {
  const tc = chart?.timeCertainty;
  return tc && typeof tc === "object" ? (tc as TimeCertainty) : null;
}

/** True when the fact holds across the birth window (legacy payloads: !tobUnknown). */
export function factKnown(chart: Record<string, unknown> | null | undefined, key: string): boolean {
  const tc = timeCertaintyOf(chart);
  if (tc?.facts) return tc.facts[key]?.status === "fixed";
  return !chart?.tobUnknown;
}

export function claimsOf(chart: Record<string, unknown> | null | undefined): AppClaim[] {
  const raw = chart?.claims;
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (c): c is AppClaim =>
      Boolean(c) &&
      typeof c === "object" &&
      typeof (c as AppClaim).claimId === "string" &&
      typeof (c as AppClaim).title?.en === "string"
  );
}

