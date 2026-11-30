export type PlanId = "essential" | "pro" | "elite";

export type Feature =
  | "journal"
  | "analytics"
  | "charts"
  | "watchlist"
  | "dashboard"
  | "advancedAnalytics"
  | "backtest"
  | "ai"
  | "alerts"
  | "exports"
  | "advancedCharts"
  | "unlimitedAccounts"
  | "eliteTools";

const NEED: Record<Feature, number> = {
  journal: 1,
  analytics: 1,
  charts: 1,
  watchlist: 1,
  dashboard: 1,
  advancedAnalytics: 2,
  backtest: 2,
  ai: 2,
  alerts: 2,
  exports: 2,
  advancedCharts: 2,
  unlimitedAccounts: 2,
  eliteTools: 3,
};

export function planRank(plan: string) {
  if (plan === "elite") return 3;
  if (plan === "pro") return 2;
  return 1;
}

export function can(plan: string, feature: Feature) {
  return planRank(plan) >= NEED[feature];
}

export function accountLimit(plan: string) {
  return can(plan, "unlimitedAccounts") ? 99 : 2;
}

export function planLabel(plan: string) {
  if (plan === "elite") return "Elite";
  if (plan === "pro") return "Pro";
  return "Essential";
}
