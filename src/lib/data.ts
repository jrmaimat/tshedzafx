import "server-only";
import { cache } from "react";
import { requireAuth } from "@/lib/auth";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  accounts,
  alerts,
  backtests,
  chartLayouts,
  holdings,
  messages,
  notifications,
  reports,
  strategies,
  trades,
  traders,
  watchlist,
  widgets,
} from "@/db/schema";
import { outcomeOf } from "@/lib/analytics";
import { pnlUsd, quote } from "@/lib/market";
import type {
  AccountView,
  AlertView,
  HoldingView,
  LayoutView,
  MessageView,
  NotificationView,
  ReportListItem,
  StrategyView,
  TradeView,
  TraderView,
  WatchView,
  WidgetView,
} from "@/lib/types";

function iso(value: Date | null) {
  return value ? value.toISOString() : null;
}

export function toTrader(row: typeof traders.$inferSelect): TraderView {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    company: row.company,
    role: row.role,
    baseCurrency: row.baseCurrency,
    plan: row.plan,
    riskPercent: row.riskPercent,
    referenceBalance: row.referenceBalance,
    usdZar: row.usdZar,
    timezone: row.timezone,
    startingNav: row.startingNav,
    dailyLossLimit: row.dailyLossLimit,
  };
}

export const getTrader = cache(
  async (): Promise<TraderView> => {
    const user = await requireAuth();

    const [trader] = await db
      .select()
      .from(traders)
      .where(eq(traders.id, user.traderId))
      .limit(1);

    if (!trader) {
      throw new Error(
        "No authorised trader profile was found.",
      );
    }

    return toTrader(trader);
  },
);

export const getAccounts = cache(async (): Promise<AccountView[]> => {
  const trader = await getTrader();
  const rows = await db.select().from(accounts).where(eq(accounts.traderId, trader.id)).orderBy(asc(accounts.id));
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    broker: row.broker,
    platform: row.platform,
    accountNumber: row.accountNumber,
    currency: row.currency,
    balance: row.balance,
    equity: row.equity,
    leverage: row.leverage,
    status: row.status,
    book: row.book,
    market: row.market,
    lastSync: iso(row.lastSync),
    note: row.note,
  }));
});

export const getStrategies = cache(async (): Promise<StrategyView[]> => {
  const trader = await getTrader();
  const rows = await db.select().from(strategies).where(eq(strategies.traderId, trader.id)).orderBy(asc(strategies.id));
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    timeframe: row.timeframe,
    rules: row.rules,
    color: row.color,
    active: row.active,
  }));
});

export const getTrades = cache(async (): Promise<TradeView[]> => {
  const trader = await getTrader();
  const [rows, accountRows, strategyRows] = await Promise.all([
    db.select().from(trades).where(eq(trades.traderId, trader.id)).orderBy(desc(trades.openedAt)),
    getAccounts(),
    getStrategies(),
  ]);
  return rows.map((row) => {
    const account = accountRows.find((item) => item.id === row.accountId);
    const strategy = strategyRows.find((item) => item.id === row.strategyId);
    const live =
      row.status === "open"
        ? pnlUsd(row.symbol, row.side as "buy" | "sell", row.entryPrice, quote(row.symbol), row.size) - row.fees - row.swap
        : row.pnl;
    return {
      id: row.id,
      symbol: row.symbol,
      market: row.market,
      side: row.side as "buy" | "sell",
      status: row.status as "open" | "closed",
      exitType: row.exitType as "SL" | "TP" | "RUNNING",
      stopAmount: row.stopAmount ?? 0,
      targetAmount: row.targetAmount ?? 0,
      commission: row.commission,
      entryPrice: row.entryPrice,
      exitPrice: row.exitPrice,
      stopLoss: row.stopLoss,
      takeProfit: row.takeProfit,
      size: row.size,
      riskAmount: row.riskAmount,
      riskPercent: row.riskPercent,
      pnl: live,
      storedPnl: row.pnl,
      fees: row.fees,
      swap: row.swap,
      session: row.session,
      timeframe: row.timeframe,
      category: row.category,
      outcome: row.status === "open" ? "open" : outcomeOf("closed", row.pnl),
      entryReason: row.entryReason,
      exitReason: row.exitReason,
      notes: row.notes,
      emotion: row.emotion,
      grade: row.grade,
      followedPlan: row.followedPlan,
      hasScreenshot: Boolean(row.screenshot),
      screenshot: null,
      source: row.source,
      externalId: row.externalId,
      openedAt: row.openedAt.toISOString(),
      closedAt: iso(row.closedAt),
      strategyId: row.strategyId,
      strategyName: strategy?.name ?? "Unassigned",
      strategyColor: strategy?.color ?? "#c4b8aa",
      accountId: row.accountId,
      accountName: account?.name ?? "Account",
      broker: account?.broker ?? "",
      platform: account?.platform ?? "",
      rMultiple: row.riskAmount ? live / row.riskAmount : null,
    };
  });
});

export async function getTrade(id: number) {
  const trader = await getTrader();
  const [row] = await db.select().from(trades).where(eq(trades.id, id)).limit(1);
  if (!row || row.traderId !== trader.id) return null;
  const all = await getTrades();
  const view = all.find((trade) => trade.id === id);
  if (!view) return null;
  return { ...view, screenshot: row.screenshot };
}

export const getAlerts = cache(async (): Promise<AlertView[]> => {
  const trader = await getTrader();
  const rows = await db.select().from(alerts).where(eq(alerts.traderId, trader.id)).orderBy(desc(alerts.createdAt));
  return rows.map((row) => ({
    id: row.id,
    symbol: row.symbol,
    condition: row.condition,
    targetPrice: row.targetPrice,
    note: row.note,
    channel: row.channel,
    status: row.status,
    triggeredAt: iso(row.triggeredAt),
    createdAt: row.createdAt.toISOString(),
  }));
});

export const getHoldings = cache(async (): Promise<HoldingView[]> => {
  const trader = await getTrader();
  const rows = await db.select().from(holdings).where(eq(holdings.traderId, trader.id)).orderBy(asc(holdings.id));
  return rows.map((row) => ({
    id: row.id,
    symbol: row.symbol,
    name: row.name,
    amount: row.amount,
    avgCost: row.avgCost,
    currentPrice: row.currentPrice,
    venue: row.venue,
  }));
});

export const getWidgets = cache(async (): Promise<WidgetView[]> => {
  const trader = await getTrader();
  const rows = await db.select().from(widgets).where(eq(widgets.traderId, trader.id)).orderBy(asc(widgets.sortOrder));
  return rows.map((row) => ({
    id: row.id,
    key: row.key,
    title: row.title,
    visible: row.visible,
    sortOrder: row.sortOrder,
    span: row.span,
  }));
});

export const getLayouts = cache(async (): Promise<LayoutView[]> => {
  const trader = await getTrader();
  const rows = await db.select().from(chartLayouts).where(eq(chartLayouts.traderId, trader.id)).orderBy(desc(chartLayouts.isDefault));
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    symbol: row.symbol,
    timeframe: row.timeframe,
    indicators: row.indicators,
    levels: row.levels,
    panes: row.panes,
    grid: row.grid,
    isDefault: row.isDefault,
  }));
});

export const getMessages = cache(async (): Promise<MessageView[]> => {
  const trader = await getTrader();
  const rows = await db.select().from(messages).where(eq(messages.traderId, trader.id)).orderBy(asc(messages.createdAt));
  return rows.map((row) => ({
    id: row.id,
    role: row.role,
    content: row.content,
    createdAt: row.createdAt.toISOString(),
  }));
});

export const getReports = cache(async (): Promise<ReportListItem[]> => {
  const trader = await getTrader();
  const rows = await db.select().from(reports).where(eq(reports.traderId, trader.id)).orderBy(desc(reports.createdAt));
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    period: row.period,
    summary: row.summary,
    createdAt: row.createdAt.toISOString(),
  }));
});

export async function getReport(id: number) {
  const trader = await getTrader();
  const [row] = await db.select().from(reports).where(eq(reports.id, id)).limit(1);
  if (!row || row.traderId !== trader.id) return null;
  return {
    id: row.id,
    title: row.title,
    period: row.period,
    summary: row.summary,
    createdAt: row.createdAt.toISOString(),
    payload: row.payload,
  };
}

export const getNotifications = cache(async (): Promise<NotificationView[]> => {
  const trader = await getTrader();
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.traderId, trader.id))
    .orderBy(desc(notifications.createdAt));
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    body: row.body,
    kind: row.kind,
    read: row.read,
    createdAt: row.createdAt.toISOString(),
  }));
});

export const getWatchlist = cache(async (): Promise<WatchView[]> => {
  const trader = await getTrader();
  const rows = await db.select().from(watchlist).where(eq(watchlist.traderId, trader.id)).orderBy(asc(watchlist.sortOrder));
  return rows.map((row) => ({
    id: row.id,
    symbol: row.symbol,
    note: row.note,
    sortOrder: row.sortOrder,
  }));
});

export const getBacktests = cache(async () => {
  const trader = await getTrader();
  const rows = await db.select().from(backtests).where(eq(backtests.traderId, trader.id)).orderBy(desc(backtests.createdAt));
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    symbol: row.symbol,
    timeframe: row.timeframe,
    entryCondition: row.entryCondition,
    stopPips: row.stopPips,
    takeProfitPips: row.takeProfitPips,
    lookback: row.lookback,
    startDate: row.startDate,
    endDate: row.endDate,
    wins: row.wins,
    losses: row.losses,
    winRate: row.winRate,
    profitFactor: row.profitFactor,
    netPips: row.netPips,
    maxDrawdown: row.maxDrawdown,
    expectancy: row.expectancy,
    tradesCount: row.tradesCount,
    consistency: row.consistency,
    notes: row.notes,
    equity: row.equity,
    sampleTrades: row.sampleTrades,
    createdAt: row.createdAt.toISOString(),
  }));
});
