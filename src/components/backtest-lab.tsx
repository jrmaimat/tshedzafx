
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
  sampleTrades: {
    side: string;
    entry: number;
    exit: number;
    pips: number;
    result: string;
    time: number;
  }[];
  createdAt: string;
};

export function BacktestLab({ saved }: { saved: Saved[] }) {
  const [selected, setSelected] = useState<number | null>(
    saved[0]?.id ?? null,
  );
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const active =
    saved.find((item) => item.id === selected) ?? saved[0];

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
              timeframe: String(data.get("timeframe") || "5m"),
              entryCondition: "lsd",
              stopPips: 1,
              takeProfitPips: 4,
              lookback: 20,
            });

            if (!result.ok) {
              setError(result.error);
            } else if (result.id) {
              setSelected(result.id);
            }
          });
        }}
      >
        <p className="label">New test</p>

        <h2 className="serif text-3xl">LSD Model.</h2>

        <p className="text-sm leading-6 text-muted">
          Liquidity · Supply · Demand
        </p>

        <input
          className="field"
          name="name"
          defaultValue="EUR/USD LSD · 5m"
          placeholder="Give your test a name"
        />

        <label className="block text-sm">
          <span className="label">Trading instrument</span>
          <select
            className="field mt-2"
            name="symbol"
            defaultValue="EUR/USD"
          >
            {INSTRUMENTS.map((item) => (
              <option key={item.symbol} value={item.symbol}>
                {item.symbol}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm">
          <span className="label">Timeframe</span>
          <select
            className="field mt-2"
            name="timeframe"
            defaultValue="5m"
          >
            <option value="5m">5 Minutes · 1:4 RR</option>
            <option value="30m">30 Minutes · 1:6 RR</option>
          </select>
        </label>

        <div className="rounded-2xl border border-white/10 p-4 space-y-3">
          <p className="label">Automatic risk management</p>

          <div className="flex justify-between text-sm">
            <span className="text-muted">5m target</span>
            <span className="mono">1:4 RR</span>
          </div>

          <div className="flex justify-between text-sm">
            <span className="text-muted">30m target</span>
            <span className="mono">1:6 RR</span>
          </div>

          <p className="text-xs leading-5 text-muted">
            Stop-loss is calculated from the deepest wick entering
            the zone. The 30m timeframe includes a one-pip buffer.
          </p>
        </div>

        {error ? (
          <p className="text-sm text-rose">{error}</p>
        ) : null}

        <button
          className="btn btn-gold"
          disabled={pending}
          type="submit"
        >
          {pending ? "Running LSD test..." : "Run LSD backtest"}
        </button>

        <p className="text-xs leading-5 text-muted">
          The engine currently uses modeled candles, not historical
          broker tick data. Historical results do not guarantee
          future profitability.
        </p>
      </form>

      <section className="space-y-3">
        {active ? (
          <article className="panel p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="label">
                  {active.symbol} · {active.timeframe} ·{" "}
                  {active.entryCondition === "lsd"
                    ? "LSD Model"
                    : active.entryCondition}
                </p>

                <h2 className="serif mt-2 text-3xl">
                  {active.name}
                </h2>
              </div>

              <button
                className="btn btn-ghost px-3 py-2 text-xs"
                type="button"
                onClick={() =>
                  start(async () => {
                    await deleteBacktest(active.id);
                    setSelected(null);
                  })
                }
              >
                Delete
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              <Mini k="Net pips" v={active.netPips.toFixed(1)} />
              <Mini k="Win rate" v={pct(active.winRate)} />
              <Mini
                k="Profit factor"
                v={factor(active.profitFactor)}
              />
              <Mini
                k="Max DD"
                v={`${active.maxDrawdown.toFixed(1)} pips`}
              />
            </div>

            <div className="mt-4">
              <EquityChart values={active.equity} />
            </div>

            <p className="mt-3 text-sm leading-6 text-muted">
              {active.notes}
            </p>

            <p className="mt-2 text-xs text-muted">
              {active.tradesCount} fills · expectancy{" "}
              {active.expectancy.toFixed(2)} pips · consistency{" "}
              {pct(active.consistency)} of blocks positive ·{" "}
              {active.wins} wins / {active.losses} losses
            </p>

            <div className="mt-4 overflow-x-auto">
              <table className="data min-w-[520px]">
                <thead>
                  <tr>
                    <th>Side</th>
                    <th>Entry</th>
                    <th>Exit</th>
                    <th>Pips</th>
                    <th>Result</th>
                  </tr>
                </thead>

                <tbody>
                  {active.sampleTrades.map((trade, index) => (
                    <tr key={`${trade.time}-${index}`}>
                      <td className="uppercase">{trade.side}</td>

                      <td className="mono">
                        {trade.entry.toFixed(4)}
                      </td>

                      <td className="mono">
                        {trade.exit.toFixed(4)}
                      </td>

                      <td
                        className={`mono ${
                          trade.pips >= 0
                            ? "text-mint"
                            : "text-rose"
                        }`}
                      >
                        {trade.pips.toFixed(1)}
                      </td>

                      <td>{trade.result}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        ) : (
          <div className="panel p-6 text-sm text-muted">
            Run an LSD test to see wins, losses, drawdown and
            strategy performance.
          </div>
        )}

        <div className="grid gap-2">
          {saved.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelected(item.id)}
              className={`rounded-2xl border px-4 py-3 text-left ${
                item.id === active?.id
                  ? "border-gold/50"
                  : "border-white/10"
              }`}
            >
              <span className="block text-sm">{item.name}</span>

              <span className="mono text-xs text-muted">
                {item.netPips.toFixed(1)} pips ·{" "}
                {pct(item.winRate)}
              </span>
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
