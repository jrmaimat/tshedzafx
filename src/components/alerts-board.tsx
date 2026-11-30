"use client";

import { useState, useTransition } from "react";
import { deleteAlert, saveAlert, scanAlerts, setAlertStatus } from "@/lib/actions";
import { sastStamp } from "@/lib/format";
import { INSTRUMENTS, formatPrice, quote } from "@/lib/market";
import type { AlertView } from "@/lib/types";

export function AlertsBoard({ alerts }: { alerts: AlertView[] }) {
  const [symbol, setSymbol] = useState("EUR/USD");
  const [condition, setCondition] = useState("above");
  const [price, setPrice] = useState("1.09400");
  const [note, setNote] = useState("Notify me. Do not treat this as a signal.");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const modeled = quote(symbol);

  return (
    <div className="grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
      <form
        className="panel space-y-3 p-5"
        onSubmit={(event) => {
          event.preventDefault();
          setError("");
          start(async () => {
            const result = await saveAlert({ symbol, condition, targetPrice: Number(price), note });
            if (!result.ok) setError(result.error);
            else setMessage(result.message || "Watching.");
          });
        }}
      >
        <p className="label">New alert</p>
        <h2 className="serif text-3xl">Leave the screen.</h2>
        <label className="block text-sm">
          <span className="label">Symbol</span>
          <select className="field mt-2" value={symbol} onChange={(event) => setSymbol(event.target.value)}>
            {INSTRUMENTS.map((item) => <option key={item.symbol}>{item.symbol}</option>)}
          </select>
        </label>
        <label className="block text-sm">
          <span className="label">Condition</span>
          <select className="field mt-2" value={condition} onChange={(event) => setCondition(event.target.value)}>
            <option value="above">Price above</option>
            <option value="below">Price below</option>
            <option value="crosses">Price reaches</option>
          </select>
        </label>
        <label className="block text-sm">
          <span className="label">Target</span>
          <input className="field mt-2" value={price} onChange={(event) => setPrice(event.target.value)} inputMode="decimal" />
        </label>
        <p className="text-xs text-muted">Modeled quote now: {formatPrice(symbol, modeled)}. Set a level near it and scan if you want to see a trigger.</p>
        <label className="block text-sm">
          <span className="label">Note</span>
          <textarea className="field mt-2 min-h-20" value={note} onChange={(event) => setNote(event.target.value)} />
        </label>
        {error ? <p className="text-sm text-rose">{error}</p> : null}
        {message ? <p className="text-sm text-gold">{message}</p> : null}
        <button className="btn btn-gold" disabled={pending} type="submit">Arm alert</button>
      </form>
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="label">{alerts.length} alerts</p>
          <button className="btn btn-ghost" type="button" disabled={pending} onClick={() => start(async () => {
            const result = await scanAlerts();
            setMessage(result.ok ? result.message || "" : result.error);
          })}>
            Scan modeled quotes
          </button>
        </div>
        {alerts.map((alert) => (
          <article key={alert.id} className="panel p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="mono text-lg">{alert.symbol}</p>
                <p className="text-sm text-muted">{alert.condition} {formatPrice(alert.symbol, alert.targetPrice)} · {alert.channel}</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs uppercase tracking-[0.14em] ${alert.status === "triggered" ? "bg-gold text-ink" : alert.status === "paused" ? "bg-white/10" : "border border-mint/40 text-mint"}`}>
                {alert.status}
              </span>
            </div>
            {alert.note ? <p className="mt-3 text-sm leading-6">{alert.note}</p> : null}
            <p className="mt-2 text-xs text-muted">
              Created {sastStamp(alert.createdAt)}
              {alert.triggeredAt ? ` · triggered ${sastStamp(alert.triggeredAt)}` : ""}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {alert.status !== "paused" ? <button className="btn btn-ghost px-3 py-2 text-xs" type="button" onClick={() => start(async () => { await setAlertStatus(alert.id, "paused"); })}>Pause</button> : null}
              {alert.status !== "watching" ? <button className="btn btn-ghost px-3 py-2 text-xs" type="button" onClick={() => start(async () => { await setAlertStatus(alert.id, "watching"); })}>Watch again</button> : null}
              <button className="btn btn-ghost px-3 py-2 text-xs" type="button" onClick={() => start(async () => { await deleteAlert(alert.id); })}>Delete</button>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
