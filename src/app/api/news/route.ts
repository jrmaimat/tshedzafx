import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

// Economic news mapping for the seven supported instruments.
const SYMBOLS_BY_CURRENCY: Record<string, string[]> = {
  USD: ["XAUUSD", "USD/JPY", "NAS100", "EUR/USD"],
  EUR: ["EUR/USD"],
  JPY: ["USD/JPY", "GBP/JPY", "CHF/JPY"],
  GBP: ["GBP/JPY", "GBP/CAD"],
  CAD: ["GBP/CAD"],
  CHF: ["CHF/JPY"],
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
  // Require authentication before contacting the provider.
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        {
          error: "Authentication required.",
        },
        { status: 401 }
      );
    }
  } catch {
    console.error("News authentication check failed.");

    return NextResponse.json(
      {
        error: "Unable to verify your session.",
      },
      { status: 500 }
    );
  }

  // Access the provider key on the server only.
  const apiKey = process.env.FMP_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      {
        error: "The economic calendar is currently unavailable.",
      },
      { status: 503 }
    );
  }

  try {
    // Read and validate the requested date range.
    const url = new URL(request.url);

    const requestedDays = Number(
      url.searchParams.get("days") ?? 14
    );

    const days =
      Number.isFinite(requestedDays) && requestedDays >= 1
        ? Math.min(Math.floor(requestedDays), 30)
        : 14;

    const start = new Date();
    const end = new Date(start);

    end.setUTCDate(end.getUTCDate() + days);

    const from = dateOnly(start);
    const to = dateOnly(end);

    // Request economic calendar information.
    const providerUrl =
      "https://financialmodelingprep.com/stable/economic-calendar" +
      `?from=${from}&to=${to}&apikey=${encodeURIComponent(apiKey)}`;

    const response = await fetch(providerUrl, {
      next: {
        revalidate: 900,
      },
      signal: AbortSignal.timeout(15000),
    });

    // Do not expose provider response bodies or API credentials.
    if (!response.ok) {
      console.error(
        "Economic calendar provider returned status:",
        response.status
      );

      return NextResponse.json(
        {
          error:
            "The economic calendar provider could not supply events.",
        },
        { status: 502 }
      );
    }

    const data: unknown = await response
      .json()
      .catch(() => null);

    if (!Array.isArray(data)) {
      return NextResponse.json(
        {
          error:
            "The calendar provider returned an unexpected response.",
        },
        { status: 502 }
      );
    }

    // Filter economic events for supported instruments.
    const events = (data as FmpEvent[]).flatMap(
      (row, index) => {
        if (
          !row ||
          typeof row !== "object" ||
          typeof row.currency !== "string" ||
          typeof row.date !== "string" ||
          !row.date.trim()
        ) {
          return [];
        }

        const currency = row.currency
          .trim()
          .toUpperCase();

        const symbols = SYMBOLS_BY_CURRENCY[currency];

        if (!Array.isArray(symbols)) {
          return [];
        }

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
      }
    );

    // Display events in chronological order.
    events.sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    return NextResponse.json(
      {
        from,
        to,
        events,
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch {
    console.error("Economic calendar request failed.");

    return NextResponse.json(
      {
        error:
          "Could not connect to the economic calendar provider.",
      },
      { status: 502 }
    );
  }
}
