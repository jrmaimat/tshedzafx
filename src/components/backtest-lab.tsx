"use client";

import { useState, useTransition } from "react";
import { EquityChart } from "@/components/charts";
import { deleteBacktest, runBacktestAction } from "@/lib/actions";
import { factor, pct } from "@/lib/format";
import { INSTRUMENTS } from "@/lib/market";

type Saved = {
  id: number;
  name: string;
  symbol: string;
  timeframe: string;
  entryCondition: string;
  stopPips: number;
  takeProfitPips: number;
  lookback: number;
  wins: number;
  losses: number;
  winRate: number;
  profitFactor: number;
  netPips: number;
  maxDrawdown: number;
  expectancy: number;
  tradesCount: number;
  consistency: number;
  notes: string | null;
  equity: number[];
  sampleTrades: { side: string; entry: number; exit: number; pips: number; result: string; time: number }[];
  createdAt: string;
};

export function BacktestLab({ saved }: { saved: Saved[] }) {
  const [selected, setSelected] = useState<number | null>(saved[0]?.id ?? null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const active = saved.find((item) => item.id === selected) ?? saved[0];

  return (
    <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
      <form
        className="panel space-y-3 p-5"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setError("");
          start(async () => {
            const result = await runBacktestAction({
              name: String(data.get("name") || ""),
              symbol: String(data.get("symbol") || "EUR/USD"),
              timeframe: String(data.get("timeframe") || "15m"),
              entryCondition: String(data.get("entryCondition") || "breakout"),
              stopPips: Number(data.get("stopPips")),
              takeProfitPips: Number(data.get("takeProfitPips")),
              lookback: Number(data.get("lookback") || 20),
            });
            if (!result.ok) setError(result.error);
            else if (result.id) setSelected(result.id);
          });
        }}
      >
        <p className="label">New test</p>
        <h2 className="serif text-3xl">Before the money.</h2>
        <input className="field" name="name" defaultValue="15m breakout · 20 stop · 40 target" />
        <select className="field" name="symbol" defaultValue="EUR/USD">
          {INSTRUMENTS.map((item) => <option key={item.symbol}>{item.symbol}</option>)}
        </select>
        <div className="grid grid-cols-2 gap-2">
          <select className="field" name="timeframe" defaultValue="15m">
            {["15m", "1H", "4H", "1D"].map((item) => <option key={item}>{item}</option>)}
          </select>
          <select className="field" name="entryCondition" defaultValue="breakout">
            <option value="breakout">Breakout</option>
            <option value="pullback">Pullback to EMA</option>
            <option value="mean-reversion">Mean reversion</option>
            <option value="momentum">Momentum</option>
          </select>
          <input className="field" name="stopPips" type="number" min="1" step="1" defaultValue={20} aria-label="Stop pips" />
          <input className="field" name="takeProfitPips" type="number" min="1" step="1" defaultValue={40} aria-label="Target pips" />
        </div>
        <label className="block text-sm">
          <span className="label">Lookback</span>
          <input className="field mt-2" name="lookback" type="number" min="5" max="40" defaultValue={20} />
        </label>
        {error ? <p className="text-sm text-rose">{error}</p> : null}
        <button className="btn btn-gold" disabled={pending} type="submit">{pending ? "Running" : "Run on the sample"}</button>
        <p className="text-xs leading-5 text-muted">The engine walks a repeatable modeled sample. If stop and target print in the same candle, the stop is taken. Historical results do not guarantee future profitability.</p>
      </form>
      <section className="space-y-3">
        {active ? (
          <article className="panel p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="label">{active.symbol} · {active.timeframe} · {active.entryCondition}</p>
                <h2 className="serif mt-2 text-3xl">{active.name}</h2>
              </div>
              <button className="btn btn-ghost px-3 py-2 text-xs" type="button" onClick={() => start(async () => { await deleteBacktest(active.id); })}>Delete</button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              <Mini k="Net pips" v={active.netPips.toFixed(1)} />
              <Mini k="Win rate" v={pct(active.winRate)} />
              <Mini k="Profit factor" v={factor(active.profitFactor)} />
              <Mini k="Max DD" v={`${active.maxDrawdown.toFixed(1)} pips`} />
            </div>
            <div className="mt-4">
              <EquityChart values={active.equity} />
            </div>
            <p className="mt-3 text-sm leading-6 text-muted">{active.notes}</p>
            <p className="mt-2 text-xs text-muted">{active.tradesCount} fills · expectancy {active.expectancy.toFixed(2)} pips · consistency {pct(active.consistency)} of blocks positive · {active.wins} wins / {active.losses} losses</p>
            <div className="mt-4 overflow-x-auto">
              <table className="data min-w-[520px]">
                <thead>
                  <tr><th>Side</th><th>Entry</th><th>Exit</th><th>Pips</th><th>Result</th></tr>
                </thead>
                <tbody>
                  {active.sampleTrades.map((trade, index) => (
                    <tr key={`${trade.time}-${index}`}>
                      <td className="uppercase">{trade.side}</td>
                      <td className="mono">{trade.entry.toFixed(4)}</td>
                      <td className="mono">{trade.exit.toFixed(4)}</td>
                      <td className={`mono ${trade.pips >= 0 ? "text-mint" : "text-rose"}`}>{trade.pips.toFixed(1)}</td>
                      <td>{trade.result}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        ) : (
          <div className="panel p-6 text-sm text-muted">Run a test to see wins, losses, drawdown and whether the rule was consistent on the sample.</div>
        )}
        <div className="grid gap-2">
          {saved.map((item) => (
            <button key={item.id} type="button" onClick={() => setSelected(item.id)} className={`rounded-2xl border px-4 py-3 text-left ${item.id === active?.id ? "border-gold/50" : "border-white/10"}`}>
              <span className="block text-sm">{item.name}</span>
              <span className="mono text-xs text-muted">{item.netPips.toFixed(1)} pips · {pct(item.winRate)}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

function Mini({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-2xl bg-white/5 px-3 py-3">
      <p className="label">{k}</p>
      <p className="mono mt-2 text-lg">{v}</p>
    </div>
  );
}
