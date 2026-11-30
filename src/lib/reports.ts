import { adherence, groupStats, openRisk, rangeLabel, statsFor, worstBest } from "@/lib/analytics";
import { factor, pct, signedMoney } from "@/lib/format";
import type { TradeView } from "@/lib/types";

export type ReportGroup = {
  key: string;
  net: number;
  winRate: number;
  trades: number;
  profitFactor: number | null;
  avgR: number | null;
};

export type ReportPayload = {
  company: string;
  trader: string;
  role: string;
  period: string;
  periodLabel: string;
  generatedAt: string;
  base: string;
  usdZar: number;
  net: number;
  winRate: number;
  profitFactor: number | null;
  avgWin: number;
  avgLoss: number;
  payoff: number | null;
  avgR: number | null;
  expectancy: number;
  maxDrawdown: number;
  maxDrawdownPct: number;
  fees: number;
  swap: number;
  trades: number;
  wins: number;
  losses: number;
  breakeven: number;
  frequency: number;
  openRisk: number;
  sessions: ReportGroup[];
  strategies: ReportGroup[];
  symbols: ReportGroup[];
  followedNet: number;
  brokeNet: number;
  followedTrades: number;
  brokeTrades: number;
  followedWin: number;
  brokeWin: number;
  best: { id: number; symbol: string; pnl: number; session: string; strategy: string } | null;
  worst: { id: number; symbol: string; pnl: number; session: string; strategy: string } | null;
  equity: number[];
  paragraphs: string[];
  disclaimer: string;
};

function group(rows: { key: string; stats: ReturnType<typeof statsFor> }[]): ReportGroup[] {
  return rows.map((row) => ({
    key: row.key,
    net: row.stats.net,
    winRate: row.stats.winRate,
    trades: row.stats.trades,
    profitFactor: row.stats.profitFactor,
    avgR: row.stats.avgR,
  }));
}

export function buildReportPayload(args: {
  trades: TradeView[];
  period: string;
  company: string;
  trader: string;
  role: string;
  base: string;
  usdZar: number;
  startingNav: number;
}): { title: string; summary: string; payload: ReportPayload } {
  const closed = args.trades.filter((trade) => trade.status === "closed");
  const stats = statsFor(closed, args.startingNav);
  const sessions = group(groupStats(closed, (trade) => trade.session));
  const strategies = group(groupStats(closed, (trade) => trade.strategyName));
  const symbols = group(groupStats(closed, (trade) => trade.symbol));
  const plan = adherence(closed);
  const edges = worstBest(closed);
  const risk = openRisk(args.trades);
  const money = (value: number) => signedMoney(value, args.base, args.usdZar);
  const periodLabel = rangeLabel(args.period);
  const bestSession = sessions[0];
  const weakSession = [...sessions].sort((a, b) => a.net - b.net)[0];
  const bestStrategy = strategies[0];
  const weakStrategy = [...strategies].sort((a, b) => a.net - b.net)[0];
  const bestSymbol = symbols[0];

  const paragraphs = [
    `${args.company} trading-performance memorandum for ${periodLabel.toLowerCase()}. Prepared for ${args.trader}, ${args.role}. This note records what the journal can prove. It is not a set of financial statements.`,
    `Net result ${money(stats.net)} on ${stats.trades} closed trades (${stats.wins} wins, ${stats.losses} losses, ${stats.breakeven} breakeven). Win rate ${pct(stats.winRate)}. Profit factor ${factor(stats.profitFactor)}. Average win ${money(stats.avgWin)}, average loss ${money(stats.avgLoss)}. Expectancy ${money(stats.expectancy)} per closed trade. Average R ${stats.avgR == null ? "not available" : stats.avgR.toFixed(2)}.`,
    `Peak-to-trough drawdown on the equity path is ${money(stats.maxDrawdown)} (${pct(stats.maxDrawdownPct)}). Trading costs in the journal: fees ${money(stats.fees)}, swap ${money(stats.swap)}. Open risk if every current stop is hit: ${money(risk)}. Frequency is about ${stats.frequencyPerWeek.toFixed(1)} closed trades a week.`,
    bestSession && weakSession
      ? `Session evidence: ${bestSession.key} contributed ${money(bestSession.net)} across ${bestSession.trades} trades. ${weakSession.key} is the weak session at ${money(weakSession.net)}. A company book should be able to say whether that difference is a rule or an accident.`
      : "Not enough session tags to compare London, New York, Asia and the overlap.",
    bestStrategy && weakStrategy
      ? `Strategy evidence: ${bestStrategy.key} is the contributor (${money(bestStrategy.net)}). ${weakStrategy.key} is the drag (${money(weakStrategy.net)}). Keep the weak strategy visible. Hiding it would make the month look cleaner and the business less honest.`
      : "Strategies are not tagged densely enough for a comparison.",
    bestSymbol
      ? `Instrument concentration: ${bestSymbol.key} is the largest contributor at ${money(bestSymbol.net)}. Concentration is a risk even when it is profitable.`
      : "No instrument concentration to report.",
    `Process check: trades that followed the written plan net ${money(plan.followed.net)} over ${plan.followed.trades} trades. Trades that broke the plan net ${money(plan.broke.net)} over ${plan.broke.trades} trades. If the second number is the problem, the next month is a behaviour project, not a new indicator project.`,
    "Hand profit, loss, costs and account splits to the accountant. TshedzaFx does not replace bookkeeping, tax records or formal financial statements. Historical results do not guarantee future profitability.",
  ];

  const payload: ReportPayload = {
    company: args.company,
    trader: args.trader,
    role: args.role,
    period: args.period,
    periodLabel,
    generatedAt: new Date().toISOString(),
    base: args.base,
    usdZar: args.usdZar,
    net: stats.net,
    winRate: stats.winRate,
    profitFactor: stats.profitFactor,
    avgWin: stats.avgWin,
    avgLoss: stats.avgLoss,
    payoff: stats.payoff,
    avgR: stats.avgR,
    expectancy: stats.expectancy,
    maxDrawdown: stats.maxDrawdown,
    maxDrawdownPct: stats.maxDrawdownPct,
    fees: stats.fees,
    swap: stats.swap,
    trades: stats.trades,
    wins: stats.wins,
    losses: stats.losses,
    breakeven: stats.breakeven,
    frequency: stats.frequencyPerWeek,
    openRisk: risk,
    sessions,
    strategies,
    symbols,
    followedNet: plan.followed.net,
    brokeNet: plan.broke.net,
    followedTrades: plan.followed.trades,
    brokeTrades: plan.broke.trades,
    followedWin: plan.followed.winRate,
    brokeWin: plan.broke.winRate,
    best: edges.best
      ? {
          id: edges.best.id,
          symbol: edges.best.symbol,
          pnl: edges.best.pnl,
          session: edges.best.session,
          strategy: edges.best.strategyName,
        }
      : null,
    worst: edges.worst
      ? {
          id: edges.worst.id,
          symbol: edges.worst.symbol,
          pnl: edges.worst.pnl,
          session: edges.worst.session,
          strategy: edges.worst.strategyName,
        }
      : null,
    equity: stats.equity.map((point) => point.v),
    paragraphs,
    disclaimer:
      "This memorandum is a trading-performance note prepared from the TshedzaFx journal. It is not financial advice, not a client statement, and not a substitute for accounting, tax or audited financial statements. Modelled chart prices are not used as the source of these figures. Historical results do not guarantee future profitability.",
  };

  return {
    title: `${args.company} · ${periodLabel}`,
    summary: paragraphs[1] || "Performance memorandum.",
    payload,
  };
}
