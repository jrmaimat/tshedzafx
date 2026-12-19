"use client";

import { useMemo, useState, useTransition } from "react";
import {
  deleteAlert,
  saveAlert,
  scanAlerts,
  setAlertStatus,
} from "@/lib/actions";
import { sastStamp } from "@/lib/format";
import { formatPrice, quote } from "@/lib/market";
import type { AlertView } from "@/lib/types";

const SYMBOLS = [
  "XAUUSD",
  "USD/JPY",
  "GBP/JPY",
  "NAS100",
  "EUR/USD",
  "GBP/CAD",
  "CHF/JPY",
];

type AlertFilter =
  | "all"
  | "watching"
  | "paused"
  | "triggered";

const CONDITIONS = [
  {
    value: "above",
    label: "Price above",
    description: "Price is at or above the target.",
    icon: "↑",
  },
  {
    value: "below",
    label: "Price below",
    description: "Price is at or below the target.",
    icon: "↓",
  },
  {
    value: "crosses",
    label: "Price near level",
    description: "Price is within three configured pips of the target.",
    icon: "↔",
  },
];

function conditionLabel(condition: string) {
  return (
    CONDITIONS.find((item) => item.value === condition)
      ?.label || condition
  );
}

function conditionIcon(condition: string) {
  return (
    CONDITIONS.find((item) => item.value === condition)
      ?.icon || "•"
  );
}

function statusLabel(status: string) {
  if (status === "watching") return "Active";
  if (status === "paused") return "Paused";
  if (status === "triggered") return "Triggered";
  return status;
}

function statusStyle(status: string) {
  if (status === "watching") {
    return "border-emerald-400/20 bg-emerald-400/10 text-emerald-400";
  }

  if (status === "triggered") {
    return "border-amber-400/20 bg-amber-400/10 text-amber-300";
  }

  return "border-white/10 bg-white/5 text-slate-400";
}

function getModeledPrice(symbol: string): number | null {
  if (!SYMBOLS.includes(symbol)) {
    return null;
  }

  try {
    const price = quote(symbol);

    return Number.isFinite(price) && price > 0
      ? price
      : null;
  } catch {
    return null;
  }
}

function displayPrice(symbol: string, price: number) {
  if (!Number.isFinite(price)) return "—";

  try {
    return formatPrice(symbol, price);
  } catch {
    return price.toLocaleString("en-US", {
      maximumFractionDigits: 6,
    });
  }
}

export function AlertsBoard({
  alerts,
}: {
  alerts: AlertView[];
}) {
  const [symbol, setSymbol] = useState("XAUUSD");
  const [condition, setCondition] = useState("above");
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");

  const [filter, setFilter] =
    useState<AlertFilter>("all");

  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [pending, start] = useTransition();

  const activeCount = alerts.filter(
    (alert) => alert.status === "watching",
  ).length;

  const pausedCount = alerts.filter(
    (alert) => alert.status === "paused",
  ).length;

  const triggeredCount = alerts.filter(
    (alert) => alert.status === "triggered",
  ).length;

  const currentPrice = getModeledPrice(symbol);

  const targetPrice = Number(price);

  const validTarget =
    price.trim() !== "" &&
    Number.isFinite(targetPrice) &&
    targetPrice > 0;

  const distance =
    currentPrice !== null && validTarget
      ? Math.abs(targetPrice - currentPrice)
      : null;

  const distancePercentage =
    distance !== null && currentPrice !== null
      ? (distance / currentPrice) * 100
      : null;

  const filteredAlerts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return alerts.filter((alert) => {
      const matchesStatus =
        filter === "all" || alert.status === filter;

      const matchesSearch =
        !query ||
        alert.symbol.toLowerCase().includes(query) ||
        alert.symbol
          .replace("/", "")
          .toLowerCase()
          .includes(query.replace("/", "")) ||
        (alert.note || "").toLowerCase().includes(query);

      return matchesStatus && matchesSearch;
    });
  }, [alerts, filter, search]);

  const tabs: {
    value: AlertFilter;
    label: string;
    count: number;
  }[] = [
    {
      value: "all",
      label: "All alerts",
      count: alerts.length,
    },
    {
      value: "watching",
      label: "Active",
      count: activeCount,
    },
    {
      value: "paused",
      label: "Paused",
      count: pausedCount,
    },
    {
      value: "triggered",
      label: "Triggered",
      count: triggeredCount,
    },
  ];

  function clearFeedback() {
    setMessage("");
    setError("");
  }

  function openCreateForm() {
    clearFeedback();
    setPrice("");
    setNote("");
    setCondition("above");
    setShowForm(true);
  }

  function handleCreate() {
    clearFeedback();

    if (!validTarget) {
      setError("Enter a valid target price.");
      return;
    }

    if (!SYMBOLS.includes(symbol)) {
      setError("Choose a supported instrument.");
      return;
    }

    start(async () => {
      try {
        const result = await saveAlert({
          symbol,
          condition,
          targetPrice,
          note: note.trim(),
        });

        if (!result.ok) {
          setError(result.error);
          return;
        }

        setMessage(
          `${symbol} alert created at ${displayPrice(
            symbol,
            targetPrice,
          )}.`,
        );

        setPrice("");
        setNote("");
        setShowForm(false);
        setFilter("all");
        setSearch("");
      } catch {
        setError("Could not create the alert. Please try again.");
      }
    });
  }

  function handleStatus(
    id: number,
    status: "watching" | "paused",
  ) {
    clearFeedback();

    start(async () => {
      try {
        await setAlertStatus(id, status);

        setMessage(
          status === "watching"
            ? "Alert activated."
            : "Alert paused.",
        );
      } catch {
        setError("Could not update the alert.");
      }
    });
  }

  function handleDelete(id: number) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this alert?",
    );

    if (!confirmed) return;

    clearFeedback();

    start(async () => {
      try {
        await deleteAlert(id);
        setMessage("Alert deleted.");
      } catch {
        setError("Could not delete the alert.");
      }
    });
  }

  function handleScan() {
    clearFeedback();

    start(async () => {
      try {
        const result = await scanAlerts();

        if (!result.ok) {
          setError(result.error);
          return;
        }

        setMessage(
          result.message || "Simulated price scan completed.",
        );
      } catch {
        setError("Could not scan alerts.");
      }
    });
  }

  return (
    <div className="space-y-5">
      {/* Dashboard header */}

      <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#10141c]">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 md:p-6">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.22em] text-amber-300">
                TshedzaFx
              </span>

              <span className="rounded-md border border-amber-400/20 bg-amber-400/10 px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-amber-300">
                Simulation
              </span>
            </div>

            <h2 className="text-2xl font-semibold tracking-tight text-white">
              Price alerts
            </h2>

            <p className="mt-2 text-sm text-slate-400">
              Manage your price levels across all seven
              instruments.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateForm}
            disabled={pending}
            className="rounded-xl bg-[#d7b56d] px-5 py-3 text-sm font-semibold text-[#10141c] transition hover:bg-[#e5c783] disabled:opacity-50"
          >
            + Create alert
          </button>
        </div>

        <div className="grid grid-cols-2 border-t border-white/10 md:grid-cols-4">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className="border-b border-r border-white/10 p-5 text-left transition hover:bg-white/[0.03] md:border-b-0"
          >
            <p className="text-xs uppercase tracking-wider text-slate-400">
              Total alerts
            </p>

            <p className="mt-3 text-3xl font-semibold text-white">
              {alerts.length}
            </p>

            <p className="mt-2 text-xs text-slate-500">
              All saved levels
            </p>
          </button>

          <button
            type="button"
            onClick={() => setFilter("watching")}
            className="border-b border-white/10 p-5 text-left transition hover:bg-white/[0.03] md:border-b-0 md:border-r"
          >
            <p className="flex items-center gap-2 text-xs uppercase tracking-wider text-slate-400">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Active
            </p>

            <p className="mt-3 text-3xl font-semibold text-emerald-400">
              {activeCount}
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Awaiting a scan
            </p>
          </button>

          <button
            type="button"
            onClick={() => setFilter("paused")}
            className="border-r border-white/10 p-5 text-left transition hover:bg-white/[0.03]"
          >
            <p className="flex items-center gap-2 text-xs uppercase tracking-wider text-slate-400">
              <span className="h-2 w-2 rounded-full bg-slate-500" />
              Paused
            </p>

            <p className="mt-3 text-3xl font-semibold text-slate-300">
              {pausedCount}
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Temporarily disabled
            </p>
          </button>

          <button
            type="button"
            onClick={() => setFilter("triggered")}
            className="p-5 text-left transition hover:bg-white/[0.03]"
          >
            <p className="flex items-center gap-2 text-xs uppercase tracking-wider text-slate-400">
              <span className="h-2 w-2 rounded-full bg-amber-300" />
              Triggered
            </p>

            <p className="mt-3 text-3xl font-semibold text-amber-300">
              {triggeredCount}
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Reached levels
            </p>
          </button>
        </div>
      </section>

      {/* Connection status */}

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#10141c] px-5 py-4">
        <div className="flex flex-wrap items-center gap-5">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-amber-400" />

            <span className="text-xs text-slate-400">
              Price feed:
            </span>

            <span className="text-xs font-medium text-amber-300">
              Simulated
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-slate-500" />

            <span className="text-xs text-slate-400">
              Email:
            </span>

            <span className="text-xs text-slate-300">
              Not connected
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-slate-500" />

            <span className="text-xs text-slate-400">
              Monitoring:
            </span>

            <span className="text-xs text-slate-300">
              Manual
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={pending || activeCount === 0}
          onClick={handleScan}
          className="rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {pending ? "Processing..." : "Scan simulated prices"}
        </button>
      </section>

      {/* Feedback */}

      {message ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-300"
        >
          <span>{message}</span>

          <button
            type="button"
            onClick={clearFeedback}
            className="text-lg"
          >
            ×
          </button>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-300"
        >
          <span>{error}</span>

          <button
            type="button"
            onClick={clearFeedback}
            className="text-lg"
          >
            ×
          </button>
        </div>
      ) : null}

      {/* Create alert form */}

      {showForm ? (
        <section className="overflow-hidden rounded-2xl border border-amber-300/20 bg-[#10141c]">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
            <div>
              <h3 className="text-lg font-semibold text-white">
                Create alert
              </h3>

              <p className="mt-1 text-xs text-slate-400">
                Configure your instrument and price level.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowForm(false)}
              disabled={pending}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-xl text-slate-400 hover:bg-white/5"
              aria-label="Close alert form"
            >
              ×
            </button>
          </div>

          <form
            className="space-y-5 p-5"
            onSubmit={(event) => {
              event.preventDefault();
              handleCreate();
            }}
          >
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="space-y-5">
                {/* Instrument */}

                <label className="block">
                  <span className="mb-2 block text-xs font-medium uppercase tracking-wider text-slate-400">
                    Instrument
                  </span>

                  <select
                    value={symbol}
                    disabled={pending}
                    onChange={(event) => {
                      setSymbol(event.target.value);
                      setPrice("");
                      clearFeedback();
                    }}
                    className="w-full rounded-xl border border-white/10 bg-[#0b0f16] px-4 py-3 text-sm text-white outline-none focus:border-amber-300/60"
                  >
                    {SYMBOLS.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Condition */}

                <div>
                  <p className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-400">
                    Condition
                  </p>

                  <div className="grid grid-cols-3 gap-2">
                    {CONDITIONS.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        disabled={pending}
                        onClick={() => setCondition(item.value)}
                        className={`rounded-xl border px-2 py-3 text-center transition ${
                          condition === item.value
                            ? "border-amber-300/50 bg-amber-300/10 text-amber-300"
                            : "border-white/10 bg-[#0b0f16] text-slate-400 hover:border-white/20"
                        }`}
                      >
                        <span className="block text-xl">
                          {item.icon}
                        </span>

                        <span className="mt-1 block text-xs font-medium">
                          {item.label}
                        </span>
                      </button>
                    ))}
                  </div>

                  <p className="mt-2 text-xs text-slate-500">
                    {
                      CONDITIONS.find(
                        (item) => item.value === condition,
                      )?.description
                    }
                  </p>
                </div>

                {/* Target price */}

                <label className="block">
                  <span className="mb-2 block text-xs font-medium uppercase tracking-wider text-slate-400">
                    Target price
                  </span>

                  <input
                    type="number"
                    step="any"
                    min="0"
                    required
                    disabled={pending}
                    inputMode="decimal"
                    value={price}
                    onChange={(event) => {
                      setPrice(event.target.value);
                      setError("");
                    }}
                    placeholder="Enter target price"
                    className="w-full rounded-xl border border-white/10 bg-[#0b0f16] px-4 py-3 font-mono text-lg text-white outline-none placeholder:text-sm placeholder:text-slate-600 focus:border-amber-300/60"
                  />
                </label>

                {/* Note */}

                <label className="block">
                  <span className="mb-2 block text-xs font-medium uppercase tracking-wider text-slate-400">
                    Alert message
                  </span>

                  <textarea
                    value={note}
                    disabled={pending}
                    maxLength={500}
                    onChange={(event) =>
                      setNote(event.target.value)
                    }
                    rows={4}
                    placeholder="Example: Check demand zone and liquidity."
                    className="w-full resize-none rounded-xl border border-white/10 bg-[#0b0f16] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-amber-300/60"
                  />

                  <span className="mt-1 block text-right text-xs text-slate-500">
                    {note.length}/500
                  </span>
                </label>
              </div>

              {/* Alert preview */}

              <div className="rounded-2xl border border-white/10 bg-[#0b0f16] p-5">
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-slate-500">
                  Alert preview
                </p>

                <div className="mt-5 flex items-center justify-between gap-3">
                  <h3 className="text-2xl font-semibold text-white">
                    {symbol}
                  </h3>

                  <span className="rounded-lg border border-amber-300/20 bg-amber-300/10 px-3 py-1 text-xs text-amber-300">
                    {conditionLabel(condition)}
                  </span>
                </div>

                <div className="mt-6">
                  <p className="text-xs text-slate-500">
                    Simulated current price
                  </p>

                  <p className="mt-2 break-all font-mono text-3xl font-semibold text-white">
                    {currentPrice !== null
                      ? displayPrice(symbol, currentPrice)
                      : "—"}
                  </p>
                </div>

                <div className="mt-6">
                  <p className="text-xs text-slate-500">
                    Target price
                  </p>

                  <p className="mt-2 break-all font-mono text-3xl font-semibold text-amber-300">
                    {validTarget
                      ? displayPrice(symbol, targetPrice)
                      : "—"}
                  </p>
                </div>

                <div className="mt-6 grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                    <p className="text-xs text-slate-500">
                      Price distance
                    </p>

                    <p className="mt-2 break-all font-mono text-sm text-white">
                      {distance !== null
                        ? displayPrice(symbol, distance)
                        : "—"}
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                    <p className="text-xs text-slate-500">
                      Distance %
                    </p>

                    <p className="mt-2 font-mono text-sm text-white">
                      {distancePercentage !== null
                        ? `${distancePercentage.toFixed(3)}%`
                        : "—"}
                    </p>
                  </div>
                </div>

                <div className="mt-6 space-y-3 border-t border-white/10 pt-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-400">
                      In-app notification
                    </span>

                    <span className="text-emerald-400">
                      Enabled
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-400">
                      Email notification
                    </span>

                    <span className="text-slate-500">
                      Not connected
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-400">
                      Monitoring
                    </span>

                    <span className="text-slate-300">
                      Manual scan
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-400">
                      Time zone
                    </span>

                    <span className="text-slate-300">
                      SAST (UTC+2)
                    </span>
                  </div>
                </div>

                {note.trim() ? (
                  <div className="mt-5 rounded-xl border border-white/10 p-3">
                    <p className="mb-2 text-xs text-slate-500">
                      Message
                    </p>

                    <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-300">
                      {note}
                    </p>
                  </div>
                ) : null}

                <div className="mt-5 rounded-xl border border-amber-400/10 bg-amber-400/5 p-3">
                  <p className="text-xs leading-5 text-amber-200/80">
                    This preview uses simulated prices. Alerts
                    are checked only when you run a manual scan.
                    No email will be sent yet.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-white/10 pt-5">
              <button
                type="button"
                disabled={pending}
                onClick={() => setShowForm(false)}
                className="rounded-xl border border-white/10 px-5 py-3 text-sm text-slate-300 transition hover:bg-white/5"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={pending || !validTarget}
                className="rounded-xl bg-[#d7b56d] px-6 py-3 text-sm font-semibold text-[#10141c] transition hover:bg-[#e5c783] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {pending ? "Creating..." : "Create alert"}
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {/* Alerts list */}

      <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#10141c]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 p-5">
          <div>
            <h3 className="text-lg font-semibold text-white">
              My alerts
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              {filteredAlerts.length} of {alerts.length} alerts
            </p>
          </div>

          <input
            type="search"
            placeholder="Search symbol or message..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#0b0f16] px-4 py-2.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-amber-300/50 sm:w-64"
          />
        </div>

        {/* Filter tabs */}

        <div className="flex gap-2 overflow-x-auto border-b border-white/10 px-4 py-3">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setFilter(tab.value)}
              className={`flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
                filter === tab.value
                  ? "bg-amber-300/10 text-amber-300"
                  : "text-slate-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              {tab.label}

              <span className="rounded-md bg-white/5 px-2 py-0.5 text-xs">
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Empty state */}

        {filteredAlerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03]">
              <svg
                width="30"
                height="30"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-amber-300"
                aria-hidden="true"
              >
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                <path d="M10 21h4" />
              </svg>
            </div>

            <h3 className="mt-5 text-lg font-semibold text-white">
              {alerts.length === 0
                ? "No alerts yet"
                : "No matching alerts"}
            </h3>

            <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">
              {alerts.length === 0
                ? "Create your first price alert and organise your important market levels."
                : "Try another instrument or change your selected filter."}
            </p>

            {alerts.length === 0 ? (
              <button
                type="button"
                onClick={openCreateForm}
                disabled={pending}
                className="mt-6 rounded-xl bg-[#d7b56d] px-5 py-3 text-sm font-semibold text-[#10141c] transition hover:bg-[#e5c783]"
              >
                + Create your first alert
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setFilter("all");
                }}
                className="mt-5 rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {filteredAlerts.map((alert) => {
              const marketPrice = getModeledPrice(
                alert.symbol,
              );

              const target = Number(alert.targetPrice);

              const levelDistance =
                marketPrice !== null &&
                Number.isFinite(target)
                  ? Math.abs(target - marketPrice)
                  : null;

              const percentage =
                levelDistance !== null &&
                marketPrice !== null
                  ? (levelDistance / marketPrice) * 100
                  : null;

              return (
                <article
                  key={alert.id}
                  className="p-5 transition hover:bg-white/[0.015]"
                >
                  {/* Alert heading */}

                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-xl border text-xl ${
                          alert.condition === "above"
                            ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-400"
                            : alert.condition === "below"
                              ? "border-red-400/20 bg-red-400/10 text-red-400"
                              : "border-amber-300/20 bg-amber-300/10 text-amber-300"
                        }`}
                      >
                        {conditionIcon(alert.condition)}
                      </div>

                      <div>
                        <h4 className="text-lg font-semibold text-white">
                          {alert.symbol}
                        </h4>

                        <p className="mt-0.5 text-xs text-slate-400">
                          {conditionLabel(alert.condition)}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`rounded-full border px-3 py-1.5 text-xs font-medium ${statusStyle(
                        alert.status,
                      )}`}
                    >
                      {statusLabel(alert.status)}
                    </span>
                  </div>

                  {/* Price information */}

                  <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <div className="rounded-xl border border-white/5 bg-[#0b0f16] p-3">
                      <p className="text-xs text-slate-500">
                        Simulated price
                      </p>

                      <p className="mt-2 break-all font-mono text-base font-medium text-white">
                        {marketPrice !== null
                          ? displayPrice(
                              alert.symbol,
                              marketPrice,
                            )
                          : "—"}
                      </p>
                    </div>

                    <div className="rounded-xl border border-white/5 bg-[#0b0f16] p-3">
                      <p className="text-xs text-slate-500">
                        Target price
                      </p>

                      <p className="mt-2 break-all font-mono text-base font-medium text-amber-300">
                        {displayPrice(alert.symbol, target)}
                      </p>
                    </div>

                    <div className="rounded-xl border border-white/5 bg-[#0b0f16] p-3">
                      <p className="text-xs text-slate-500">
                        Price distance
                      </p>

                      <p className="mt-2 break-all font-mono text-base text-slate-200">
                        {levelDistance !== null
                          ? displayPrice(
                              alert.symbol,
                              levelDistance,
                            )
                          : "—"}
                      </p>
                    </div>

                    <div className="rounded-xl border border-white/5 bg-[#0b0f16] p-3">
                      <p className="text-xs text-slate-500">
                        Distance %
                      </p>

                      <p className="mt-2 font-mono text-base text-slate-200">
                        {percentage !== null
                          ? `${percentage.toFixed(3)}%`
                          : "—"}
                      </p>
                    </div>
                  </div>

                  {/* Alert note */}

                  {alert.note ? (
                    <div className="mt-4 rounded-xl border border-white/5 bg-white/[0.02] px-4 py-3">
                      <p className="mb-1 text-xs text-slate-500">
                        Message
                      </p>

                      <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-300">
                        {alert.note}
                      </p>
                    </div>
                  ) : null}

                  {/* Time and controls */}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500">
                        Created {sastStamp(alert.createdAt)}
                      </p>

                      {alert.triggeredAt ? (
                        <p className="text-xs text-amber-300">
                          Triggered{" "}
                          {sastStamp(alert.triggeredAt)}
                        </p>
                      ) : null}

                      <p className="text-xs text-slate-500">
                        In-app notification · SAST
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {alert.status === "watching" ? (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() =>
                            handleStatus(alert.id, "paused")
                          }
                          className="rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/5 disabled:opacity-40"
                        >
                          Ⅱ Pause
                        </button>
                      ) : null}

                      {alert.status === "paused" ? (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() =>
                            handleStatus(
                              alert.id,
                              "watching",
                            )
                          }
                          className="rounded-lg border border-emerald-400/20 bg-emerald-400/5 px-4 py-2 text-xs font-medium text-emerald-400 transition hover:bg-emerald-400/10 disabled:opacity-40"
                        >
                          ▶ Resume
                        </button>
                      ) : null}

                      {alert.status === "triggered" ? (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() =>
                            handleStatus(
                              alert.id,
                              "watching",
                            )
                          }
                          className="rounded-lg border border-amber-300/20 bg-amber-300/5 px-4 py-2 text-xs font-medium text-amber-300 transition hover:bg-amber-300/10 disabled:opacity-40"
                        >
                          ↻ Rearm
                        </button>
                      ) : null}

                      <button
                        type="button"
                        disabled={pending}
                        onClick={() =>
                          handleDelete(alert.id)
                        }
                        className="rounded-lg border border-red-400/20 bg-red-400/5 px-4 py-2 text-xs font-medium text-red-400 transition hover:bg-red-400/10 disabled:opacity-40"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Disclaimer */}

      <div className="rounded-xl border border-white/5 bg-white/[0.015] px-5 py-4">
        <p className="text-xs leading-5 text-slate-500">
          Price alerts are reminders, not trading orders.
          This dashboard currently uses simulated prices and
          manual monitoring. Triggered alerts remain visible
          until they are rearmed or deleted.
        </p>
      </div>
    </div>
  );
}
