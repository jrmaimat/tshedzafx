"use client";

import { useEffect, useRef } from "react";

const CALENDAR_CONFIG = {
  colorTheme: "dark",
  isTransparent: true,
  locale: "en",
  countryFilter: "us,eu,gb,jp,ca",
  importanceFilter: "-1,0,1",
  width: "100%",
  height: 650,
};

const IMPACT_GUIDE = [
  ["USD", "XAUUSD · USD/JPY · NAS100 · EURUSD · US30"],
  ["EUR", "EURUSD"],
  ["JPY", "USD/JPY"],
  ["GBP", "GBPJPY · GBPCAD"],
  ["CAD", "GBPCAD"],
] as const;

export default function NewsCalendarPage() {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = container.current;
    if (!root) return;

    const widget = document.createElement("div");
    widget.className = "tradingview-widget-container__widget";

    const script = document.createElement("script");
    script.type = "text/javascript";
    script.src =
      "https://s3.tradingview.com/external-embedding/embed-widget-events.js";
    script.async = true;
    script.innerHTML = JSON.stringify(CALENDAR_CONFIG);

    root.replaceChildren(widget, script);

    return () => {
      root.replaceChildren();
    };
  }, []);

  return (
    <div>
      <header className="mb-6">
        <p className="label">Market context</p>
        <h1 className="serif mt-2 text-4xl">News calendar</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-muted">
          Economic events and market-moving releases.
        </p>
      </header>

      <div className="panel overflow-hidden p-3">
        <div
          ref={container}
          className="tradingview-widget-container min-h-[650px] w-full"
        />
      </div>

      <div className="panel mt-4 p-4">
        <h2 className="text-sm font-semibold">
          How events affect your instruments
        </h2>

        <div className="mt-3 grid gap-2 md:grid-cols-2">
          {IMPACT_GUIDE.map(([currency, symbols]) => (
            <p key={currency} className="text-xs leading-5 text-muted">
              <span className="font-semibold text-gold">
                {currency}:
              </span>{" "}
              {symbols}
            </p>
          ))}
        </div>
      </div>

      <p className="mt-3 text-xs leading-5 text-muted">
        Calendar supplied by TradingView. Verify important releases with
        the original source before trading.
      </p>
    </div>
  );
}
