"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { deleteTrade, saveTrade } from "@/lib/actions";
import { CATEGORIES, EMOTIONS, GRADES, SESSIONS } from "@/lib/constants";
import { nowSastFields, signedMoney, toSastFields } from "@/lib/format";
import { INSTRUMENTS, formatPrice, pnlUsd, positionSize } from "@/lib/market";

import type { AccountView, StrategyView, TradeView } from "@/lib/types";
const TRADE_SYMBOLS = [
  "XAUUSD",
  "USD/JPY",
  "GBP/JPY",
  "NAS100",
  "EUR/USD",
  "GBP/CAD",
  "CHF/JPY",
] as const;
import type { AccountView, StrategyView, TradeView } from "@/lib/types";

const FORM_SYMBOLS = [
  "XAUUSD",
  "USD/JPY",
  "GBP/JPY",
  "NAS100",
  "EUR/USD",
  "GBP/CAD",
  "CHF/JPY",
] as const;

type Props = {
const TRADE_TIMEFRAMES = ["5m", "30m"] as const;

type Props = {
  accounts: AccountView[];
  strategies: StrategyView[];
  trade?: TradeView;
  base: string;
  usdZar: number;
  referenceBalance: number;
};

export function TradeForm({ accounts, strategies, trade, base, usdZar, referenceBalance }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [shot, setShot] = useState<string | null>(trade?.screenshot ?? null);
  const opened = trade ? toSastFields(trade.openedAt) : nowSastFields();
  const closed = trade?.closedAt ? toSastFields(trade.closedAt) : opened;
 const [symbol, setSymbol] = useState(trade?.symbol ?? "XAUUSD");
  const [side, setSide] = useState<"buy" | "sell">(trade?.side ?? "buy");
  const [status, setStatus] = useState<"open" | "closed">(trade?.status ?? "closed");
  const [entry, setEntry] = useState(String(trade?.entryPrice ?? 1.085));
  const [exit, setExit] = useState(String(trade?.exitPrice ?? 1.089));
  const [stop, setStop] = useState(String(trade?.stopLoss ?? 1.083));
  const [target, setTarget] = useState(String(trade?.takeProfit ?? 1.089));
  const [size, setSize] = useState(String(trade?.size ?? 0.14));
  const [fees, setFees] = useState(String(trade?.fees ?? 3.5));
  const [swap, setSwap] = useState(String(trade?.swap ?? 0));

  const preview = useMemo(() => {
    const entryN = Number(entry);
    const stopN = Number(stop);
    const targetN = Number(target);
    const exitN = Number(exit);
    const sizeN = Number(size);
    if (!entryN || !sizeN || !symbol) return null;
    const spec = INSTRUMENTS.find((item) => item.symbol === symbol);
    if (!spec) return null;
    const sized = stopN
      ? positionSize({
          symbol,
          balance: referenceBalance,
          balanceCurrency: base === "USD" ? "USD" : "ZAR",
          usdZar,
          riskPercent: 1,
          entry: entryN,
          stop: stopN,
          target: targetN || null,
          side,
        })
      : null;
    const gross = status === "closed" && exitN ? pnlUsd(symbol, side, entryN, exitN, sizeN) : null;
    const net = gross == null ? null : gross - (Number(fees) || 0) - (Number(swap) || 0);
    const stopWrong = stopN > 0 && ((side === "buy" && stopN >= entryN) || (side === "sell" && stopN <= entryN));
    return { spec, sized, net, stopWrong };
  }, [base, entry, exit, fees, referenceBalance, side, size, status, stop, swap, symbol, target, usdZar]);

  function onFile(file: File | null) {
    if (!file) {
      setShot(null);
      return;
    }
    if (file.size > 700_000) {
      setError("Screenshot must be under about 650KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setShot(typeof reader.result === "string" ? reader.result : null);
    reader.readAsDataURL(file);
  }

  function onSubmit(formData: FormData) {
    setError("");
    start(async () => {
      const result = await saveTrade({
        id: trade?.id,
        accountId: Number(formData.get("accountId")),
        strategyId: formData.get("strategyId") ? Number(formData.get("strategyId")) : null,
        symbol,
        side,
        status,
        entryPrice: Number(entry),
        exitPrice: status === "closed" ? Number(exit) : null,
        stopLoss: Number(stop) || null,
        takeProfit: Number(target) || null,
        size: Number(size),
        session: String(formData.get("session") || "London"),
        timeframe: String(formData.get("timeframe") || "15m"),
        category: String(formData.get("category") || "Review"),
        emotion: String(formData.get("emotion") || "calm"),
        grade: String(formData.get("grade") || "B"),
        followedPlan: formData.get("followedPlan") === "on",
        openDate: String(formData.get("openDate") || ""),
        openTime: String(formData.get("openTime") || ""),
        closeDate: String(formData.get("closeDate") || ""),
        closeTime: String(formData.get("closeTime") || ""),
        entryReason: String(formData.get("entryReason") || ""),
        exitReason: String(formData.get("exitReason") || ""),
        notes: String(formData.get("notes") || ""),
        screenshot: shot,
        fees: Number(fees) || 0,
        swap: Number(swap) || 0,
      });
      if (!result.ok || !result.id) {
        setError(result.ok ? "The trade did not save." : result.error);
        return;
      }
      router.push(`/workspace/journal/${result.id}`);
      router.refresh();
    });
  }

  return (
    <form action={onSubmit} className="grid gap-5 lg:grid-cols-[1.4fr_0.8fr]">
      <div className="panel space-y-4 p-5">
        {!trade ? (
          <p className="rounded-2xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm leading-6 text-gold">
            Starts from the worked example: buy EUR/USD at 1.08500, stop 1.08300, target 1.08900. Change the fields if this is a different decision.
          </p>
        ) : null}
        <div className="grid gap-3 md:grid-cols-2">
          <label className="text-sm">
            <span className="label">Account</span>
            <select name="accountId" className="field mt-2" defaultValue={trade?.accountId ?? accounts[0]?.id}>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name} · {account.platform}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="label">Strategy</span>
            <select name="strategyId" className="field mt-2" defaultValue={trade?.strategyId ?? strategies.find((item) => item.active)?.id}>
              <option value="">Unassigned</option>
              {strategies.map((strategy) => (
                <option key={strategy.id} value={strategy.id}>
                  {strategy.name}
                  {strategy.active ? "" : " · inactive"}
                </option>
              ))}
            </select>
          </label>
         <label className="text-sm">
  <span className="label">Symbol</span>
  <select
    className="field mt-2"
    value={symbol}
    onChange={(event) => setSymbol(event.target.value)}
  >
    {FORM_SYMBOLS.map((item) => (
      <option key={item} value={item}>
        {item}
      </option>
    ))}
  </select>
</label>
          <label className="text-sm">
            <span className="label">Side</span>
            <select className="field mt-2" value={side} onChange={(event) => setSide(event.target.value as "buy" | "sell")}>
              <option value="buy">Buy</option>
              <option value="sell">Sell</option>
            </select>
          </label>
          <label className="text-sm">
            <span className="label">Status</span>
            <select className="field mt-2" value={status} onChange={(event) => setStatus(event.target.value as "open" | "closed")}>
              <option value="open">Open</option>
              <option value="closed">Closed</option>
            </select>
          </label>
          <label className="text-sm">
            <span className="label">Size</span>
            <input className="field mt-2" value={size} onChange={(event) => setSize(event.target.value)} inputMode="decimal" />
          </label>
          <Field label="Entry" value={entry} onChange={setEntry} />
          <Field label="Stop" value={stop} onChange={setStop} />
          <Field label="Target" value={target} onChange={setTarget} />
          {status === "closed" ? <Field label="Exit" value={exit} onChange={setExit} /> : null}
          <Field label="Fees, USD" value={fees} onChange={setFees} />
          <Field label="Swap, USD" value={swap} onChange={setSwap} />
          <label className="text-sm">
            <span className="label">Session</span>
            <select name="session" className="field mt-2" defaultValue={trade?.session ?? "London"}>
              {SESSIONS.map((session) => (
                <option key={session}>{session}</option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="label">Timeframe</span>
            <select name="timeframe" className="field mt-2" defaultValue={trade?.timeframe ?? "15m"}>
              {["5m", "15m", "1H", "4H", "1D"].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="label">Category</span>
            <select name="category" className="field mt-2" defaultValue={trade?.category ?? "A-setup"}>
              {CATEGORIES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="label">Emotion</span>
            <select name="emotion" className="field mt-2" defaultValue={trade?.emotion ?? "disciplined"}>
              {EMOTIONS.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="label">Grade</span>
            <select name="grade" className="field mt-2" defaultValue={trade?.grade ?? "A"}>
              {GRADES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="flex items-end gap-2 pb-3 text-sm">
            <input type="checkbox" name="followedPlan" defaultChecked={trade?.followedPlan ?? true} />
            Followed the written plan
          </label>
          <label className="text-sm">
            <span className="label">Opened, SAST</span>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <input className="field" type="date" name="openDate" defaultValue={opened.date} />
              <input className="field" type="time" name="openTime" defaultValue={opened.time} />
            </div>
          </label>
          <label className="text-sm">
            <span className="label">Closed, SAST</span>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <input className="field" type="date" name="closeDate" defaultValue={closed.date} />
              <input className="field" type="time" name="closeTime" defaultValue={closed.time} />
            </div>
          </label>
        </div>
        <label className="block text-sm">
          <span className="label">Why the entry</span>
          <textarea name="entryReason" className="field mt-2 min-h-24" defaultValue={trade?.entryReason ?? "Asian range broke and closed outside. Stop beyond the box. Target 2R."} />
        </label>
        <label className="block text-sm">
          <span className="label">Why the exit</span>
          <textarea name="exitReason" className="field mt-2 min-h-20" defaultValue={trade?.exitReason ?? ""} />
        </label>
        <label className="block text-sm">
          <span className="label">Notes</span>
          <textarea name="notes" className="field mt-2 min-h-24" defaultValue={trade?.notes ?? "R50,000 reference, 1% risk is R500. Record the reason, not just the result."} />
        </label>
        <label className="block text-sm">
          <span className="label">Chart screenshot</span>
          <input className="mt-2 block text-sm" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => onFile(event.target.files?.[0] ?? null)} />
        </label>
        {shot ? <img src={shot} alt="Trade chart screenshot" className="max-h-64 rounded-2xl border border-white/10 object-contain" /> : null}
        {error ? <p className="text-sm text-rose">{error}</p> : null}
        <div className="flex flex-wrap gap-3">
          <button className="btn btn-gold" disabled={pending} type="submit">
            {pending ? "Saving" : trade ? "Update trade" : "Save to the journal"}
          </button>
          {trade ? (
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => {
                if (confirm("Delete this trade from the journal?")) {
                  start(async () => {
                    await deleteTrade(trade.id);
                    router.push("/workspace/journal");
                    router.refresh();
                  });
                }
              }}
            >
              Delete
            </button>
          ) : null}
        </div>
      </div>
      <aside className="panel h-fit p-5">
        <p className="label">Before you click</p>
        <h2 className="serif mt-2 text-3xl">The arithmetic</h2>
        {preview?.stopWrong ? (
          <p className="mt-4 text-sm leading-6 text-rose">The stop is on the profitable side of entry. You can still save it. The journal should keep the mistake visible.</p>
        ) : null}
        <dl className="mt-5 space-y-3 text-sm">
          <Row k="Instrument" v={preview?.spec.name ?? symbol} />
          <Row k="Price" v={preview ? formatPrice(symbol, Number(entry) || 0) : "—"} />
          <Row k="1% of reference" v={signedMoney(preview?.sized?.riskUsd ?? 0, base, usdZar)} />
          <Row k="Stop distance" v={preview?.sized ? `${preview.sized.pips.toFixed(1)} pips` : "—"} />
          <Row k="Size for 1% risk" v={preview?.sized ? preview.sized.lots.toFixed(2) : "—"} />
          <Row k="Reward / risk" v={preview?.sized?.rr ? preview.sized.rr.toFixed(2) : "—"} />
          <Row k="Marked result" v={preview?.net == null ? "Open, or no exit yet" : signedMoney(preview.net, base, usdZar)} />
        </dl>
        <p className="mt-5 text-xs leading-5 text-muted">
          P&L is calculated from prices, contract size and costs. It is stored in USD and shown in {base}. This is a planning aid, not a broker fill.
        </p>
      </aside>
    </form>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="text-sm">
      <span className="label">{label}</span>
      <input className="field mt-2" value={value} onChange={(event) => onChange(event.target.value)} inputMode="decimal" />
    </label>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-white/8 pb-2">
      <dt className="text-muted">{k}</dt>
      <dd className="mono text-right">{v}</dd>
    </div>
  );
}
