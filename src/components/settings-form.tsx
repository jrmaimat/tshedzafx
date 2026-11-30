"use client";

import { useState, useTransition } from "react";
import { resetDemo, updateSettings } from "@/lib/actions";
import type { TraderView } from "@/lib/types";

export function SettingsForm({ trader }: { trader: TraderView }) {
  const [base, setBase] = useState(trader.baseCurrency);
  const [balance, setBalance] = useState(String(trader.referenceBalance));
  const [daily, setDaily] = useState(
    String(trader.baseCurrency === "ZAR" ? Math.round(trader.dailyLossLimit * trader.usdZar) : trader.dailyLossLimit),
  );
  const [rate, setRate] = useState(String(trader.usdZar));
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function switchCurrency(next: string) {
    const fx = Number(rate) || trader.usdZar;
    if (next === base) return;
    const balanceN = Number(balance) || 0;
    const dailyN = Number(daily) || 0;
    if (next === "USD" && base === "ZAR") {
      setBalance((balanceN / fx).toFixed(2));
      setDaily((dailyN / fx).toFixed(2));
    }
    if (next === "ZAR" && base === "USD") {
      setBalance((balanceN * fx).toFixed(2));
      setDaily((dailyN * fx).toFixed(2));
    }
    setBase(next);
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
      <form
        className="panel grid gap-3 p-5 md:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setError("");
          start(async () => {
            const result = await updateSettings({
              name: String(data.get("name") || ""),
              email: String(data.get("email") || ""),
              company: String(data.get("company") || ""),
              role: String(data.get("role") || ""),
              baseCurrency: base,
              riskPercent: Number(data.get("riskPercent")),
              referenceBalance: Number(balance),
              usdZar: Number(rate),
              dailyLossLimit: Number(daily),
            });
            if (!result.ok) setError(result.error);
            else setMessage(result.message || "Saved");
          });
        }}
      >
        <label className="text-sm">
          <span className="label">Name</span>
          <input name="name" className="field mt-2" defaultValue={trader.name} />
        </label>
        <label className="text-sm">
          <span className="label">Role</span>
          <input name="role" className="field mt-2" defaultValue={trader.role} />
        </label>
        <label className="text-sm md:col-span-2">
          <span className="label">Company</span>
          <input name="company" className="field mt-2" defaultValue={trader.company} />
        </label>
        <label className="text-sm md:col-span-2">
          <span className="label">Email</span>
          <input name="email" className="field mt-2" defaultValue={trader.email} />
        </label>
        <label className="text-sm">
          <span className="label">Base currency</span>
          <select className="field mt-2" value={base} onChange={(event) => switchCurrency(event.target.value)}>
            <option value="ZAR">ZAR</option>
            <option value="USD">USD</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="label">USD/ZAR</span>
          <input className="field mt-2" value={rate} onChange={(event) => setRate(event.target.value)} inputMode="decimal" />
        </label>
        <label className="text-sm">
          <span className="label">Default risk %</span>
          <input name="riskPercent" className="field mt-2" defaultValue={trader.riskPercent} inputMode="decimal" />
        </label>
        <label className="text-sm">
          <span className="label">Calculator balance, {base}</span>
          <input className="field mt-2" value={balance} onChange={(event) => setBalance(event.target.value)} inputMode="decimal" />
        </label>
        <label className="text-sm md:col-span-2">
          <span className="label">Daily loss budget, {base}</span>
          <input className="field mt-2" value={daily} onChange={(event) => setDaily(event.target.value)} inputMode="decimal" />
        </label>
        {error ? <p className="text-sm text-rose md:col-span-2">{error}</p> : null}
        {message ? <p className="text-sm text-gold md:col-span-2">{message}</p> : null}
        <button className="btn btn-gold w-fit" disabled={pending} type="submit">Save desk rules</button>
      </form>
      <aside className="panel p-5">
        <p className="label">Sample book</p>
        <h2 className="serif mt-2 text-3xl">Reset the desk</h2>
        <p className="mt-3 text-sm leading-6 text-muted">
          This restores Lerato Mokoena’s sample journal, accounts, alerts and the first report. Your edits on this workspace will be replaced.
        </p>
        <button
          className="btn btn-ghost mt-5"
          type="button"
          onClick={() => {
            if (confirm("Replace the current desk with the original sample book?")) {
              start(async () => { await resetDemo(); });
            }
          }}
        >
          Reset sample data
        </button>
        <p className="mt-5 text-xs leading-5 text-muted">Timezone is fixed to Africa/Johannesburg. South Africa does not observe daylight saving, so SAST is UTC+2 all year.</p>
      </aside>
    </div>
  );
}
