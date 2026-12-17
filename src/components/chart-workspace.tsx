Here is the complete replacement for **`src/components/chart-workspace.tsx`**. It adds a floating clock over the chart showing:

- Current **Luxembourg time** (updates every second)
- Whether the **09:00–16:00 Mon–Fri Luxembourg session** is open or closed

It floats above the chart, does not block clicks, and works in both whole-screen and standard view.

```tsx
"use client";

import Link from "next/link";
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

  // Opens directly in whole-screen mode by default.
  const [fullscreen, setFullscreen] = useState(true);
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

  if (fullscreen) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-[#0c0f13] p-2.5">
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/workspace"
              className="btn btn-ghost px-3 py-1.5 text-xs text-gold"
            >
              ← Desk
            </Link>

            <select
              className="field w-auto py-1 text-xs font-semibold"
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
                className={`btn px-2.5 py-1 text-xs ${
                  timeframe === item.label
                    ? "btn-gold"
                    : "btn-ghost"
                }`}
                onClick={() => setTimeframe(item.label)}
              >
                {item.label}
              </button>
            ))}

            {visibleOpens.length > 0 ? (
              <span className="mono rounded-lg border border-white/10 px-2 py-1 text-[11px] text-mint">
                {visibleOpens.length} open position(s)
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn btn-ghost px-3 py-1.5 text-xs text-muted"
              onClick={() => setFullscreen(false)}
            >
              Standard view
            </button>
          </div>
        </header>

        <main className="relative min-h-0 w-full flex-1 pt-2">
          <TradingViewChart
            key={`${selected.tv}-${selectedTimeframe.interval}`}
            symbol={selected.tv}
            interval={selectedTimeframe.interval}
          />
          <FloatingClock />
        </main>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="panel flex flex-wrap items-center justify-between gap-2 p-3">
        <div className="flex flex-wrap items-center gap-2">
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

        <button
          type="button"
          className="btn btn-gold px-4 py-2 text-xs font-semibold"
          onClick={() => setFullscreen(true)}
        >
          ⛶ Whole screen
        </button>
      </div>

      <section className="panel relative overflow-hidden p-2">
        <TradingViewChart
          key={`${selected.tv}-${selectedTimeframe.interval}-inline`}
          symbol={selected.tv}
          interval={selectedTimeframe.interval}
        />
        <FloatingClock />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel p-4">
          <p className="label">Open positions on {symbol}</p>

          <div className="mt-3 grid gap-2">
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
                    trade.pnl >= 0 ? "text-mint" : "text-rose"
                  }`}
                >
                  {trade.pnl.toFixed(2)} USD
                </span>

                <span className="mt-1 block text-xs text-muted">
                  Entry{" "}
                  {formatPrice(trade.symbol, trade.entryPrice)}{" "}
                  · stop{" "}
                  {trade.stopLoss
                    ? formatPrice(trade.symbol, trade.stopLoss)
                    : "—"}
                </span>
              </a>
            ))}
          </div>
        </section>

        <section className="panel p-4">
          <p className="label">Watchlist</p>

          <ul className="mt-3 space-y-2">
            {watch.length === 0 ? (
              <li className="text-sm text-muted">
                Your watchlist is empty.
              </li>
            ) : null}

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
                  result.ok ? "Watchlist updated." : result.error,
                );

                if (result.ok) form.reset();
              });
            }}
          >
            <select name="symbol" className="field">
              {CHART_SYMBOLS.map((item) => (
                <option key={item.symbol} value={item.symbol}>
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
            <p className="mt-2 text-xs text-muted">{message}</p>
          ) : null}
        </section>
      </div>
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
    widget.className = "tradingview-widget-container__widget";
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
      style={{
        width: "100%",
        height: "100%",
        minHeight: 560,
      }}
    />
  );
}

function FloatingClock() {
  const now = useNow(1000);

  if (!now) return null;

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Luxembourg",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const value = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  const weekday = value("weekday");
  const hour = Number(value("hour"));
  const minute = Number(value("minute"));
  const clock = `${value("hour")}:${value("minute")}:${value("second")}`;

  const isWeekday = ["Mon", "Tue", "Wed", "Thu", "Fri"].includes(
    weekday,
  );
  const minutes = hour * 60 + minute;
  const open =
    isWeekday && minutes >= 9 * 60 && minutes < 16 * 60;

  return (
    <div className="pointer-events-none absolute right-3 top-12 z-10 rounded-2xl border border-white/10 bg-[#12151a]/90 px-4 py-3 text-right shadow-xl backdrop-blur">
      <p className="label text-[10px] text-gold">Luxembourg</p>
      <p className="mono mt-1 text-2xl leading-none text-paper">
        {clock}
      </p>
      <p
        className={`mono mt-2 text-[11px] ${
          open ? "text-mint" : "text-muted"
        }`}
      >
        {open ? "● Session open" : "○ Session closed"}
      </p>
      <p className="mt-1 text-[10px] text-muted">
        Lux hours 09:00–16:00 · Mon–Fri
      </p>
    </div>
  );
}

function useNow(intervalMs: number) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(
      () => setNow(new Date()),
      intervalMs,
    );
    return () => window.clearInterval(timer);
  }, [intervalMs]);

  return now;
}
```

Commit, wait for Vercel **Ready**, then open **Charts**. The clock appears at the top-right of the chart, updates every second, and the session text turns green and says **● Session open** during Luxembourg trading hours.
