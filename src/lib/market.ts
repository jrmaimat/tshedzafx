export type Market = "forex" | "metals" | "indices" | "crypto" | "stocks";
export type QuoteCcy = "USD" | "JPY" | "ZAR";

export type Instrument = {
  symbol: string;
  name: string;
  market: Market;
  pip: number;
  contract: number;
  digits: number;
  quote: QuoteCcy;
  anchor: number;
  vol: number;
};

export type Candle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export const INSTRUMENTS: Instrument[] = [
  { symbol: "EUR/USD", name: "Euro / US dollar", market: "forex", pip: 0.0001, contract: 100000, digits: 5, quote: "USD", anchor: 1.0874, vol: 0.0048 },
  { symbol: "GBP/USD", name: "Sterling / US dollar", market: "forex", pip: 0.0001, contract: 100000, digits: 5, quote: "USD", anchor: 1.2699, vol: 0.0056 },
  { symbol: "USD/JPY", name: "US dollar / Yen", market: "forex", pip: 0.01, contract: 100000, digits: 3, quote: "JPY", anchor: 149.82, vol: 0.0044 },
  { symbol: "USD/ZAR", name: "US dollar / Rand", market: "forex", pip: 0.0001, contract: 100000, digits: 4, quote: "ZAR", anchor: 18.42, vol: 0.0072 },
  { symbol: "XAU/USD", name: "Gold / US dollar", market: "metals", pip: 0.1, contract: 100, digits: 2, quote: "USD", anchor: 2331.6, vol: 0.0084 },
  { symbol: "NAS100", name: "Nasdaq 100", market: "indices", pip: 1, contract: 1, digits: 1, quote: "USD", anchor: 19840, vol: 0.011 },
  { symbol: "US30", name: "Dow Jones", market: "indices", pip: 1, contract: 1, digits: 1, quote: "USD", anchor: 41220, vol: 0.008 },
  { symbol: "BTC/USD", name: "Bitcoin", market: "crypto", pip: 1, contract: 1, digits: 1, quote: "USD", anchor: 67450, vol: 0.028 },
  { symbol: "ETH/USD", name: "Ether", market: "crypto", pip: 0.1, contract: 1, digits: 2, quote: "USD", anchor: 3480, vol: 0.032 },
  { symbol: "AAPL", name: "Apple", market: "stocks", pip: 0.01, contract: 1, digits: 2, quote: "USD", anchor: 228.4, vol: 0.014 },
  { symbol: "XAUUSD", name: "Gold / US dollar", market: "metals", pip: 0.1, contract: 100, digits: 2, quote: "USD", anchor: 2331.6, vol: 0.0084 },
  { symbol: "GBP/JPY", name: "Sterling / Yen", market: "forex", pip: 0.01, contract: 100000, digits: 3, quote: "JPY", anchor: 189.5, vol: 0.0055 },
  { symbol: "GBP/CAD", name: "Sterling / Canadian dollar", market: "forex", pip: 0.0001, contract: 100000, digits: 5, quote: "USD", anchor: 1.72, vol: 0.005 },
  { symbol: "CHF/JPY", name: "Swiss franc / Yen", market: "forex", pip: 0.01, contract: 100000, digits: 3, quote: "JPY", anchor: 168.5, vol: 0.0048 },
];
];

export const TAPE_SYMBOLS = ["EUR/USD", "GBP/USD", "USD/JPY", "XAU/USD", "USD/ZAR", "NAS100", "US30", "BTC/USD", "ETH/USD"];

export const TIMEFRAMES = ["5m", "30m"] as const;

export const TF_MINUTES: Record<string, number> = {
  "5m": 5,
  "30m": 30,
};

export const EXTRA_PRICES: Record<string, number> = {
  SOL: 168.4,
  XRP: 0.61,
  USDT: 1,
  BTC: 67450,
  ETH: 3480,
};

export function findInstrument(symbol: string) {
  return INSTRUMENTS.find((item) => item.symbol.toUpperCase() === symbol.toUpperCase());
}

export function getInstrument(symbol: string) {
  const found = findInstrument(symbol);
  if (!found) throw new Error(`Unknown instrument ${symbol}`);
  return found;
}

export function formatPrice(symbol: string, price: number) {
  const spec = findInstrument(symbol);
  const digits = spec?.digits ?? 2;
  return price.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function pnlUsd(
  symbol: string,
  side: "buy" | "sell",
  entry: number,
  exit: number,
  size: number,
) {
  const spec = getInstrument(symbol);
  const dir = side === "buy" ? 1 : -1;
  const diff = (exit - entry) * dir;
  if (spec.quote === "JPY" || spec.quote === "ZAR") {
    const quotePnl = diff * spec.contract * size;
    const convertAt = exit > 0 ? exit : spec.anchor;
    return quotePnl / convertAt;
  }
  return diff * spec.contract * size;
}

export function pipsMoved(symbol: string, side: "buy" | "sell", entry: number, exit: number) {
  const spec = getInstrument(symbol);
  const dir = side === "buy" ? 1 : -1;
  return ((exit - entry) * dir) / spec.pip;
}

function hashString(value: string) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateCandles(symbol: string, timeframe: string, count: number): Candle[] {
  const spec = getInstrument(symbol);
  const minutes = TF_MINUTES[timeframe] ?? 60;
  const safeCount = Math.max(20, Math.min(1600, Math.round(count)));
  const rand = mulberry32(hashString(`${symbol}|${timeframe}|tshedza-sample`));
  const vol = spec.vol * Math.sqrt(minutes / 1440) * 1.75;
  let price = spec.anchor * (0.9 + rand() * 0.07);
  const now = Date.now();
  const candles: Candle[] = [];

  for (let i = 0; i < safeCount; i += 1) {
    const cycle = Math.sin(i / 17 + spec.anchor) * vol * price * 0.28;
    const drift = (spec.anchor - price) * 0.018 + cycle * 0.05;
    const shock = (rand() - 0.485) * vol * price;
    const open = price;
    let close = Math.max(spec.pip * 8, open + drift + shock);
    const wick = Math.abs(shock) * (0.35 + rand());
    const high = Math.max(open, close) + wick * rand();
    const low = Math.max(spec.pip, Math.min(open, close) - wick * (0.4 + rand()));
    candles.push({
      time: now - (safeCount - 1 - i) * minutes * 60_000,
      open,
      high,
      low,
      close,
      volume: Math.round((500 + rand() * 4800) * Math.sqrt(minutes / 15)),
    });
    price = close;
  }

  return candles;
}

export function quote(symbol: string) {
  const spec = findInstrument(symbol);
  if (!spec) return EXTRA_PRICES[symbol] ?? 0;
  const candles = generateCandles(symbol, "1H", 12);
  return candles[candles.length - 1]?.close ?? spec.anchor;
}

export function tape() {
  return TAPE_SYMBOLS.map((symbol) => {
    const candles = generateCandles(symbol, "1H", 28);
    const last = candles[candles.length - 1]?.close ?? 0;
    const prev = candles[0]?.open ?? last;
    const change = prev ? (last - prev) / prev : 0;
    return { symbol, price: last, change };
  });
}

export function coinPrice(symbol: string) {
  if (symbol === "BTC") return quote("BTC/USD");
  if (symbol === "ETH") return quote("ETH/USD");
  return EXTRA_PRICES[symbol] ?? 0;
}

export type SizeResult = {
  riskUsd: number;
  riskBase: number;
  pips: number;
  lots: number;
  lossPerLot: number;
  pipValuePerLot: number;
  rewardUsd: number | null;
  rr: number | null;
  stopDistance: number;
};

export function positionSize(args: {
  symbol: string;
  balance: number;
  balanceCurrency: "ZAR" | "USD";
  usdZar: number;
  riskPercent: number;
  entry: number;
  stop: number;
  target?: number | null;
  side: "buy" | "sell";
}): SizeResult {
  const spec = getInstrument(args.symbol);
  const balanceUsd = args.balanceCurrency === "ZAR" ? args.balance / args.usdZar : args.balance;
  const riskUsd = balanceUsd * (args.riskPercent / 100);
  const stopDistance = Math.abs(args.entry - args.stop);
  const pips = spec.pip > 0 ? stopDistance / spec.pip : 0;
  const lossPerLot = stopDistance > 0 ? Math.abs(pnlUsd(args.symbol, args.side, args.entry, args.stop, 1)) : 0;
  const lots = lossPerLot > 0 ? riskUsd / lossPerLot : 0;
  const pipValuePerLot = pips > 0 ? lossPerLot / pips : 0;
  const rewardUsd =
    args.target && args.target > 0 ? pnlUsd(args.symbol, args.side, args.entry, args.target, lots) : null;
  const rr = stopDistance > 0 && args.target ? Math.abs(args.target - args.entry) / stopDistance : null;
  return {
    riskUsd,
    riskBase: args.balanceCurrency === "ZAR" ? riskUsd * args.usdZar : riskUsd,
    pips,
    lots,
    lossPerLot,
    pipValuePerLot,
    rewardUsd,
    rr,
    stopDistance,
  };
}
