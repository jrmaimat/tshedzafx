import { ema, rsi } from "@/lib/indicators";
import { generateCandles, getInstrument, type Candle } from "@/lib/market";

export type EntryCondition = "breakout" | "pullback" | "mean-reversion" | "momentum";

export type BacktestTrade = {
  side: "buy" | "sell";
  entry: number;
  exit: number;
  pips: number;
  result: "win" | "loss";
  time: number;
};

export type BacktestResult = {
  wins: number;
  losses: number;
  winRate: number;
  profitFactor: number;
  netPips: number;
  maxDrawdown: number;
  expectancy: number;
  tradesCount: number;
  consistency: number;
  equity: number[];
  sampleTrades: BacktestTrade[];
  notes: string;
};

function pipsOf(symbol: string, side: "buy" | "sell", entry: number, exit: number) {
  const spec = getInstrument(symbol);
  const dir = side === "buy" ? 1 : -1;
  return ((exit - entry) * dir) / spec.pip;
}

export function runBacktest(args: {
  symbol: string;
  timeframe: string;
  entryCondition: EntryCondition;
  stopPips: number;
  takeProfitPips: number;
  lookback: number;
  candles?: Candle[];
}): BacktestResult {
  const spec = getInstrument(args.symbol);
  const candles = args.candles ?? generateCandles(args.symbol, args.timeframe, 900);
  const closes = candles.map((candle) => candle.close);
  const emaLine = ema(closes, 50);
  const rsiLine = rsi(closes, 14);
  const lookback = Math.max(5, Math.min(40, Math.round(args.lookback || 20)));
  const stopDist = Math.max(args.stopPips, 1) * spec.pip;
  const tpDist = Math.max(args.takeProfitPips, 1) * spec.pip;
  const trades: BacktestTrade[] = [];
  let position: { side: "buy" | "sell"; entry: number; stop: number; tp: number; time: number } | null = null;

  const signalAt = (index: number): "buy" | "sell" | null => {
    const candle = candles[index];
    if (!candle) return null;
    if (args.entryCondition === "breakout") {
      const window = candles.slice(index - lookback, index);
      if (window.length < lookback) return null;
      const high = Math.max(...window.map((item) => item.high));
      const low = Math.min(...window.map((item) => item.low));
      if (candle.close > high) return "buy";
      if (candle.close < low) return "sell";
      return null;
    }
    if (args.entryCondition === "pullback") {
      const line = emaLine[index];
      const earlier = emaLine[index - 5];
      if (line == null || earlier == null) return null;
      const up = candle.close > line && closes[index - 5] > earlier;
      const down = candle.close < line && closes[index - 5] < earlier;
      if (up && candle.low <= line && candle.close > line) return "buy";
      if (down && candle.high >= line && candle.close < line) return "sell";
      return null;
    }
    if (args.entryCondition === "mean-reversion") {
      const value = rsiLine[index];
      const prev = rsiLine[index - 1];
      if (value == null || prev == null) return null;
      if (value < 32 && value > prev) return "buy";
      if (value > 68 && value < prev) return "sell";
      return null;
    }
    const c1 = closes[index - 1];
    const c2 = closes[index - 2];
    const c3 = closes[index - 3];
    if (c1 == null || c2 == null || c3 == null) return null;
    const range = candle.high - candle.low || spec.pip;
    const body = Math.abs(candle.close - candle.open) / range;
    if (candle.close > c1 && c1 > c2 && c2 > c3 && body > 0.5) return "buy";
    if (candle.close < c1 && c1 < c2 && c2 < c3 && body > 0.5) return "sell";
    return null;
  };

  for (let i = Math.max(lookback + 2, 55); i < candles.length; i += 1) {
    const candle = candles[i];
    if (!candle) continue;
    if (position) {
      const hitStop = position.side === "buy" ? candle.low <= position.stop : candle.high >= position.stop;
      const hitTp = position.side === "buy" ? candle.high >= position.tp : candle.low <= position.tp;
      if (hitStop || hitTp) {
        const exit = hitStop ? position.stop : position.tp;
        const pips = pipsOf(args.symbol, position.side, position.entry, exit);
        trades.push({
          side: position.side,
          entry: position.entry,
          exit,
          pips,
          result: pips >= 0 ? "win" : "loss",
          time: candle.time,
        });
        position = null;
        continue;
      }
    }
    if (position) continue;
    const side = signalAt(i);
    if (!side) continue;
    position = {
      side,
      entry: candle.close,
      stop: side === "buy" ? candle.close - stopDist : candle.close + stopDist,
      tp: side === "buy" ? candle.close + tpDist : candle.close - tpDist,
      time: candle.time,
    };
  }

  if (position) {
    const last = candles[candles.length - 1];
    if (last) {
      const pips = pipsOf(args.symbol, position.side, position.entry, last.close);
      trades.push({
        side: position.side,
        entry: position.entry,
        exit: last.close,
        pips,
        result: pips >= 0 ? "win" : "loss",
        time: last.time,
      });
    }
  }

  const wins = trades.filter((trade) => trade.result === "win");
  const losses = trades.filter((trade) => trade.result === "loss");
  const grossWin = wins.reduce((sum, trade) => sum + trade.pips, 0);
  const grossLoss = losses.reduce((sum, trade) => sum + trade.pips, 0);
  const netPips = trades.reduce((sum, trade) => sum + trade.pips, 0);
  const profitFactor = grossLoss < 0 ? grossWin / Math.abs(grossLoss) : grossWin > 0 ? 9.99 : 0;
  const equity: number[] = [];
  let running = 0;
  let peak = 0;
  let maxDrawdown = 0;
  for (const trade of trades) {
    running += trade.pips;
    equity.push(Number(running.toFixed(1)));
    peak = Math.max(peak, running);
    maxDrawdown = Math.max(maxDrawdown, peak - running);
  }
  let blocks = 0;
  let positive = 0;
  for (let i = 0; i < trades.length; i += 8) {
    const slice = trades.slice(i, i + 8);
    if (slice.length < 4) continue;
    blocks += 1;
    if (slice.reduce((sum, trade) => sum + trade.pips, 0) > 0) positive += 1;
  }

  const notes = trades.length
    ? `Ran ${trades.length} simulated fills on the modeled ${args.timeframe} sample for ${args.symbol}. Stop ${args.stopPips} pips, target ${args.takeProfitPips} pips, ${args.entryCondition} entry. If stop and target printed in the same candle, the stop was taken. This is a training engine on a repeatable sample, not a vendor tick archive. Historical results do not guarantee future profitability.`
    : "The rules did not trigger on this sample. Widen the window, shorten the lookback, or change the entry condition. Historical results do not guarantee future profitability.";

  return {
    wins: wins.length,
    losses: losses.length,
    winRate: wins.length + losses.length ? wins.length / (wins.length + losses.length) : 0,
    profitFactor,
    netPips,
    maxDrawdown,
    expectancy: trades.length ? netPips / trades.length : 0,
    tradesCount: trades.length,
    consistency: blocks ? positive / blocks : 0,
    equity,
    sampleTrades: trades.slice(-8),
    notes,
  };
}
