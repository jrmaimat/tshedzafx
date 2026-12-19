signal-scanner/page.tsx
```

Your complete file path must be:

```text
src/app/workspace/signal-scanner/page.tsx
```

# STEP 2 — Paste the whole code

Use the **Copy code** button below.

Do not copy the formatting backticks or instructions.

```tsx
"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
} from "react";

import type {
  ChangeEvent,
  DragEvent,
} from "react";

type ScannerTab =
  | "scanner"
  | "screenshot"
  | "history"
  | "settings";

type Market = {
  symbol: string;
  name: string;
  provider: string;
  timeframes: string[];
};

type Rule = {
  id: number;
  title: string;
  description: string;
};

const MARKETS: Market[] = [
  {
    symbol: "XAUUSD",
    name: "Gold / US Dollar",
    provider: "Pepperstone",
    timeframes: ["5M"],
  },
  {
    symbol: "USD/JPY",
    name: "US Dollar / Japanese Yen",
    provider: "Tickmill",
    timeframes: ["5M"],
  },
  {
    symbol: "GBP/JPY",
    name: "British Pound / Japanese Yen",
    provider: "Tickmill",
    timeframes: ["5M", "30M"],
  },
  {
    symbol: "NAS100",
    name: "US 100 Cash CFD",
    provider: "Pepperstone",
    timeframes: ["5M"],
  },
  {
    symbol: "EUR/USD",
    name: "Euro / US Dollar",
    provider: "Tickmill",
    timeframes: ["5M", "30M"],
  },
  {
    symbol: "GBP/CAD",
    name: "British Pound / Canadian Dollar",
    provider: "Tickmill",
    timeframes: ["5M", "30M"],
  },
  {
    symbol: "CHF/JPY",
    name: "Swiss Franc / Japanese Yen",
    provider: "Tickmill",
    timeframes: ["30M"],
  },
];

const TIMEFRAMES = [
  "5M",
  "15M",
  "30M",
  "1H",
  "4H",
];

const RULES: Rule[] = [
  {
    id: 1,
    title: "Supply or demand zone",
    description:
      "Identify the last opposing candle before a strong directional move.",
  },
  {
    id: 2,
    title: "Liquidity formation",
    description:
      "Identify relevant liquidity above highs or below lows.",
  },
  {
    id: 3,
    title: "Minimum two-candle retracement",
    description:
      "Liquidity should form from a retracement of at least two candles.",
  },
  {
    id: 4,
    title: "Liquidity proximity",
    description:
      "Liquidity should be nearby without touching the zone.",
  },
  {
    id: 5,
    title: "Break of structure",
    description:
      "After liquidity forms, structure must break beyond the high or low that created it.",
  },
  {
    id: 6,
    title: "Untouched zone",
    description:
      "Opposing candles must not touch the zone before the qualifying entry.",
  },
  {
    id: 7,
    title: "Zone validity",
    description:
      "A candle body closing inside the zone invalidates the setup.",
  },
  {
    id: 8,
    title: "Zone retest",
    description:
      "Price must return to the relevant supply or demand zone.",
  },
  {
    id: 9,
    title: "Wick rejection",
    description:
      "Look for wick rejection and a candle close outside the zone.",
  },
  {
    id: 10,
    title: "Primary confirmation",
    description:
      "Demand requires a bullish close and supply requires a bearish close.",
  },
  {
    id: 11,
    title: "Secondary entry model",
    description:
      "Review the previous candle break as the earlier, higher-risk entry model.",
  },
  {
    id: 12,
    title: "Timeframe-specific stop rule",
    description:
      "Review the 5M or 30M wick placement rule from the Mangoe playbook.",
  },
];

const TABS: {
  id: ScannerTab;
  label: string;
}[] = [
  {
    id: "scanner",
    label: "Live Scanner",
  },
  {
    id: "screenshot",
    label: "Screenshot Analysis",
  },
  {
    id: "history",
    label: "Signal History",
  },
  {
    id: "settings",
    label: "Settings",
  },
];

const CARD =
  "rounded-2xl border border-white/10 bg-[#10141c]";

const FIELD =
  "mt-2 w-full rounded-xl border border-white/10 bg-[#090d14] px-4 py-3 text-sm text-white outline-none transition focus:border-[#d7b56d]";

const GOLD_BUTTON =
  "rounded-xl bg-[#d7b56d] px-5 py-3 text-sm font-semibold text-[#10141c] transition hover:bg-[#e8ca8b] disabled:cursor-not-allowed disabled:opacity-40";

const GHOST_BUTTON =
  "rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white transition hover:border-[#d7b56d]/60 hover:text-[#d7b56d]";

const LABEL =
  "text-[11px] font-medium uppercase tracking-[0.15em] text-[#8d98aa]";

const ALLOWED_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
];

const MAX_FILE_SIZE = 15 * 1024 * 1024;

function clockText(
  date: Date | null,
  zone: string,
) {
  if (!date) {
    return "--:--:--";
  }

  return new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

function dateText(
  date: Date | null,
  zone: string,
) {
  if (!date) {
    return "Loading date";
  }

  return new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function getLuxembourgSession(
  date: Date | null,
) {
  if (!date) {
    return false;
  }

  const weekday = new Intl.DateTimeFormat(
    "en-GB",
    {
      timeZone: "Europe/Luxembourg",
      weekday: "short",
    },
  ).format(date);

  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Luxembourg",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(date),
  );

  const workingDay = [
    "Mon",
    "Tue",
    "Wed",
    "Thu",
    "Fri",
  ].includes(weekday);

  return workingDay && hour >= 9 && hour < 16;
}

function getPlaybookSession(
  date: Date | null,
) {
  if (!date) {
    return false;
  }

  const day = date.getUTCDay();
  const hour = date.getUTCHours();

  return (
    day >= 1 &&
    day <= 5 &&
    hour >= 7 &&
    hour < 15
  );
}

function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(
    bytes /
    (1024 * 1024)
  ).toFixed(2)} MB`;
}

function MetricCard({
  title,
  value,
  subtitle,
  colour,
}: {
  title: string;
  value: string;
  subtitle: string;
  colour: string;
}) {
  return (
    <div className={`${CARD} p-5`}>
      <p className={LABEL}>{title}</p>

      <p
        className={`mt-4 text-3xl font-semibold ${colour}`}
      >
        {value}
      </p>

      <p className="mt-2 text-xs text-[#8d98aa]">
        {subtitle}
      </p>
    </div>
  );
}

function UploadIcon() {
  return (
    <svg
      width="42"
      height="42"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 16V3" />
      <path d="m6 9 6-6 6 6" />
      <path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
    </svg>
  );
}

function ScannerIcon() {
  return (
    <svg
      width="34"
      height="34"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 7V4a1 1 0 0 1 1-1h3" />
      <path d="M17 3h3a1 1 0 0 1 1 1v3" />
      <path d="M21 17v3a1 1 0 0 1-1 1h-3" />
      <path d="M7 21H4a1 1 0 0 1-1-1v-3" />
      <path d="M3 12h18" />
      <path d="M8 8v8" />
      <path d="M12 6v12" />
      <path d="M16 9v6" />
    </svg>
  );
}

export default function SignalScannerPage() {
  const [tab, setTab] =
    useState<ScannerTab>("scanner");

  const [now, setNow] =
    useState<Date | null>(null);

  const [symbol, setSymbol] =
    useState("XAUUSD");

  const [timeframe, setTimeframe] =
    useState("5M");

  const [entryModel, setEntryModel] =
    useState("Both");

  const [session, setSession] =
    useState("All sessions");

  const [provider, setProvider] =
    useState("Pepperstone");

  const [imageUrl, setImageUrl] =
    useState<string | null>(null);

  const [fileName, setFileName] =
    useState("");

  const [fileSize, setFileSize] =
    useState(0);

  const [imageDimensions, setImageDimensions] =
    useState("");

  const [dragging, setDragging] =
    useState(false);

  const [error, setError] =
    useState("");

  const [fullscreen, setFullscreen] =
    useState(false);

  const [notes, setNotes] =
    useState("");

  const [marketFilter, setMarketFilter] =
    useState("All");

  const [chartTheme, setChartTheme] =
    useState("Automatic");

  const [showChecklist, setShowChecklist] =
    useState(true);

  const [selectedMarkets, setSelectedMarkets] =
    useState<string[]>(
      MARKETS.map((item) => item.symbol),
    );

  const [preferredTimeframes, setPreferredTimeframes] =
    useState<string[]>(["5M", "30M"]);

  const [soundPreference, setSoundPreference] =
    useState("Voice Alert");

  const [settingsMessage, setSettingsMessage] =
    useState("");

  const fileInputRef =
    useRef<HTMLInputElement | null>(null);

  const uploadVersion = useRef(0);

  useEffect(() => {
    setNow(new Date());

    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(
        "tshedzafx-scanner-settings-v1",
      );

      if (!saved) {
        return;
      }

      const settings = JSON.parse(saved);

      if (Array.isArray(settings.markets)) {
        setSelectedMarkets(
          MARKETS.filter((market) =>
            settings.markets.includes(
              market.symbol,
            ),
          ).map((market) => market.symbol),
        );
      }

      if (Array.isArray(settings.timeframes)) {
        setPreferredTimeframes(
          TIMEFRAMES.filter((item) =>
            settings.timeframes.includes(item),
          ),
        );
      }

      if (
        [
          "Alarm",
          "Notification",
          "Voice Alert",
          "Off",
        ].includes(settings.sound)
      ) {
        setSoundPreference(settings.sound);
      }

      if (
        [
          "Automatic",
          "White background",
          "Dark background",
        ].includes(settings.chartTheme)
      ) {
        setChartTheme(settings.chartTheme);
      }
    } catch {
      setSettingsMessage(
        "Saved preferences could not be loaded.",
      );
    }
  }, []);

  useEffect(() => {
    return () => {
      if (imageUrl) {
        URL.revokeObjectURL(imageUrl);
      }
    };
  }, [imageUrl]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setFullscreen(false);
      }
    }

    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener(
        "keydown",
        onKey,
      );
    };
  }, []);

  useEffect(() => {
    return () => {
      uploadVersion.current += 1;
    };
  }, []);

  function receiveImage(file: File) {
    setError("");

    const version = ++uploadVersion.current;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError(
        "Please upload a PNG, JPG, JPEG or WEBP screenshot.",
      );

      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError(
        "The screenshot is too large. Maximum file size is 15 MB.",
      );

      return;
    }

    if (file.size === 0) {
      setError(
        "The selected image is empty.",
      );

      return;
    }

    const url = URL.createObjectURL(file);

    const image = new Image();

    image.onload = () => {
      if (version !== uploadVersion.current) {
        URL.revokeObjectURL(url);
        return;
      }

      if (
        image.naturalWidth *
          image.naturalHeight >
        40000000
      ) {
        URL.revokeObjectURL(url);

        setError(
          "The image resolution is too large. Please use a smaller screenshot.",
        );

        return;
      }

      setImageUrl(url);

      setFileName(
        file.name || "TradingView screenshot",
      );

      setFileSize(file.size);

      setImageDimensions(
        `${image.naturalWidth} × ${image.naturalHeight}`,
      );

      setTab("screenshot");
    };

    image.onerror = () => {
      URL.revokeObjectURL(url);

      if (version === uploadVersion.current) {
        setError(
          "The image could not be opened. Please try another screenshot.",
        );
      }
    };

    image.src = url;
  }

  useEffect(() => {
    function onPaste(event: ClipboardEvent) {
      if (tab !== "screenshot") {
        return;
      }

      const items = Array.from(
        event.clipboardData?.items ?? [],
      );

      const imageItem = items.find((item) =>
        item.type.startsWith("image/"),
      );

      if (!imageItem) {
        return;
      }

      const file = imageItem.getAsFile();

      if (!file) {
        return;
      }

      event.preventDefault();

      receiveImage(file);
    }

    window.addEventListener("paste", onPaste);

    return () => {
      window.removeEventListener(
        "paste",
        onPaste,
      );
    };
  }, [tab]);

  function handleFileChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];

    if (file) {
      receiveImage(file);
    }

    event.target.value = "";
  }

  function handleDrop(
    event: DragEvent<HTMLDivElement>,
  ) {
    event.preventDefault();

    setDragging(false);

    const file = event.dataTransfer.files?.[0];

    if (file) {
      receiveImage(file);
    }
  }

  function removeImage() {
    uploadVersion.current += 1;

    setImageUrl(null);
    setFileName("");
    setFileSize(0);
    setImageDimensions("");
    setError("");
    setFullscreen(false);
    setNotes("");
  }

  function changeInstrument(value: string) {
    setSymbol(value);

    const selected = MARKETS.find(
      (item) => item.symbol === value,
    );

    if (selected) {
      setProvider(selected.provider);

      setTimeframe(
        selected.timeframes[0] ?? "5M",
      );
    }
  }

  function openScreenshotFor(
    market: Market,
  ) {
    changeInstrument(market.symbol);

    setTab("screenshot");
  }

  function toggleMarket(value: string) {
    setSelectedMarkets((current) =>
      current.includes(value)
        ? current.filter(
            (item) => item !== value,
          )
        : [...current, value],
    );

    setSettingsMessage("");
  }

  function toggleTimeframe(value: string) {
    setPreferredTimeframes((current) =>
      current.includes(value)
        ? current.filter(
            (item) => item !== value,
          )
        : [...current, value],
    );

    setSettingsMessage("");
  }

  function saveSettings() {
    if (selectedMarkets.length === 0) {
      setSettingsMessage(
        "Select at least one instrument.",
      );

      return;
    }

    if (preferredTimeframes.length === 0) {
      setSettingsMessage(
        "Select at least one timeframe.",
      );

      return;
    }

    try {
      window.localStorage.setItem(
        "tshedzafx-scanner-settings-v1",
        JSON.stringify({
          markets: selectedMarkets,
          timeframes: preferredTimeframes,
          sound: soundPreference,
          chartTheme,
        }),
      );

      setSettingsMessage(
        "Preferences saved on this device.",
      );
    } catch {
      setSettingsMessage(
        "Unable to save preferences. Check browser storage permissions.",
      );
    }
  }

  const luxOpen =
    getLuxembourgSession(now);

  const playbookOpen =
    getPlaybookSession(now);

  const filteredMarkets = MARKETS.filter(
    (market) => {
      if (
        !selectedMarkets.includes(
          market.symbol,
        )
      ) {
        return false;
      }

      if (marketFilter === "All") {
        return true;
      }

      return market.timeframes.includes(
        marketFilter,
      );
    },
  );

  const visibleRules = RULES.filter((rule) => {
    if (
      entryModel === "Primary" &&
      rule.id === 11
    ) {
      return false;
    }

    if (
      entryModel === "Secondary" &&
      rule.id === 10
    ) {
      return false;
    }

    return true;
  });

  return (
    <div className="space-y-6 text-white">
      <section className="relative overflow-hidden rounded-3xl border border-[#d7b56d]/20 bg-gradient-to-br from-[#181a1e] via-[#11151d] to-[#090d14] p-6 md:p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#d7b56d]/5 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-6 xl:flex-row xl:items-center">
          <div>
            <div className="flex items-center gap-4">
              <div className="rounded-2xl border border-[#d7b56d]/20 bg-[#d7b56d]/10 p-3 text-[#d7b56d]">
                <ScannerIcon />
              </div>

              <div>
                <p className="text-[11px] uppercase tracking-[0.28em] text-[#d7b56d]">
                  TshedzaFx Intelligence
                </p>

                <h1 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">
                  Signal Scanner
                </h1>
              </div>
            </div>

            <p className="mt-5 max-w-xl text-sm leading-6 text-[#9da8b9]">
              Mangoe LSD market structure,
              liquidity, supply and demand
              analysis in one trading workspace.
            </p>

            <div className="mt-5 flex flex-wrap gap-2">
              <span className="rounded-full border border-[#d7b56d]/25 bg-[#d7b56d]/10 px-3 py-1.5 text-xs text-[#d7b56d]">
                Mangoe LSD
              </span>

              <span className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-[#aab4c4]">
                7 Instruments
              </span>

              <span className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-[#aab4c4]">
                5M &amp; 30M Focus
              </span>

              <span className="rounded-full border border-amber-400/20 bg-amber-400/5 px-3 py-1.5 text-xs text-amber-300">
                Data not connected
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className={GOLD_BUTTON}
              onClick={() =>
                setTab("screenshot")
              }
            >
              Upload Screenshot
            </button>

            <Link
              href="/workspace/strategy"
              className={GHOST_BUTTON}
            >
              View Playbook
            </Link>
          </div>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        <div className={`${CARD} p-5`}>
          <div className="flex items-center justify-between">
            <p className={LABEL}>
              South Africa
            </p>

            <span className="text-xs text-[#d7b56d]">
              SAST
            </span>
          </div>

          <p className="mt-3 font-mono text-3xl font-medium tracking-tight">
            {clockText(
              now,
              "Africa/Johannesburg",
            )}
          </p>

          <p className="mt-2 text-xs text-[#8d98aa]">
            {dateText(
              now,
              "Africa/Johannesburg",
            )}
          </p>
        </div>

        <div className={`${CARD} p-5`}>
          <div className="flex items-center justify-between">
            <p className={LABEL}>
              Luxembourg
            </p>

            <span
              className={`text-xs ${
                luxOpen
                  ? "text-emerald-400"
                  : "text-red-400"
              }`}
            >
              {!now
                ? "Checking"
                : luxOpen
                  ? "Session open"
                  : "Session closed"}
            </span>
          </div>

          <p className="mt-3 font-mono text-3xl font-medium tracking-tight">
            {clockText(
              now,
              "Europe/Luxembourg",
            )}
          </p>

          <p className="mt-2 text-xs text-[#8d98aa]">
            09:00 – 16:00 local · Mon–Fri
          </p>
        </div>

        <div className={`${CARD} p-5`}>
          <div className="flex items-center justify-between">
            <p className={LABEL}>
              LSD trading window
            </p>

            <span
              className={`h-2.5 w-2.5 rounded-full ${
                playbookOpen
                  ? "bg-emerald-400"
                  : "bg-[#657083]"
              }`}
            />
          </div>

          <p
            className={`mt-3 text-2xl font-semibold ${
              playbookOpen
                ? "text-emerald-400"
                : "text-[#aab4c4]"
            }`}
          >
            {!now
              ? "Checking"
              : playbookOpen
                ? "Within window"
                : "Outside window"}
          </p>

          <p className="mt-3 text-xs text-[#8d98aa]">
            07:00 – 15:00 UTC · Mon–Fri
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <MetricCard
          title="Instruments"
          value={String(
            selectedMarkets.length,
          ).padStart(2, "0")}
          subtitle="Selected for scanning"
          colour="text-[#d7b56d]"
        />

        <MetricCard
          title="Developing"
          value="—"
          subtitle="Awaiting market data"
          colour="text-amber-300"
        />

        <MetricCard
          title="Confirmed"
          value="—"
          subtitle="No scans performed"
          colour="text-emerald-400"
        />

        <MetricCard
          title="Invalidated"
          value="—"
          subtitle="No scans performed"
          colour="text-red-400"
        />
      </div>

      <div className="flex gap-2 overflow-x-auto rounded-2xl border border-white/10 bg-[#10141c] p-2">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`whitespace-nowrap rounded-xl px-5 py-3 text-sm font-medium transition ${
              tab === item.id
                ? "bg-[#d7b56d] text-[#10141c]"
                : "text-[#9da8b9] hover:bg-white/5 hover:text-white"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "scanner" && (
        <div className="space-y-5">
          <section className={`${CARD} p-5`}>
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div>
                <h2 className="text-xl font-semibold">
                  Market Scanner
                </h2>

                <p className="mt-2 text-sm text-[#8d98aa]">
                  Monitor Mangoe LSD conditions
                  across your selected instruments.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {["All", "5M", "30M"].map(
                  (item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() =>
                        setMarketFilter(item)
                      }
                      className={`rounded-lg px-4 py-2 text-xs transition ${
                        marketFilter === item
                          ? "bg-[#d7b56d]/15 text-[#d7b56d]"
                          : "bg-white/5 text-[#9da8b9]"
                      }`}
                    >
                      {item}
                    </button>
                  ),
                )}
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-amber-400/15 bg-amber-400/[0.04] p-
            4">
              <p className="text-sm font-medium text-amber-300">
                Market data connection pending
              </p>

              <p className="mt-2 text-xs leading-5 text-[#aab4c4]">
                Automatic scanning will become
                available after a candle-data
                provider and the LSD detection
                rules are connected. No simulated
                prices or signals are displayed.
              </p>
            </div>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[900px] text-left">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-[#8d98aa]">
                    <th className="px-3 py-4 font-medium">
                      Instrument
                    </th>

                    <th className="px-3 py-4 font-medium">
                      Timeframe
                    </th>

                    <th className="px-3 py-4 font-medium">
                      Liquidity
                    </th>

                    <th className="px-3 py-4 font-medium">
                      Zone
                    </th>

                    <th className="px-3 py-4 font-medium">
                      BOS
                    </th>

                    <th className="px-3 py-4 font-medium">
                      Status
                    </th>

                    <th className="px-3 py-4 text-right font-medium">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredMarkets.map(
                    (market) => (
                      <tr
                        key={market.symbol}
                        className="border-b border-white/5 transition last:border-0 hover:bg-white/[0.02]"
                      >
                        <td className="px-3 py-5">
                          <p className="font-semibold text-white">
                            {market.symbol}
                          </p>

                          <p className="mt-1 text-xs text-[#8d98aa]">
                            {market.provider}
                          </p>

                          {(market.symbol ===
                            "NAS100" ||
                            market.symbol ===
                              "EUR/USD") && (
                            <p className="mt-1 text-[10px] text-amber-300">
                              Optional market
                            </p>
                          )}
                        </td>

                        <td className="px-3 py-5">
                          <div className="flex gap-1">
                            {market.timeframes.map(
                              (item) => (
                                <span
                                  key={item}
                                  className="rounded-md bg-[#d7b56d]/10 px-2 py-1 text-xs text-[#d7b56d]"
                                >
                                  {item}
                                </span>
                              ),
                            )}
                          </div>
                        </td>

                        <td className="px-3 py-5 text-[#657083]">
                          —
                        </td>

                        <td className="px-3 py-5 text-[#657083]">
                          —
                        </td>

                        <td className="px-3 py-5 text-[#657083]">
                          —
                        </td>

                        <td className="px-3 py-5">
                          <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-[#8d98aa]">
                            Not scanned
                          </span>
                        </td>

                        <td className="px-3 py-5">
                          <div className="flex justify-end gap-2">
                            <Link
                              href={`/workspace/charts?symbol=${encodeURIComponent(
                                market.symbol,
                              )}`}
                              className="rounded-lg border border-white/10 px-3 py-2 text-xs text-[#aab4c4] transition hover:text-white"
                            >
                              Chart
                            </Link>

                            <button
                              type="button"
                              onClick={() =>
                                openScreenshotFor(
                                  market,
                                )
                              }
                              className="rounded-lg border border-[#d7b56d]/20 bg-[#d7b56d]/10 px-3 py-2 text-xs text-[#d7b56d]"
                            >
                              Screenshot
                            </button>
                          </div>
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>

              {filteredMarkets.length === 0 && (
                <div className="py-12 text-center text-sm text-[#8d98aa]">
                  No instruments match your
                  current selection.
                </div>
              )}
            </div>
          </section>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className={`${CARD} p-6`}>
              <p className={LABEL}>
                Setup detection
              </p>

              <h3 className="mt-3 text-lg font-semibold">
                Developing Setups
              </h3>

              <div className="mt-5 rounded-xl border border-dashed border-white/10 bg-[#090d14] px-5 py-12 text-center">
                <p className="text-sm text-[#aab4c4]">
                  No market scan has been
                  performed.
                </p>

                <p className="mt-2 text-xs text-[#657083]">
                  Developing setups will appear
                  here after connection.
                </p>
              </div>
            </section>

            <section className={`${CARD} p-6`}>
              <p className={LABEL}>
                Strategy validation
              </p>

              <h3 className="mt-3 text-lg font-semibold">
                Confirmed Setups
              </h3>

              <div className="mt-5 rounded-xl border border-dashed border-white/10 bg-[#090d14] px-5 py-12 text-center">
                <p className="text-sm text-[#aab4c4]">
                  No confirmed setup data.
                </p>

                <p className="mt-2 text-xs text-[#657083]">
                  Only evaluated LSD conditions
                  will be displayed.
                </p>
              </div>
            </section>
          </div>
        </div>
      )}

      {tab === "screenshot" && (
        <div className="space-y-5">
          <section className={`${CARD} p-5 md:p-6`}>
            <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
              <div>
                <p className={LABEL}>
                  TradingView chart review
                </p>

                <h2 className="mt-2 text-2xl font-semibold">
                  Screenshot Analysis
                </h2>

                <p className="mt-2 text-sm leading-6 text-[#8d98aa]">
                  Upload your TradingView chart
                  and prepare it for Mangoe LSD
                  analysis.
                </p>
              </div>

              <span className="w-fit rounded-full border border-amber-400/20 bg-amber-400/5 px-3 py-2 text-xs text-amber-300">
                Analysis engine not connected
              </span>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <label>
                <span className={LABEL}>
                  Instrument
                </span>

                <select
                  value={symbol}
                  onChange={(event) =>
                    changeInstrument(
                      event.target.value,
                    )
                  }
                  className={FIELD}
                >
                  {MARKETS.map((market) => (
                    <option
                      key={market.symbol}
                      value={market.symbol}
                    >
                      {market.symbol}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span className={LABEL}>
                  Timeframe
                </span>

                <select
                  value={timeframe}
                  onChange={(event) =>
                    setTimeframe(
                      event.target.value,
                    )
                  }
                  className={FIELD}
                >
                  {TIMEFRAMES.map((item) => (
                    <option
                      key={item}
                      value={item}
                    >
                      {item}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span className={LABEL}>
                  Chart provider
                </span>

                <select
                  value={provider}
                  onChange={(event) =>
                    setProvider(
                      event.target.value,
                    )
                  }
                  className={FIELD}
                >
                  <option value="Pepperstone">
                    Pepperstone
                  </option>

                  <option value="Tickmill">
                    Tickmill
                  </option>
                </select>
              </label>

              <label>
                <span className={LABEL}>
                  Strategy
                </span>

                <input
                  value="Mangoe LSD"
                  readOnly
                  className={`${FIELD} cursor-default text-[#d7b56d]`}
                />
              </label>

              <label>
                <span className={LABEL}>
                  Entry model
                </span>

                <select
                  value={entryModel}
                  onChange={(event) =>
                    setEntryModel(
                      event.target.value,
                    )
                  }
                  className={FIELD}
                >
                  <option value="Both">
                    Primary &amp; Secondary
                  </option>

                  <option value="Primary">
                    Primary entry
                  </option>

                  <option value="Secondary">
                    Secondary entry
                  </option>
                </select>
              </label>

              <label>
                <span className={LABEL}>
                  Trading session
                </span>

                <select
                  value={session}
                  onChange={(event) =>
                    setSession(
                      event.target.value,
                    )
                  }
                  className={FIELD}
                >
                  <option value="All sessions">
                    All sessions
                  </option>

                  <option value="London">
                    London
                  </option>

                  <option value="New York">
                    New York
                  </option>

                  <option value="Overlap">
                    London / New York Overlap
                  </option>

                  <option value="Asia">
                    Asia
                  </option>
                </select>
              </label>
            </div>

            {!["5M", "30M"].includes(
              timeframe,
            ) && (
              <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 text-xs leading-5 text-amber-300">
                The supplied Mangoe playbook
                focuses on 5M and 30M. The
                selected timeframe is outside
                those tested timeframes.
              </div>
            )}

            {["NAS100", "EUR/USD"].includes(
              symbol,
            ) && (
              <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs leading-5 text-[#aab4c4]">
                This instrument is available for
                review but is not part of the
                supplied preferred instrument
                list.
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={handleFileChange}
            />

            <div
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() =>
                setDragging(false)
              }
              onDrop={handleDrop}
              className={`mt-6 overflow-hidden rounded-2xl border-2 border-dashed transition ${
                dragging
                  ? "border-[#d7b56d] bg-[#d7b56d]/10"
                  : "border-white/15 bg-[#090d14]"
              }`}
            >
              {!imageUrl ? (
                <div className="flex min-h-[350px] flex-col items-center justify-center px-6 py-12 text-center">
                  <div className="rounded-2xl border border-[#d7b56d]/20 bg-[#d7b56d]/10 p-5 text-[#d7b56d]">
                    <UploadIcon />
                  </div>

                  <h3 className="mt-6 text-xl font-semibold">
                    Upload your chart screenshot
                  </h3>

                  <p className="mt-3 max-w-md text-sm leading-6 text-[#8d98aa]">
                    Drag and drop a TradingView
                    screenshot here or choose an
                    image from your device.
                  </p>

                  <button
                    type="button"
                    onClick={() =>
                      fileInputRef.current?.click()
                    }
                    className={`${GOLD_BUTTON} mt-6`}
                  >
                    Choose Screenshot
                  </button>

                  <div className="mt-5 flex items-center gap-2 text-xs text-[#8d98aa]">
                    <span>Or press</span>

                    <kbd className="rounded-md border border-white/15 bg-white/5 px-2 py-1 font-mono">
                      Ctrl
                    </kbd>

                    <span>+</span>

                    <kbd className="rounded-md border border-white/15 bg-white/5 px-2 py-1 font-mono">
                      V
                    </kbd>

                    <span>to paste</span>
                  </div>

                  <p className="mt-5 text-xs text-[#657083]">
                    PNG, JPG, JPEG or WEBP ·
                    Maximum 15 MB
                  </p>
                </div>
              ) : (
                <div>
                  <div className="flex flex-col justify-between gap-3 border-b border-white/10 p-4 sm:flex-row sm:items-center">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">
                        {fileName}
                      </p>

                      <p className="mt-1 text-xs text-[#8d98aa]">
                        {imageDimensions}
                        {" · "}
                        {formatFileSize(fileSize)}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setFullscreen(true)
                        }
                        className={GHOST_BUTTON}
                      >
                        Full screen
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          fileInputRef.current?.click()
                        }
                        className={GHOST_BUTTON}
                      >
                        Replace
                      </button>

                      <button
                        type="button"
                        onClick={removeImage}
                        className="rounded-xl border border-red-400/20 bg-red-400/5 px-4 py-3 text-sm text-red-400"
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  <div className="flex min-h-[250px] items-center justify-center bg-[#06080c] p-3">
                    <img
                      src={imageUrl}
                      alt={`${symbol} ${timeframe} uploaded TradingView chart`}
                      className="max-h-[750px] w-full rounded-lg object-contain"
                    />
                  </div>

                  <div className="flex flex-wrap justify-between gap-3 border-t border-white/10 p-4">
                    <span className="text-xs text-emerald-400">
                      Screenshot loaded
                      successfully
                    </span>

                    <span className="text-xs text-[#8d98aa]">
                      {symbol} · {timeframe} ·{" "}
                      {provider}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-400/20 bg-red-400/5 p-4 text-sm text-red-400"
              >
                {error}
              </div>
            )}

            <div className="mt-5 rounded-xl border border-white/10 bg-[#090d14] p-5">
              <p className="text-sm font-medium text-[#d7b56d]">
                For better screenshot analysis
              </p>

              <ul className="mt-3 space-y-2 text-xs leading-5 text-[#8d98aa]">
                <li>
                  • Include the instrument,
                  timeframe and visible price
                  scale.
                </li>

                <li>
                  • Show enough historical
                  candles to identify liquidity
                  and structure.
                </li>

                <li>
                  • Keep candle bodies and wicks
                  clearly visible.
                </li>

                <li>
                  • Avoid covering the chart
                  with unnecessary indicators.
                </li>

                <li>
                  • Hide sensitive account
                  information.
                </li>
              </ul>
            </div>

            <div className="mt-6">
              <label>
                <span className={LABEL}>
                  Additional notes (optional)
                </span>

                <textarea
                  rows={4}
                  maxLength={1500}
                  value={notes}
                  onChange={(event) =>
                    setNotes(
                      event.target.value,
                    )
                  }
                  placeholder="Describe what you see on the chart or which part of the setup you want reviewed..."
                  className={`${FIELD} resize-y`}
                />
              </label>

              <p className="mt-2 text-right text-xs text-[#657083]">
                {notes.length} / 1500
              </p>
            </div>

            <div className="mt-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-medium text-white">
                  {imageUrl
                    ? "Screenshot ready for review"
                    : "Waiting for screenshot"}
                </p>

                <p className="mt-1 text-xs leading-5 text-[#8d98aa]">
                  Your image stays in this browser
                  and is not uploaded to a server
                  in this version.
                </p>
              </div>

              <button
                type="button"
                disabled
                className={GOLD_BUTTON}
              >
                Analyse Screenshot
              </button>
            </div>

            <p className="mt-4 text-xs leading-5 text-amber-300">
              Automatic analysis is disabled
              until the image-analysis engine is
              connected.
            </p>
          </section>

          <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
            <section className={`${CARD} p-5 md:p-6`}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className={LABEL}>
                    Strategy validation
                  </p>

                  <h2 className="mt-2 text-xl font-semibold">
                    Mangoe LSD Checklist
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setShowChecklist(
                      (current) => !current,
                    )
                  }
                  className="text-sm text-[#d7b56d]"
                >
                  {showChecklist
                    ? "Hide"
                    : "Show"}
                </button>
              </div>

              <p className="mt-3 text-xs leading-5 text-[#8d98aa]">
                These are the conditions that
                will be evaluated. No condition
                has been automatically verified.
              </p>

              {showChecklist && (
                <div className="mt-5 space-y-3">
                  {visibleRules.map((rule) => (
                    <div
                      key={rule.id}
                      className="flex items-start gap-3 rounded-xl border border-white/5 bg-[#090d14] p-4"
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#d7b56d]/10 text-xs font-semibold text-[#d7b56d]">
                        {String(
                          rule.id,
                        ).padStart(2, "0")}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-white">
                          {rule.title}
                        </p>

                        <p className="mt-1 text-xs leading-5 text-[#8d98aa]">
                          {rule.description}
                        </p>

                        <p className="mt-2 text-[11px] text-[#657083]">
                          Not evaluated
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <div className="space-y-5">
              <section className={`${CARD} p-6`}>
                <p className={LABEL}>
                  Analysis report
                </p>

                <h2 className="mt-2 text-xl font-semibold">
                  Setup Summary
                </h2>

                <div className="mt-5 rounded-xl border border-white/10 bg-[#090d14] p-5">
                  <p className="text-xs uppercase tracking-wider text-[#8d98aa]">
                    Setup status
                  </p>

                  <p className="mt-3 text-lg font-semibold text-[#aab4c4]">
                    Not evaluated
                  </p>

                  <p className="mt-3 text-xs leading-5 text-[#8d98aa]">
                    No automatic chart
                    interpretation has been
                    performed.
                  </p>
                </div>

                <div className="mt-5 space-y-4 text-sm">
                  {[
                    ["Instrument", symbol],
                    ["Timeframe", timeframe],
                    ["Strategy", "Mangoe LSD"],
                    ["Provider", provider],
                    ["Entry model", entryModel],
                    ["Zone", "—"],
                    ["Liquidity", "—"],
                    ["Structure", "—"],
                    ["Confirmation", "—"],
                    ["Invalidation", "—"],
                  ].map(([title, value]) => (
                    <div
                      key={title}
                      className="flex justify-between gap-4 border-b border-white/5 pb-3"
                    >
                      <span className="text-[#8d98aa]">
                        {title}
                      </span>

                      <span className="text-right font-medium">
                        {value}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className={`${CARD} p-6`}>
                <p className={LABEL}>
                  Analysis feedback
                </p>

                <h3 className="mt-3 text-lg font-semibold">
                  Missing Conditions
                </h3>

                <p className="mt-3 text-sm leading-6 text-[#8d98aa]">
                  Missing or unverifiable
                  conditions will appear here
                  after screenshot analysis is
                  connected.
                </p>
              </section>

              <section className={`${CARD} p-6`}>
                <p className={LABEL}>
                  Chart markings
                </p>

                <h3 className="mt-3 text-lg font-semibold">
                  Annotation Legend
                </h3>

                <div className="mt-5 space-y-4">
                  {[
                    {
                      label: "Demand zone",
                      colour: "bg-blue-500",
                    },
                    {
                      label: "Supply zone",
                      colour: "bg-red-500",
                    },
                    {
                      label: "Liquidity",
                      colour: "bg-yellow-400",
                    },
                    {
                      label:
                        "Break of structure",
                      colour: "bg-purple-500",
                    },
                    {
                      label:
                        "Confirmation candle",
                      colour: "bg-emerald-400",
                    },
                    {
                      label: "Invalidated zone",
                      colour: "bg-gray-500",
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center gap-3"
                    >
                      <span
                        className={`h-3 w-3 rounded-sm ${item.colour}`}
                      />

                      <span className="text-sm text-[#aab4c4]">
                        {item.label}
                      </span>
                    </div>
                  ))}
                </div>

                <p className="mt-5 text-xs leading-5 text-[#657083]">
                  Automatic drawing is not yet
                  connected.
                </p>
              </section>
            </div>
          </div>
        </div>
      )}

      {tab === "history" && (
        <section className={`${CARD} p-6`}>
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <p className={LABEL}>
                Historical analysis
              </p>

              <h2 className="mt-2 text-2xl font-semibold">
                Signal History
              </h2>
            </div>

            <span className="w-fit rounded-full border border-white/10 px-3 py-2 text-xs text-[#8d98aa]">
              No saved analyses
            </span>
          </div>

          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[750px] text-left">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-[#8d98aa]">
                  {[
                    "Date",
                    "Instrument",
                    "Timeframe",
                    "Source",
                    "Zone",
                    "Status",
                    "Review",
                  ].map((title) => (
                    <th
                      key={title}
                      className="px-3 py-4 font-medium"
                    >
                      {title}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-20 text-center"
                  >
                    <p className="text-lg font-medium text-white">
                      No analysis history
                    </p>

                    <p className="mt-3 text-sm text-[#8d98aa]">
                      Completed screenshot
                      analyses and scanner
                      detections will appear
                      here once history storage
                      is connected.
                    </p>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "settings" && (
        <div className="space-y-5">
          <section className={`${CARD} p-6`}>
            <p className={LABEL}>
              Scanner configuration
            </p>

            <h2 className="mt-2 text-2xl font-semibold">
              Scanner Settings
            </h2>

            <p className="mt-3 text-sm leading-6 text-[#8d98aa]">
              Choose your instruments,
              timeframes and notification
              preferences.
            </p>

            <div className="mt-7">
              <h3 className="text-base font-medium">
                Trading instruments
              </h3>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {MARKETS.map((market) => (
                  <label
                    key={market.symbol}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-4 transition ${
                      selectedMarkets.includes(
                        market.symbol,
                      )
                        ? "border-[#d7b56d]/30 bg-[#d7b56d]/5"
                        : "border-white/10 bg-[#090d14]"
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold">
                        {market.symbol}
                      </p>

                      <p className="mt-1 text-xs text-[#8d98aa]">
                        {market.provider}
                      </p>
                    </div>

                    <input
                      type="checkbox"
                      checked={selectedMarkets.includes(
                        market.symbol,
                      )}
                      onChange={() =>
                        toggleMarket(
                          market.symbol,
                        )
                      }
                      className="h-5 w-5 accent-[#d7b56d]"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="mt-8">
              <h3 className="text-base font-medium">
                Preferred timeframes
              </h3>

              <div className="mt-4 flex flex-wrap gap-3">
                {TIMEFRAMES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() =>
                      toggleTimeframe(item)
                    }
                    className={`rounded-xl border px-6 py-3 text-sm transition ${
                      preferredTimeframes.includes(
                        item,
                      )
                        ? "border-[#d7b56d]/40 bg-[#d7b56d]/10 text-[#d7b56d]"
                        : "border-white/10 bg-[#090d14] text-[#8d98aa]"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>

              <p className="mt-3 text-xs leading-5 text-[#8d98aa]">
                The Mangoe LSD playbook
                prioritises 5M and 30M.
              </p>
            </div>

            <div className="mt-8 grid gap-5 md:grid-cols-2">
              <label>
                <span className={LABEL}>
                  Notification sound
                </span>

                <select
                  value={soundPreference}
                  onChange={(event) => {
                    setSoundPreference(
                      event.target.value,
                    );

                    setSettingsMessage("");
                  }}
                  className={FIELD}
                >
                  <option value="Alarm">
                    Alarm
                  </option>

                  <option value="Notification">
                    Notification
                  </option>

                  <option value="Voice Alert">
                    Voice Alert
                  </option>

                  <option value="Off">
                    Off
                  </option>
                </select>
              </label>

              <label>
                <span className={LABEL}>
                  Screenshot chart theme
                </span>

                <select
                  value={chartTheme}
                  onChange={(event) => {
                    setChartTheme(
                      event.target.value,
                    );

                    setSettingsMessage("");
                  }}
                  className={FIELD}
                >
                  <option value="Automatic">
                    Automatic
                  </option>

                  <option value="White background">
                    White background
                  </option>

                  <option value="Dark background">
                    Dark background
                  </option>
                </select>
              </label>
            </div>

            <div className="mt-7 rounded-xl border border-white/10 bg-[#090d14] p-5">
              <h3 className="text-sm font-medium text-[#d7b56d]">
                Strategy configuration
              </h3>

              <div className="mt-4 space-y-4 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-[#8d98aa]">
                    Strategy
                  </span>

                  <span>Mangoe LSD</span>
                </div>

                <div className="flex justify-between gap-4">
                  <span className="text-[#8d98aa]">
                    Minimum retracement
                  </span>

                  <span>2 candles</span>
                </div>

                <div className="flex justify-between gap-4">
                  <span className="text-[#8d98aa]">
                    Primary confirmation
                  </span>

                  <span className="text-right">
                    Candle close
                  </span>
                </div>

                <div className="flex justify-between gap-4">
                  <span className="text-[#8d98aa]">
                    Secondary confirmation
                  </span>

                  <span className="text-right">
                    Previous candle break
                  </span>
                </div>

                <div className="flex justify-between gap-4">
                  <span className="text-[#8d98aa]">
                    Preferred session
                  </span>

                  <span>07:00 – 15:00 UTC</span>
                </div>

                <div className="flex justify-between gap-4">
                  <span className="text-[#8d98aa]">
                    Simulated signals
                  </span>

                  <span className="text-emerald-400">
                    Disabled
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <p
                aria-live="polite"
                className="text-sm text-[#d7b56d]"
              >
                {settingsMessage}
              </p>

              <button
                type="button"
                onClick={saveSettings}
                className={GOLD_BUTTON}
              >
                Save Preferences
              </button>
            </div>

            <p className="mt-5 text-xs leading-5 text-[#657083]">
              Preferences are saved in this
              browser. Scanner notifications and
              automatic image interpretation
              require their respective engines
              to be connected.
            </p>
          </section>
        </div>
      )}

      <section className="rounded-2xl border border-white/5 bg-[#0c1017] p-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <p className={LABEL}>
              Strategy
            </p>

            <p className="mt-2 text-sm text-[#d7b56d]">
              Mangoe LSD
            </p>
          </div>

          <div>
            <p className={LABEL}>
              Screenshot upload
            </p>

            <p className="mt-2 text-sm text-emerald-400">
              Browser available
            </p>
          </div>

          <div>
            <p className={LABEL}>
              Market data
            </p>

            <p className="mt-2 text-sm text-amber-300">
              Not connected
            </p>
          </div>

          <div>
            <p className={LABEL}>
              Image analysis
            </p>

            <p className="mt-2 text-sm text-amber-300">
              Not connected
            </p>
          </div>
        </div>

        <p className="mt-5 border-t border-white/5 pt-4 text-xs leading-5 text-[#657083]">
          Session indicators use weekday clock
          schedules and do not account for market
          holidays. Chart analysis is a
          decision-support tool and cannot
          guarantee trading results.
        </p>
      </section>

      {fullscreen && imageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full-screen screenshot"
          className="fixed inset-0 z-[100] flex flex-col bg-[#05070a]"
        >
          <div className="flex items-center justify-between gap-4 border-b border-white/10 bg-[#10141c] px-5 py-4">
            <div>
              <p className="text-sm font-semibold text-[#d7b56d]">
                {symbol} · {timeframe}
              </p>

              <p className="mt-1 text-xs text-[#8d98aa]">
                {provider} · Mangoe LSD
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                setFullscreen(false)
              }
              className={GHOST_BUTTON}
            >
              Close ×
            </button>
          </div>

          <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-2">
            <img
              src={imageUrl}
              alt={`${symbol} full-screen screenshot`}
              className="max-h-full max-w-full object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
