import { ChartWorkspace } from "@/components/chart-workspace";
import { PageIntro } from "@/components/ui";
import { getLayouts, getTrader, getTrades, getWatchlist } from "@/lib/data";
import { findInstrument, generateCandles } from "@/lib/market";

export const dynamic = "force-dynamic";
export const metadata = { title: "Charts" };

export default async function ChartsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const requested = (Array.isArray(sp.symbol) ? sp.symbol[0] : sp.symbol) || "EUR/USD";
  const trader = await getTrader();
  const [layouts, watch, trades] = await Promise.all([getLayouts(), getWatchlist(), getTrades()]);
  const safeSymbol = findInstrument(requested)?.symbol ?? "EUR/USD";
  const candles = generateCandles(safeSymbol, "1H", 160);

  return (
    <div>
      <PageIntro
        kicker="Charting workspace"
        title="One place to study the market."
        lede="Timeframes, indicators, levels and layouts. Quotes in this workspace are a modeled sample so the desk works without a market-data subscription. Your journal is the record that matters."
      />
      <ChartWorkspace
        plan={trader.plan}
        layouts={layouts}
        watch={watch}
        opens={trades.filter((trade) => trade.status === "open")}
        initial={{ symbol: safeSymbol, timeframe: "1H", candles }}
      />
    </div>
  );
}
