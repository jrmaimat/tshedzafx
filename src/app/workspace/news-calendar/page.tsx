"use client";

import { useEffect, useMemo, useState } from "react";
import { PageIntro } from "@/components/ui";

type EconomicEvent = {
  id: string;
  date: string;
  country: string;
  currency: string;
  event: string;
  impact: string;
  symbols: string[];
  previous: string | number | null;
  forecast: string | number | null;
  actual: string | number | null;
  unit: string;
};

type ApiResponse = {
  events?: EconomicEvent[];
  error?: string;
};

type Group = {
  key: string;
  label: string;
  events: EconomicEvent[];
};

const SYMBOLS = [
  "ALL",
  "XAUUSD",
  "USD/JPY",
  "GBPJPY",
  "NAS100",
  "GBPCAD",
  "EURUSD",
  "US30",
];

function toDate(value: string) {
  const normalized = value.includes("T")
    ? value
    : value.replace(" ", "T");

  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized);
  const date = new Date(hasZone ? normalized : `${normalized}Z`);

  return Number.isNaN(date.getTime()) ? null : date;
}

function dayKey(date: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Johannesburg",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const value = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${value("year")}-${value("month")}-${value("day")}`;
}

function formatDay(date: Date) {
  return new Intl.DateTimeFormat("en-ZA", {
    timeZone: "Africa/Johannesburg",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatTime(date: Date) {
  return new Intl.DateTimeFormat("en-ZA", {
    timeZone: "Africa/Johannesburg",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function displayValue(
  value: string | number | null,
  unit: string,
) {
  if (value === null || value === "") return "—";
  return `${value}${unit}`;
}

export default function NewsCalendarPage() {
  const [days, setDays] = useState(14);
  const [symbol, setSymbol] = useState("ALL");
  const [events, setEvents] = useState<EconomicEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError("");

    fetch(`/api/news?days=${days}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        const body = (await response.json()) as ApiResponse;

        if (!response.ok) {
          throw new Error(body.error ?? "Could not load events.");
        }

        setEvents(body.events ?? []);
      })
      .catch((reason: unknown) => {
        if (
          reason instanceof DOMException &&
          reason.name === "AbortError"
        ) {
          return;
        }

        setError(
          reason instanceof Error
            ? reason.message
            : "Could not load events.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [days]);

  const groups = useMemo(() => {
    const result = new Map<string, Group>();

    for (const event of events) {
      if (symbol !== "ALL" && !event.symbols.includes(symbol)) {
        continue;
      }

      const date = toDate(event.date);
      if (!date) continue;

      const key = dayKey(date);
      const group = result.get(key) ?? {
        key,
        label: formatDay(date),
        events: [],
      };

      group.events.push(event);
      result.set(key, group);
    }

    return [...result.values()].sort((a, b) =>
      a.key.localeCompare(b.key),
    );
  }, [events, symbol]);

  return (
    <div>
      <PageIntro
        kicker="Market context"
        title="News calendar"
        lede="Upcoming economic events filtered to your trading instruments."
      />

      <div className="panel mb-4 grid gap-3 p-4 md:grid-cols-2">
        <label className="text-sm">
          <span className="label">Period</span>
          <select
            className="field mt-2"
            value={days}
            onChange={(event) => setDays(Number(event.target.value))}
          >
            <option value={7}>Next 7 days</option>
            <option value={14}>Next 14 days</option>
            <option value={30}>Next 30 days</option>
          </select>
        </label>

        <label className="text-sm">
          <span className="label">Instrument</span>
          <select
            className="field mt-2"
            value={symbol}
            onChange={(event) => setSymbol(event.target.value)}
          >
            {SYMBOLS.map((item) => (
              <option key={item} value={item}>
                {item === "ALL" ? "All my instruments" : item}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading ? (
        <p className="panel p-5 text-sm text-muted">
          Loading economic events…
        </p>
      ) : null}

      {!loading && error ? (
        <p className="panel p-5 text-sm text-rose">{error}</p>
      ) : null}

      {!loading && !error && groups.length === 0 ? (
        <p className="panel p-5 text-sm text-muted">
          No matching events were found for this period and instrument.
        </p>
      ) : null}

      <div className="space-y-5">
        {groups.map((group) => (
          <section key={group.key} className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <h2 className="font-semibold">{group.label}</h2>
              <span className="text-xs text-muted">
                {group.events.length} events
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="data min-w-[1050px]">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Currency</th>
                    <th>Event</th>
                    <th>Impact</th>
                    <th>Affected pairs</th>
                    <th>Previous</th>
                    <th>Forecast</th>
                    <th>Actual</th>
                  </tr>
                </thead>

                <tbody>
                  {group.events.map((event) => {
                    const date = toDate(event.date);
                    const impact = event.impact.toLowerCase();

                    return (
                      <tr key={event.id}>
                        <td className="mono">
                          {date ? formatTime(date) : event.date}
                        </td>
                        <td>{event.currency}</td>
                        <td>
                          <span className="block">{event.event}</span>
                          <span className="text-xs text-muted">
                            {event.country}
                          </span>
                        </td>
                        <td
                          className={
                            impact === "high"
                              ? "text-rose"
                              : impact === "medium"
                                ? "text-gold"
                                : "text-muted"
                          }
                        >
                          {event.impact}
                        </td>
                        <td>
                          <div className="flex max-w-xs flex-wrap gap-1">
                            {event.symbols.map((item) => (
                              <span
                                key={item}
                                className="rounded-full bg-white/5 px-2 py-1 text-[10px]"
                              >
                                {item}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="mono">
                          {displayValue(event.previous, event.unit)}
                        </td>
                        <td className="mono">
                          {displayValue(event.forecast, event.unit)}
                        </td>
                        <td className="mono">
                          {displayValue(event.actual, event.unit)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>

      <p className="mt-4 text-xs leading-5 text-muted">
        Times shown in SAST. Event data: Financial Modeling Prep economic
        calendar—not Forex Factory. Verify major releases with the original
        source.
      </p>
    </div>
  );
}
