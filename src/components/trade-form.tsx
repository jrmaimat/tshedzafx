"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { deleteTrade, saveTrade, updateAccountBalance } from "@/lib/actions";
import { CATEGORIES, EMOTIONS, GRADES, SESSIONS } from "@/lib/constants";
import { nowSastFields, signedMoney, toSastFields } from "@/lib/format";
import { INSTRUMENTS, pnlUsd } from "@/lib/market";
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
  accounts: AccountView[];
  strategies: StrategyView[];
  trade?: TradeView;
  base: string;
  usdZar: number;
  referenceBalance: number;
};


export function TradeForm({ accounts, strategies, trade, base, usdZar }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [accountId, setAccountId] = useState(String(trade?.accountId ?? accounts[0]?.id ?? ""));
  const selectedAccount = accounts.find((item) => item.id === Number(accountId)) ?? accounts[0];
  const [balance, setBalance] = useState(String(selectedAccount?.balance ?? 0));
  const [riskPercent, setRiskPercent] = useState("1");
  const [balanceMessage, setBalanceMessage] = useState("");
  const riskAmountAccount = Math.max(0, Number(balance) || 0) * Math.max(0, Number(riskPercent) || 0) / 100;
  const riskAmountUsd = selectedAccount?.currency === "ZAR" ? riskAmountAccount / usdZar : riskAmountAccount;
  const [shot, setShot] = useState<string | null>(trade?.screenshot ?? null);
  const opened = trade ? toSastFields(trade.openedAt) : nowSastFields();
  const closed = trade?.closedAt ? toSastFields(trade.closedAt) : opened;
 const [symbol, setSymbol] = useState(trade?.symbol ?? "XAUUSD");
  const [entryPrice, setEntryPrice] = useState(trade?.entryPrice ? String(trade.entryPrice) : "");
  const [exitPrice, setExitPrice] = useState(trade?.exitPrice ? String(trade.exitPrice) : "");
  const [liveQuote, setLiveQuote] = useState<{ bid: number; ask: number; timestamp: number } | null>(null);
  const [quoteError, setQuoteError] = useState("");
  const [side, setSide] = useState<"buy" | "sell">(trade?.side ?? "buy");
  const [exitType, setExitType] = useState<"SL" | "TP" | "RUNNING">(trade?.exitType ?? "RUNNING");
  const [stop, setStop] = useState(String(trade?.stopAmount ?? 0));
  const [target, setTarget] = useState(String(trade?.targetAmount ?? 0));
  const [size, setSize] = useState(String(trade?.size ?? 0.14));
  const [commission, setCommission] = useState(String(trade?.commission ?? 0));
  const [swap, setSwap] = useState(String(trade?.swap ?? 0));

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setInterval> | undefined;
    const loadQuote = async () => {
      try {
        const response = await fetch(`/api/market/quote?symbol=${encodeURIComponent(symbol)}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Live quote unavailable.");
        if (active) {
          setLiveQuote({ bid: data.bid, ask: data.ask, timestamp: data.timestamp });
          setQuoteError("");
        }
      } catch (error) {
        if (active) setQuoteError(error instanceof Error ? error.message : "Live quote unavailable.");
      }
    };
    setLiveQuote(null);
    void loadQuote();
    timer = setInterval(loadQuote, 15000);
    return () => { active = false; if (timer) clearInterval(timer); };
  }, [symbol]);

  const liveMark = liveQuote ? (side === "buy" ? liveQuote.bid : liveQuote.ask) : null;
  const runningPnl = liveMark && Number(entryPrice) > 0 && Number(size) > 0
    ? pnlUsd(symbol, side, Number(entryPrice), liveMark, Number(size)) - Math.max(0, Number(commission) || 0) + (Number(swap) || 0)
    : null;

  const preview = useMemo(() => {
    const stopN = Number(stop) || 0;
    const targetN = Number(target) || 0;
    const commissionN = Math.max(0, Number(commission) || 0);
    const swapN = Number(swap) || 0;
    const spec = INSTRUMENTS.find((item) => item.symbol === symbol);
    if (!spec) return null;
    const net = exitType === "SL"
      ? -stopN - commissionN + swapN
      : exitType === "TP"
        ? targetN - commissionN + swapN
        : null;
    return { spec, net };
  }, [commission, exitType, stop, swap, symbol, target]);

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
        accountId: Number(accountId),
        strategyId: formData.get("strategyId") ? Number(formData.get("strategyId")) : null,
        symbol,
        side,
        exitType,
        entryPrice: Number(entryPrice),
        exitPrice: exitType === "RUNNING" ? null : Number(exitPrice),
        stopAmount: riskAmountUsd,
        targetAmount: Math.max(0, Number(target) || 0),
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
        commission: Math.max(0, Number(commission) || 0),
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
        <section className="rounded-2xl border border-gold/30 bg-gold/5 p-4 md:col-span-2">
          <div className="mb-3">
            <p className="label">Account balance & risk settings</p>
            <p className="mt-1 text-xs text-muted">Enter the balance currently shown by your broker. Closed trade results will then update this journal balance.</p>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <label className="text-sm">
              <span className="label">Current balance ({selectedAccount?.currency ?? "USD"})</span>
              <input className="field mt-2" value={balance} onChange={(event) => { setBalance(event.target.value); setBalanceMessage(""); }} inputMode="decimal" />
            </label>
            <label className="text-sm">
              <span className="label">Risk per trade (%)</span>
              <select className="field mt-2" value={riskPercent} onChange={(event) => setRiskPercent(event.target.value)}>
                <option value="0.5">0.5%</option><option value="0.75">0.75%</option><option value="1">1%</option><option value="1.5">1.5%</option><option value="2">2%</option>
              </select>
            </label>
            <div className="text-sm">
              <span className="label">Calculated risk amount</span>
              <p className="mono mt-2 rounded-xl border border-white/10 px-3 py-3">{selectedAccount?.currency ?? "USD"} {riskAmountAccount.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-ghost" disabled={pending || !selectedAccount || !(Number(balance) > 0)} onClick={() => {
              if (!selectedAccount) return;
              setBalanceMessage("");
              start(async () => {
                const result = await updateAccountBalance(selectedAccount.id, Number(balance));
                if (!result.ok) { setError(result.error); return; }
                setBalanceMessage("Balance updated.");
                router.refresh();
              });
            }}>Save current balance</button>
            {balanceMessage ? <span className="text-xs text-emerald-400">{balanceMessage}</span> : null}
          </div>
        </section>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="text-sm">
            <span className="label">Account</span>
            <select name="accountId" className="field mt-2" value={accountId} onChange={(event) => { const nextId = event.target.value; setAccountId(nextId); const nextAccount = accounts.find((item) => item.id === Number(nextId)); setBalance(String(nextAccount?.balance ?? 0)); setBalanceMessage(""); }}>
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
          <Field label="Entry price" value={entryPrice} onChange={setEntryPrice} />
          <label className="text-sm">
            <span className="label">Exit type</span>
            <select className="field mt-2" value={exitType} onChange={(event) => setExitType(event.target.value as "SL" | "TP" | "RUNNING")}>
              <option value="RUNNING">Running</option>
              <option value="SL">Stop loss</option>
              <option value="TP">Take profit</option>
            </select>
          </label>
          <label className="text-sm">
            <span className="label">Size</span>
            <input className="field mt-2" value={size} onChange={(event) => setSize(event.target.value)} inputMode="decimal" />
          </label>
          <div className="text-sm"><span className="label">Risk amount (calculated)</span><p className="field mt-2">{signedMoney(riskAmountUsd, base, usdZar)}</p></div>
          {exitType !== "RUNNING" ? <Field label="Actual exit price" value={exitPrice} onChange={setExitPrice} /> : null}
          <Field label="Target amount, USD" value={target} onChange={setTarget} />
          <Field label="Commission, USD" value={commission} onChange={setCommission} />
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
          <textarea name="notes" className="field mt-2 min-h-24" defaultValue={trade?.notes ?? "Record the reason, not just the result."} />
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
        <dl className="mt-5 space-y-3 text-sm">
          <Row k="Instrument" v={preview?.spec.name ?? symbol} />
          <Row k="Exit type" v={exitType} />
          <Row k="Entry price" v={entryPrice || "Enter entry price"} />
          <Row k="Live bid / ask" v={liveQuote ? `${liveQuote.bid} / ${liveQuote.ask}` : "Waiting for quote"} />
          <Row k="Live quote" v={quoteError || (liveQuote ? new Date(liveQuote.timestamp).toLocaleTimeString() : "Connecting")} />
          <Row k="Account balance" v={`${selectedAccount?.currency ?? ""} ${Number(balance || 0).toLocaleString()}`} />
          <Row k="Risk budget" v={signedMoney(riskAmountUsd, base, usdZar)} />
          <Row k="Target amount" v={signedMoney(Number(target) || 0, base, usdZar)} />
          <Row k="Marked result" v={exitType === "RUNNING" ? (runningPnl == null ? "Waiting for live price" : signedMoney(runningPnl, base, usdZar)) : (Number(exitPrice) > 0 && Number(entryPrice) > 0 ? signedMoney(pnlUsd(symbol, side, Number(entryPrice), Number(exitPrice), Number(size)) - Math.max(0, Number(commission) || 0) + (Number(swap) || 0), base, usdZar) : "Enter exit price")} />
        </dl>
        <p className="mt-5 text-xs leading-5 text-muted">
          Live quotes refresh every 15 seconds while this form is open. Buy positions are marked at bid and sell positions at ask. The saved entry price is never replaced by a live quote.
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
