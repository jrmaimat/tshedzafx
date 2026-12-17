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

function formatConversion(value: number) {
  if (value >= 100) return value.toFixed(2);
  if (value >= 1) return value.toFixed(4);
  return value.toFixed(6);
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
  const defaultCurrency: AccountCurrency =
    base === "USD" ? "USD" : "ZAR";

  const [template, setTemplate] = useState("");
  const [symbol, setSymbol] = useState("EUR/USD");
  const [currency, setCurrency] =
    useState<AccountCurrency>(defaultCurrency);
  const [balance, setBalance] = useState(String(referenceBalance));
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

    const spec = INSTRUMENTS.find(
      (item) => item.symbol === symbol,
    );

    if (!spec) return null;

    const balanceN = Number(balance);
    const riskN = Number(risk);
    const stopN = Number(stopLossPips);
    const accountRate = rates[currency];
    const quoteCurrency =
      QUOTE_CURRENCIES[symbol] ?? spec.quote;
    const quoteRate = rates[quoteCurrency];

    if (
      !Number.isFinite(balanceN) ||
      !Number.isFinite(riskN) ||
      !Number.isFinite(stopN) ||
      balanceN <= 0 ||
      riskN <= 0 ||
      stopN <= 0 ||
      typeof accountRate !== "number" ||
      typeof quoteRate !== "number" ||
      accountRate <= 0 ||
      quoteRate <= 0
    ) {
      return null;
    }

    const riskMoney = balanceN * (riskN / 100);
    const riskUsd = riskMoney / accountRate;

    // Value of one pip for one lot, in the account currency.
    const pipValuePerLot =
      ((spec.contract * spec.pip) / quoteRate) * accountRate;

    const lossPerLot = stopN * pipValuePerLot;

    if (!Number.isFinite(lossPerLot) || lossPerLot <= 0) {
      return null;
    }

    const lots = riskMoney / lossPerLot;

    return {
      riskUsd,
      lots,
      units: lots * spec.contract,
      pipValuePerLot,
    };
  }, [balance, currency, rates, risk, stopLossPips, symbol]);

  const spec = INSTRUMENTS.find(
    (item) => item.symbol === symbol,
  );

  const quoteCurrency = spec
    ? QUOTE_CURRENCIES[symbol] ?? spec.quote
    : "—";

  const accountRate = rates?.[currency];
  const quoteRate = rates?.[quoteCurrency];

  const conversion =
    accountRate && quoteRate
      ? accountRate / quoteRate
      : null;

  const displayRate = rates?.ZAR ?? usdZar;
  const moneyRate = currency === "ZAR" ? displayRate : 1;

  function applyTemplate(value: string) {
    setTemplate(value);

    if (value === "0.5-20") {
      setRisk("0.5");
      setStopLossPips("20");
    }

    if (value === "1-20") {
      setRisk("1");
      setStopLossPips("20");
    }
  }

  function resetValues() {
    setTemplate("");
    setSymbol("EUR/USD");
    setCurrency(defaultCurrency);
    setBalance(String(referenceBalance));
    setRisk(String(riskPercent));
    setStopLossPips("20");
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <form
        className="panel p-5"
        onSubmit={(event) => event.preventDefault()}
      >
        <h2 className="label">Values</h2>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm sm:col-span-2">
            <span className="label">Template:</span>
            <select
              className="field mt-2"
              value={template}
              onChange={(event) =>
                applyTemplate(event.target.value)
              }
            >
              <option value="">Select</option>
              <option value="0.5-20">
                0.5% risk · 20 pips
              </option>
              <option value="1-20">
                1% risk · 20 pips
              </option>
            </select>
          </label>

          <label className="text-sm sm:col-span-2">
            <span className="label">Currency Pair:</span>
            <select
              className="field mt-2"
              value={symbol}
              onChange={(event) =>
                setSymbol(event.target.value)
              }
            >
              {calculatorInstruments.map((item) => (
                <option
                  key={item.symbol}
                  value={item.symbol}
                >
                  {item.symbol} - {item.name}
                </option>
              ))}
            </select>
          </label>

          <label className="text-sm">
            <span className="label">Account Currency:</span>
            <select
              className="field mt-2"
              value={currency}
              onChange={(event) =>
                setCurrency(
                  event.target.value as AccountCurrency,
                )
              }
            >
              <option value="USD">USD</option>
              <option value="ZAR">ZAR</option>
            </select>
          </label>

          <NumberField
            label="Account size:"
            value={balance}
            onChange={setBalance}
          />

          <NumberField
            label="Risk Ratio, %:"
            value={risk}
            onChange={setRisk}
          />

          <label className="text-sm">
            <span className="label">Stop-Loss, pips:</span>
            <input
              className="field mt-2"
              value={stopLossPips}
              onChange={(event) =>
                setStopLossPips(event.target.value)
              }
              inputMode="decimal"
              required
            />
            {stopLossPips.trim() === "" ? (
              <span className="mt-1 block text-xs text-red-400">
                This field is required.
              </span>
            ) : null}
          </label>

          <label className="text-sm">
            <span className="label">Trade size (Lots):</span>
            <input
              className="field mt-2"
              value="1"
              readOnly
              title="One lot is used for pip-value calculations."
            />
          </label>

          <label className="text-sm">
            <span className="label">
              {quoteCurrency}
              {currency}:
            </span>
            <input
              className="field mt-2"
              value={
                conversion !== null
                  ? formatConversion(conversion)
                  : rateError
                    ? "Unavailable"
                    : "Loading…"
              }
              readOnly
            />
          </label>
        </div>

        <p className="mt-4 text-xs leading-5 text-muted">
          {rateError ||
            (rates
              ? `Automatic conversion rates: ${rateInfo}.`
              : "Loading automatic conversion rates…")}
        </p>

        <button
          type="button"
          onClick={resetValues}
          className="mt-5 rounded-xl border border-white/15 px-5 py-2 text-sm"
        >
          Reset
        </button>
      </form>

      <aside className="panel p-5">
        <h2 className="label">Results</h2>

        <div className="mt-5 overflow-x-auto">
          <table className="data min-w-[480px]">
            <thead>
              <tr>
                <th>Money, {currency}</th>
                <th>Units</th>
                <th>Sizing</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="mono">
                  {result
                    ? displayMoney(
                        result.riskUsd,
                        currency,
                        moneyRate,
                      )
                    : "—"}
                </td>
                <td className="mono">
                  {result
                    ? Math.round(
                        result.units,
                      ).toLocaleString("en-ZA")
                    : "—"}
                </td>
                <td className="mono">
                  {result
                    ? `${result.lots.toFixed(2)} Lots`
                    : "—"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <p className="mt-5 text-xs leading-5 text-muted">
          Position size = risk money ÷ (Stop-Loss pips × pip value
          per lot). One standard lot is used for the pip-value
          calculation.
        </p>
      </aside>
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
