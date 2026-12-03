import { adherence, groupStats, statsFor, type SliceStats } from "@/lib/analytics";
import { factor, pct, signedMoney } from "@/lib/format";
import { INSTRUMENTS } from "@/lib/market";
import type { TradeView } from "@/lib/types";

export type AiContext = {
  trades: TradeView[];
  company: string;
  base: string;
  usdZar: number;
  dailyLossLimit: number;
};

function money(value: number, ctx: AiContext) {
  return signedMoney(value, ctx.base, ctx.usdZar);
}

function lineStats(label: string, stats: SliceStats, ctx: AiContext) {
  return `${label}: ${stats.trades} closed, win rate ${pct(stats.winRate)}, net ${money(stats.net, ctx)}, profit factor ${factor(stats.profitFactor)}, average R ${stats.avgR == null ? "n/a" : stats.avgR.toFixed(2)}.`;
}

function findSymbol(question: string) {
  const q = question.toUpperCase().replace(/\s+/g, "");
  return INSTRUMENTS.find((item) => {
    const compact = item.symbol.toUpperCase().replace("/", "");
    return q.includes(compact) || question.toUpperCase().includes(item.symbol.toUpperCase()) || question.toUpperCase().includes(item.name.toUpperCase());
  });
}

export function answerQuestion(question: string, ctx: AiContext) {
  const closed = ctx.trades.filter((trade) => trade.status === "closed");
  const open = ctx.trades.filter((trade) => trade.status === "open");
  const all = statsFor(closed);
  const sessions = groupStats(closed, (trade) => trade.session);
  const strategies = groupStats(closed, (trade) => trade.strategyName);
  const symbols = groupStats(closed, (trade) => trade.symbol);
  const emotions = groupStats(closed, (trade) => trade.emotion || "unmarked");
  const plan = adherence(closed);
  const q = question.toLowerCase();
  const symbol = findSymbol(question);
  const bestSession = sessions[0];
  const worstSession = [...sessions].sort((a, b) => a.stats.net - b.stats.net)[0];
  const bestStrategy = strategies[0];
  const worstStrategy = [...strategies].sort((a, b) => a.stats.net - b.stats.net)[0];
  const bestSymbol = symbols[0];
  const worstSymbol = [...symbols].sort((a, b) => a.stats.net - b.stats.net)[0];
  const paragraphs: string[] = [];

  const intro = `I read ${closed.length} closed trades and ${open.length} open positions in the ${ctx.company} journal. I do not forecast price and I will not tell you to buy or sell.`;

  if (symbol) {
    const slice = closed.filter((trade) => trade.symbol === symbol.symbol);
    const stats = statsFor(slice);
    paragraphs.push(intro);
    paragraphs.push(lineStats(symbol.symbol, stats, ctx));
    if (stats.trades === 0) {
      paragraphs.push(`There is no closed ${symbol.symbol} history yet. Record the decision, the stop and the reason before treating a feeling as evidence.`);
    } else if (stats.net >= 0) {
      paragraphs.push(
        `${symbol.symbol} is currently contributing ${money(stats.net, ctx)} to the book. That is evidence about this sample, not a promise that the next trade pays. Check whether the wins came from one session or one strategy before you size up.`,
      );
    } else {
      paragraphs.push(
        `${symbol.symbol} is costing the book ${money(stats.net, ctx)}. Before the next entry, separate planned losses from trades tagged mistake, FOMO or revenge. If the damage sits in the second group, the instrument is not the problem.`,
      );
    }
  } else if (q.includes("session") || q.includes("london") || q.includes("new york") || q.includes("asia") || q.includes("overlap")) {
    const named = sessions.find((item) => q.includes(item.key.toLowerCase()));
    paragraphs.push(intro);
    paragraphs.push("Session comparison, best net first:");
    paragraphs.push(sessions.map((item) => lineStats(item.key, item.stats, ctx)).join("\n"));
    if (named) {
      paragraphs.push(
        `${named.key} specifically: ${named.stats.trades} trades, ${pct(named.stats.winRate)} win rate, ${money(named.stats.net, ctx)} net. Compare that with the rest of the book before calling it an edge. A good session with broken risk rules is still a leak.`,
      );
    } else if (bestSession && worstSession) {
      paragraphs.push(
        `The strongest recorded session is ${bestSession.key} at ${money(bestSession.stats.net, ctx)}. The weakest is ${worstSession.key} at ${money(worstSession.stats.net, ctx)}. If you only tightened one habit this week, stop trading the weak session until its average R is no longer negative.`,
      );
    }
  } else if (q.includes("strateg")) {
    paragraphs.push(intro);
    paragraphs.push("Strategy comparison:");
    paragraphs.push(strategies.map((item) => lineStats(item.key, item.stats, ctx)).join("\n"));
    if (bestStrategy && worstStrategy) {
      paragraphs.push(
        `${bestStrategy.key} is carrying the book (${money(bestStrategy.stats.net, ctx)}). ${worstStrategy.key} is the drag (${money(worstStrategy.stats.net, ctx)}). Keep the loser in the journal so the evidence stays visible, and do not average it away by only remembering the winner.`,
      );
    }
  } else if (q.includes("risk") || q.includes("drawdown") || q.includes("loss") || q.includes("losing") || q.includes("mistake")) {
    paragraphs.push(intro);
    paragraphs.push(
      `Closed net is ${money(all.net, ctx)}. Max drawdown on the equity path is ${money(all.maxDrawdown, ctx)} (${pct(all.maxDrawdownPct)} of the equity peak). Average win ${money(all.avgWin, ctx)}, average loss ${money(all.avgLoss, ctx)}.`,
    );
    paragraphs.push(lineStats("Trades that followed the plan", plan.followed, ctx));
    paragraphs.push(lineStats("Trades that broke the plan", plan.broke, ctx));
    const emotional = emotions.filter((item) => ["fomo", "revenge", "hesitant"].includes(item.key));
    if (emotional.length) {
      paragraphs.push(
        `Behaviour tags: ${emotional.map((item) => `${item.key} ${money(item.stats.net, ctx)} over ${item.stats.trades} trades`).join("; ")}.`,
      );
    }
    const oversized = closed.filter((trade) => (trade.riskPercent || 0) > 1.25);
    paragraphs.push(
      oversized.length
        ? `${oversized.length} closed trades risked more than 1.25% of the related account snapshot. Those are the first rows to reread. The daily loss budget on this desk is ${money(ctx.dailyLossLimit, ctx)}.`
        : `No closed trade in this sample is marked above 1.25% account risk. The remaining leak, if any, is process: session, strategy and emotion, not just size. Daily loss budget: ${money(ctx.dailyLossLimit, ctx)}.`,
    );
  } else if (q.includes("emotion") || q.includes("fomo") || q.includes("revenge") || q.includes("behav")) {
    paragraphs.push(intro);
    paragraphs.push(emotions.map((item) => lineStats(item.key, item.stats, ctx)).join("\n"));
    paragraphs.push(
      "The useful question is not whether you felt something. It is whether the feeling changed the stop, the size, or the decision to click. Tag it honestly. The book cannot coach a blank emotion field.",
    );
  } else if (q.includes("open") || q.includes("position") || q.includes("risk now")) {
    const risk = open.reduce((sum, trade) => sum + (trade.riskAmount || 0), 0);
    const marked = open.reduce((sum, trade) => sum + trade.pnl, 0);
    paragraphs.push(intro);
    if (!open.length) {
      paragraphs.push("Nothing is open. That is a position too: flat, with no marked risk.");
    } else {
      paragraphs.push(
        `${open.length} open positions. Marked P&L ${money(marked, ctx)} against the modeled quote. Planned risk if all stops are hit: ${money(risk, ctx)}.`,
      );
      paragraphs.push(
        open
          .map(
            (trade) =>
              `${trade.side.toUpperCase()} ${trade.symbol} from ${trade.entryPrice} · marked ${money(trade.pnl, ctx)} · planned risk ${money(trade.riskAmount || 0, ctx)} · ${trade.session}`,
          )
          .join("\n"),
      );
    }
  } else if (q.includes("cost") || q.includes("fee") || q.includes("spread") || q.includes("swap")) {
    paragraphs.push(intro);
    paragraphs.push(
      `Recorded fees ${money(all.fees, ctx)} and swap ${money(all.swap, ctx)} on ${all.trades} closed trades. Costs are ${all.net !== 0 ? pct(Math.abs(all.fees + all.swap) / (Math.abs(all.grossProfit) || 1)) : "—"} of gross profit. A strategy that looks fine before costs can fail after them, especially on small targets.`,
    );
  } else if (q.includes("month") || q.includes("company") || q.includes("business")) {
    paragraphs.push(intro);
    paragraphs.push(
      `${ctx.company} can use this memo as the trading-performance note for the month: net ${money(all.net, ctx)}, win rate ${pct(all.winRate)}, profit factor ${factor(all.profitFactor)}, drawdown ${money(all.maxDrawdown, ctx)}. Keep strategy and account records separate, then hand the figures to the accountant. This is not a financial statement, a tax record, or a bookkeeping export.`,
    );
    if (bestSymbol && bestSession) {
      paragraphs.push(
        `Most of the recorded contribution is in ${bestSymbol.key} and the ${bestSession.key} session. Ask whether that concentration is a choice or an accident.`,
      );
    }
  } else {
    paragraphs.push(intro);
    paragraphs.push(
      `The book is ${all.net >= 0 ? "positive" : "negative"} at ${money(all.net, ctx)} across ${all.trades} closed trades. Win rate ${pct(all.winRate)}. Profit factor ${factor(all.profitFactor)}. Expectancy ${money(all.expectancy, ctx)} per trade. Average R ${all.avgR == null ? "not recorded on enough trades" : all.avgR.toFixed(2)}. Frequency about ${all.frequencyPerWeek.toFixed(1)} closed trades a week. Max drawdown ${money(all.maxDrawdown, ctx)}.`,
    );
    if (bestSymbol && worstSymbol && bestStrategy && worstStrategy && bestSession && worstSession) {
      paragraphs.push(
        `Highest contribution: ${bestSymbol.key} (${money(bestSymbol.stats.net, ctx)}). Weakest instrument: ${worstSymbol.key} (${money(worstSymbol.stats.net, ctx)}). Best strategy: ${bestStrategy.key}. Weakest strategy: ${worstStrategy.key}. Best session: ${bestSession.key}. Weakest session: ${worstSession.key}.`,
      );
    }
    paragraphs.push(lineStats("Followed the plan", plan.followed, ctx));
    paragraphs.push(lineStats("Broke the plan", plan.broke, ctx));
    paragraphs.push(
      "Ask a narrower question if you want a cleaner cut: which pair, which session, which strategy, whether losses sit with poor risk, or what is open right now.",
    );
  }

  paragraphs.push(
    "TshedzaFx AI is an analysis assistant for the journal you have recorded. It is not a signal service. Nothing here is financial advice, and nothing here guarantees a future result.",
  );
  return paragraphs.join("\n\n");
}

export function briefing(ctx: AiContext) {
  const closed = ctx.trades.filter((trade) => trade.status === "closed");
  const stats = statsFor(closed);
  const sessions = groupStats(closed, (trade) => trade.session);
  const strategies = groupStats(closed, (trade) => trade.strategyName);
  const symbols = groupStats(closed, (trade) => trade.symbol);
  const plan = adherence(closed);
  const bestSession = sessions[0];
  const weakStrategy = [...strategies].sort((a, b) => a.stats.net - b.stats.net)[0];
  const bestSymbol = symbols[0];
  return [
    `The recorded book is ${stats.net >= 0 ? "up" : "down"} ${money(stats.net, ctx)} across ${stats.trades} closed trades.`,
    `Win rate ${pct(stats.winRate)}, profit factor ${factor(stats.profitFactor)}, expectancy ${money(stats.expectancy, ctx)} a trade.`,
    bestSession ? `${bestSession.key} is the strongest session.` : "",
    bestSymbol ? `${bestSymbol.key} contributes the most.` : "",
    weakStrategy ? `${weakStrategy.key} is the strategy to interrogate before it is repeated.` : "",
    `Trades that broke the plan net ${money(plan.broke.net, ctx)}.`,
  ]
    .filter(Boolean)
    .join(" ");
}

export const SUGGESTED_QUESTIONS = [
  "Which currency pair is producing the highest profits?",
  "Which trading session gives the best results?",
  "What news is scheduled today and what does it mean?",
  "Show high impact news this week.",
  "Are my losses associated with poor risk management?",
  "Which strategy performs best?",
  "Where am I repeating mistakes?",
  "How should the company read this month?",
  "What is my open risk right now?",
  "How much are fees and swap costing the book?",
];
