"use client";

import { useEffect, useState, useTransition } from "react";
import { CandleSvg, priceAt } from "@/components/charts";
import { addWatch, removeWatch, saveLayout } from "@/lib/actions";
import { formatPrice, INSTRUMENTS, type Candle } from "@/lib/market";
import { can } from "@/lib/plans";
import type { LayoutView, TradeView, WatchView } from "@/lib/types";

type Pane = { symbol: string; timeframe: string };
type Indicators = { sma: boolean; ema: boolean; rsi: boolean; midline: boolean };

export function ChartWorkspace({
  initial,
  layouts,
  watch,
  opens,
  plan,
}: {
  initial: { symbol: string; timeframe: string; candles: Candle[] };
  layouts: LayoutView[];
  watch: WatchView[];
  opens: TradeView[];
  plan: string;
}) {
  const advanced = can(plan, "advancedCharts");
  const elite = can(plan, "eliteTools");
  const [grid, setGrid] = useState(layouts.find((item) => item.isDefault)?.grid || "1");
  const [panes, setPanes] = useState<Pane[]>(
    layouts.find((item) => item.isDefault)?.panes?.length
      ? layouts.find((item) => item.isDefault)!.panes
      : [{ symbol: initial.symbol, timeframe: initial.timeframe }],
  );
  const [indicators, setIndicators] = useState<Indicators>(
    layouts.find((item) => item.isDefault)?.indicators || { sma: true, ema: false, rsi: false, midline: false },
  );
  const [levels, setLevels] = useState<number[]>(layouts.find((item) => item.isDefault)?.levels || []);
  const [marking, setMarking] = useState(false);
  const [name, setName] = useState("London desk");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const visiblePanes = panes.slice(0, grid === "4" && elite ? 4 : grid === "2" && advanced ? 2 : 1);

  function loadLayout(id: string) {
    const layout = layouts.find((item) => String(item.id) === id);
    if (!layout) return;
    setPanes(layout.panes.length ? layout.panes : [{ symbol: layout.symbol, timeframe: layout.timeframe }]);
    setIndicators(layout.indicators);
    setLevels(layout.levels);
    setGrid(layout.grid);
    setName(layout.name);
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_280px]">
      <div className="space-y-4">
        <div className="panel flex flex-wrap items-center gap-2 p-3">
          <select className="field w-auto" value={visiblePanes[0]?.symbol} onChange={(event) => setPanes((current) => current.map((pane, index) => index === 0 ? { ...pane, symbol: event.target.value } : pane))}>
            {INSTRUMENTS.map((item) => (
              <option key={item.symbol}>{item.symbol}</option>
            ))}
          </select>
          {["15m", "1H", "4H", "1D"].map((tf) => (
            <button key={tf} type="button" className={`btn px-3 py-2 text-xs ${visiblePanes[0]?.timeframe === tf ? "btn-gold" : "btn-ghost"}`} onClick={() => setPanes((current) => current.map((pane, index) => index === 0 ? { ...pane, timeframe: tf } : pane))}>
              {tf}
            </button>
          ))}
          <span className="mx-1 hidden h-6 w-px bg-white/10 sm:block" />
          {["1", "2", "4"].map((value) => {
            const locked = (value === "2" && !advanced) || (value === "4" && !elite);
            return (
              <button key={value} type="button" disabled={locked} className={`btn px-3 py-2 text-xs ${grid === value ? "btn-gold" : "btn-ghost"}`} onClick={() => setGrid(value)}>
                {value}-up{locked ? " · locked" : ""}
              </button>
            );
          })}
          <button type="button" className={`btn px-3 py-2 text-xs ${marking ? "btn-gold" : "btn-ghost"}`} disabled={!advanced} onClick={() => setMarking((value) => !value)}>
            Mark level
          </button>
        </div>
        <div className={`grid gap-3 ${visiblePanes.length > 1 ? "lg:grid-cols-2" : ""}`}>
          {visiblePanes.map((pane, index) => (
            <ChartPane
              key={`${pane.symbol}-${pane.timeframe}-${index}`}
              pane={pane}
              indicators={advanced ? { ...indicators, midline: elite && indicators.midline } : { sma: false, ema: false, rsi: false, midline: false }}
              levels={index === 0 ? levels : []}
              marking={marking && index === 0}
              onLevel={(price) => setLevels((current) => [...current, Number(price.toFixed(pane.symbol.includes("JPY") ? 3 : 4))].slice(-8))}
              fallback={index === 0 ? initial.candles : undefined}
              onChange={(next) => setPanes((current) => current.map((item, itemIndex) => itemIndex === index ? next : item))}
            />
          ))}
        </div>
        <div className="panel p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="label">Open positions on these symbols</p>
              <p className="mt-1 text-xs text-muted">Marked against the modeled quote, not a broker tick.</p>
            </div>
          </div>
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            {opens.filter((trade) => visiblePanes.some((pane) => pane.symbol === trade.symbol)).length === 0 ? (
              <p className="text-sm text-muted">No open journal position on the visible symbols.</p>
            ) : null}
            {opens.filter((trade) => visiblePanes.some((pane) => pane.symbol === trade.symbol)).map((trade) => (
              <a key={trade.id} href={`/workspace/journal/${trade.id}`} className="rounded-2xl border border-white/10 px-3 py-3 text-sm">
                <span className="mono">{trade.side.toUpperCase()} {trade.symbol}</span>
                <span className={`ml-2 ${trade.pnl >= 0 ? "text-mint" : "text-rose"}`}>{trade.pnl.toFixed(2)} USD</span>
                <span className="mt-1 block text-xs text-muted">Entry {formatPrice(trade.symbol, trade.entryPrice)} · stop {trade.stopLoss ? formatPrice(trade.symbol, trade.stopLoss) : "—"}</span>
              </a>
            ))}
          </div>
        </div>
      </div>
      <aside className="space-y-4">
        <div className="panel p-4">
          <p className="label">Indicators</p>
          <div className="mt-3 space-y-2 text-sm">
            <Toggle label="SMA 20" checked={indicators.sma} disabled={!advanced} onChange={(sma) => setIndicators({ ...indicators, sma })} />
            <Toggle label="EMA 50" checked={indicators.ema} disabled={!advanced} onChange={(emaOn) => setIndicators({ ...indicators, ema: emaOn })} />
            <Toggle label="RSI pane" checked={indicators.rsi} disabled={!advanced} onChange={(rsi) => setIndicators({ ...indicators, rsi })} />
            <Toggle label="Session midline" checked={indicators.midline} disabled={!elite} onChange={(midline) => setIndicators({ ...indicators, midline })} />
          </div>
          {!advanced ? <p className="mt-3 text-xs text-muted">Advanced charts, drawings and multi-layouts are on Pro. The session midline is an Elite layout tool.</p> : null}
        </div>
        <div className="panel p-4">
          <p className="label">Levels</p>
          <ul className="mt-3 space-y-2 text-sm">
            {levels.length === 0 ? <li className="text-muted">No support or resistance marked.</li> : null}
            {levels.map((level) => (
              <li key={level} className="flex items-center justify-between">
                <span className="mono text-gold">{level}</span>
                <button type="button" className="text-xs text-muted" onClick={() => setLevels((current) => current.filter((item) => item !== level))}>Remove</button>
              </li>
            ))}
          </ul>
        </div>
        <div className="panel p-4">
          <p className="label">Layouts</p>
          <select className="field mt-3" defaultValue="" onChange={(event) => loadLayout(event.target.value)}>
            <option value="">Load a saved layout</option>
            {layouts.map((layout) => (
              <option key={layout.id} value={layout.id}>{layout.name}</option>
            ))}
          </select>
          <input className="field mt-2" value={name} onChange={(event) => setName(event.target.value)} placeholder="Layout name" />
          <button
            type="button"
            className="btn btn-gold mt-3 w-full"
            disabled={pending || !advanced}
            onClick={() => start(async () => {
              const result = await saveLayout({
                name,
                symbol: visiblePanes[0]?.symbol || "EUR/USD",
                timeframe: visiblePanes[0]?.timeframe || "1H",
                indicators,
                levels,
                panes: visiblePanes,
                grid,
              });
              setMessage(result.ok ? "Layout saved." : result.error);
            })}
          >
            Save layout
          </button>
          {message ? <p className="mt-2 text-xs text-muted">{message}</p> : null}
        </div>
        <div className="panel p-4">
          <p className="label">Watchlist</p>
          <ul className="mt-3 space-y-2">
            {watch.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-2 text-sm">
                <button type="button" className="text-left" onClick={() => setPanes((current) => current.map((pane, index) => index === 0 ? { ...pane, symbol: item.symbol } : pane))}>
                  <span className="mono">{item.symbol}</span>
                  {item.note ? <span className="mt-0.5 block text-xs text-muted">{item.note}</span> : null}
                </button>
                <button type="button" className="text-xs text-muted" onClick={() => start(async () => { await removeWatch(item.id); })}>Remove</button>
              </li>
            ))}
          </ul>
          <form
            className="mt-3 flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              start(async () => {
                const result = await addWatch(String(data.get("symbol") || ""), String(data.get("note") || ""));
                setNote(result.ok ? "" : result.error);
                if (result.ok) event.currentTarget.reset();
              });
            }}
          >
            <select name="symbol" className="field">
              {INSTRUMENTS.map((item) => <option key={item.symbol}>{item.symbol}</option>)}
            </select>
            <input name="note" value={note} onChange={(event) => setNote(event.target.value)} className="field" placeholder="Note" />
          </form>
          <button className="btn btn-ghost mt-2 w-full" type="submit" formAction="" onClick={(event) => {
            const form = event.currentTarget.previousElementSibling as HTMLFormElement | null;
            form?.requestSubmit();
          }}>
            Add to watchlist
          </button>
        </div>
      </aside>
    </div>
  );
}

function ChartPane({
  pane,
  indicators,
  levels,
  marking,
  onLevel,
  fallback,
  onChange,
}: {
  pane: Pane;
  indicators: Indicators;
  levels: number[];
  marking: boolean;
  onLevel: (price: number) => void;
  fallback?: Candle[];
  onChange: (pane: Pane) => void;
}) {
  const [candles, setCandles] = useState<Candle[]>(fallback || []);
  const [quote, setQuote] = useState<number | null>(null);
  const [change, setChange] = useState(0);
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/market?symbol=${encodeURIComponent(pane.symbol)}&timeframe=${encodeURIComponent(pane.timeframe)}&count=160`)
      .then((response) => response.json())
      .then((data: { candles?: Candle[]; quote?: number; change?: number }) => {
        if (cancelled || !data.candles) return;
        setCandles(data.candles);
        setQuote(data.quote ?? null);
        setChange(data.change ?? 0);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [pane.symbol, pane.timeframe]);

  return (
    <article className="panel overflow-hidden p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
        <div>
          <p className="mono text-sm">{pane.symbol} · {pane.timeframe}</p>
          <p className={`mono text-xs ${change >= 0 ? "text-mint" : "text-rose"}`}>
            {quote ? formatPrice(pane.symbol, quote) : "Loading"} · {(change * 100).toFixed(2)}% sample
          </p>
        </div>
        <div className="flex gap-2">
          <select className="field w-auto py-1 text-xs" value={pane.symbol} onChange={(event) => onChange({ ...pane, symbol: event.target.value })}>
            {INSTRUMENTS.map((item) => <option key={item.symbol}>{item.symbol}</option>)}
          </select>
          <select className="field w-auto py-1 text-xs" value={pane.timeframe} onChange={(event) => onChange({ ...pane, timeframe: event.target.value })}>
            {["15m", "1H", "4H", "1D"].map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
      </div>
      <div
        className={marking ? "cursor-crosshair" : ""}
        onMouseMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          setHover({ x: ((event.clientX - rect.left) / rect.width) * 1000, y: ((event.clientY - rect.top) / rect.height) * 360 });
        }}
        onMouseLeave={() => setHover(null)}
        onClick={(event) => {
          if (!marking || !candles.length) return;
          const rect = event.currentTarget.getBoundingClientRect();
          const ratio = (event.clientY - rect.top) / rect.height;
          onLevel(priceAt(candles, levels, Math.min(0.92, Math.max(0.04, ratio))));
        }}
      >
        {candles.length ? (
          <CandleSvg candles={candles} levels={levels} overlays={indicators} crosshair={hover} interactive />
        ) : (
          <div className="grid h-64 place-items-center text-sm text-muted">Loading the modeled sample…</div>
        )}
      </div>
      <p className="px-1 pt-2 text-[11px] text-muted">Modeled sample for study. Not a vendor tick feed. {marking ? "Click the chart to mark a level." : ""}</p>
    </article>
  );
}

function Toggle({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-3">
      <span>{label}</span>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}
