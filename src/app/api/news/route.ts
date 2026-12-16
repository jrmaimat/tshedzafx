import { NextResponse } from "next/server";

const SYMBOLS_BY_CURRENCY: Record<string, string[]> = {
  USD: ["XAUUSD", "USD/JPY", "NAS100", "EURUSD", "US30"],
  EUR: ["EURUSD"],
  JPY: ["USD/JPY"],
  GBP: ["GBPJPY", "GBPCAD"],
  CAD: ["GBPCAD"],
};

type FmpEvent = {
  date?: string;
  country?: string;
  event?: string;
  currency?: string;
  previous?: string | number | null;
  estimate?: string | number | null;
  actual?: string | number | null;
  impact?: string;
  unit?: string | null;
};

function dateOnly(date: Date) {
  return date.toISOString().slice(0, 10);
}

export async function GET(request: Request) {
  const apiKey = process.env.FMP_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      { error: "FMP_API_KEY is not configured in Vercel." },
      { status: 500 },
    );
  }

  const url = new URL(request.url);
  const requestedDays = Number(url.searchParams.get("days") ?? 14);
  const days =
    Number.isFinite(requestedDays) && requestedDays >= 1
      ? Math.min(Math.floor(requestedDays), 30)
      : 14;

  const start = new Date();
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + days);

  const from = dateOnly(start);
  const to = dateOnly(end);

  try {
    const providerUrl =
      "https://financialmodelingprep.com/stable/economic-calendar" +
      `?from=${from}&to=${to}&apikey=${encodeURIComponent(apiKey)}`;

    const response = await fetch(providerUrl, {
      next: { revalidate: 900 },
    });

    const data: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      console.error("Economic calendar provider error:", response.status, data);

      return NextResponse.json(
        {
          error:
            "The calendar provider could not supply events. Check that your FMP plan includes Economic Calendar.",
        },
        { status: 502 },
      );
    }

    if (!Array.isArray(data)) {
      return NextResponse.json(
        { error: "The calendar provider returned an unexpected response." },
        { status: 502 },
      );
    }

    const events = (data as FmpEvent[]).flatMap((row, index) => {
      const currency = (row.currency ?? "").trim().toUpperCase();
      const symbols = SYMBOLS_BY_CURRENCY[currency];

      // Hide events that do not affect your seven instruments.
      if (!symbols || !row.date) return [];

      return [
        {
          id: `${row.date}-${row.event ?? "event"}-${index}`,
          date: row.date,
          country: row.country ?? "",
          currency,
          event: row.event ?? "Economic event",
          impact: row.impact ?? "Unknown",
          symbols,
          previous: row.previous ?? null,
          forecast: row.estimate ?? null,
          actual: row.actual ?? null,
          unit: row.unit ?? "",
        },
      ];
    });

    events.sort((a, b) => a.date.localeCompare(b.date));

    return NextResponse.json({ from, to, events });
  } catch (error) {
    console.error("Economic calendar request failed:", error);

    return NextResponse.json(
      { error: "Could not connect to the economic-calendar provider." },
      { status: 502 },
    );
  }
}
