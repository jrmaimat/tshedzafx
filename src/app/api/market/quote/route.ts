import { getCurrentUser } from "@/lib/auth";
import { findInstrument } from "@/lib/market";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const VENUES: Record<string, string> = {
  forex: "forex",
  metals: "commodities",
  crypto: "crypto",
};

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return Response.json({ error: "Authentication required." }, { status: 401 });
    if (!process.env.SIFTING_API_KEY) {
      return Response.json({ error: "Market data is not configured." }, { status: 503 });
    }

    const url = new URL(request.url);
    const symbol = url.searchParams.get("symbol") || "";
    const instrument = findInstrument(symbol);
    if (!instrument) return Response.json({ error: "Unsupported symbol." }, { status: 400 });

    const venue = VENUES[instrument.market];
    if (!venue) return Response.json({ error: "Live quotes are not available for this market." }, { status: 422 });

    const ticker = instrument.symbol.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    const response = await fetch(
      `https://api.sifting.io/v1/last/quote/${venue}/${ticker}`,
      {
        headers: { "X-API-Key": process.env.SIFTING_API_KEY, "Accept-Encoding": "gzip" },
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      },
    );

    if (!response.ok) {
      return Response.json({ error: response.status === 404 ? "This symbol is not available from the market-data provider." : "The market-data provider could not return a quote." }, { status: 502 });
    }

    const data = await response.json() as { s?: string; b?: string; a?: string; t?: number };
    const bid = Number(data.b);
    const ask = Number(data.a);
    if (!Number.isFinite(bid) || !Number.isFinite(ask) || bid <= 0 || ask <= 0 || ask < bid) {
      return Response.json({ error: "The provider returned an invalid quote." }, { status: 502 });
    }

    return Response.json({
      symbol: data.s || ticker,
      bid,
      ask,
      mid: (bid + ask) / 2,
      timestamp: data.t ?? Date.now(),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Unable to retrieve a live quote right now." }, { status: 502 });
  }
}
