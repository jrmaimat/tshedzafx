const REQUIRED_CURRENCIES = [
  "USD",
  "ZAR",
  "JPY",
  "CAD",
  "CHF",
  "EUR",
  "GBP",
  "NZD",
] as const;

type FrankfurterResponse = {
  base: string;
  date: string;
  rates: Record<string, number>;
};

export async function GET() {
  try {
    const response = await fetch(
      "https://api.frankfurter.app/latest?from=USD&to=ZAR,JPY,CAD,CHF,EUR,GBP,NZD",
      {
        next: { revalidate: 3600 },
      },
    );

    if (!response.ok) {
      throw new Error(`Rates provider returned ${response.status}`);
    }

    const data = (await response.json()) as FrankfurterResponse;

    if (data.base !== "USD" || !data.rates) {
      throw new Error("Rates provider returned an invalid response");
    }

    const rates: Record<string, number> = { USD: 1 };

    for (const currency of REQUIRED_CURRENCIES) {
      if (currency === "USD") continue;

      const rate = data.rates[currency];

      if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) {
        throw new Error(`Missing exchange rate for ${currency}`);
      }

      rates[currency] = rate;
    }

    return Response.json({
      base: "USD",
      date: data.date,
      source: "Frankfurter",
      rates,
    });
  } catch {
    return Response.json(
      { error: "Automatic exchange rates are temporarily unavailable." },
      { status: 502 },
    );
  }
}
