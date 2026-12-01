
import { generateCandles, getInstrument, type Candle } from "@/lib/market";

// Keep the old values so historical backtests remain compatible.
// New backtests will use "lsd".
export type EntryCondition =
  | "lsd"
  | "breakout"
  | "pullback"
  | "mean-reversion"
  | "momentum";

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
  averageStopPips: number;
  averageTakeProfitPips: number;
  notes: string;
};

type Side = "buy" | "sell";

type Swing = {
  index: number;
  price: number;
};

type Setup = {
  side: Side;
  zoneHigh: number;
  zoneLow: number;
  bosIndex: number;
  liquidityPivots: Swing[];
  liquidityLevel: number | null;
  liquidityFormedIndex: number | null;
  sweptIndex: number | null;
  rejectionIndex: number | null;
  deepestWick: number;
  active: boolean;
};

type Position = {
  side: Side;
  entry: number;
  stop: number;
  target: number;
  time: number;
  stopPips: number;
  targetPips: number;
};

function pipsOf(
  symbol: string,
  side: Side,
  entry: number,
  exit: number,
) {
  const spec = getInstrument(symbol);
  const direction = side === "buy" ? 1 : -1;
  return ((exit - entry) * direction) / spec.pip;
}

function isSwingHigh(candles: Candle[], index: number) {
  const candle = candles[index];
  if (!candle) return false;

  for (let offset = 1; offset <= 2; offset += 1) {
    const before = candles[index - offset];
    const after = candles[index + offset];

    if (!before || !after) return false;

    if (candle.high <= before.high || candle.high <= after.high) {
      return false;
    }
  }

  return true;
}

function isSwingLow(candles: Candle[], index: number) {
  const candle = candles[index];
  if (!candle) return false;

  for (let offset = 1; offset <= 2; offset += 1) {
    const before = candles[index - offset];
    const after = candles[index + offset];

    if (!before || !after) return false;

    if (candle.low >= before.low || candle.low >= after.low) {
      return false;
    }
  }

  return true;
}

function findPreviousSwing(
  swings: Swing[],
  index: number,
): Swing | null {
  for (let i = swings.length - 1; i >= 0; i -= 1) {
    const swing = swings[i];
    if (swing && swing.index <= index - 3) return swing;
  }

  return null;
}

function findZone(
  candles: Candle[],
  bosIndex: number,
  side: Side,
): { high: number; low: number } | null {
  // Find the last opposing candle immediately before the BOS move.
  for (let i = bosIndex - 1; i >= Math.max(0, bosIndex - 30); i -= 1) {
    const candle = candles[i];
    if (!candle) continue;

    const isOpposing =
      side === "buy"
        ? candle.close < candle.open
        : candle.close > candle.open;

    if (isOpposing) {
      return {
        high: candle.high,
        low: candle.low,
      };
    }
  }

  return null;
}

function bodyClosesInsideZone(candle: Candle, setup: Setup) {
  return (
    candle.close >= setup.zoneLow &&
    candle.close <= setup.zoneHigh
  );
}

function candleTouchesZone(candle: Candle, setup: Setup) {
  return (
    candle.low <= setup.zoneHigh &&
    candle.high >= setup.zoneLow
  );
}

function createSetup(
  candles: Candle[],
  index: number,
  side: Side,
): Setup | null {
  const zone = findZone(candles, index, side);
  if (!zone) return null;

  return {
    side,
    zoneHigh: zone.high,
    zoneLow: zone.low,
    bosIndex: index,
    liquidityPivots: [],
    liquidityLevel: null,
    liquidityFormedIndex: null,
    sweptIndex: null,
    rejectionIndex: null,
    deepestWick: side === "buy" ? zone.high : zone.low,
    active: true,
  };
}

function findLiquidityLevel(
  pivots: Swing[],
  tolerance: number,
): number | null {
  if (pivots.length < 2) return null;

  for (let i = 0; i < pivots.length; i += 1) {
    for (let j = i + 1; j < pivots.length; j += 1) {
      const first = pivots[i];
      const second = pivots[j];

      if (!first || !second) continue;

      if (Math.abs(first.price - second.price) <= tolerance) {
        return (first.price + second.price) / 2;
      }
    }
  }

  return null;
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
  const candles =
    args.candles ??
    generateCandles(args.symbol, args.timeframe, 900);

  const isFiveMinute = args.timeframe === "5m";
  const isThirtyMinute = args.timeframe === "30m";

  const emptyResult = (notes: string): BacktestResult => ({
    wins: 0,
    losses: 0,
    winRate: 0,
    profitFactor: 0,
    netPips: 0,
    maxDrawdown: 0,
    expectancy: 0,
    tradesCount: 0,
    consistency: 0,
    equity: [],
    sampleTrades: [],
    averageStopPips: 0,
    averageTakeProfitPips: 0,
    notes,
  });

  if (!isFiveMinute && !isThirtyMinute) {
    return emptyResult("The LSD Model supports only 5m and 30m timeframes.");
  }

  if (candles.length < 20) {
    return emptyResult("Not enough candles to test the LSD Model.");
  }

  const riskReward = isFiveMinute ? 4 : 6;
  const stopBuffer = isThirtyMinute ? spec.pip : 0;
  const liquidityTolerance = 2 * spec.pip;

  const swingHighs: Swing[] = [];
  const swingLows: Swing[] = [];
  const setups: Setup[] = [];
  const trades: BacktestTrade[] = [];
  const stopDistances: number[] = [];
  const targetDistances: number[] = [];

  let position: Position | null = null;

  for (let i = 2; i < candles.length - 2; i += 1) {
    const candle = candles[i];
    if (!candle) continue;

    // A five-candle swing is confirmed after two candles on its right.
    const confirmedIndex = i - 2;

    if (confirmedIndex >= 2) {
      if (isSwingHigh(candles, confirmedIndex)) {
        const pivot = candles[confirmedIndex];
        if (pivot) {
          swingHighs.push({
            index: confirmedIndex,
            price: pivot.high,
          });
        }
      }

      if (isSwingLow(candles, confirmedIndex)) {
        const pivot = candles[confirmedIndex];
        if (pivot) {
          swingLows.push({
            index: confirmedIndex,
            price: pivot.low,
          });
        }
      }
    }

    // Manage an open trade first.
    if (position) {
      const hitStop =
        position.side === "buy"
          ? candle.low <= position.stop
          : candle.high >= position.stop;

      const hitTarget =
        position.side === "buy"
          ? candle.high >= position.target
          : candle.low <= position.target;

      if (hitStop || hitTarget) {
        // Conservative assumption: if both are hit in one candle,
        // the stop-loss is considered to have been hit first.
        const exit = hitStop ? position.stop : position.target;
        const pips = pipsOf(
          args.symbol,
          position.side,
          position.entry,
          exit,
        );

        trades.push({
          side: position.side,
          entry: position.entry,
          exit,
          pips,
          result: pips >= 0 ? "win" : "loss",
          time: candle.time,
        });

        position = null;
      }
    }

    // Detect a bullish or bearish break of structure.
    const previousHigh = findPreviousSwing(swingHighs, i);
    const previousLow = findPreviousSwing(swingLows, i);

    const bullishBos =
      previousHigh !== null && candle.close > previousHigh.price;

    const bearishBos =
      previousLow !== null && candle.close < previousLow.price;

    if (bullishBos) {
      const setup = createSetup(candles, i, "buy");
      if (setup) setups.push(setup);
    }

    if (bearishBos) {
      const setup = createSetup(candles, i, "sell");
      if (setup) setups.push(setup);
    }

    // Process every active LSD setup.
    for (const setup of setups) {
      if (!setup.active || i <= setup.bosIndex) continue;

      // A candle body closing inside the zone invalidates the setup.
      if (bodyClosesInsideZone(candle, setup)) {
        setup.active = false;
        continue;
      }

      // Stage 1: liquidity must form after BOS.
      if (setup.liquidityLevel === null) {
        if (confirmedIndex > setup.bosIndex) {
          const pivot = candles[confirmedIndex];

          if (pivot) {
            const isRelevantPivot =
              setup.side === "buy"
                ? isSwingLow(candles, confirmedIndex)
                : isSwingHigh(candles, confirmedIndex);

            const pivotTouchesZone =
              pivot.low <= setup.zoneHigh &&
              pivot.high >= setup.zoneLow;

            if (isRelevantPivot && !pivotTouchesZone) {
              setup.liquidityPivots.push({
                index: confirmedIndex,
                price:
                  setup.side === "buy" ? pivot.low : pivot.high,
              });

              const level = findLiquidityLevel(
                setup.liquidityPivots,
                liquidityTolerance,
              );

              if (level !== null) {
                setup.liquidityLevel = level;
                setup.liquidityFormedIndex = i;
              }
            }
          }
        }

        continue;
      }

      // Stage 2: price must wick-sweep the liquidity level.
      if (setup.sweptIndex === null) {
        if (i <= (setup.liquidityFormedIndex ?? i)) continue;

        const swept =
          setup.side === "buy"
            ? candle.low < setup.liquidityLevel
            : candle.high > setup.liquidityLevel;

        if (swept) setup.sweptIndex = i;
        continue;
      }

      // Stage 3: price must return to the original zone after the sweep.
      if (i <= setup.sweptIndex) continue;

      const touchesZone = candleTouchesZone(candle, setup);
      if (!touchesZone) continue;

      // Track the deepest wick that entered the zone.
      if (setup.side === "buy") {
        setup.deepestWick = Math.min(setup.deepestWick, candle.low);
      } else {
        setup.deepestWick = Math.max(setup.deepestWick, candle.high);
      }

      // Use the first valid rejection candle.
      if (setup.rejectionIndex === null) {
        const validRejection =
          setup.side === "buy"
            ? candle.close > setup.zoneHigh &&
              candle.close > candle.open
            : candle.close < setup.zoneLow &&
              candle.close < candle.open;

        if (validRejection) {
          setup.rejectionIndex = i;
        }

        continue;
      }
    }

    // Entry is checked on the second candle after the first rejection.
    if (!position) {
      const readySetup = setups.find(
        (setup) =>
          setup.active &&
          setup.rejectionIndex !== null &&
          i === setup.rejectionIndex + 2,
      );

      if (readySetup) {
        const rejection = candles[readySetup.rejectionIndex!];

        if (rejection) {
          const breakout =
            readySetup.side === "buy"
              ? candle.high >= rejection.high
              : candle.low <= rejection.low;

          if (breakout) {
            const entry =
              readySetup.side === "buy"
                ? Math.max(candle.open, rejection.high)
                : Math.min(candle.open, rejection.low);

            const stop =
              readySetup.side === "buy"
                ? readySetup.deepestWick - stopBuffer
                : readySetup.deepestWick + stopBuffer;

            const risk = Math.abs(entry - stop);

            const validRisk =
              readySetup.side === "buy"
                ? stop < entry
                : stop > entry;

            if (validRisk && risk > 0) {
              const target =
                readySetup.side === "buy"
                  ? entry + risk * riskReward
                  : entry - risk * riskReward;

              const stopPips = risk / spec.pip;
              const targetPips = (risk * riskReward) / spec.pip;

              position = {
                side: readySetup.side,
                entry,
                stop,
                target,
                time: candle.time,
                stopPips,
                targetPips,
              };

              stopDistances.push(stopPips);
              targetDistances.push(targetPips);

              // A zone can only produce one trade.
              readySetup.active = false;
            }
          } else {
            // The first valid rejection is not replaced by a later one.
            readySetup.active = false;
          }
        }
      }
    }
  }

  // Close any remaining open trade at the last available candle.
  if (position) {
    const last = candles[candles.length - 1];

    if (last) {
      const pips = pipsOf(
        args.symbol,
        position.side,
        position.entry,
        last.close,
      );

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

  const profitFactor =
    grossLoss < 0
      ? grossWin / Math.abs(grossLoss)
      : grossWin > 0
        ? 9.99
        : 0;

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

    if (slice.reduce((sum, trade) => sum + trade.pips, 0) > 0) {
      positive += 1;
    }
  }

  const average = (values: number[]) =>
    values.length
      ? values.reduce((sum, value) => sum + value, 0) / values.length
      : 0;

  const notes = trades.length
    ? `Ran ${trades.length} simulated LSD trades on ${args.symbol} ${args.timeframe}. The engine uses BOS, post-BOS liquidity formation, wick sweeps, supply/demand retests, rejection and second-candle breakout entries. Risk-to-reward: 1:${riskReward}. ${isThirtyMinute ? "30m stops include a one-pip buffer." : "5m stops use the deepest zone-entry wick."} If stop and target were both reached in one candle, the stop was assumed first. This uses modeled candles, not historical broker tick data. Historical results do not guarantee future profitability.`
    : `No complete LSD setups triggered on this modeled ${args.timeframe} sample for ${args.symbol}. This does not prove the strategy is ineffective. The engine currently uses standard full-candle zones; the special accuracy-zone adjustment and a maximum liquidity-distance filter have not been implemented. This is modeled data, not historical broker tick data.`;

  return {
    wins: wins.length,
    losses: losses.length,
    winRate:
      trades.length > 0 ? wins.length / trades.length : 0,
    profitFactor,
    netPips,
    maxDrawdown,
    expectancy: trades.length ? netPips / trades.length : 0,
    tradesCount: trades.length,
    consistency: blocks ? positive / blocks : 0,
    equity,
    sampleTrades: trades.slice(-8),
    averageStopPips: average(stopDistances),
    averageTakeProfitPips: average(targetDistances),
    notes,
  };
}
