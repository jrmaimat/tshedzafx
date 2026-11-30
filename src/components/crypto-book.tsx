"use client";

import { useState, useTransition } from "react";
import { deleteHolding, refreshHoldings, saveHolding } from "@/lib/actions";
import { money } from "@/lib/format";
import type { HoldingView } from "@/lib/types";

export function CryptoBook({ holdings, usdZar }: { holdings: HoldingView[]; usdZar: number }) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const rows = holdings.map((holding) => {
    const value = holding.amount * holding.currentPrice;
    const cost = holding.amount * holding.avgCost;
    return { ...holding, value, cost, pnl: value - cost };
  });
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const pnl = rows.reduce((sum, row) => sum + row.pnl, 0);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-3">
        <div className="panel p-4">
          <p className="label">Treasury value</p>
          <p className="mono mt-2 text-3xl">{money(total, "USD")}</p>
          <p className="mt-1 text-xs text-muted">{money(total * usdZar, "ZAR")}</p>
        </div>
        <div className="panel p-4">
          <p className="label">Unrealised</p>
          <p className={`mono mt-2 text-3xl ${pnl >= 0 ? "text-mint" : "text-rose"}`}>{money(pnl, "USD")}</p>
        </div>
        <div className="panel p-4">
          <p className="label">Holdings</p>
          <p className="mono mt-2 text-3xl">{rows.length}</p>
          <button className="mt-2 text-xs text-gold" type="button" disabled={pending} onClick={() => start(async () => { await refreshHoldings(); })}>Refresh modeled prices</button>
        </div>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        {rows.map((row) => (
          <article key={row.id} className="panel p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="mono text-xl">{row.symbol}</p>
                <p className="text-sm text-muted">{row.name} · {row.venue}</p>
              </div>
              <p className={`mono ${row.pnl >= 0 ? "text-mint" : "text-rose"}`}>{money(row.pnl, "USD")}</p>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-2 bg-gold" style={{ width: `${total ? (row.value / total) * 100 : 0}%` }} />
            </div>
            <p className="mt-2 text-xs text-muted">{total ? ((row.value / total) * 100).toFixed(1) : 0}% of treasury</p>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div><dt className="text-muted">Amount</dt><dd className="mono">{row.amount}</dd></div>
              <div><dt className="text-muted">Avg cost</dt><dd className="mono">{money(row.avgCost, "USD")}</dd></div>
              <div><dt className="text-muted">Price</dt><dd className="mono">{money(row.currentPrice, "USD")}</dd></div>
              <div><dt className="text-muted">Value</dt><dd className="mono">{money(row.value, "USD")}</dd></div>
            </dl>
            <button className="mt-3 text-xs text-rose" type="button" onClick={() => start(async () => { await deleteHolding(row.id); })}>Remove</button>
          </article>
        ))}
      </div>
      <form
        className="panel grid gap-3 p-5 md:grid-cols-3"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setError("");
          start(async () => {
            const result = await saveHolding({
              symbol: String(data.get("symbol") || ""),
              name: String(data.get("name") || ""),
              amount: Number(data.get("amount")),
              avgCost: Number(data.get("avgCost")),
              currentPrice: Number(data.get("currentPrice")),
              venue: String(data.get("venue") || "Binance"),
            });
            if (!result.ok) setError(result.error);
            else event.currentTarget.reset();
          });
        }}
      >
        <p className="label md:col-span-3">Add a holding</p>
        <input className="field" name="symbol" placeholder="SOL" required />
        <input className="field" name="name" placeholder="Solana" />
        <input className="field" name="venue" placeholder="Binance" defaultValue="Binance" />
        <input className="field" name="amount" placeholder="Amount" inputMode="decimal" required />
        <input className="field" name="avgCost" placeholder="Average cost, USD" inputMode="decimal" required />
        <input className="field" name="currentPrice" placeholder="Current price, USD" inputMode="decimal" required />
        {error ? <p className="text-sm text-rose md:col-span-3">{error}</p> : null}
        <button className="btn btn-gold md:col-span-3 w-fit" disabled={pending} type="submit">Add holding</button>
        <p className="text-xs leading-5 text-muted md:col-span-3">Treasury holdings are monitored separately from the Binance trading journal. Do not add the same coins twice and call it a bigger book.</p>
      </form>
    </div>
  );
}
