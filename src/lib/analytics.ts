import { addCalendarDays, sastYmd, weekdayIndex } from "@/lib/format";
import type { TradeView } from "@/lib/types";

export type SliceStats = {
  trades: number;
  wins: number;
  losses: number;
  breakeven: number;
  winRate: number;
  net: number;
  grossProfit: number;
  grossLoss: number;
  profitFactor: number | null;
  avgWin: number;
  avgLoss: number;
  payoff: number | null;
  avgR: number | null;
  expectancy: number;
  fees: number;
  swap: number;
  maxDrawdown: number;
  maxDrawdownPct: number;
  equity: { t: string; v: number }[];
  frequencyPerWeek: number;
};

export type GroupStat = { key: string; stats: SliceStats };

export function outcomeOf(status: string, pnl: number) {
  if (status !== "closed") return "open";
  if (pnl > 1) return "win";
  if (pnl < -1) return "loss";
  return "breakeven";
}

export function statsFor(input: TradeView[], startingNav = 42000): SliceStats {
  const closed = input.filter((trade) => trade.status === "closed");
  const wins = closed.filter((trade) => trade.outcome === "win");
  const losses = closed.filter((trade) => trade.outcome === "loss");
  const breakeven = closed.filter((trade) => trade.outcome === "breakeven");
  const grossProfit = wins.reduce((sum, trade) => sum + trade.pnl, 0);
  const grossLoss = losses.reduce((sum, trade) => sum + trade.pnl, 0);
  const net = closed.reduce((sum, trade) => sum + trade.pnl, 0);
  const fees = closed.reduce((sum, trade) => sum + trade.fees, 0);
  const swap = closed.reduce((sum, trade) => sum + trade.swap, 0);
  const decisive = wins.length + losses.length;
  const winRate = decisive ? wins.length / decisive : 0;
  const avgWin = wins.length ? grossProfit / wins.length : 0;
  const avgLoss = losses.length ? grossLoss / losses.length : 0;
  const profitFactor = grossLoss < 0 ? grossProfit / Math.abs(grossLoss) : grossProfit > 0 ? null : 0;
  const payoff = avgLoss < 0 ? avgWin / Math.abs(avgLoss) : avgWin > 0 ? null : 0;
  const rValues = closed
    .map((trade) => trade.rMultiple)
    .filter((value): value is number => value != null && Number.isFinite(value));
  const avgR = rValues.length ? rValues.reduce((sum, value) => sum + value, 0) / rValues.length : null;
  const expectancy = closed.length ? net / closed.length : 0;
  const ordered = [...closed].sort(
    (a, b) => +new Date(a.closedAt || a.openedAt) - +new Date(b.closedAt || b.openedAt),
  );

  let equity = startingNav;
  let peak = startingNav;
  let maxDrawdown = 0;
  let maxDrawdownPct = 0;
  const curve: { t: string; v: number }[] = [
    { t: ordered[0]?.openedAt || new Date().toISOString(), v: startingNav },
  ];
  for (const trade of ordered) {
    equity += trade.pnl;
    peak = Math.max(peak, equity);
    const dd = peak - equity;
    maxDrawdown = Math.max(maxDrawdown, dd);
    maxDrawdownPct = Math.max(maxDrawdownPct, peak > 0 ? dd / peak : 0);
    curve.push({ t: trade.closedAt || trade.openedAt, v: equity });
  }

  let frequencyPerWeek = closed.length;
  if (ordered.length >= 2) {
    const start = +new Date(ordered[0].closedAt || ordered[0].openedAt);
    const end = +new Date(ordered[ordered.length - 1].closedAt || ordered[ordered.length - 1].openedAt);
    const weeks = Math.max(1, (end - start) / (7 * 24 * 3600 * 1000));
    frequencyPerWeek = ordered.length / weeks;
  }

  return {
    trades: closed.length,
    wins: wins.length,
    losses: losses.length,
    breakeven: breakeven.length,
    winRate,
    net,
    grossProfit,
    grossLoss,
    profitFactor,
    avgWin,
    avgLoss,
    payoff,
    avgR,
    expectancy,
    fees,
    swap,
    maxDrawdown,
    maxDrawdownPct,
    equity: curve,
    frequencyPerWeek,
  };
}

export function groupStats(trades: TradeView[], keyFn: (trade: TradeView) => string): GroupStat[] {
  const map = new Map<string, TradeView[]>();
  for (const trade of trades) {
    const key = keyFn(trade) || "Unassigned";
    const list = map.get(key) || [];
    list.push(trade);
    map.set(key, list);
  }
  return [...map.entries()]
    .map(([key, rows]) => ({ key, stats: statsFor(rows) }))
    .sort((a, b) => b.stats.net - a.stats.net);
}

export function inRange(trade: TradeView, range: string, now = new Date()) {
  if (!range || range === "all") return true;
  const stamp = new Date(trade.closedAt || trade.openedAt);
  if (range === "7d") return stamp >= new Date(now.getTime() - 7 * 86400000);
  if (range === "30d") return stamp >= new Date(now.getTime() - 30 * 86400000);
  if (range === "90d") return stamp >= new Date(now.getTime() - 90 * 86400000);
  if (range === "ytd") return sastYmd(stamp).y === sastYmd(now).y;
  if (range === "month") {
    const a = sastYmd(stamp);
    const b = sastYmd(now);
    return a.y === b.y && a.m === b.m;
  }
  return true;
}

export function filterTrades(
  trades: TradeView[],
  filters: {
    range?: string;
    symbol?: string;
    session?: string;
    strategy?: string;
    outcome?: string;
    account?: string;
    side?: string;
    emotion?: string;
    q?: string;
  },
) {
  const q = filters.q?.trim().toLowerCase();
  return trades.filter((trade) => {
    if (filters.symbol && filters.symbol !== "all" && trade.symbol !== filters.symbol) return false;
    if (filters.session && filters.session !== "all" && trade.session !== filters.session) return false;
    if (filters.strategy && filters.strategy !== "all" && trade.strategyName !== filters.strategy) return false;
    if (filters.outcome && filters.outcome !== "all" && trade.outcome !== filters.outcome) return false;
    if (filters.account && filters.account !== "all" && String(trade.accountId) !== filters.account) return false;
    if (filters.side && filters.side !== "all" && trade.side !== filters.side) return false;
    if (filters.emotion && filters.emotion !== "all" && trade.emotion !== filters.emotion) return false;
    if (filters.range && !inRange(trade, filters.range)) return false;
    if (q) {
      const hay = [trade.symbol, trade.notes, trade.entryReason, trade.strategyName, trade.category, trade.session]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function buildCalendar(trades: TradeView[], weeks = 16) {
  const totals = new Map<string, number>();
  const counts = new Map<string, number>();
  for (const trade of trades) {
    if (trade.status !== "closed") continue;
    const key = sastYmd(new Date(trade.closedAt || trade.openedAt)).key;
    totals.set(key, (totals.get(key) || 0) + trade.pnl);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const today = sastYmd();
  const dow = weekdayIndex(today.y, today.m, today.d);
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  const start = addCalendarDays(today.y, today.m, today.d, mondayOffset - (weeks - 1) * 7);
  return Array.from({ length: weeks * 7 }, (_, index) => {
    const day = addCalendarDays(start.y, start.m, start.d, index);
    return {
      ...day,
      pnl: totals.get(day.key) || 0,
      count: counts.get(day.key) || 0,
      future: day.key > today.key,
      today: day.key === today.key,
    };
  });
}

export function openRisk(trades: TradeView[]) {
  return trades
    .filter((trade) => trade.status === "open")
    .reduce((sum, trade) => sum + (trade.riskAmount || 0), 0);
}

export function todayPnl(trades: TradeView[]) {
  const key = sastYmd().key;
  return trades
    .filter((trade) => trade.status === "closed" && sastYmd(new Date(trade.closedAt || trade.openedAt)).key === key)
    .reduce((sum, trade) => sum + trade.pnl, 0);
}

export function worstBest(trades: TradeView[]) {
  const closed = trades.filter((trade) => trade.status === "closed");
  const ordered = [...closed].sort((a, b) => a.pnl - b.pnl);
  return {
    worst: ordered[0] || null,
    best: ordered[ordered.length - 1] || null,
  };
}

export function adherence(trades: TradeView[]) {
  const closed = trades.filter((trade) => trade.status === "closed");
  return {
    followed: statsFor(closed.filter((trade) => trade.followedPlan)),
    broke: statsFor(closed.filter((trade) => !trade.followedPlan)),
  };
}

export function rangeLabel(range: string) {
  if (range === "7d") return "Last 7 days";
  if (range === "30d") return "Last 30 days";
  if (range === "90d") return "Last 90 days";
  if (range === "ytd") return "Year to date";
  if (range === "month") return "This month";
  return "Full recorded book";
}
