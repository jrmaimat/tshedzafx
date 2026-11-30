import { findInstrument, generateCandles, quote } from "@/lib/market";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const symbol = url.searchParams.get("symbol") || "EUR/USD";
  const timeframe = url.searchParams.get("timeframe") || "1H";
  const count = Math.min(400, Math.max(40, Number(url.searchParams.get("count") || 160)));
  if (!findInstrument(symbol)) {
    return Response.json({ error: "Unknown symbol" }, { status: 400 });
  }
  const candles = generateCandles(symbol, timeframe, count);
  const last = candles[candles.length - 1];
  const prev = candles[Math.max(0, candles.length - 8)];
  return Response.json({
    symbol,
    timeframe,
    candles,
    quote: last?.close ?? quote(symbol),
    change: last && prev && prev.open ? (last.close - prev.open) / prev.open : 0,
  });
}
