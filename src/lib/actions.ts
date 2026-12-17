"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { newsAnswer } from "@/lib/news";
import { redirect } from "next/navigation";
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
import { resetDesk } from "@/db/seed";
import { answerQuestion } from "@/lib/ai";
import { outcomeOf } from "@/lib/analytics";
import { runBacktest } from "@/lib/backtest";
import { WIDGET_CATALOG } from "@/lib/constants";
import { getAccounts, getStrategies, getTrader, getTrades } from "@/lib/data";
import { filterTrades } from "@/lib/analytics";
import { SAMPLE_IMPORTS } from "@/lib/imports";
import { coinPrice, findInstrument, pnlUsd, quote } from "@/lib/market";
import { accountLimit, can } from "@/lib/plans";
import { buildReportPayload } from "@/lib/reports";
import { fromSast } from "@/lib/format";

export type ActionResult = { ok: true; id?: number; message?: string } | { ok: false; error: string };

function refresh() {
  revalidatePath("/", "layout");
}

export async function saveTrade(input: {
  id?: number;
  accountId: number;
  strategyId: number | null;
  symbol: string;
  side: "buy" | "sell";
  status: "open" | "closed";
  entryPrice: number;
  exitPrice: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
  size: number;
  session: string;
  timeframe: string;
  category: string;
  emotion: string;
  grade: string;
  followedPlan: boolean;
  openDate: string;
  openTime: string;
  closeDate: string;
  closeTime: string;
  entryReason: string;
  exitReason: string;
  notes: string;
  screenshot: string | null;
  fees: number;
  swap: number;
}): Promise<ActionResult> {
  const trader = await getTrader();
  const spec = findInstrument(input.symbol);
  if (!spec) return { ok: false, error: "Choose a supported instrument." };
  if (input.side !== "buy" && input.side !== "sell") return { ok: false, error: "Side must be buy or sell." };
  if (!(input.size > 0)) return { ok: false, error: "Size must be greater than zero." };
  if (!(input.entryPrice > 0)) return { ok: false, error: "Entry price is required." };
  if (input.status === "closed" && !(input.exitPrice && input.exitPrice > 0)) {
    return { ok: false, error: "A closed trade needs an exit price." };
  }
  if (input.screenshot && input.screenshot.length > 900_000) {
    return { ok: false, error: "Screenshot is too large. Use a JPG or PNG under about 650KB." };
  }
  const accountRows = await getAccounts();
  const account = accountRows.find((item) => item.id === input.accountId);
  if (!account) return { ok: false, error: "Choose an account on this desk." };
  const strategyRows = await getStrategies();
  if (input.strategyId && !strategyRows.some((item) => item.id === input.strategyId)) {
    return { ok: false, error: "That strategy is not on this desk." };
  }
  const openedAt = fromSast(input.openDate, input.openTime);
  if (!openedAt) return { ok: false, error: "Opened time must be a valid SAST date." };
  const closedAt =
    input.status === "closed" ? fromSast(input.closeDate || input.openDate, input.closeTime || input.openTime) : null;
  if (input.status === "closed" && !closedAt) return { ok: false, error: "Closed time must be a valid SAST date." };
  const fees = Number.isFinite(input.fees) ? Math.max(0, input.fees) : 0;
  const swap = Number.isFinite(input.swap) ? input.swap : 0;
  const gross =
    input.status === "closed" && input.exitPrice
      ? pnlUsd(input.symbol, input.side, input.entryPrice, input.exitPrice, input.size)
      : 0;
  const pnl = input.status === "closed" ? gross - fees - swap : 0;
  const riskAmount = input.stopLoss
    ? Math.abs(pnlUsd(input.symbol, input.side, input.entryPrice, input.stopLoss, input.size))
    : null;
  const start = account.currency === "USDT" ? 8000 : account.book === "demo" ? 10000 : 24000;
  const values = {
    accountId: input.accountId,
    strategyId: input.strategyId,
    symbol: spec.symbol,
    market: spec.market,
    side: input.side,
    status: input.status,
    entryPrice: input.entryPrice,
    exitPrice: input.status === "closed" ? input.exitPrice : null,
    stopLoss: input.stopLoss,
    takeProfit: input.takeProfit,
    size: input.size,
    riskAmount,
    riskPercent: riskAmount != null ? (riskAmount / start) * 100 : null,
    pnl,
    fees,
    swap,
    session: input.session || "London",
    timeframe: input.timeframe || (spec.market === "forex" ? "15m" : "1H"),
    category: input.category || "Review",
    outcome: outcomeOf(input.status, pnl),
    entryReason: input.entryReason.trim(),
    exitReason: input.exitReason.trim(),
    notes: input.notes.trim(),
    emotion: input.emotion || "calm",
    grade: input.grade || "B",
    followedPlan: input.followedPlan,
    screenshot: input.screenshot,
    openedAt,
    closedAt,
  };

  if (input.id) {
    const [existing] = await db.select().from(trades).where(eq(trades.id, input.id)).limit(1);
    if (!existing || existing.traderId !== trader.id) return { ok: false, error: "Trade not found." };
    await db.update(trades).set(values).where(eq(trades.id, input.id));
    refresh();
    return { ok: true, id: input.id };
  }

  const [created] = await db
    .insert(trades)
    .values({ ...values, traderId: trader.id, source: "journal" })
    .returning({ id: trades.id });
  refresh();
  return { ok: true, id: created?.id };
}

export async function deleteTrade(id: number) {
  const trader = await getTrader();
  await db.delete(trades).where(and(eq(trades.id, id), eq(trades.traderId, trader.id)));
  refresh();
}

export async function deleteTradeForm(formData: FormData) {
  await deleteTrade(Number(formData.get("id")));
  redirect("/workspace/journal");
}

export async function saveAlert(input: {
  symbol: string;
  condition: string;
  targetPrice: number;
  note: string;
}): Promise<ActionResult> {
  const trader = await getTrader();
  if (!can(trader.plan, "alerts")) return { ok: false, error: "Alerts are on the Pro plan." };
  const spec = findInstrument(input.symbol);
  if (!spec) return { ok: false, error: "Choose a supported symbol." };
  if (!["above", "below", "crosses"].includes(input.condition)) return { ok: false, error: "Choose a condition." };
  if (!(input.targetPrice > 0)) return { ok: false, error: "Target price is required." };
  const [created] = await db
    .insert(alerts)
    .values({
      traderId: trader.id,
      symbol: spec.symbol,
      condition: input.condition,
      targetPrice: input.targetPrice,
      note: input.note.trim(),
      channel: "in-app",
      status: "watching",
    })
    .returning({ id: alerts.id });
  refresh();
  return { ok: true, id: created?.id, message: "Alert is watching the modeled quote." };
}

export async function setAlertStatus(id: number, status: string) {
  const trader = await getTrader();
  if (!["watching", "paused", "triggered"].includes(status)) return;
  await db
    .update(alerts)
    .set({
      status,
      triggeredAt: status === "triggered" ? new Date() : null,
    })
    .where(and(eq(alerts.id, id), eq(alerts.traderId, trader.id)));
  refresh();
}

export async function deleteAlert(id: number) {
  const trader = await getTrader();
  await db.delete(alerts).where(and(eq(alerts.id, id), eq(alerts.traderId, trader.id)));
  refresh();
}

export async function scanAlerts(): Promise<ActionResult> {
  const trader = await getTrader();
  if (!can(trader.plan, "alerts")) return { ok: false, error: "Alerts are on the Pro plan." };
  const rows = await db.select().from(alerts).where(and(eq(alerts.traderId, trader.id), eq(alerts.status, "watching")));
  let hits = 0;
  for (const alert of rows) {
    const spec = findInstrument(alert.symbol);
    if (!spec) continue;
    const price = quote(alert.symbol);
    const reached =
      alert.condition === "above"
        ? price >= alert.targetPrice
        : alert.condition === "below"
          ? price <= alert.targetPrice
          : Math.abs(price - alert.targetPrice) <= spec.pip * 3;
    if (!reached) continue;
    hits += 1;
    await db
      .update(alerts)
      .set({ status: "triggered", triggeredAt: new Date() })
      .where(eq(alerts.id, alert.id));
    await db.insert(notifications).values({
      traderId: trader.id,
      title: `${alert.symbol} alert triggered`,
      body: `${alert.symbol} is ${price.toFixed(spec.digits)} and has reached the ${alert.condition} ${alert.targetPrice} condition. This is a level notice, not an instruction to deal.`,
      kind: "alert",
      read: false,
    });
  }
  refresh();
  return {
    ok: true,
    message: hits ? `${hits} alert${hits === 1 ? "" : "s"} triggered.` : "No watching alert has reached its level.",
  };
}

export async function runBacktestAction(input: {
  name: string;
  symbol: string;
  timeframe: string;
  entryCondition: string;
  stopPips: number;
  takeProfitPips: number;
  lookback: number;
}): Promise<ActionResult> {
  const trader = await getTrader();

  if (!can(trader.plan, "backtest")) {
    return {
      ok: false,
      error: "Backtesting is on the Pro plan.",
    };
  }

  if (!findInstrument(input.symbol)) {
    return {
      ok: false,
      error: "Choose a supported symbol.",
    };
  }

  if (!["5m", "30m"].includes(input.timeframe)) {
    return {
      ok: false,
      error: "The LSD Model supports only 5m and 30m.",
    };
  }

  const result = runBacktest({
    symbol: input.symbol,
    timeframe: input.timeframe,
    entryCondition: "lsd",
    stopPips: 1,
    takeProfitPips: 4,
    lookback: 20,
  });

  const [created] = await db
    .insert(backtests)
    .values({
      traderId: trader.id,
      name: input.name.trim() || `${input.symbol} LSD`,
      symbol: input.symbol,
      timeframe: input.timeframe,
      entryCondition: "lsd",
      stopPips: result.averageStopPips,
      takeProfitPips: result.averageTakeProfitPips,
      lookback: 20,
      startDate: "modeled sample",
      endDate: "latest bar",
      wins: result.wins,
      losses: result.losses,
      winRate: result.winRate,
      profitFactor: result.profitFactor,
      netPips: result.netPips,
      maxDrawdown: result.maxDrawdown,
      expectancy: result.expectancy,
      tradesCount: result.tradesCount,
      consistency: result.consistency,
      notes: result.notes,
      equity: result.equity,
      sampleTrades: result.sampleTrades,
    })
    .returning({ id: backtests.id });

  refresh();

  return {
    ok: true,
    id: created?.id,
    message: result.notes,
  };
}

export async function deleteBacktest(id: number) {
  const trader = await getTrader();
  await db.delete(backtests).where(and(eq(backtests.id, id), eq(backtests.traderId, trader.id)));
  refresh();
}

type ChatCompletion = {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
};

async function generateAiAnswer(args: {
  question: string;
  journalContext: string;
  company: string;
  base: string;
}) {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured.");
  }

  const instructions = `
You are TshedzaFx AI, a trading education and trading-journal assistant for ${args.company}.

Answer the user's actual question directly. Do not produce the same general report for every question.

For general trading questions:
- Explain the concept clearly and practically.
- Use examples when they help.
- Answer questions about supply and demand, liquidity, risk management, position sizing, backtesting, trading psychology and market structure.

For questions about the user's own journal:
- Use only the journal information supplied below.
- Never invent trades, balances, win rates, prices or results.
- If the journal has no trades, say so plainly and answer any general educational part of the question.
- Distinguish clearly between the user's recorded results and general trading knowledge.

The journal context may contain rule-based observations. Treat them as information, not as the answer you must copy.

Do not provide personalised buy or sell instructions, trade signals, price forecasts or guaranteed outcomes. You may explain general concepts and risk-management principles.

If the question is unclear, ask one short clarifying question.

Keep the answer focused and normally below 500 words.
`.trim();

  const input = `
USER QUESTION:
${args.question}

JOURNAL CONTEXT:
${args.journalContext}

Answer the user's question above. Do not repeat the journal context unless it is relevant to the answer.
`.trim();

  const response = await fetch(
    "https://api.openai.com/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        temperature: 0.4,
        max_tokens: 900,
        messages: [
          {
            role: "system",
            content: instructions,
          },
          {
            role: "user",
            content: input,
          },
        ],
      }),
      cache: "no-store",
    },
  );

  if (!response.ok) {
    const details = await response.text();

    console.error(
      "TshedzaFx AI provider error:",
      response.status,
      details.slice(0, 400),
    );

    throw new Error(
      `AI provider returned ${response.status}.`,
    );
  }

  const data = (await response.json()) as ChatCompletion;

  const answer = data.choices?.[0]?.message?.content?.trim();

  if (!answer) {
    throw new Error("The AI provider returned an empty answer.");
  }

  return answer;
}

export async function askAi(
  question: string,
): Promise<ActionResult & { answer?: string }> {
  const trader = await getTrader();

  if (!can(trader.plan, "ai")) {
    return {
      ok: false,
      error: "TshedzaFx AI is on the Pro plan.",
    };
  }

  const text = question.trim();

  if (text.length < 3) {
    return {
      ok: false,
      error: "Ask a fuller question.",
    };
  }

  if (text.length > 800) {
    return {
      ok: false,
      error: "Keep the question under 800 characters.",
    };
  }

  const lower = text.toLowerCase();

  const isNews =
    lower.includes("news") ||
    lower.includes("calendar") ||
    lower.includes("forex factory") ||
    lower.includes("event");

  const tradeRows = await getTrades();

  let answer: string;

  if (isNews) {
    answer = await newsAnswer(text, trader.company);
  } else {
    const journalContext = answerQuestion(text, {
      trades: tradeRows,
      company: trader.company,
      base: trader.baseCurrency,
      usdZar: trader.usdZar,
      dailyLossLimit: trader.dailyLossLimit,
    });

    try {
      answer = await generateAiAnswer({
        question: text,
        journalContext,
        company: trader.company,
        base: trader.baseCurrency,
      });
    } catch (error) {
      console.error("TshedzaFx AI error:", error);

      if (
        error instanceof Error &&
        error.message === "OPENAI_API_KEY is not configured."
      ) {
        return {
          ok: false,
          error:
            "TshedzaFx AI is not connected yet. Add the AI API key in Vercel and redeploy.",
        };
      }

      return {
        ok: false,
        error:
          "TshedzaFx AI could not answer right now. Check the AI provider connection in Vercel and try again.",
      };
    }
  }

  await db.insert(messages).values([
    {
      traderId: trader.id,
      role: "user",
      content: text,
    },
    {
      traderId: trader.id,
      role: "assistant",
      content: answer,
    },
  ]);

  refresh();

  return {
    ok: true,
    answer,
  };
}
  const trader = await getTrader();
  if (!can(trader.plan, "ai")) return { ok: false, error: "TshedzaFx AI is on the Pro plan." };
  const text = question.trim();
  if (text.length < 3) return { ok: false, error: "Ask a fuller question." };
  if (text.length > 800) return { ok: false, error: "Keep the question under 800 characters." };
    const lower = text.toLowerCase();
  const isNews =
    lower.includes("news") || lower.includes("calendar") || lower.includes("forex factory") || lower.includes("event");
  const tradeRows = await getTrades();
  const answer = isNews ? await newsAnswer(text, trader.company) : answerQuestion(text, {
    trades: tradeRows,
    company: trader.company,
    base: trader.baseCurrency,
    usdZar: trader.usdZar,
    dailyLossLimit: trader.dailyLossLimit,
  });
  await db.insert(messages).values([
    { traderId: trader.id, role: "user", content: text },
    { traderId: trader.id, role: "assistant", content: answer },
  ]);
  refresh();
  return { ok: true, answer };
}

export async function clearAi() {
  const trader = await getTrader();
  await db.delete(messages).where(eq(messages.traderId, trader.id));
  refresh();
}

export async function saveHolding(input: {
  id?: number;
  symbol: string;
  name: string;
  amount: number;
  avgCost: number;
  currentPrice: number;
  venue: string;
}): Promise<ActionResult> {
  const trader = await getTrader();
  const symbol = input.symbol.trim().toUpperCase();
  if (!symbol) return { ok: false, error: "Symbol is required." };
  if (!(input.amount > 0)) return { ok: false, error: "Amount must be greater than zero." };
  if (!(input.avgCost >= 0) || !(input.currentPrice >= 0)) return { ok: false, error: "Prices cannot be negative." };
  const values = {
    symbol,
    name: input.name.trim() || symbol,
    amount: input.amount,
    avgCost: input.avgCost,
    currentPrice: input.currentPrice,
    venue: input.venue.trim() || "Binance",
  };
  if (input.id) {
    await db.update(holdings).set(values).where(and(eq(holdings.id, input.id), eq(holdings.traderId, trader.id)));
    refresh();
    return { ok: true, id: input.id };
  }
  const [created] = await db.insert(holdings).values({ ...values, traderId: trader.id }).returning({ id: holdings.id });
  refresh();
  return { ok: true, id: created?.id };
}

export async function deleteHolding(id: number) {
  const trader = await getTrader();
  await db.delete(holdings).where(and(eq(holdings.id, id), eq(holdings.traderId, trader.id)));
  refresh();
}

export async function refreshHoldings() {
  const trader = await getTrader();
  const rows = await db.select().from(holdings).where(eq(holdings.traderId, trader.id));
  for (const row of rows) {
    const price = coinPrice(row.symbol);
    if (price > 0) {
      await db.update(holdings).set({ currentPrice: price }).where(eq(holdings.id, row.id));
    }
  }
  refresh();
}

export async function addWatch(symbol: string, note: string): Promise<ActionResult> {
  const trader = await getTrader();
  const spec = findInstrument(symbol);
  if (!spec) return { ok: false, error: "Choose a supported symbol." };
  const existing = await db
    .select()
    .from(watchlist)
    .where(and(eq(watchlist.traderId, trader.id), eq(watchlist.symbol, spec.symbol)))
    .limit(1);
  if (existing.length) return { ok: false, error: `${spec.symbol} is already on the watchlist.` };
  await db.insert(watchlist).values({
    traderId: trader.id,
    symbol: spec.symbol,
    note: note.trim(),
    sortOrder: Date.now() % 10000,
  });
  refresh();
  return { ok: true };
}

export async function removeWatch(id: number) {
  const trader = await getTrader();
  await db.delete(watchlist).where(and(eq(watchlist.id, id), eq(watchlist.traderId, trader.id)));
  refresh();
}

export async function saveWidgets(items: { id: number; visible: boolean; sortOrder: number }[]) {
  const trader = await getTrader();
  for (const item of items) {
    await db
      .update(widgets)
      .set({ visible: item.visible, sortOrder: item.sortOrder })
      .where(and(eq(widgets.id, item.id), eq(widgets.traderId, trader.id)));
  }
  refresh();
}

export async function restoreWidgets() {
  const trader = await getTrader();
  await db.delete(widgets).where(eq(widgets.traderId, trader.id));
  await db.insert(widgets).values(
    WIDGET_CATALOG.map((widget, index) => ({
      traderId: trader.id,
      key: widget.key,
      title: widget.title,
      visible: true,
      sortOrder: index,
      span: widget.span,
    })),
  );
  refresh();
}

export async function updateSettings(input: {
  name: string;
  email: string;
  company: string;
  role: string;
  baseCurrency: string;
  riskPercent: number;
  referenceBalance: number;
  usdZar: number;
  dailyLossLimit: number;
}): Promise<ActionResult> {
  const trader = await getTrader();
  if (!input.name.trim() || !input.company.trim()) return { ok: false, error: "Name and company are required." };
  if (!(input.usdZar > 0)) return { ok: false, error: "The USD/ZAR rate must be greater than zero." };
  if (!(input.riskPercent > 0) || input.riskPercent > 20) return { ok: false, error: "Default risk should sit between 0 and 20%." };
  const nextBase = input.baseCurrency === "USD" ? "USD" : "ZAR";
  await db
    .update(traders)
    .set({
      name: input.name.trim(),
      email: input.email.trim() || trader.email,
      company: input.company.trim(),
      role: input.role.trim() || trader.role,
      baseCurrency: nextBase,
      riskPercent: input.riskPercent,
      referenceBalance: input.referenceBalance,
      usdZar: input.usdZar,
      dailyLossLimit: nextBase === "ZAR" ? input.dailyLossLimit / input.usdZar : input.dailyLossLimit,
    })
    .where(eq(traders.id, trader.id));
  refresh();
  return { ok: true, message: "Desk settings saved." };
}

export async function updatePlan(plan: string) {
  const trader = await getTrader();
  if (!["essential", "pro", "elite"].includes(plan)) return;
  await db.update(traders).set({ plan }).where(eq(traders.id, trader.id));
  refresh();
}

export async function updatePlanForm(formData: FormData) {
  await updatePlan(String(formData.get("plan") || ""));
}

export async function connectAccount(input: {
  platform: string;
  name: string;
  broker: string;
  accountNumber: string;
  currency: string;
  book: string;
  balance: number;
  importSample: boolean;
}): Promise<ActionResult> {
  const trader = await getTrader();
  const existing = await getAccounts();
  const connected = existing.filter((account) => account.status === "connected").length;
  if (connected >= accountLimit(trader.plan)) {
    return { ok: false, error: `The ${trader.plan} plan can keep ${accountLimit(trader.plan)} connected accounts.` };
  }
  if (!input.platform.trim() || !input.accountNumber.trim()) {
    return { ok: false, error: "Platform and account number are required." };
  }
  const balance = Number.isFinite(input.balance) ? input.balance : 10000;
  const [created] = await db
    .insert(accounts)
    .values({
      traderId: trader.id,
      name: input.name.trim() || `${input.platform} ${input.accountNumber.trim()}`,
      broker: input.broker.trim() || input.platform,
      platform: input.platform,
      accountNumber: input.accountNumber.trim(),
      currency: input.currency || "USD",
      balance,
      equity: balance,
      leverage: "1:100",
      status: "connected",
      book: input.book === "demo" ? "demo" : "live",
      market: input.platform === "Binance" ? "crypto" : input.platform === "Tradovate" ? "futures" : "forex",
      lastSync: input.importSample ? new Date() : null,
      note: "Connected in this workspace as a simulated read-only bridge. Not a live broker session.",
    })
    .returning();
  if (created && input.importSample) {
    await importPlatform(trader.id, created.id, input.platform);
  }
  refresh();
  return { ok: true, id: created?.id, message: "Account registered. History, if imported, is a sample for the demonstration bridge." };
}

async function importPlatform(traderId: number, accountId: number, platform: string) {
  const strategyRows = await db.select().from(strategies).where(eq(strategies.traderId, traderId));
  const strategy = strategyRows.find((item) => item.active) ?? strategyRows[0];
  const samples = SAMPLE_IMPORTS.filter((item) => item.platform === platform);
  for (const sample of samples) {
    const existing = await db.select({ id: trades.id }).from(trades).where(eq(trades.externalId, sample.externalId)).limit(1);
    if (existing.length) continue;
    const spec = findInstrument(sample.symbol);
    if (!spec) continue;
    const openedAt = new Date();
    openedAt.setDate(openedAt.getDate() - sample.daysAgo);
    openedAt.setHours(sample.hour, 12, 0, 0);
    const closedAt = new Date(openedAt.getTime() + 5 * 3600_000);
    const fees = 4;
    const gross = pnlUsd(sample.symbol, sample.side, sample.entry, sample.exit, sample.size);
    const pnl = gross - fees;
    const riskAmount = Math.abs(pnlUsd(sample.symbol, sample.side, sample.entry, sample.sl, sample.size));
    await db.insert(trades).values({
      traderId,
      accountId,
      strategyId: strategy?.id ?? null,
      symbol: spec.symbol,
      market: spec.market,
      side: sample.side,
      status: "closed",
      entryPrice: sample.entry,
      exitPrice: sample.exit,
      stopLoss: sample.sl,
      takeProfit: sample.tp,
      size: sample.size,
      riskAmount,
      riskPercent: riskAmount / 10000 * 100,
      pnl,
      fees,
      swap: 0,
      session: sample.session,
      timeframe: "1H",
      category: "Review",
      outcome: outcomeOf("closed", pnl),
      entryReason: sample.entryReason,
      exitReason: "Imported fill.",
      notes: sample.notes,
      emotion: "calm",
      grade: "B",
      followedPlan: true,
      source: "import",
      externalId: sample.externalId,
      openedAt,
      closedAt,
    });
  }
}

export async function syncAccount(id: number): Promise<ActionResult> {
  const trader = await getTrader();
  const [account] = await db.select().from(accounts).where(and(eq(accounts.id, id), eq(accounts.traderId, trader.id))).limit(1);
  if (!account) return { ok: false, error: "Account not found." };
  if (account.status !== "connected") return { ok: false, error: "Connect the account before importing." };
  await importPlatform(trader.id, account.id, account.platform);
  await db.update(accounts).set({ lastSync: new Date() }).where(eq(accounts.id, account.id));
  refresh();
  return { ok: true, message: `Sample history checked for ${account.platform}. Existing imports were left untouched.` };
}

export async function setAccountStatus(id: number, status: "connected" | "disconnected") {
  const trader = await getTrader();
  if (status === "connected") {
    const existing = await getAccounts();
    const connected = existing.filter((account) => account.status === "connected" && account.id !== id).length;
    if (connected >= accountLimit(trader.plan)) {
      return { ok: false as const, error: `The ${trader.plan} plan can keep ${accountLimit(trader.plan)} connected accounts.` };
    }
  }
  await db.update(accounts).set({ status }).where(and(eq(accounts.id, id), eq(accounts.traderId, trader.id)));
  refresh();
  return { ok: true as const };
}

export async function saveLayout(input: {
  name: string;
  symbol: string;
  timeframe: string;
  indicators: { sma: boolean; ema: boolean; rsi: boolean; midline: boolean };
  levels: number[];
  panes: { symbol: string; timeframe: string }[];
  grid: string;
}): Promise<ActionResult> {
  const trader = await getTrader();
  await db.update(chartLayouts).set({ isDefault: false }).where(eq(chartLayouts.traderId, trader.id));
  const [created] = await db
    .insert(chartLayouts)
    .values({
      traderId: trader.id,
      name: input.name.trim() || "Saved layout",
      symbol: input.symbol,
      timeframe: input.timeframe,
      indicators: input.indicators,
      levels: input.levels.slice(0, 12),
      panes: input.panes.slice(0, 4),
      grid: input.grid,
      isDefault: true,
    })
    .returning({ id: chartLayouts.id });
  refresh();
  return { ok: true, id: created?.id };
}

export async function generateReport(period: string) {
  const trader = await getTrader();
  if (!can(trader.plan, "exports") && period === "export-only") {
    return { ok: false as const, error: "Report exports are on the Pro plan." };
  }
  const tradeRows = await getTrades();
  const filtered = filterTrades(tradeRows, { range: period || "90d" });
  const built = buildReportPayload({
    trades: filtered,
    period: period || "90d",
    company: trader.company,
    trader: trader.name,
    role: trader.role,
    base: trader.baseCurrency,
    usdZar: trader.usdZar,
    startingNav: trader.startingNav,
  });
  const [created] = await db
    .insert(reports)
    .values({
      traderId: trader.id,
      title: built.title,
      period: period || "90d",
      summary: built.summary,
      payload: built.payload,
    })
    .returning({ id: reports.id });
  refresh();
  return { ok: true as const, id: created?.id };
}

export async function generateReportForm(formData: FormData) {
  const trader = await getTrader();
  if (!can(trader.plan, "exports")) {
    redirect("/workspace/plans");
  }
  const result = await generateReport(String(formData.get("period") || "90d"));
  if (result.ok && result.id) redirect(`/workspace/reports/${result.id}`);
  redirect("/workspace/reports");
}

export async function deleteReport(id: number) {
  const trader = await getTrader();
  await db.delete(reports).where(and(eq(reports.id, id), eq(reports.traderId, trader.id)));
  refresh();
}

export async function deleteReportForm(formData: FormData) {
  await deleteReport(Number(formData.get("id")));
  redirect("/workspace/reports");
}

export async function markNotificationsRead() {
  const trader = await getTrader();
  await db.update(notifications).set({ read: true }).where(eq(notifications.traderId, trader.id));
  refresh();
}

export async function resetDemo() {
  await resetDesk();
  refresh();
  redirect("/workspace");
}
