"use client";

import { useMemo, useState } from "react";
import { displayMoney, signedMoney } from "@/lib/format";
import { INSTRUMENTS, formatPrice, positionSize } from "@/lib/market";

export function Calculators({
  base,
  usdZar,
  referenceBalance,
  riskPercent,
}: {
  base: string;
  usdZar: number;
  referenceBalance: number;
  riskPercent: number;
}) {
  const [symbol, setSymbol] = useState("EUR/USD");
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [balance, setBalance] = useState(String(referenceBalance));
  const [currency, setCurrency] = useState<"ZAR" | "USD">(base === "USD" ? "USD" : "ZAR");
  const [risk, setRisk] = useState(String(riskPercent));
  const [entry, setEntry] = useState("1.08500");
  const [stop, setStop] = useState("1.08300");
  const [target, setTarget] = useState("1.08900");

  const result = useMemo(() => {
    const entryN = Number(entry);
    const stopN = Number(stop);
    const targetN = Number(target);
    const balanceN = Number(balance);
    const riskN = Number(risk);
    if (!entryN || !stopN || !balanceN || !riskN) return null;
    return positionSize({
      symbol,
      balance: balanceN,
      balanceCurrency: currency,
      usdZar,
      riskPercent: riskN,
      entry: entryN,
      stop: stopN,
      target: targetN || null,
      side,
    });
  }, [balance, currency, entry, risk, side, stop, symbol, target, usdZar]);

  const spec = INSTRUMENTS.find((item) => item.symbol === symbol);

  return (
    <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
      <form className="panel grid gap-3 p-5 md:grid-cols-2" onSubmit={(event) => event.preventDefault()}>
        <label className="text-sm md:col-span-2">
          <span className="label">Instrument</span>
          <select className="field mt-2" value={symbol} onChange={(event) => setSymbol(event.target.value)}>
            {INSTRUMENTS.map((item) => (
              <option key={item.symbol} value={item.symbol}>{item.symbol} · {item.name}</option>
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
          <span className="label">Balance currency</span>
          <select className="field mt-2" value={currency} onChange={(event) => setCurrency(event.target.value as "ZAR" | "USD")}>
            <option value="ZAR">ZAR</option>
            <option value="USD">USD</option>
          </select>
        </label>
        <NumberField label="Account balance" value={balance} onChange={setBalance} />
        <NumberField label="Risk %" value={risk} onChange={setRisk} />
        <NumberField label="Entry" value={entry} onChange={setEntry} />
        <NumberField label="Stop" value={stop} onChange={setStop} />
        <NumberField label="Target" value={target} onChange={setTarget} />
        <p className="md:col-span-2 text-xs leading-5 text-muted">
          Worked example: R50,000 at 1% risks R500. On EUR/USD, 1.08500 to 1.08300 is 20 pips. The lot size is the amount that loses about R500 if the stop is hit. USD/ZAR used for conversion: {usdZar.toFixed(2)}.
        </p>
      </form>
      <aside className="panel p-5">
        <p className="label">Position size</p>
        <h2 className="serif mt-2 text-4xl">{result ? result.lots.toFixed(2) : "—"}</h2>
        <p className="text-sm text-muted">{spec?.market === "stocks" ? "shares" : spec?.market === "crypto" ? "units" : spec?.market === "indices" ? "contracts" : "lots"}</p>
        <dl className="mt-6 space-y-3 text-sm">
          <Line k="Planned risk" v={result ? displayMoney(result.riskUsd, currency === "ZAR" ? "ZAR" : "USD", currency === "ZAR" ? usdZar : 1) : "—"} />
          <Line k="Stop" v={result ? `${result.pips.toFixed(1)} pips · ${result.stopDistance.toFixed(spec?.digits ?? 2)}` : "—"} />
          <Line k="Pip value / lot" v={result ? `$${result.pipValuePerLot.toFixed(2)}` : "—"} />
          <Line k="Potential profit" v={result?.rewardUsd != null ? signedMoney(result.rewardUsd, currency === "ZAR" ? "ZAR" : "USD", currency === "ZAR" ? usdZar : 1) : "—"} />
          <Line k="Reward to risk" v={result?.rr ? `${result.rr.toFixed(2)} R` : "—"} />
          <Line k="Quote" v={spec ? `${formatPrice(symbol, spec.anchor)} modeled anchor` : "—"} />
        </dl>
        <div className="mt-6 rounded-2xl border border-white/10 p-4 text-xs leading-5 text-muted">
          Pip size for {symbol} is {spec?.pip}. Contract size is {spec?.contract.toLocaleString("en-ZA")}. Quote currency is {spec?.quote}. A cross that is not USD-quoted is converted at the exit price. This calculator does not include commission unless you reduce the risk amount yourself.
        </div>
      </aside>
      <section className="panel p-5 lg:col-span-2">
        <p className="label">Contract card</p>
        <div className="mt-4 overflow-x-auto">
          <table className="data min-w-[640px]">
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Market</th>
                <th>Pip</th>
                <th>Contract</th>
                <th>Quote</th>
              </tr>
            </thead>
            <tbody>
              {INSTRUMENTS.map((item) => (
                <tr key={item.symbol}>
                  <td className="mono">{item.symbol}</td>
                  <td>{item.market}</td>
                  <td className="mono">{item.pip}</td>
                  <td className="mono">{item.contract.toLocaleString("en-ZA")}</td>
                  <td>{item.quote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="text-sm">
      <span className="label">{label}</span>
      <input className="field mt-2" value={value} onChange={(event) => onChange(event.target.value)} inputMode="decimal" />
    </label>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-white/10 pb-2">
      <dt className="text-muted">{k}</dt>
      <dd className="mono text-right">{v}</dd>
    </div>
  );
}
