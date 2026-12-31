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
import {
  getAccounts,
  getStrategies,
  getTrader,
  getTrades,
} from "@/lib/data";
import { filterTrades } from "@/lib/analytics";
import { SAMPLE_IMPORTS } from "@/lib/imports";
import {
  coinPrice,
  findInstrument,
  pnlUsd,
  quote,
} from "@/lib/market";
import { accountLimit, can } from "@/lib/plans";
import { buildReportPayload } from "@/lib/reports";
import { fromSast } from "@/lib/format";

export type ActionResult =
  | { ok: true; id?: number; message?: string }
  | { ok: false; error: string };

function refresh() {
  revalidatePath("/", "layout");
}

export async function saveTrade(input: {
  id?: number;
  accountId: number;
  strategyId: number | null;
  symbol: string;
  side: "buy" | "sell";
  exitType: "SL" | "TP" | "RUNNING";
  entryPrice: number;
  exitPrice: number | null;
  stopAmount: number;
  targetAmount: number;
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
  commission: number;
  swap: number;
}): Promise<ActionResult> {
  const trader = await getTrader();
  const spec = findInstrument(input.symbol);

  if (!spec) {
    return { ok: false, error: "Choose a supported instrument." };
  }

  if (input.side !== "buy" && input.side !== "sell") {
    return { ok: false, error: "Side must be buy or sell." };
  }

  if (!(input.entryPrice > 0) || !Number.isFinite(input.entryPrice)) {
    return { ok: false, error: "Enter a valid entry price." };
  }

  if (input.exitType !== "RUNNING" && (!(input.exitPrice && input.exitPrice > 0) || !Number.isFinite(input.exitPrice))) {
    return { ok: false, error: "Enter a valid exit price to close this trade." };
  }

  if (!(input.size > 0)) {
    return { ok: false, error: "Size must be greater than zero." };
  }

 if (!["SL", "TP", "RUNNING"].includes(input.exitType)) {
  return { ok: false, error: "Choose a valid exit type." };
}

if (input.stopAmount < 0 || input.targetAmount < 0) {
  return { ok: false, error: "Stop and target amounts cannot be negative." };
}
  if (input.screenshot && input.screenshot.length > 900_000) {
    return {
      ok: false,
      error: "Screenshot is too large. Use a JPG or PNG under about 650KB.",
    };
  }

  const accountRows = await getAccounts();
  const account = accountRows.find((item) => item.id === input.accountId);

  if (!account) {
    return { ok: false, error: "Choose an account on this desk." };
  }

  const strategyRows = await getStrategies();

  if (
    input.strategyId &&
    !strategyRows.some((item) => item.id === input.strategyId)
  ) {
    return {
      ok: false,
      error: "That strategy is not on this desk.",
    };
  }

  const openedAt = fromSast(input.openDate, input.openTime);

  if (!openedAt) {
    return {
      ok: false,
      error: "Opened time must be a valid SAST date.",
    };
  }

  const closedAt =
  input.exitType !== "RUNNING"
    ? fromSast(
        input.closeDate || input.openDate,
        input.closeTime || input.openTime,
      )
    : null;
  if (input.exitType !== "RUNNING" && !closedAt) {
    return {
      ok: false,
      error: "Closed time must be a valid SAST date.",
    };
  }

const commission = Number.isFinite(input.commission)
  ? Math.max(0, input.commission)
  : 0;

const swap = Number.isFinite(input.swap) ? input.swap : 0;

const pnl = input.exitType === "RUNNING"
  ? 0
  : pnlUsd(input.symbol, input.side, input.entryPrice, input.exitPrice as number, input.size) - commission + swap;

const previousTrade = input.id
  ? (await db.select().from(trades).where(and(eq(trades.id, input.id), eq(trades.traderId, trader.id))).limit(1))[0]
  : null;
const previousAccount = previousTrade && previousTrade.accountId !== account.id
  ? (await db.select().from(accounts).where(and(eq(accounts.id, previousTrade.accountId), eq(accounts.traderId, trader.id))).limit(1))[0]
  : null;
const pnlToAccountCurrency = (value: number, currency: string) => currency === "ZAR" ? value * trader.usdZar : value;
const riskAmount = input.stopAmount ?? null;
  const accountBalanceUsd = account.currency === "ZAR" ? account.balance / trader.usdZar : account.balance;
  const start = accountBalanceUsd > 0 ? accountBalanceUsd : 1;

  const values = {
  accountId: input.accountId,
  strategyId: input.strategyId,
  symbol: spec.symbol,
  market: spec.market,
  side: input.side,
  status: input.exitType === "RUNNING" ? "open" : "closed",
  entryPrice: input.entryPrice,
  exitPrice: input.exitType === "RUNNING" ? null : input.exitPrice,
  stopLoss: null,
  takeProfit: null,
  stopAmount: input.stopAmount,
  targetAmount: input.targetAmount,
  exitType: input.exitType,
  size: input.size,
  riskAmount,
  riskPercent: riskAmount != null ? (riskAmount / start) * 100 : null,
  pnl,
  fees: 0,
  commission,
  swap,
  session: input.session || "London",
  timeframe: input.timeframe || (spec.market === "forex" ? "15m" : "1H"),
  category: input.category || "Review",
  outcome: outcomeOf(input.exitType === "RUNNING" ? "open" : "closed", pnl),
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

   if (input.id !== undefined) {
    if (!Number.isSafeInteger(input.id) || input.id <= 0) {
      return {
        ok: false,
        error: "Invalid trade ID.",
      };
    }

    const [updated] = await db
      .update(trades)
      .set(values)
      .where(
        and(
          eq(trades.id, input.id),
          eq(trades.traderId, trader.id),
        ),
      )
      .returning({ id: trades.id });

    if (!updated) {
      return {
        ok: false,
        error: "Trade not found.",
      };
    }

    const oldWasClosed = previousTrade?.status === "closed";
    const newIsClosed = input.exitType !== "RUNNING";
    if (previousTrade && previousTrade.accountId === account.id) {
      const deltaUsd = (newIsClosed ? pnl : 0) - (oldWasClosed ? previousTrade.pnl : 0);
      if (deltaUsd !== 0) {
        const delta = pnlToAccountCurrency(deltaUsd, account.currency);
        await db.update(accounts).set({ balance: account.balance + delta, equity: account.equity + delta })
          .where(and(eq(accounts.id, account.id), eq(accounts.traderId, trader.id)));
      }
    } else {
      if (previousTrade && previousAccount && oldWasClosed) {
        const reverse = pnlToAccountCurrency(-previousTrade.pnl, previousAccount.currency);
        await db.update(accounts).set({ balance: previousAccount.balance + reverse, equity: previousAccount.equity + reverse })
          .where(and(eq(accounts.id, previousAccount.id), eq(accounts.traderId, trader.id)));
      }
      if (newIsClosed) {
        const delta = pnlToAccountCurrency(pnl, account.currency);
        await db.update(accounts).set({ balance: account.balance + delta, equity: account.equity + delta })
          .where(and(eq(accounts.id, account.id), eq(accounts.traderId, trader.id)));
      }
    }

    refresh();

    return {
      ok: true,
      id: updated.id,
    };
  }

  const [created] = await db
    .insert(trades)
    .values({
      ...values,
      traderId: trader.id,
      source: "journal",
    })
    .returning({ id: trades.id });

  if (input.exitType !== "RUNNING") {
    const delta = pnlToAccountCurrency(pnl, account.currency);
    await db.update(accounts).set({ balance: account.balance + delta, equity: account.equity + delta })
      .where(and(eq(accounts.id, account.id), eq(accounts.traderId, trader.id)));
  }

  refresh();

  return { ok: true, id: created?.id };
}

export async function deleteTrade(id: number) {
  const trader = await getTrader();

  await db
    .delete(trades)
    .where(and(eq(trades.id, id), eq(trades.traderId, trader.id)));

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

  if (!can(trader.plan, "alerts")) {
    return { ok: false, error: "Alerts are on the Pro plan." };
  }

  const spec = findInstrument(input.symbol);

  if (!spec) {
    return { ok: false, error: "Choose a supported symbol." };
  }

  if (!["above", "below", "crosses"].includes(input.condition)) {
    return { ok: false, error: "Choose a condition." };
  }

  if (!(input.targetPrice > 0)) {
    return { ok: false, error: "Target price is required." };
  }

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

  return {
    ok: true,
    id: created?.id,
    message: "Alert is watching the modeled quote.",
  };
}

export async function setAlertStatus(id: number, status: string) {
  const trader = await getTrader();

  if (!["watching", "paused", "triggered"].includes(status)) {
    return;
  }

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

  await db
    .delete(alerts)
    .where(and(eq(alerts.id, id), eq(alerts.traderId, trader.id)));

  refresh();
}

export async function scanAlerts(): Promise<ActionResult> {
  const trader = await getTrader();

  if (!can(trader.plan, "alerts")) {
    return { ok: false, error: "Alerts are on the Pro plan." };
  }

  const rows = await db
    .select()
    .from(alerts)
    .where(
      and(
        eq(alerts.traderId, trader.id),
        eq(alerts.status, "watching"),
      ),
    );

  let hits = 0;

  for (const alert of rows) {
    const spec = findInstrument(alert.symbol);

    if (!spec) {
      continue;
    }

    const price = quote(alert.symbol);

    const reached =
      alert.condition === "above"
        ? price >= alert.targetPrice
        : alert.condition === "below"
          ? price <= alert.targetPrice
          : Math.abs(price - alert.targetPrice) <= spec.pip * 3;

    if (!reached) {
      continue;
    }

    hits += 1;

        await db
      .update(alerts)
      .set({ status: "triggered", triggeredAt: new Date() })
      .where(
        and(
          eq(alerts.id, alert.id),
          eq(alerts.traderId, trader.id),
        ),
      );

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
    message: hits
      ? `${hits} alert${hits === 1 ? "" : "s"} triggered.`
      : "No watching alert has reached its level.",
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

  await db
    .delete(backtests)
    .where(
      and(eq(backtests.id, id), eq(backtests.traderId, trader.id)),
    );

  refresh();
}

// ======================================================
// TSHEDZAFX FREE BUILT-IN TRADING ASSISTANT
// No OpenAI API, payment or API credits required.
// ======================================================

type TradingTopic = {
  pattern: RegExp;
  answer: string;
};

const TRADING_KNOWLEDGE: TradingTopic[] = [
  {
    pattern:
      /\b(six extra rules|6 extra rules|six rules|6 rules|lsd rules|mangoe rules|extra rules)\b/i,
    answer: `The Mangoe LSD playbook has six extra rules:

1. Zone invalidation
A candle body closing inside the zone invalidates it. Look for wick rejection and a close outside the zone.

2. Zone protection
Liquidity must not touch the zone. Opposing candles must not touch the zone before entry.

3. Liquidity location
Liquidity must be nearby without touching the zone.

4. Structure break
After liquidity forms, price must break the structure beyond the high or low that created the liquidity.

5. Retracement
Liquidity should form from a retracement of at least two candles.

6. Stop-loss and targets
On the 30-minute timeframe, the stop is one pip beyond the deepest entry candle's wick. On the 5-minute timeframe, it aligns with that wick.

Potential targets include major structure, gap fills and other zones.

These are the rules from your Mangoe playbook, not guaranteed profitable conditions.`,
  },

  {
    pattern:
      /\b(accuracy zones?|accurate zones?|accuracy candle)\b/i,
    answer: `Accuracy zones refine supply and demand areas.

Instead of automatically including the furthest wick, the zone is refined according to the candle structure described in your Mangoe playbook.

The purpose is to identify a more precise area of interest.

Your playbook notes that accuracy zones appeared less effective on:

• XAUUSD — 5-minute
• NAS100 — 5-minute

An accuracy zone still needs to meet the other setup and confirmation rules.`,
  },

  {
    pattern:
      /\b(secondary entry|second entry|break of candle|break of the previous candle|candle break entry)\b/i,
    answer: `The secondary entry in the Mangoe LSD playbook uses a break of the previous candle.

It is an earlier entry method compared with waiting for a complete directional candle close.

Advantages:
• Earlier confirmation.
• Potentially different entry placement.

Disadvantages:
• Greater risk of false confirmation.
• The candle may reverse before closing.

This entry method does not remove the liquidity, structure or zone-validity requirements.`,
  },

  {
    pattern:
      /\b(primary entry|first entry|entry confirmation|directional close|entry rules|how to enter|entry model|entry methods?)\b/i,
    answer: `The Mangoe LSD playbook has two entry methods.

PRIMARY ENTRY

Demand:
• Price taps the demand zone.
• Price rejects the zone.
• A bullish candle closes outside the zone.

Supply:
• Price taps the supply zone.
• Price rejects the zone.
• A bearish candle closes outside the zone.

SECONDARY ENTRY

A break of the previous candle provides an earlier but riskier confirmation.

Both entry methods must respect the six extra rules.`,
  },

  {
    pattern:
      /\b(invalid zone|zone invalidation|invalidates? a zone|zone invalid|invalid demand|invalid supply)\b/i,
    answer: `According to your Mangoe playbook, a candle body closing inside the zone invalidates it.

The confirmation requires:

• Wick rejection.
• A close outside the zone.
• The correct directional candle close.
• Nearby liquidity that does not touch the zone.
• No prohibited opposing candle contact before entry.

A zone is not valid simply because price has returned to it.`,
  },

  {
    pattern:
      /\b(lsd stop|mangoe stop|stop loss rules?|stop-loss rules?|where.*stop loss|where.*stop-loss|lsd targets?|mangoe targets?)\b/i,
    answer: `Your Mangoe LSD playbook uses different stop placement rules depending on the timeframe.

30-MINUTE TIMEFRAME

The stop-loss is placed one pip beyond the deepest entry candle's wick.

5-MINUTE TIMEFRAME

The stop-loss aligns with the deepest entry candle's wick.

TARGETS

Potential targets include:

• Major market structure.
• Gap fills.
• Other supply or demand zones.

The playbook does not require an automatic fixed 1:4 or 1:6 target.`,
  },

  {
    pattern:
      /\b(lsd pairs?|mangoe pairs?|which pairs?|what pairs?|supported pairs?|best pairs?|lsd timeframes?|which timeframes?|what timeframes?)\b/i,
    answer: `Your Mangoe LSD playbook focuses on the following supported instruments:

30-MINUTE TIMEFRAME

• GBP/JPY
• CHF/JPY
• GBP/CAD

5-MINUTE TIMEFRAME

• XAUUSD
• USD/JPY
• GBP/JPY
• GBP/CAD

The tested timeframes are 5 minutes and 30 minutes.

The preferred trading period is London and early New York, approximately 07:00–15:00 UTC.`,
  },

  {
    pattern:
      /\b(checklist|before entering|before a trade|valid setup|setup checklist)\b/i,
    answer: `Mangoe LSD pre-entry checklist:

1. Is there a clearly defined supply or demand zone?

2. Is liquidity nearby without touching the zone?

3. Did liquidity form through a retracement of at least two candles?

4. Has the required structure break occurred?

5. Has the zone remained valid?

6. Have opposing candles avoided prohibited contact with the zone?

7. Is there valid entry confirmation?

8. Does the stop-loss follow the timeframe rule?

9. Is there a logical target based on structure, a gap or another zone?

10. Is the planned financial risk within your written limits?

This checklist is for evaluating a setup, not a trade signal.`,
  },

  {
    pattern:
      /\b(lsd|mangoe|my trading strategy|my strategy|my playbook|trading model)\b/i,
    answer: `Your trading strategy is based on the Mangoe LSD playbook.

L — Liquidity
S — Supply
D — Demand

LIQUIDITY

Liquidity provides the roadmap by identifying areas above highs and below lows.

SUPPLY

The last bullish candle before a strong downward move.

DEMAND

The last bearish candle before a strong upward move.

ENTRY METHODS

• Primary: zone tap and directional close.
• Secondary: break of the previous candle.

TIMEFRAMES

• 5-minute.
• 30-minute.

SESSIONS

London and early New York, approximately 07:00–15:00 UTC.

The strategy also includes six extra rules governing liquidity, structure, zone validity and stop placement.`,
  },

  {
    pattern:
      /\b(supply and demand|demand and supply|supply vs demand|demand vs supply)\b/i,
    answer: `Supply and demand zones identify areas where price previously moved away strongly.

DEMAND ZONE

The last bearish candle before a strong upward move.

It represents an area where buying pressure previously overcame selling pressure.

SUPPLY ZONE

The last bullish candle before a strong downward move.

It represents an area where selling pressure previously overcame buying pressure.

In your Mangoe playbook, a zone alone is not sufficient. Liquidity, structure and entry confirmation must also be considered.`,
  },

  {
    pattern: /\b(demand zones?|demand area|what is demand|draw demand)\b/i,
    answer: `A demand zone is an area where buying pressure previously overcame selling pressure.

According to your Mangoe LSD playbook, it is identified using the last bearish candle before a strong upward move.

HOW TO IDENTIFY IT

1. Find a strong upward price movement.
2. Locate the last bearish candle before that movement.
3. Mark the demand area according to the playbook.
4. Check whether the zone remains valid.
5. Examine the surrounding liquidity and structure.

PRIMARY CONFIRMATION

Price taps the demand zone, rejects it and produces a bullish close outside the zone.

A candle body closing inside the zone invalidates it under your playbook.`,
  },

  {
    pattern: /\b(supply zones?|supply area|what is supply|draw supply)\b/i,
    answer: `A supply zone is an area where selling pressure previously overcame buying pressure.

According to your Mangoe LSD playbook, it is identified using the last bullish candle before a strong downward move.

HOW TO IDENTIFY IT

1. Find a strong downward price movement.
2. Locate the last bullish candle before that movement.
3. Mark the supply area according to the playbook.
4. Check whether the zone remains valid.
5. Examine the surrounding liquidity and structure.

PRIMARY CONFIRMATION

Price taps the supply zone, rejects it and produces a bearish close outside the zone.

A candle body closing inside the zone invalidates it under your playbook.`,
  },

  {
    pattern:
      /\b(liquidity sweep|liquidity grab|stop hunt|stop hunting)\b/i,
    answer: `A liquidity sweep occurs when price moves beyond a visible high or low and then returns through that level.

For example, price may move above a previous high before reversing back below it.

Common liquidity locations include:

• Previous swing highs.
• Previous swing lows.
• Equal highs.
• Equal lows.
• Session highs and lows.

A liquidity sweep does not guarantee a reversal. Price can also continue beyond the level.`,
  },

  {
    pattern: /\b(liquidity|liquidities)\b/i,
    answer: `Liquidity refers to the availability of orders in the market.

In your Mangoe LSD playbook, liquidity provides the roadmap.

Common locations include:

• Above previous highs.
• Below previous lows.
• Above equal highs.
• Below equal lows.

Your playbook requires liquidity to be nearby without touching the supply or demand zone.

Liquidity should form through a retracement of at least two candles, followed by the required structure break.`,
  },

  {
    pattern:
      /\b(break of structure|structure break|bos)\b/i,
    answer: `A break of structure happens when price moves beyond a previous structural swing high or swing low.

BULLISH STRUCTURE BREAK

Price breaks a relevant previous swing high.

BEARISH STRUCTURE BREAK

Price breaks a relevant previous swing low.

In your Mangoe playbook, after liquidity forms, price must break beyond the high or low that created that liquidity.

A structure break alone does not guarantee the next market direction.`,
  },

  {
    pattern:
      /\b(choch|change of character|market structure|higher highs?|lower lows?|higher lows?|lower highs?)\b/i,
    answer: `Market structure describes how price forms swing highs and swing lows.

UPTREND

• Higher highs.
• Higher lows.

DOWNTREND

• Lower highs.
• Lower lows.

RANGING MARKET

Price moves between relatively established boundaries without consistent directional progress.

A change of character is a potential early indication that the existing structure is changing. It does not guarantee a reversal.`,
  },

  {
    pattern:
      /\b(fvg|fair value gaps?|imbalance|gap fills?)\b/i,
    answer: `A fair value gap is commonly described as a three-candle price imbalance.

A bullish fair value gap exists when the third candle's low is above the first candle's high.

A bearish fair value gap exists when the third candle's high is below the first candle's low.

Price may revisit these areas, but a gap is not guaranteed to fill.

Your Mangoe playbook includes gap fills as one possible target reference.`,
  },

  {
    pattern: /\b(support|resistance)\b/i,
    answer: `Support and resistance are areas where price previously reacted.

SUPPORT

An area where buying interest previously prevented or slowed a decline.

RESISTANCE

An area where selling interest previously prevented or slowed an advance.

These areas can break. They are not guaranteed reversal points.`,
  },

  {
    pattern:
      /\b(risk management|manage risk|managing risk|control risk|protect.*account)\b/i,
    answer: `Risk management is the process of controlling potential losses.

The main principles are:

1. Define the maximum acceptable loss before entry.
2. Identify where the trade idea becomes invalid.
3. Calculate position size using the stop-loss distance.
4. Establish daily and weekly loss limits.
5. Avoid increasing risk to recover losses.
6. Record and review every trade.

Example:

Account balance: $5,000
Illustrative risk: 0.5%
Risk amount: $25

The position size depends on the stop-loss distance and the instrument's pip value.

You can use the TshedzaFx Calculator for this calculation.`,
  },

  {
    pattern:
      /\b(position sizing|position size|lot sizes?|how many lots|calculate lots?|risk calculator)\b/i,
    answer: `Position sizing determines how large a trade is relative to its planned financial risk.

FORMULA

Risk amount = Account balance × Risk percentage

Lot size = Risk amount ÷ (Stop-loss pips × Pip value per standard lot)

EUR/USD EXAMPLE

Account: $5,000
Risk: 0.5%
Stop-loss: 20 pips
Pip value: $10 per standard lot

Risk amount = $25

Lot size = 25 ÷ (20 × 10)

Result = 0.125 lots before broker rounding.

The pip value depends on the instrument, account currency and conversion rate.

Your TshedzaFx Calculator handles these calculations.`,
  },

  {
    pattern:
      /\b(risk reward|risk to reward|reward to risk|risk-reward|rrr|r multiple|r-multiple)\b/i,
    answer: `Risk-to-reward compares the planned loss with the potential gain.

Example:

Initial risk: $25

1:1 = $25 potential gain
1:2 = $50 potential gain
1:3 = $75 potential gain
1:4 = $100 potential gain

The initial risk is called 1R.

A result of +2R means the gain was twice the initial risk.

These are mathematical examples, not fixed targets for your Mangoe strategy. Your playbook uses structure, gap fills and other zones as potential targets.`,
  },

  {
    pattern:
      /\b(stop loss|stop-loss|what is sl|take profit|take-profit|what is tp)\b/i,
    answer: `A stop-loss is an order intended to limit potential losses when a trade moves against its intended direction.

A take-profit is an order intended to close a position when a specified profit level is reached.

Both should be considered before entering a trade.

In fast-moving markets, slippage can cause execution at a different price.

Your Mangoe playbook has specific stop-placement rules for the 5-minute and 30-minute timeframes.`,
  },

  {
    pattern: /\b(drawdown|max drawdown|maximum drawdown)\b/i,
    answer: `Drawdown measures the decline from an account's previous peak to a subsequent low.

FORMULA

Drawdown percentage =
(Peak balance − Lowest subsequent balance) ÷ Peak balance × 100

Example:

Peak balance: $10,000
Lowest subsequent balance: $9,500

Drawdown: $500
Drawdown percentage: 5%

Maximum drawdown is the largest peak-to-trough decline during the measured period.`,
  },

  {
    pattern: /\b(win rate|winrate|winning percentage)\b/i,
    answer: `Win rate measures the percentage of completed trades that were profitable.

FORMULA

Win rate = Winning trades ÷ Total closed trades × 100

Example:

Total closed trades: 20
Winning trades: 12

Win rate = 12 ÷ 20 × 100

Result: 60%

Win rate alone does not determine profitability. Average winning size, average losing size, trading costs and sample size also matter.`,
  },

  {
    pattern: /\b(expectancy|expected value)\b/i,
    answer: `Trading expectancy measures the average expected result per trade based on a recorded sample.

FORMULA

Expectancy =
(Win probability × Average win)
−
(Loss probability × Average loss)

Example:

Win probability: 50%
Average win: $100
Loss probability: 50%
Average loss: $50

Expectancy = $50 − $25

Result: $25 per trade before additional costs.

This is an illustrative calculation, not a forecast of future profits.`,
  },

  {
    pattern: /\b(profit factor)\b/i,
    answer: `Profit factor compares total gross profits with the absolute value of total gross losses.

FORMULA

Profit factor = Gross profits ÷ Gross losses

Example:

Gross profits: $1,000
Gross losses: $500

Profit factor = 2.0

A profit factor above 1 means gross profits exceeded gross losses during that recorded sample.

Sample size and trading costs remain important.`,
  },

  {
    pattern: /\b(leverage|margin|margin call)\b/i,
    answer: `Leverage allows a trader to control a position larger than the margin deposited.

For example, 1:100 leverage means that, under simplified conditions, $100 of margin can control $10,000 of market exposure.

Margin is the amount reserved to maintain the position.

Leverage increases exposure to both gains and losses. It does not reduce the underlying financial risk of a position.`,
  },

  {
    pattern: /\b(spreads?|slippage|commission)\b/i,
    answer: `Trading costs include:

SPREAD

The difference between the bid and ask prices.

COMMISSION

A fee charged by the broker for executing trades.

SLIPPAGE

The difference between the expected execution price and the actual execution price.

Spreads and slippage can increase during major economic announcements or periods of low liquidity.`,
  },

  {
    pattern: /\b(pips?|pip value|pipette)\b/i,
    answer: `A pip is a standard unit used to measure price movement in forex.

Common examples:

EUR/USD:
1 pip = 0.0001

GBP/JPY:
1 pip = 0.01

USD/JPY:
1 pip = 0.01

Gold and indices can use different point and contract specifications depending on the broker.

The monetary value of a pip depends on position size, instrument specifications and account currency.`,
  },

  {
    pattern:
      /\b(revenge trading|recover losses|chasing losses)\b/i,
    answer: `Revenge trading happens when a trader attempts to recover a loss through emotional or unplanned trading.

Common warning signs include:

• Increasing lot size after a loss.
• Entering without confirmation.
• Ignoring the trading plan.
• Taking repeated trades immediately after losing.

A useful response is to pause, review the previous trade and check the written risk limits before considering another setup.

A loss does not create an obligation to recover it immediately.`,
  },

  {
    pattern: /\b(fomo|fear of missing out)\b/i,
    answer: `FOMO means Fear of Missing Out.

In trading, it occurs when someone enters because price is moving and they fear missing an opportunity.

Common examples include:

• Chasing a candle.
• Entering after the planned entry has passed.
• Ignoring confirmation.
• Increasing position size impulsively.

A missed setup is not a financial loss. A written checklist can help distinguish a valid setup from an emotional reaction.`,
  },

  {
    pattern:
      /\b(overtrading|over trading|too many trades)\b/i,
    answer: `Overtrading means taking more trades than your written strategy or risk limits justify.

Common causes include boredom, frustration, FOMO and an attempt to recover losses.

Possible controls include:

• Defined trading sessions.
• A written setup checklist.
• A daily loss limit.
• Recording every trade.
• Reviewing rule violations.

Trade quality is different from trade quantity.`,
  },

  {
    pattern:
      /\b(psychology|discipline|emotions|emotional trading|consistency|patience|mindset)\b/i,
    answer: `Trading psychology concerns the relationship between emotions and trading decisions.

Important areas include:

• Discipline.
• Patience.
• Emotional control.
• Acceptance of losses.
• Consistent execution.
• Avoiding impulsive decisions.

A useful review process is to separate the quality of a decision from the outcome of the trade.

A profitable trade can still break the rules, and a losing trade can still follow the plan correctly.`,
  },

  {
    pattern:
      /\b(backtesting|backtest|forward testing|forward test)\b/i,
    answer: `Backtesting means evaluating written trading rules using historical market data.

For your Mangoe LSD playbook:

1. Choose a supported instrument.
2. Select the 5-minute or 30-minute timeframe.
3. Select a historical period.
4. Identify liquidity.
5. Mark supply and demand zones.
6. Apply the six extra rules.
7. Record valid and invalid setups.
8. Record entries, stops, targets and costs.
9. Review the resulting statistics.

Historical performance does not guarantee future results.

Candle-based replay also cannot establish the exact order of every movement inside a candle.`,
  },

  {
    pattern:
      /\b(trading sessions?|london session|new york session|asian session|trading hours|best time to trade|when to trade)\b/i,
    answer: `The major forex trading sessions include Sydney, Tokyo, London and New York.

Your Mangoe LSD playbook prefers:

• London.
• Early New York.

Approximate preferred period:

07:00–15:00 UTC

South African time:

09:00–17:00 SAST

Session volatility can change around economic announcements and daylight-saving transitions.

These hours describe the playbook's preference, not a guarantee of profitable conditions.`,
  },

  {
    pattern:
      /\b(trading journal|what is a journal|how to journal|journaling)\b/i,
    answer: `A trading journal records trading decisions and their outcomes.

Useful information includes:

• Instrument.
• Account.
• Strategy.
• Entry and exit.
• Stop-loss and target.
• Position size.
• Trading session.
• Profit or loss.
• Emotional state.
• Screenshots.
• Whether the trading plan was followed.

The purpose of a journal is to identify repeated strengths, mistakes and behavioural patterns.`,
  },

  {
    pattern: /\b(trading plan|trading routine)\b/i,
    answer: `A trading plan is a written set of rules that defines how trading decisions are made.

It normally includes:

1. Supported instruments.
2. Trading sessions.
3. Timeframes.
4. Entry requirements.
5. Invalidation conditions.
6. Risk limits.
7. Exit rules.
8. Daily review procedures.

Your Strategy page contains the Mangoe LSD rules that form part of your trading plan.`,
  },

  {
    pattern: /\b(cpi|consumer price index)\b/i,
    answer: `CPI stands for Consumer Price Index.

It measures changes in the prices consumers pay for a basket of goods and services.

CPI is an important inflation indicator.

Markets often compare the actual release with the forecast and previous result.

CPI announcements can increase volatility in currencies, gold and indices, but the direction of the reaction is not guaranteed.`,
  },

  {
    pattern: /\b(nfp|non farm payrolls|non-farm payrolls)\b/i,
    answer: `NFP stands for Non-Farm Payrolls.

It is a major United States employment report that measures changes in employment outside certain excluded categories.

Traders also monitor unemployment and average hourly earnings.

The release can cause significant volatility in USD-related instruments, gold and stock indices.

The market reaction depends on expectations and the broader economic environment.`,
  },

  {
    pattern: /\b(fomc|federal reserve|fed meeting)\b/i,
    answer: `FOMC stands for Federal Open Market Committee.

It is responsible for major US monetary-policy decisions.

Important information includes:

• Interest-rate decisions.
• Monetary-policy statements.
• Economic projections.
• Press conferences.

These announcements can influence currencies, gold and stock indices through changes in interest-rate expectations.`,
  },

  {
    pattern: /\b(forex|foreign exchange|what is trading)\b/i,
    answer: `Forex stands for foreign exchange.

It is the global market where currencies are exchanged against one another.

For example, EUR/USD represents the value of the euro relative to the US dollar.

The first currency is the base currency, and the second is the quote currency.

Forex trading involves financial risk because exchange rates can move in either direction.`,
  },

  {
    pattern: /\b(xauusd|xau\/usd|gold)\b/i,
    answer: `XAUUSD represents gold priced in US dollars.

Its price can be influenced by:

• US interest-rate expectations.
• Inflation data.
• US dollar strength.
• Geopolitical developments.
• Changes in investor demand.

Your Mangoe playbook includes XAUUSD on the 5-minute timeframe.

It also notes that accuracy zones appeared less effective on XAUUSD 5-minute during its testing.

I do not have access to your live Tickmill prices.`,
  },

  {
    pattern: /\b(nas100|nasdaq|us100)\b/i,
    answer: `NAS100 commonly refers to a broker instrument tracking the Nasdaq-100 index.

It is influenced by factors including:

• Technology company earnings.
• US interest-rate expectations.
• Inflation data.
• Broader equity-market sentiment.

Your Mangoe playbook notes that accuracy zones appeared less effective on NAS100 5-minute during its testing.

Broker contract sizes and quoted prices can differ.`,
  },

  {
    pattern: /\b(prop firm|funded account|funding challenge)\b/i,
    answer: `A proprietary trading firm provides access to trading capital under specific contractual rules.

Common account restrictions include:

• Maximum daily loss.
• Maximum overall drawdown.
• Profit targets.
• News restrictions.
• Consistency requirements.
• Minimum trading days.

The exact rules depend on the provider and account type.

Always use the applicable firm's current official rules rather than assuming all funded accounts work the same way.`,
  },
];

function normaliseAiQuestion(question: string): string {
  return question
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function isAiNewsQuestion(question: string): boolean {
  return (
    /\b(news|calendar|forex factory|events?|economic releases?)\b/i.test(
      question,
    ) ||
    (
      /\b(cpi|nfp|fomc)\b/i.test(question) &&
      /\b(when|today|tomorrow|time|next|yesterday|this week|actual|forecast)\b/i.test(
        question,
      )
    )
  );
}

function isAiJournalQuestion(question: string): boolean {
  if (
    /\b(what is a trading journal|what is a journal|how to journal|how do i journal|why should i journal)\b/i.test(
      question,
    )
  ) {
    return false;
  }

  return (
    /\b(my|our)\s+(trading\s+)?(journal|trades?|performance|results?|statistics|stats|win rate|winrate|pnl|p&l|profits?|losses|drawdown|equity|balance|accounts?|history|profit factor|expectancy|best pair|worst pair|winning trades?|losing trades?|mistakes?|strategy performance)\b/i.test(
      question,
    ) ||
    /\b(how am i doing|how am i performing|how many trades|how much did i make|how much have i made|how much have i lost|how much did i lose|am i profitable|best performing pair|worst performing pair|journal performance|journal analysis|analyse my|analyze my|review my trades|review my journal|show my trades|last trade|recent trades|total pnl|total p&l|total profit|total loss)\b/i.test(
      question,
    ) ||
    /^(journal|performance|my journal|my stats|my results|pnl|p&l)[?.!]*$/i.test(
      question,
    )
  );
}

function getTradingKnowledge(question: string): string | null {
  const topic = TRADING_KNOWLEDGE.find((item) =>
    item.pattern.test(question),
  );

  return topic?.answer ?? null;
}

function getAiSafetyAnswer(question: string): string | null {
  if (
    /\b(should i|shall i|must i|can i|do i)\b.*\b(buy|sell|enter|short|long)\b/i.test(
      question,
    ) ||
    /\b(buy or sell|sell or buy|give me a signal|trading signals?|buy signals?|sell signals?|give me an entry|give me a trade)\b/i.test(
      question,
    )
  ) {
    return `I cannot provide personal buy or sell instructions or trading signals.

I can help you evaluate the setup using your Mangoe checklist:

• Is the supply or demand zone valid?
• Is liquidity nearby without touching the zone?
• Has the required structure break occurred?
• Is there valid entry confirmation?
• Does the stop follow the timeframe rule?
• Is the planned risk within your written limits?

I cannot see your live chart or confirm a live setup.`;
  }

  if (
    /\b(live price|current price|price right now|price prediction|price forecast|predict the market|market prediction)\b/i.test(
      question,
    ) ||
    /\bwill\b.*\b(rise|fall|go up|go down|bullish|bearish)\b/i.test(
      question,
    )
  ) {
    return `I do not have access to live broker prices and cannot reliably predict future market direction.

Use your TradingView or Tickmill chart for current prices.

I can explain market structure, liquidity, economic influences and the rules in your trading playbook.`;
  }

  return null;
}

function getAiGeneralAnswer(question: string): string {
  if (
    /^(hi|hello|hey|howzit|good morning|good afternoon|good evening)[.!? ]*$/i.test(
      question,
    )
  ) {
    return `Hello Tshedza! Welcome to TshedzaFx AI.

I can help you with:

• Your Mangoe LSD strategy.
• Supply and demand.
• Liquidity and market structure.
• Risk management.
• Trading psychology.
• Your Journal performance.
• Economic news.

What would you like to discuss?`;
  }

  if (
    /\b(who are you|what are you|what can you do|how can you help|your name)\b/i.test(
      question,
    )
  ) {
    return `I am TshedzaFx AI, your built-in trading assistant.

I can explain supported trading concepts, help you understand your Mangoe LSD playbook and review recorded Journal information.

I work without paid AI API credits.

I use built-in trading knowledge rather than a generative AI model, so my answers are limited to supported topics.`;
  }

  if (
    /^(thanks|thank you|thank you so much|okay thanks|thanks a lot)[.!? ]*$/i.test(
      question,
    )
  ) {
    return "You're welcome, Tshedza!";
  }

  if (/^how are you[.!? ]*$/i.test(question)) {
    return "I'm ready to help you with your trading questions and Journal review.";
  }

  const education = getTradingKnowledge(question);

  if (education) {
    return education;
  }

  return `I don't have a built-in answer for that specific question yet.

Could you rephrase it or ask about one of these topics?

• Mangoe LSD strategy.
• Supply and demand.
• Liquidity.
• Entry confirmation.
• Risk management.
• Trading psychology.
• Journal performance.
• Economic news.`;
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

  if (text.length < 2) {
    return {
      ok: false,
      error: "Please type a question.",
    };
  }

  if (text.length > 800) {
    return {
      ok: false,
      error: "Keep the question under 800 characters.",
    };
  }

  const lower = normaliseAiQuestion(text);

  let answer: string;

  try {
    const safetyAnswer = getAiSafetyAnswer(lower);

    if (safetyAnswer) {
      answer = safetyAnswer;
    } else if (isAiNewsQuestion(lower)) {
      try {
        answer = await newsAnswer(text, trader.company);
      } catch (error) {
        console.error("TshedzaFx news error:", error);

        answer =
          "I could not load economic news right now. Please check the Calendar page or try again later.";
      }
    } else if (isAiJournalQuestion(lower)) {
      const tradeRows = await getTrades();

      if (tradeRows.length === 0) {
        answer = `Your Journal currently contains 0 trades.

There are no recorded trading results to analyse yet.

Win rate, profit factor, expectancy and drawdown cannot be calculated from an empty trade history.`;

        if (
          /\b(explain|what is|how does|how do i calculate|what does)\b/i.test(
            lower,
          )
        ) {
          const education = getTradingKnowledge(lower);

          if (education) {
            answer += `

${education}`;
          }
        }
      } else {
        answer = answerQuestion(text, {
          trades: tradeRows,
          company: trader.company,
          base: trader.baseCurrency,
          usdZar: trader.usdZar,
          dailyLossLimit: trader.dailyLossLimit,
        });
      }
    } else {
      answer = getAiGeneralAnswer(lower);
    }

    if (!answer || !answer.trim()) {
      answer =
        "I could not find an answer for that question. Please try rephrasing it.";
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
  } catch (error) {
    console.error("TshedzaFx built-in assistant error:", error);

    return {
      ok: false,
      error:
        "TshedzaFx AI could not process your question. Please try again.",
    };
  }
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

  if (!symbol) {
    return { ok: false, error: "Symbol is required." };
  }

  if (!(input.amount > 0)) {
    return { ok: false, error: "Amount must be greater than zero." };
  }

  if (!(input.avgCost >= 0) || !(input.currentPrice >= 0)) {
    return { ok: false, error: "Prices cannot be negative." };
  }

  const values = {
    symbol,
    name: input.name.trim() || symbol,
    amount: input.amount,
    avgCost: input.avgCost,
    currentPrice: input.currentPrice,
    venue: input.venue.trim() || "Binance",
  };

  if (input.id) {
    await db
      .update(holdings)
      .set(values)
      .where(
        and(
          eq(holdings.id, input.id),
          eq(holdings.traderId, trader.id),
        ),
      );

    refresh();

    return { ok: true, id: input.id };
  }

  const [created] = await db
    .insert(holdings)
    .values({
      ...values,
      traderId: trader.id,
    })
    .returning({ id: holdings.id });

  refresh();

  return { ok: true, id: created?.id };
}

export async function deleteHolding(id: number) {
  const trader = await getTrader();

  await db
    .delete(holdings)
    .where(
      and(
        eq(holdings.id, id),
        eq(holdings.traderId, trader.id),
      ),
    );

  refresh();
}

export async function refreshHoldings() {
  const trader = await getTrader();

  const rows = await db
    .select()
    .from(holdings)
    .where(eq(holdings.traderId, trader.id));

  for (const row of rows) {
    const price = coinPrice(row.symbol);

    if (Number.isFinite(price) && price > 0) {
      await db
        .update(holdings)
        .set({
          currentPrice: price,
        })
        .where(
          and(
            eq(holdings.id, row.id),
            eq(holdings.traderId, trader.id),
          ),
        );
    }
  }

  refresh();
}
export async function addWatch(
  symbol: string,
  note: string,
): Promise<ActionResult> {
  const trader = await getTrader();
  const spec = findInstrument(symbol);

  if (!spec) {
    return { ok: false, error: "Choose a supported symbol." };
  }

  const existing = await db
    .select()
    .from(watchlist)
    .where(
      and(
        eq(watchlist.traderId, trader.id),
        eq(watchlist.symbol, spec.symbol),
      ),
    )
    .limit(1);

  if (existing.length) {
    return {
      ok: false,
      error: `${spec.symbol} is already on the watchlist.`,
    };
  }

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

  await db
    .delete(watchlist)
    .where(
      and(
        eq(watchlist.id, id),
        eq(watchlist.traderId, trader.id),
      ),
    );

  refresh();
}

export async function saveWidgets(
  items: { id: number; visible: boolean; sortOrder: number }[],
) {
  const trader = await getTrader();

  for (const item of items) {
    await db
      .update(widgets)
      .set({
        visible: item.visible,
        sortOrder: item.sortOrder,
      })
      .where(
        and(
          eq(widgets.id, item.id),
          eq(widgets.traderId, trader.id),
        ),
      );
  }

  refresh();
}

export async function restoreWidgets() {
  const trader = await getTrader();

  await db
    .delete(widgets)
    .where(eq(widgets.traderId, trader.id));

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

  if (!input.name.trim() || !input.company.trim()) {
    return {
      ok: false,
      error: "Name and company are required.",
    };
  }

  if (!(input.usdZar > 0)) {
    return {
      ok: false,
      error: "The USD/ZAR rate must be greater than zero.",
    };
  }

  if (!(input.riskPercent > 0) || input.riskPercent > 20) {
    return {
      ok: false,
      error: "Default risk should sit between 0 and 20%.",
    };
  }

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
      dailyLossLimit:
        nextBase === "ZAR"
          ? input.dailyLossLimit / input.usdZar
          : input.dailyLossLimit,
    })
    .where(eq(traders.id, trader.id));

  refresh();

  return { ok: true, message: "Desk settings saved." };
}

export async function updatePlan(plan: string) {
  const trader = await getTrader();

  if (!["essential", "pro", "elite"].includes(plan)) {
    return;
  }

  await db
    .update(traders)
    .set({ plan })
    .where(eq(traders.id, trader.id));

  refresh();
}

export async function updatePlanForm(formData: FormData) {
  await updatePlan(String(formData.get("plan") || ""));
}

export async function updateAccountBalance(id: number, balance: number): Promise<ActionResult> {
  const trader = await getTrader();
  if (!Number.isSafeInteger(id) || id <= 0 || !Number.isFinite(balance) || balance <= 0) {
    return { ok: false, error: "Enter a valid account balance greater than zero." };
  }
  const [updated] = await db.update(accounts).set({ balance, equity: balance }).where(and(eq(accounts.id, id), eq(accounts.traderId, trader.id))).returning({ id: accounts.id });
  if (!updated) return { ok: false, error: "Account not found." };
  refresh();
  return { ok: true, message: "Account balance updated." };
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
  const connected = existing.filter(
    (account) => account.status === "connected",
  ).length;

  if (connected >= accountLimit(trader.plan)) {
    return {
      ok: false,
      error: `The ${trader.plan} plan can keep ${accountLimit(trader.plan)} connected accounts.`,
    };
  }

  if (!input.platform.trim() || !input.accountNumber.trim()) {
    return {
      ok: false,
      error: "Platform and account number are required.",
    };
  }

  const balance = Number.isFinite(input.balance)
    ? input.balance
    : 10000;

  if (!(balance > 0)) {
    return { ok: false, error: "Enter a starting balance greater than zero." };
  }

  const [created] = await db
    .insert(accounts)
    .values({
      traderId: trader.id,
      name:
        input.name.trim() ||
        `${input.platform} ${input.accountNumber.trim()}`,
      broker: input.broker.trim() || input.platform,
      platform: input.platform,
      accountNumber: input.accountNumber.trim(),
      currency: input.currency || "USD",
      balance,
      equity: balance,
      leverage: "1:100",
      status: "connected",
      book: input.book === "demo" ? "demo" : "live",
      market:
        input.platform === "Binance"
          ? "crypto"
          : input.platform === "Tradovate"
            ? "futures"
            : "forex",
      lastSync: input.importSample ? new Date() : null,
      note:
        "Connected in this workspace as a simulated read-only bridge. Not a live broker session.",
    })
    .returning();

  if (created && input.importSample) {
    await importPlatform(trader.id, created.id, input.platform);
  }

  refresh();

  return {
    ok: true,
    id: created?.id,
    message:
      "Account registered. History, if imported, is a sample for the demonstration bridge.",
  };
}

async function importPlatform(
  traderId: number,
  accountId: number,
  platform: string,
) {
  const strategyRows = await db
    .select()
    .from(strategies)
    .where(eq(strategies.traderId, traderId));

  const strategy =
    strategyRows.find((item) => item.active) ?? strategyRows[0];

  const samples = SAMPLE_IMPORTS.filter(
    (item) => item.platform === platform,
  );

  for (const sample of samples) {
    const existing = await db
      .select({ id: trades.id })
      .from(trades)
      .where(eq(trades.externalId, sample.externalId))
      .limit(1);

    if (existing.length) {
      continue;
    }

    const spec = findInstrument(sample.symbol);

    if (!spec) {
      continue;
    }

    const openedAt = new Date();

    openedAt.setDate(openedAt.getDate() - sample.daysAgo);
    openedAt.setHours(sample.hour, 12, 0, 0);

    const closedAt = new Date(
      openedAt.getTime() + 5 * 3600_000,
    );

    const fees = 4;

    const gross = pnlUsd(
      sample.symbol,
      sample.side,
      sample.entry,
      sample.exit,
      sample.size,
    );

    const pnl = gross - fees;

    const riskAmount = Math.abs(
      pnlUsd(
        sample.symbol,
        sample.side,
        sample.entry,
        sample.sl,
        sample.size,
      ),
    );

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
      riskPercent: (riskAmount / 10000) * 100,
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

export async function syncAccount(
  id: number,
): Promise<ActionResult> {
  const trader = await getTrader();

  const [account] = await db
    .select()
    .from(accounts)
    .where(
      and(
        eq(accounts.id, id),
        eq(accounts.traderId, trader.id),
      ),
    )
    .limit(1);

  if (!account) {
    return { ok: false, error: "Account not found." };
  }

  if (account.status !== "connected") {
    return {
      ok: false,
      error: "Connect the account before importing.",
    };
  }

  await importPlatform(
    trader.id,
    account.id,
    account.platform,
  );

  const [updated] = await db
    .update(accounts)
    .set({
      lastSync: new Date(),
    })
    .where(
      and(
        eq(accounts.id, account.id),
        eq(accounts.traderId, trader.id),
      ),
    )
    .returning({ id: accounts.id });

  if (!updated) {
    return {
      ok: false,
      error: "Account not found.",
    };
  }

  refresh();

  return {
    ok: true,
    message:
      `Sample history checked for ${account.platform}. Existing imports were left untouched.`,
  };
}

export async function setAccountStatus(
  id: number,
  status: "connected" | "disconnected",
) {
  const trader = await getTrader();

  if (status === "connected") {
    const existing = await getAccounts();

    const connected = existing.filter(
      (account) =>
        account.status === "connected" &&
        account.id !== id,
    ).length;

    if (connected >= accountLimit(trader.plan)) {
      return {
        ok: false as const,
        error: `The ${trader.plan} plan can keep ${accountLimit(trader.plan)} connected accounts.`,
      };
    }
  }

  await db
    .update(accounts)
    .set({ status })
    .where(
      and(
        eq(accounts.id, id),
        eq(accounts.traderId, trader.id),
      ),
    );

  refresh();

  return { ok: true as const };
}

export async function saveLayout(input: {
  name: string;
  symbol: string;
  timeframe: string;
  indicators: {
    sma: boolean;
    ema: boolean;
    rsi: boolean;
    midline: boolean;
  };
  levels: number[];
  panes: { symbol: string; timeframe: string }[];
  grid: string;
}): Promise<ActionResult> {
  const trader = await getTrader();

  await db
    .update(chartLayouts)
    .set({ isDefault: false })
    .where(eq(chartLayouts.traderId, trader.id));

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
    return {
      ok: false as const,
      error: "Report exports are on the Pro plan.",
    };
  }

  const tradeRows = await getTrades();

  const filtered = filterTrades(tradeRows, {
    range: period || "90d",
  });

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

  return {
    ok: true as const,
    id: created?.id,
  };
}

export async function generateReportForm(formData: FormData) {
  const trader = await getTrader();

  if (!can(trader.plan, "exports")) {
    redirect("/workspace/plans");
  }

  const result = await generateReport(
    String(formData.get("period") || "90d"),
  );

  if (result.ok && result.id) {
    redirect(`/workspace/reports/${result.id}`);
  }

  redirect("/workspace/reports");
}

export async function deleteReport(id: number) {
  const trader = await getTrader();

  await db
    .delete(reports)
    .where(
      and(
        eq(reports.id, id),
        eq(reports.traderId, trader.id),
      ),
    );

  refresh();
}

export async function deleteReportForm(formData: FormData) {
  await deleteReport(Number(formData.get("id")));
  redirect("/workspace/reports");
}

export async function markNotificationsRead() {
  const trader = await getTrader();

  await db
    .update(notifications)
    .set({ read: true })
    .where(eq(notifications.traderId, trader.id));

  refresh();
}

export async function resetDemo() {
  await resetDesk();
  refresh();
  redirect("/workspace");
}
