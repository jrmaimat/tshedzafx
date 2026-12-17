"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { addWatch, removeWatch } from "@/lib/actions";
import { formatPrice, type Candle } from "@/lib/market";
import type { LayoutView, TradeView, WatchView } from "@/lib/types";

const CHART_SYMBOLS = [
  { symbol: "XAUUSD", tv: "OANDA:XAUUSD" },
  { symbol: "USD/JPY", tv: "OANDA:USDJPY" },
  { symbol: "GBP/JPY", tv: "OANDA:GBPJPY" },
  { symbol: "NAS100", tv: "OANDA:NAS100USD" },
  { symbol: "EUR/USD", tv: "OANDA:EURUSD" },
  { symbol: "GBP/CAD", tv: "OANDA:GBPCAD" },
  { symbol: "CHF/JPY", tv: "OANDA:CHFJPY" },
] as const;

const TIMEFRAMES = [
  { label: "15m", interval: "15" },
  { label: "1H", interval: "60" },
  { label: "4H", interval: "240" },
  { label: "1D", interval: "D" },
] as const;

type ChartSymbol = (typeof CHART_SYMBOLS)[number]["symbol"];

function isChartSymbol(value: string): value is ChartSymbol {
  return CHART_SYMBOLS.some((item) => item.symbol === value);
}

export function ChartWorkspace({
  initial,
  watch,
  opens,
}: {
  initial: { symbol: string; timeframe: string; candles: Candle[] };
  layouts: LayoutView[];
  watch: WatchView[];
  opens: TradeView[];
  plan: string;
}) {
  const [symbol, setSymbol] = useState<ChartSymbol>(
    isChartSymbol(initial.symbol) ? initial.symbol : "EUR/USD",
  );

  const [timeframe, setTimeframe] = useState(
    TIMEFRAMES.some((item) => item.label === initial.timeframe)
      ? initial.timeframe
      : "1H",
  );

  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  const selected =
    CHART_SYMBOLS.find((item) => item.symbol === symbol) ??
    CHART_SYMBOLS[4];

  const selectedTimeframe =
    TIMEFRAMES.find((item) => item.label === timeframe) ??
    TIMEFRAMES[1];

  const visibleOpens = opens.filter(
    (trade) => trade.symbol === symbol,
  );

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_280px]">
      <div className="min-w-0 space-y-4">
        <div className="panel flex flex-wrap items-center gap-2 p-3">
          <select
            className="field w-auto"
            value={symbol}
            onChange={(event) => {
              const value = event.target.value;
              if (isChartSymbol(value)) setSymbol(value);
            }}
          >
            {CHART_SYMBOLS.map((item) => (
              <option key={item.symbol} value={item.symbol}>
                {item.symbol}
              </option>
            ))}
          </select>

          {TIMEFRAMES.map((item) => (
            <button
              key={item.label}
              type="button"
              className={`btn px-3 py-2 text-xs ${
                timeframe === item.label
                  ? "btn-gold"
                  : "btn-ghost"
              }`}
              onClick={() => setTimeframe(item.label)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <section className="panel overflow-hidden p-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
            <div>
              <p className="mono text-sm">
                {symbol} · {timeframe}
              </p>
              <p className="text-xs text-muted">
                TradingView market chart
              </p>
            </div>
          </div>

          <TradingViewChart
            symbol={selected.tv}
            interval={selectedTimeframe.interval}
          />

          <p className="px-1 pt-3 text-[11px] leading-5 text-muted">
            Prices are supplied by TradingView and may differ slightly
            from your broker’s quotes, especially for XAUUSD and NAS100.
          </p>
        </section>

        <div className="panel p-4">
          <p className="label">
            Open positions on {symbol}
          </p>

          <div className="mt-3 grid gap-2 md:grid-cols-2">
            {visibleOpens.length === 0 ? (
              <p className="text-sm text-muted">
                No open journal position on this symbol.
              </p>
            ) : null}

            {visibleOpens.map((trade) => (
              <a
                key={trade.id}
                href={`/workspace/journal/${trade.id}`}
                className="rounded-2xl border border-white/10 px-3 py-3 text-sm"
              >
                <span className="mono">
                  {trade.side.toUpperCase()} {trade.symbol}
                </span>
                <span
                  className={`ml-2 ${
                    trade.pnl >= 0
                      ? "text-mint"
                      : "text-rose"
                  }`}
                >
                  {trade.pnl.toFixed(2)} USD
                </span>
                <span className="mt-1 block text-xs text-muted">
                  Entry{" "}
                  {formatPrice(
                    trade.symbol,
                    trade.entryPrice,
                  )}{" "}
                  · stop{" "}
                  {trade.stopLoss
                    ? formatPrice(
                        trade.symbol,
                        trade.stopLoss,
                      )
                    : "—"}
                </span>
              </a>
            ))}
          </div>
        </div>
      </div>

      <aside className="space-y-4">
        <div className="panel p-4">
          <p className="label">Chart tools</p>
          <p className="mt-3 text-sm leading-6 text-muted">
            Use TradingView’s toolbar for indicators, drawing tools,
            chart styles and full-screen mode.
          </p>
        </div>

        <div className="panel p-4">
          <p className="label">Watchlist</p>

          <ul className="mt-3 space-y-2">
            {watch.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-2 text-sm"
              >
                <button
                  type="button"
                  className="text-left disabled:opacity-50"
                  disabled={!isChartSymbol(item.symbol)}
                  onClick={() => {
                    if (isChartSymbol(item.symbol)) {
                      setSymbol(item.symbol);
                    }
                  }}
                >
                  <span className="mono">{item.symbol}</span>
                  {item.note ? (
                    <span className="mt-0.5 block text-xs text-muted">
                      {item.note}
                    </span>
                  ) : null}
                </button>

                <button
                  type="button"
                  className="text-xs text-muted"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      await removeWatch(item.id);
                    })
                  }
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>

          <form
            className="mt-3 space-y-2"
            onSubmit={(event) => {
              event.preventDefault();

              const form = event.currentTarget;
              const data = new FormData(form);

              start(async () => {
                const result = await addWatch(
                  String(data.get("symbol") || "EUR/USD"),
                  "",
                );

                setMessage(
                  result.ok
                    ? "Watchlist updated."
                    : result.error,
                );

                if (result.ok) form.reset();
              });
            }}
          >
            <select name="symbol" className="field">
              {CHART_SYMBOLS.map((item) => (
                <option
                  key={item.symbol}
                  value={item.symbol}
                >
                  {item.symbol}
                </option>
              ))}
            </select>

            <button
              className="btn btn-ghost w-full"
              type="submit"
              disabled={pending}
            >
              Add to watchlist
            </button>
          </form>

          {message ? (
            <p className="mt-2 text-xs text-muted">
              {message}
            </p>
          ) : null}
        </div>
      </aside>
    </div>
  );
}

function TradingViewChart({
  symbol,
  interval,
}: {
  symbol: string;
  interval: string;
}) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = host.current;
    if (!container) return;

    container.replaceChildren();

    const widget = document.createElement("div");
    widget.className =
      "tradingview-widget-container__widget";
    widget.style.width = "100%";
    widget.style.height = "100%";

    const script = document.createElement("script");
    script.src =
      "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
    script.type = "text/javascript";
    script.async = true;
    script.text = JSON.stringify({
      autosize: true,
      symbol,
      interval,
      timezone: "Africa/Johannesburg",
      theme: "dark",
      style: "1",
      locale: "en",
      allow_symbol_change: true,
      support_host: "https://www.tradingview.com",
      backgroundColor: "rgba(18, 21, 26, 1)",
      gridColor: "rgba(255, 255, 255, 0.06)",
      withdateranges: true,
      hide_side_toolbar: false,
      hide_top_toolbar: false,
      save_image: false,
    });

    container.append(widget, script);

    return () => {
      container.replaceChildren();
    };
  }, [symbol, interval]);

  return (
    <div
      ref={host}
      className="tradingview-widget-container"
      style={{ width: "100%", height: 600 }}
    />
  );
}
