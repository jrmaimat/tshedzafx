"use client";

import { useEffect, useMemo, useState } from "react";
import { displayMoney } from "@/lib/format";
import { INSTRUMENTS } from "@/lib/market";

type AccountCurrency = "USD" | "ZAR";
type Instrument = (typeof INSTRUMENTS)[number];

const CALC_SYMBOLS = [
  "XAUUSD",
  "USD/JPY",
  "GBP/JPY",
  "NAS100",
  "EUR/USD",
  "GBP/CAD",
  "CHF/JPY",
] as const;

const QUOTE_CURRENCIES: Record<string, string> = {
  XAUUSD: "USD",
  "USD/JPY": "JPY",
  "GBP/JPY": "JPY",
  NAS100: "USD",
  "EUR/USD": "USD",
  "GBP/CAD": "CAD",
  "CHF/JPY": "JPY",
};

const calculatorInstruments = CALC_SYMBOLS.map((symbol) =>
  INSTRUMENTS.find((item) => item.symbol === symbol),
).filter((item): item is Instrument => item !== undefined);

function calculatePosition(args: {
  symbol: string;
  balance: number;
  balanceCurrency: AccountCurrency;
  riskPercent: number;
  stopLossPips: number;
  rates: Record<string, number>;
}) {
  const spec = INSTRUMENTS.find(
    (item) => item.symbol === args.symbol,
  );

  if (!spec) return null;

  const {
    balance,
    balanceCurrency,
    riskPercent,
    stopLossPips,
    rates,
  } = args;

  if (
    !Number.isFinite(balance) ||
    !Number.isFinite(riskPercent) ||
    !Number.isFinite(stopLossPips) ||
    balance <= 0 ||
    riskPercent <= 0 ||
    stopLossPips <= 0
  ) {
    return null;
  }

  const quoteCurrency =
    QUOTE_CURRENCIES[args.symbol] ?? spec.quote;

  const accountRate = rates[balanceCurrency];
  const quoteRate = rates[quoteCurrency];

  if (
    typeof accountRate !== "number" ||
    typeof quoteRate !== "number" ||
    !Number.isFinite(accountRate) ||
    !Number.isFinite(quoteRate) ||
    accountRate <= 0 ||
    quoteRate <= 0
  ) {
    return null;
  }

  // Risk in the account currency, converted to USD for the calculation.
  const riskAccount = balance * (riskPercent / 100);
  const riskUsd = riskAccount / accountRate;

  // Contract pip value in the quote currency, converted to USD.
  const pipValuePerLot =
    (spec.contract * spec.pip) / quoteRate;

  const lossPerLot = stopLossPips * pipValuePerLot;

  if (!Number.isFinite(lossPerLot) || lossPerLot <= 0) {
    return null;
  }

  const lots = riskUsd / lossPerLot;

  return {
    lots,
    units: lots * spec.contract,
    riskUsd,
    stopLossPips,
    pipValuePerLot,
  };
}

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
  const [balance, setBalance] = useState(String(referenceBalance));
  const [currency, setCurrency] = useState<AccountCurrency>(
    base === "USD" ? "USD" : "ZAR",
  );
  const [risk, setRisk] = useState(String(riskPercent));
  const [stopLossPips, setStopLossPips] = useState("20");

  const [rates, setRates] = useState<Record<string, number> | null>(
    null,
  );
  const [rateInfo, setRateInfo] = useState("");
  const [rateError, setRateError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadRates() {
      try {
        const response = await fetch("/api/rates", {
          cache: "no-store",
        });

        const data = (await response.json()) as {
          base?: string;
          date?: string;
          source?: string;
          rates?: Record<string, number>;
          error?: string;
        };

        if (!response.ok || data.base !== "USD" || !data.rates) {
          throw new Error(data.error || "Rates unavailable");
        }

        if (!active) return;

        setRates(data.rates);
        setRateInfo(
          `${data.source || "Automatic"} · ${data.date || ""}`,
        );
        setRateError("");
      } catch {
        if (!active) return;

        setRateError(
          "Automatic exchange rates could not be loaded. Refresh to try again.",
        );
      }
    }

    void loadRates();

    return () => {
      active = false;
    };
  }, []);

  const result = useMemo(() => {
    if (!rates) return null;

    return calculatePosition({
      symbol,
      balance: Number(balance),
      balanceCurrency: currency,
      riskPercent: Number(risk),
      stopLossPips: Number(stopLossPips),
      rates,
    });
  }, [balance, currency, rates, risk, stopLossPips, symbol]);

  const spec = INSTRUMENTS.find((item) => item.symbol === symbol);
  const quoteCurrency = spec
    ? QUOTE_CURRENCIES[symbol] ?? spec.quote
    : "—";

  const accountRate = rates?.[currency];
  const quoteRate = rates?.[quoteCurrency];

  const quoteToAccount =
    accountRate && quoteRate ? accountRate / quoteRate : null;

  const displayRate = rates?.ZAR ?? usdZar;
  const moneyRate = currency === "ZAR" ? displayRate : 1;

  return (
    <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
      <form
        className="panel grid gap-3 p-5 md:grid-cols-2"
        onSubmit={(event) => event.preventDefault()}
      >
        <label className="text-sm md:col-span-2">
          <span className="label">Instrument</span>
          <select
            className="field mt-2"
            value={symbol}
            onChange={(event) => setSymbol(event.target.value)}
          >
            {calculatorInstruments.map((item) => (
              <option key={item.symbol} value={item.symbol}>
                {item.symbol} · {item.name}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm">
          <span className="label">Balance currency</span>
          <select
            className="field mt-2"
            value={currency}
            onChange={(event) =>
              setCurrency(event.target.value as AccountCurrency)
            }
          >
            <option value="ZAR">ZAR</option>
            <option value="USD">USD</option>
          </select>
        </label>

        <NumberField
          label="Account balance"
          value={balance}
          onChange={setBalance}
        />

        <NumberField
          label="Risk %"
          value={risk}
          onChange={setRisk}
        />

        <NumberField
          label="Stop-Loss (pips)"
          value={stopLossPips}
          onChange={setStopLossPips}
        />

        <p className="text-xs leading-5 text-muted md:col-span-2">
          {rateError ||
            (rates
              ? `Automatic rates: ${rateInfo}. Enter your stop distance in pips—for example, 20.`
              : "Loading automatic exchange rates…")}
        </p>
      </form>

      <aside className="panel p-5">
        <p className="label">Position size</p>
        <h2 className="serif mt-2 text-4xl">
          {result ? result.lots.toFixed(2) : "—"}
        </h2>
        <p className="text-sm text-muted">
          {spec?.market === "stocks"
            ? "shares"
            : spec?.market === "crypto"
              ? "units"
              : spec?.market === "indices"
                ? "contracts"
                : "lots"}
        </p>

        <dl className="mt-6 space-y-3 text-sm">
          <Line
            k="Risk money"
            v={
              result
                ? displayMoney(
                    result.riskUsd,
                    currency,
                    moneyRate,
                  )
                : "—"
            }
          />
          <Line
            k="Units"
            v={
              result
                ? Math.round(result.units).toLocaleString("en-ZA")
                : "—"
            }
          />
          <Line
            k="Stop-Loss"
            v={
              result
                ? `${result.stopLossPips.toFixed(1)} pips`
                : "—"
            }
          />
          <Line
            k="Pip value / lot"
            v={
              result
                ? displayMoney(
                    result.pipValuePerLot,
                    currency,
                    moneyRate,
                  )
                : "—"
            }
          />
          <Line
            k="Conversion"
            v={
              quoteToAccount !== null
                ? `1 ${quoteCurrency} = ${quoteToAccount.toFixed(
                    quoteToAccount < 0.01 ? 6 : 4,
                  )} ${currency}`
                : "—"
            }
          />
        </dl>

        <div className="mt-6 rounded-2xl border border-white/10 p-4 text-xs leading-5 text-muted">
          Position size = risk money ÷ (Stop-Loss pips × pip value per
          lot). Contract size for {symbol} is{" "}
          {spec?.contract.toLocaleString("en-ZA")}. Quote currency is{" "}
          {quoteCurrency}. Commission is not included.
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
              {calculatorInstruments.map((item) => (
                <tr key={item.symbol}>
                  <td className="mono">{item.symbol}</td>
                  <td>{item.market}</td>
                  <td className="mono">{item.pip}</td>
                  <td className="mono">
                    {item.contract.toLocaleString("en-ZA")}
                  </td>
                  <td>
                    {QUOTE_CURRENCIES[item.symbol] ?? item.quote}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="text-sm">
      <span className="label">{label}</span>
      <input
        className="field mt-2"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        inputMode="decimal"
      />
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
