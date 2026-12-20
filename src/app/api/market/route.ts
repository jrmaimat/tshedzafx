import { findInstrument, generateCandles, quote } from "@/lib/market";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    // Require a valid authenticated session.
    const user = await getCurrentUser();

    if (!user) {
      return Response.json(
        {
          error: "Authentication required.",
        },
        { status: 401 }
      );
    }

    // Read market request parameters.
    const url = new URL(request.url);

    const symbol =
      url.searchParams.get("symbol") || "EUR/USD";

    const timeframe =
      url.searchParams.get("timeframe") || "1H";

    const requestedCount = Number(
      url.searchParams.get("count") || 160
    );

    // Validate candle count.
    const count = Number.isFinite(requestedCount)
      ? Math.min(400, Math.max(40, Math.floor(requestedCount)))
      : 160;

    // Validate the requested instrument.
    if (!findInstrument(symbol)) {
      return Response.json(
        {
          error: "Unknown symbol",
        },
        { status: 400 }
      );
    }

    // Existing simulated market data.
    // Do not use for live trading or confirmed scanner signals.
    const candles = generateCandles(
      symbol,
      timeframe,
      count
    );

    const last = candles[candles.length - 1];

    const prev =
      candles[Math.max(0, candles.length - 8)];

    return Response.json({
      symbol,
      timeframe,
      candles,
      quote: last?.close ?? quote(symbol),
      change:
        last && prev && prev.open
          ? (last.close - prev.open) / prev.open
          : 0,
    });
  } catch {
    // Do not expose internal application errors.
    return Response.json(
      {
        error: "Unable to retrieve market data.",
      },
      { status: 500 }
    );
  }
}
