export type CalendarEvent = {
  title: string;
  country: string;
  date: string;
  impact: string;
  forecast: string;
  previous: string;
  actual?: string;
};

const FEED = "https://nfs.faireconomy.media/ff_calendar_thisweek.json";

export async function fetchCalendar(): Promise<CalendarEvent[]> {
  const res = await fetch(FEED, {
    next: { revalidate: 1800 }, // cache 30 minutes; the feed asks not to be hit often
    headers: { "User-Agent": "TshedzaFx desk (calendar reader)" },
  });
  if (!res.ok) throw new Error(`Calendar feed returned ${res.status}`);
  return (await res.json()) as CalendarEvent[];
}

const EXPLANATIONS: { match: RegExp; what: string; typical: string }[] = [
  {
    match: /non-farm|nfp|payroll/i,
    what: "US jobs created in the month, excluding farms. A core read on the US economy.",
    typical: "A number well above forecast has often supported the US dollar and pressured gold in the first minutes; well below has often done the opposite. The first move frequently reverses once the revisions and wage figures are read.",
  },
  {
    match: /cpi|inflation|ppi/i,
    what: "A measure of inflation. Central banks watch it when deciding interest rates.",
    typical: "Hotter than forecast has often lifted the currency as traders expect rates to stay higher; cooler than forecast has often weakened it. Gold and indices tend to move the other way to the dollar.",
  },
  {
    match: /interest rate|rate decision|fomc|cash rate|bank rate|refinancing/i,
    what: "The central bank sets its policy interest rate and usually explains its outlook.",
    typical: "The decision itself is often priced in. The bigger moves usually come from the statement and press conference: whether the bank sounds ready to raise, hold or cut next.",
  },
  {
    match: /gdp/i,
    what: "Total economic output for the quarter.",
    typical: "Stronger than expected growth has often supported the currency; weaker has often weighed on it. Reactions are usually smaller than for CPI or rate decisions.",
  },
  {
    match: /pmi/i,
    what: "A survey of purchasing managers. Above 50 suggests expansion, below 50 contraction.",
    typical: "Surprises versus forecast can move the currency briefly; the reaction fades quickly if nothing else is on the calendar.",
  },
  {
    match: /unemployment|jobless|claims/i,
    what: "How many people are out of work or claiming benefits.",
    typical: "Rising unemployment has often weakened the currency; falling has often supported it. Weekly claims matter less than the monthly figure.",
  },
  {
    match: /retail sales/i,
    what: "Consumer spending in shops and online.",
    typical: "Strong spending has often supported the currency and stock indices; weak spending has often done the reverse.",
  },
  {
    match: /speaks|speech|testif|press conference/i,
    what: "A central banker is speaking. There is no scheduled number, only tone.",
    typical: "Markets react to hints about future rate moves. These are unpredictable and can cause sharp spikes with no warning.",
  },
];

function explain(title: string) {
  const found = EXPLANATIONS.find((item) => item.match.test(title));
  return (
    found ?? {
      what: "A scheduled economic release.",
      typical: "The market usually reacts to the gap between the actual figure and the forecast, not the figure itself.",
    }
  );
}

function sastTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-ZA", {
    timeZone: "Africa/Johannesburg",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function sastDay(iso: string) {
  return new Date(iso).toLocaleDateString("en-ZA", { timeZone: "Africa/Johannesburg" });
}

export async function newsAnswer(question: string, company: string) {
  let events: CalendarEvent[];
  try {
    events = await fetchCalendar();
  } catch {
    return "I could not reach the Forex Factory calendar feed just now. Try again in a few minutes. This desk does not store or invent news.";
  }

  const q = question.toLowerCase();
  const todayKey = sastDay(new Date().toISOString());
  const wantsWeek = q.includes("week");
  const highOnly = q.includes("high") || q.includes("important") || q.includes("red");

  let picked = events.filter((event) => wantsWeek || sastDay(event.date) === todayKey);
  if (highOnly) picked = picked.filter((event) => event.impact === "High");
  picked.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const paragraphs: string[] = [];
  paragraphs.push(
    `Economic calendar from Forex Factory, ${wantsWeek ? "this week" : "today"} in Johannesburg time, for the ${company} desk. These are scheduled events, not live headlines.`,
  );

  if (!picked.length) {
    paragraphs.push(
      wantsWeek
        ? "No scheduled events matched. Ask for 'news this week' without 'high' to see everything."
        : "Nothing is scheduled for today in the feed. Ask for 'news this week' to see what is coming.",
    );
  } else {
    const top = picked.slice(0, 12);
    paragraphs.push(
      top
        .map((event) => {
          const info = explain(event.title);
          const numbers = [
            event.actual ? `actual ${event.actual}` : null,
            event.forecast ? `forecast ${event.forecast}` : null,
            event.previous ? `previous ${event.previous}` : null,
          ]
            .filter(Boolean)
            .join(", ");
          return `${sastTime(event.date)} · ${event.country} · ${event.title} · ${event.impact || "unrated"} impact${numbers ? ` (${numbers})` : ""}\nWhat it is: ${info.what}\nWhat has typically happened: ${info.typical}`;
        })
        .join("\n\n"),
    );
    if (picked.length > top.length) {
      paragraphs.push(`${picked.length - top.length} more events are on the calendar. Ask for 'high impact news' to narrow it.`);
    }
    const high = picked.filter((event) => event.impact === "High");
    paragraphs.push(
      high.length
        ? `Suggestions to review:\n1. ${high.length} high-impact event${high.length === 1 ? " is" : "s are"} scheduled. Decide before the release whether open positions on the affected currency stay, shrink or close.\n2. Spreads usually widen around these times, so stops close to price can fill early.\n3. Check your journal: how have your trades around similar releases actually performed?`
        : "Suggestions to review:\n1. No high-impact release is scheduled, so moves are more likely to come from unscheduled headlines.\n2. Keep normal risk rules; quiet calendars are not a reason to size up.\n3. Record the session and any news in the journal so this can be measured later.",
    );
  }

  paragraphs.push(
    "The 'what has typically happened' notes describe common past reactions. They are not predictions, not advice, and the next release can do the opposite.",
  );
  return paragraphs.join("\n\n");
}
