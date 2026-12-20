"use client";

import Link from "next/link";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import type {
  ChangeEvent,
  DragEvent,
} from "react";

import {
  analyzeImageLocally,
  compressImageForAnalysis,
  isLocalEngineAvailable,
} from "@/lib/scanner-engine";

import type {
  LocalCheckName,
  LocalCheckStatus,
  LocalRuleCheck,
  ScannerContext,
} from "@/lib/scanner-engine";

// ======================================================
// TYPES
// ======================================================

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
  key: LocalCheckName;
  title: string;
  description: string;
};

type SetupStatus =
  | "BULLISH_CONFIRMED"
  | "BEARISH_CONFIRMED"
  | "WAITING_FOR_CONFIRMATION"
  | "DEVELOPING"
  | "NO_VALID_SETUP"
  | "INVALIDATED"
  | "UNABLE_TO_VERIFY";

type AnalysisResult = {
  engine: string;
  analysedAt: string;

  classification: {
    status: SetupStatus;
    reason: string;
    confirmedModel: string | null;
  };

  analysis: {
    detectedSymbol: string;
    detectedTimeframe: string;
    detectedProvider: string;
    chartQuality: string;
    direction: string;
    zoneType: string;
    marketStructure: string;
    supplyZone: string;
    demandZone: string;
    buySideLiquidity: string;
    sellSideLiquidity: string;
    structureBreak: string;
    accuracyZone: string;
    confirmationCandleClosed: string;
    entryReference: string;
    stopReference: string;
    targetReference: string;
    riskRewardReference: string;
    invalidation: string;
    explanation: string;
    limitations: string[];
    checks: Record<LocalCheckName, LocalRuleCheck>;
  };

  imageMetrics?: {
    width: number;
    height: number;
    brightness: number;
    contrast: number;
    sharpness: number;
  };

  disclaimer: string;
};

// ======================================================
// SUPPORTED MARKETS
// ======================================================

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

// ======================================================
// MANGOE LSD RULES
// ======================================================

const RULES: Rule[] = [
  {
    id: 1,
    key: "zone",
    title: "Supply or demand zone",
    description:
      "Identify the last opposing candle before a strong directional move.",
  },
  {
    id: 2,
    key: "liquidity",
    title: "Liquidity formation",
    description:
      "Identify relevant liquidity above highs or below lows.",
  },
  {
    id: 3,
    key: "retracement",
    title: "Minimum two-candle retracement",
    description:
      "Liquidity should form from at least two retracement candles.",
  },
  {
    id: 4,
    key: "proximity",
    title: "Liquidity proximity",
    description:
      "Liquidity should be nearby without touching the zone.",
  },
  {
    id: 5,
    key: "structureBreak",
    title: "Break of structure",
    description:
      "Structure must break beyond the high or low that created the liquidity.",
  },
  {
    id: 6,
    key: "untouchedZone",
    title: "Untouched zone",
    description:
      "Opposing candles must not touch the zone before the qualifying entry.",
  },
  {
    id: 7,
    key: "zoneValidity",
    title: "Zone validity",
    description:
      "A candle body closing inside the zone invalidates the setup.",
  },
  {
    id: 8,
    key: "retest",
    title: "Zone retest",
    description:
      "Price must return to the relevant supply or demand zone.",
  },
  {
    id: 9,
    key: "wickRejection",
    title: "Wick rejection",
    description:
      "Review wick rejection and the candle close outside the zone.",
  },
  {
    id: 10,
    key: "primaryEntry",
    title: "Primary confirmation",
    description:
      "Demand requires a bullish close and supply requires a bearish close.",
  },
  {
    id: 11,
    key: "secondaryEntry",
    title: "Secondary entry model",
    description:
      "Review the previous candle break as the earlier, higher-risk model.",
  },
  {
    id: 12,
    key: "stopPlacement",
    title: "Timeframe-specific stop rule",
    description:
      "5M aligns with the deepest wick. 30M uses one pip beyond it.",
  },
];

const TABS: {
  id: ScannerTab;
  label: string;
}[] = [
  { id: "scanner", label: "Live Scanner" },
  { id: "screenshot", label: "Screenshot Analysis" },
  { id: "history", label: "Signal History" },
  { id: "settings", label: "Settings" },
];

const STATUS_LABELS: Record<SetupStatus, string> = {
  BULLISH_CONFIRMED: "Bullish setup confirmed",
  BEARISH_CONFIRMED: "Bearish setup confirmed",
  WAITING_FOR_CONFIRMATION: "Waiting for confirmation",
  DEVELOPING: "Developing setup",
  NO_VALID_SETUP: "No valid setup",
  INVALIDATED: "Setup invalidated",
  UNABLE_TO_VERIFY: "Unable to verify",
};

const STATUS_COLOURS: Record<SetupStatus, string> = {
  BULLISH_CONFIRMED: "text-emerald-400",
  BEARISH_CONFIRMED: "text-red-400",
  WAITING_FOR_CONFIRMATION: "text-amber-300",
  DEVELOPING: "text-blue-400",
  NO_VALID_SETUP: "text-[#aab4c4]",
  INVALIDATED: "text-red-400",
  UNABLE_TO_VERIFY: "text-orange-300",
};

const CHECK_LABELS: Record<LocalCheckStatus, string> = {
  PASSED: "Passed",
  FAILED: "Failed",
  WAITING: "Waiting",
  UNABLE_TO_VERIFY: "Unable to verify",
};

const CHECK_COLOURS: Record<LocalCheckStatus, string> = {
  PASSED: "text-emerald-400",
  FAILED: "text-red-400",
  WAITING: "text-amber-300",
  UNABLE_TO_VERIFY: "text-orange-300",
};

// ======================================================
// STYLING
// ======================================================

const CARD =
  "rounded-2xl border border-white/10 bg-[#10141c]";

const FIELD =
  "mt-2 w-full rounded-xl border border-white/10 bg-[#090d14] px-4 py-3 text-sm text-white outline-none transition focus:border-[#d7b56d]";

const GOLD_BUTTON =
  "rounded-xl bg-[#d7b56d] px-5 py-3 text-sm font-semibold text-[#10141c] transition hover:bg-[#e8ca8b] disabled:cursor-not-allowed disabled:opacity-40";

const GHOST_BUTTON =
  "rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white transition hover:border-[#d7b56d]/60 hover:text-[#d7b56d] disabled:opacity-40";

const LABEL =
  "text-[11px] font-medium uppercase tracking-[0.15em] text-[#8d98aa]";

const MUTED =
  "text-sm leading-6 text-[#8d98aa]";

const ALLOWED_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
];

const MAX_FILE_SIZE = 15 * 1024 * 1024;
const MAX_API_SIZE = 3 * 1024 * 1024;

const SETTINGS_KEY =
  "tshedzafx-scanner-settings-v1";

// ======================================================
// CLOCK HELPERS
// ======================================================

function clockText(
  date: Date | null,
  zone: string,
) {
  if (!date) return "--:--:--";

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
  if (!date) return "Loading date";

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
  if (!date) return false;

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

  return (
    ["Mon", "Tue", "Wed", "Thu", "Fri"].includes(
      weekday,
    ) &&
    hour >= 9 &&
    hour < 16
  );
}

function getPlaybookSession(
  date: Date | null,
) {
  if (!date) return false;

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

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function toggleValue(
  values: string[],
  value: string,
) {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];
}

function readable(value: string) {
  return value.replace(/_/g, " ");
}

// ======================================================
// VALIDATE SERVER RESULT
// ======================================================

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isValidResult(
  value: unknown,
): value is AnalysisResult {
  if (!isRecord(value)) return false;

  if (
    value.ok !== true ||
    value.engine !== "Gemini Vision" ||
    typeof value.analysedAt !== "string" ||
    typeof value.disclaimer !== "string"
  ) {
    return false;
  }

  if (
    !isRecord(value.classification) ||
    !isRecord(value.analysis)
  ) {
    return false;
  }

  const classification = value.classification;
  const analysis = value.analysis;

  if (
    typeof classification.status !== "string" ||
    !Object.keys(STATUS_LABELS).includes(
      classification.status,
    ) ||
    typeof classification.reason !== "string" ||
    (
      classification.confirmedModel !== null &&
      typeof classification.confirmedModel !== "string"
    )
  ) {
    return false;
  }

  const textFields = [
    "detectedSymbol",
    "detectedTimeframe",
    "detectedProvider",
    "chartQuality",
    "direction",
    "zoneType",
    "marketStructure",
    "supplyZone",
    "demandZone",
    "buySideLiquidity",
    "sellSideLiquidity",
    "structureBreak",
    "accuracyZone",
    "confirmationCandleClosed",
    "entryReference",
    "stopReference",
    "targetReference",
    "riskRewardReference",
    "invalidation",
    "explanation",
  ];

  for (const field of textFields) {
    if (typeof analysis[field] !== "string") {
      return false;
    }
  }

  if (
    !Array.isArray(analysis.limitations) ||
    !analysis.limitations.every(
      (item) => typeof item === "string",
    )
  ) {
    return false;
  }

  if (!isRecord(analysis.checks)) {
    return false;
  }

  for (const rule of RULES) {
    const check = analysis.checks[rule.key];

    if (
      !isRecord(check) ||
      typeof check.status !== "string" ||
      !Object.keys(CHECK_LABELS).includes(
        check.status,
      ) ||
      typeof check.evidence !== "string"
    ) {
      return false;
    }
  }

  return true;
}

// ======================================================
// REUSABLE COMPONENTS
// ======================================================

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

      <p className={`mt-4 text-3xl font-semibold ${colour}`}>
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

function DetailRows({
  rows,
}: {
  rows: [string, string][];
}) {
  return (
    <div className="mt-5 space-y-4 text-sm">
      {rows.map(([title, value]) => (
        <div
          key={title}
          className="border-b border-white/5 pb-3"
        >
          <p className="text-xs text-[#8d98aa]">
            {title}
          </p>

          <p className="mt-1.5 break-words text-sm font-medium leading-6 text-[#e1e6ef]">
            {value || "—"}
          </p>
        </div>
      ))}
    </div>
  );
}

function SelectField({
  title,
  value,
  options,
  onChange,
}: {
  title: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label>
      <span className={LABEL}>{title}</span>

      <select
        value={value}
        className={FIELD}
        onChange={(event) =>
          onChange(event.target.value)
        }
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

// ======================================================
// SIGNAL SCANNER PAGE
// ======================================================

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

  const [imageFile, setImageFile] =
    useState<File | null>(null);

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

  const [
    preferredTimeframes,
    setPreferredTimeframes,
  ] = useState<string[]>(["5M", "30M"]);

  const [soundPreference, setSoundPreference] =
    useState("Voice Alert");

  const [settingsMessage, setSettingsMessage] =
    useState("");

  // Analysis state.

  const [analysing, setAnalysing] =
    useState(false);

  const [progress, setProgress] =
    useState("");

  const [result, setResult] =
    useState<AnalysisResult | null>(null);

  const [fallbackMessage, setFallbackMessage] =
    useState("");

  const [geminiConsent, setGeminiConsent] =
    useState(false);

  const [imageLoading, setImageLoading] =
    useState(false);

  const [loginRequired, setLoginRequired] =
    useState(false);

  const fileInputRef =
    useRef<HTMLInputElement | null>(null);

  const uploadVersion = useRef(0);

  const analysisVersion = useRef(0);

  const requestRef =
    useRef<AbortController | null>(null);

  const resultsRef =
    useRef<HTMLDivElement | null>(null);

  // ====================================================
  // CLOCK
  // ====================================================

  useEffect(() => {
    setNow(new Date());

    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, []);

  // ====================================================
  // LOAD SAVED SETTINGS
  // ====================================================

  useEffect(() => {
    try {
      const saved =
        window.localStorage.getItem(SETTINGS_KEY);

      if (!saved) return;

      const settings = JSON.parse(saved);

      if (Array.isArray(settings.markets)) {
        setSelectedMarkets(
          MARKETS.filter((market) =>
            settings.markets.includes(market.symbol),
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

  // ====================================================
  // CLEANUP
  // ====================================================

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
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    return () => {
      uploadVersion.current += 1;
      analysisVersion.current += 1;

      requestRef.current?.abort();
    };
  }, []);

  const resetAnalysis = useCallback(() => {
    analysisVersion.current += 1;

    requestRef.current?.abort();
    requestRef.current = null;

    setResult(null);
    setAnalysing(false);
    setProgress("");
    setFallbackMessage("");
    setError("");
    setLoginRequired(false);
  }, []);

  // ====================================================
  // SCREENSHOT UPLOAD
  // ====================================================

  const receiveImage = useCallback(
    (file: File) => {
      resetAnalysis();

      setGeminiConsent(false);
      setImageLoading(false);

      const version = ++uploadVersion.current;

      if (!ALLOWED_TYPES.includes(file.type)) {
        setError(
          "Please upload a PNG, JPG, JPEG or WEBP screenshot.",
        );
        return;
      }

      if (file.size > MAX_FILE_SIZE) {
        setError(
          "Maximum screenshot size is 15 MB.",
        );
        return;
      }

      if (file.size === 0) {
        setError("The selected image is empty.");
        return;
      }

      setImageLoading(true);

      const url = URL.createObjectURL(file);
      const image = new Image();

      image.onload = () => {
        if (version !== uploadVersion.current) {
          URL.revokeObjectURL(url);
          return;
        }

        setImageLoading(false);

        if (
          image.naturalWidth *
            image.naturalHeight >
            40_000_000 ||
          !image.naturalWidth ||
          !image.naturalHeight
        ) {
          URL.revokeObjectURL(url);

          setError(
            "The image resolution is invalid or too large. Please use a smaller screenshot.",
          );

          return;
        }

        setImageUrl(url);
        setImageFile(file);

        setImageDimensions(
          `${image.naturalWidth} × ${image.naturalHeight}`,
        );

        setFullscreen(false);
        setTab("screenshot");
      };

      image.onerror = () => {
        URL.revokeObjectURL(url);

        if (version === uploadVersion.current) {
          setImageLoading(false);

          setError(
            "The image could not be opened. Please try another screenshot.",
          );
        }
      };

      image.src = url;
    },
    [resetAnalysis],
  );

  useEffect(() => {
    function onPaste(event: ClipboardEvent) {
      if (tab !== "screenshot") return;

      const items = Array.from(
        event.clipboardData?.items ?? [],
      );

      const imageItem = items.find((item) =>
        item.type.startsWith("image/"),
      );

      const file = imageItem?.getAsFile();

      if (!file) return;

      event.preventDefault();

      receiveImage(file);
    }

    window.addEventListener("paste", onPaste);

    return () => {
      window.removeEventListener("paste", onPaste);
    };
  }, [tab, receiveImage]);

  function handleFileChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];

    if (file) receiveImage(file);

    event.target.value = "";
  }

  function handleDrop(
    event: DragEvent<HTMLDivElement>,
  ) {
    event.preventDefault();

    setDragging(false);

    const file = event.dataTransfer.files?.[0];

    if (file) receiveImage(file);
  }

  function removeImage() {
    uploadVersion.current += 1;

    resetAnalysis();

    setImageUrl(null);
    setImageFile(null);
    setImageDimensions("");
    setImageLoading(false);
    setFullscreen(false);
    setNotes("");
    setGeminiConsent(false);
  }

  function changeInstrument(value: string) {
    resetAnalysis();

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

  function openScreenshotFor(market: Market) {
    changeInstrument(market.symbol);
    setTab("screenshot");
  }

  // ====================================================
  // SAVE SETTINGS
  // ====================================================

  function saveSettings() {
    if (!selectedMarkets.length) {
      setSettingsMessage(
        "Select at least one instrument.",
      );
      return;
    }

    if (!preferredTimeframes.length) {
      setSettingsMessage(
        "Select at least one timeframe.",
      );
      return;
    }

    try {
      window.localStorage.setItem(
        SETTINGS_KEY,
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

  // ====================================================
  // GEMINI VISION + LOCAL FALLBACK
  // ====================================================

  async function analyseScreenshot() {
    if (
      !imageFile ||
      analysing ||
      imageLoading ||
      requestRef.current
    ) {
      return;
    }

    const file = imageFile;

    const context: ScannerContext = {
      symbol,
      timeframe,
      provider,
      entryModel,
      session,
    };

    const useGemini = geminiConsent;

    const version = ++analysisVersion.current;

    const controller = new AbortController();

    requestRef.current = controller;

    setAnalysing(true);
    setResult(null);
    setError("");
    setLoginRequired(false);
    setFallbackMessage("");
    setProgress("Preparing your screenshot...");

    let timeout: number | undefined;

    const current = () =>
      version === analysisVersion.current;

    function displayResult(data: AnalysisResult) {
      if (!current()) return;

      setResult(data);
      setShowChecklist(true);

      window.setTimeout(() => {
        if (!current()) return;

        resultsRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 150);
    }

    async function runLocal(reason: string) {
      if (!current()) return;

      if (!isLocalEngineAvailable()) {
        setError(
          `${reason} Local image processing is not supported by this browser.`,
        );
        return;
      }

      setFallbackMessage(reason);

      setProgress(
        "Checking screenshot quality locally...",
      );

      try {
        const localResult =
          await analyzeImageLocally(file, context);

        if (!current()) return;

        displayResult({
          ...localResult,
          analysis: {
            ...localResult.analysis,
            detectedSymbol: "UNKNOWN",
            detectedTimeframe: "UNKNOWN",
            detectedProvider: "UNKNOWN",
          },
        });
      } catch {
        if (!current()) return;

        setError(
          "Local image processing failed. Please try a clearer or smaller screenshot.",
        );
      }
    }

    try {
      // The user can choose local-only processing.

      if (!useGemini) {
        await runLocal(
          "Local-only mode selected. Your screenshot was not sent to Gemini.",
        );

        return;
      }

      setProgress(
        "Preparing and compressing your chart...",
      );

      const processed =
        await compressImageForAnalysis(file, {
          maxWidth: 1920,
          maxHeight: 1920,
          maxSizeBytes: MAX_API_SIZE,
          quality: 0.92,
        });

      if (!current()) return;

      if (
        processed.size > MAX_API_SIZE ||
        processed.size === 0
      ) {
        await runLocal(
          "The screenshot could not be reduced below the Gemini upload limit.",
        );

        return;
      }

      const form = new FormData();

      form.append(
        "file",
        processed,
        processed.type === "image/png"
          ? "chart.png"
          : processed.type === "image/webp"
            ? "chart.webp"
            : "chart.jpg",
      );

      form.append("symbol", symbol);
      form.append("timeframe", timeframe);
      form.append("provider", provider);
      form.append("entryModel", entryModel);
      form.append("session", session);
      form.append("notes", notes);
      form.append("consent", "true");

      setProgress(
        "Gemini Vision is reviewing your chart and Mangoe LSD conditions...",
      );

      timeout = window.setTimeout(() => {
        controller.abort();
      }, 55_000);

      const response = await fetch(
        "/api/scanner/analyse",
        {
          method: "POST",
          body: form,
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
        },
      );

      if (!current()) return;

      if (response.status === 401) {
        setLoginRequired(true);

        setError(
          "Your session has expired. Please log in again.",
        );

        return;
      }

      if (response.status === 403) {
        setError(
          "The scanner request was not authorised. Refresh the page and try again.",
        );

        return;
      }

      const data: unknown = await response
        .json()
        .catch(() => null);

      if (!current()) return;

      if (!response.ok) {
        const message =
          isRecord(data) &&
          typeof data.error === "string"
            ? data.error.slice(0, 300)
            : "The screenshot analysis service is unavailable.";

        const code =
          isRecord(data) &&
          typeof data.code === "string"
            ? data.code
            : "";

        if (
          code === "AUTH_CHECK_FAILED" ||
          code === "CONSENT_REQUIRED" ||
          code === "INVALID_ORIGIN"
        ) {
          setError(message);
          return;
        }

        const canFallback =
          (
            isRecord(data) &&
            data.fallbackAvailable === true
          ) ||
          response.status === 429 ||
          response.status === 413 ||
          response.status >= 500;

        if (canFallback) {
          await runLocal(
            `${message} Local fallback has been used.`,
          );
        } else {
          setError(message);
        }

        return;
      }

      if (!isValidResult(data)) {
        await runLocal(
          "Gemini did not return a complete, readable analysis. Local fallback has been used.",
        );

        return;
      }

      if (!current()) return;

      displayResult(data);
    } catch {
      if (!current()) return;

      await runLocal(
        controller.signal.aborted
          ? "Gemini took too long to respond. Local fallback has been used."
          : "The analysis service could not be reached. Local fallback has been used.",
      );
    } finally {
      if (timeout !== undefined) {
        window.clearTimeout(timeout);
      }

      if (current()) {
        requestRef.current = null;
        setAnalysing(false);
        setProgress("");
      }
    }
  }

  function cancelAnalysis() {
    resetAnalysis();

    setError(
      "Analysis cancelled. A request already sent to Gemini may still be processed.",
    );
  }

  // ====================================================
  // DERIVED VALUES
  // ====================================================

  const luxOpen =
    getLuxembourgSession(now);

  const playbookOpen =
    getPlaybookSession(now);

  const filteredMarkets = MARKETS.filter(
    (market) =>
      selectedMarkets.includes(market.symbol) &&
      (
        marketFilter === "All" ||
        market.timeframes.includes(marketFilter)
      ),
  );

  const visibleRules = RULES.filter((rule) => {
    if (
      entryModel === "Primary" &&
      rule.key === "secondaryEntry"
    ) {
      return false;
    }

    if (
      entryModel === "Secondary" &&
      rule.key === "primaryEntry"
    ) {
      return false;
    }

    return true;
  });

  const analysis = result?.analysis;

  const isLocal =
    result?.engine === "Local Browser Engine";

  const missingRules = result
    ? visibleRules.filter(
        (rule) =>
          result.analysis.checks[rule.key].status !==
          "PASSED",
      )
    : [];

  function countChecks(status: LocalCheckStatus) {
    if (!result) return 0;

    return visibleRules.filter(
      (rule) =>
        result.analysis.checks[rule.key].status ===
        status,
    ).length;
  }

  const confirmed =
    result?.classification.status ===
      "BULLISH_CONFIRMED" ||
    result?.classification.status ===
      "BEARISH_CONFIRMED";

  const chartMismatch =
    !!analysis &&
    !isLocal &&
    (
      analysis.detectedSymbol !== symbol ||
      analysis.detectedTimeframe !== timeframe
    );

  // ====================================================
  // PAGE
  // ====================================================

  return (
    <div className="space-y-6 text-white">
      {/* HEADER */}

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
              Mangoe LSD market structure, liquidity,
              supply and demand analysis in one
              trading workspace.
            </p>

            <div className="mt-5 flex flex-wrap gap-2">
              {[
                "Mangoe LSD",
                "7 Instruments",
                "5M & 30M Focus",
                "Screenshot Analysis",
              ].map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-[#d7b56d]/20 bg-[#d7b56d]/5 px-3 py-1.5 text-xs text-[#d7b56d]"
                >
                  {item}
                </span>
              ))}

              <span className="rounded-full border border-amber-400/20 bg-amber-400/5 px-3 py-1.5 text-xs text-amber-300">
                Live data pending
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className={GOLD_BUTTON}
              onClick={() => setTab("screenshot")}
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

      {/* CLOCKS */}

      <div className="grid gap-4 md:grid-cols-3">
        <div className={`${CARD} p-5`}>
          <div className="flex items-center justify-between">
            <p className={LABEL}>South Africa</p>

            <span className="text-xs text-[#d7b56d]">
              SAST
            </span>
          </div>

          <p className="mt-3 font-mono text-3xl font-medium tracking-tight">
            {clockText(now, "Africa/Johannesburg")}
          </p>

          <p className="mt-2 text-xs text-[#8d98aa]">
            {dateText(now, "Africa/Johannesburg")}
          </p>
        </div>

        <div className={`${CARD} p-5`}>
          <div className="flex items-center justify-between">
            <p className={LABEL}>Luxembourg</p>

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
            {clockText(now, "Europe/Luxembourg")}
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

      {/* MARKET METRICS */}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <MetricCard
          title="Instruments"
          value={String(selectedMarkets.length).padStart(2, "0")}
          subtitle="Selected for scanning"
          colour="text-[#d7b56d]"
        />

        <MetricCard
          title="Developing"
          value="—"
          subtitle="Awaiting live market data"
          colour="text-amber-300"
        />

        <MetricCard
          title="Confirmed"
          value="—"
          subtitle="No live scans performed"
          colour="text-emerald-400"
        />

        <MetricCard
          title="Invalidated"
          value="—"
          subtitle="No live scans performed"
          colour="text-red-400"
        />
      </div>

      {/* TABS */}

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

      {/* LIVE SCANNER */}

      {tab === "scanner" && (
        <div className="space-y-5">
          <section className={`${CARD} p-5`}>
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div>
                <h2 className="text-xl font-semibold">
                  Market Scanner
                </h2>

                <p className={`mt-2 ${MUTED}`}>
                  Monitor Mangoe LSD conditions across
                  your selected instruments.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {["All", "5M", "30M"].map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setMarketFilter(item)}
                    className={`rounded-lg px-4 py-2 text-xs transition ${
                      marketFilter === item
                        ? "bg-[#d7b56d]/15 text-[#d7b56d]"
                        : "bg-white/5 text-[#9da8b9]"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-amber-400/15 bg-amber-400/[0.04] p-4">
              <p className="text-sm font-medium text-amber-300">
                Live market data connection pending
              </p>

              <p className="mt-2 text-xs leading-5 text-[#aab4c4]">
                Automatic market scanning requires
                a candle-data provider. Screenshot
                analysis is available separately.
                No simulated signals are displayed.
              </p>

              <button
                type="button"
                onClick={() => setTab("screenshot")}
                className="mt-3 text-sm font-medium text-[#d7b56d]"
              >
                Open Screenshot Analysis →
              </button>
            </div>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[900px] text-left">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-[#8d98aa]">
                    {[
                      "Instrument",
                      "Timeframe",
                      "Liquidity",
                      "Zone",
                      "BOS",
                      "Status",
                      "Actions",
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
                  {filteredMarkets.map((market) => (
                    <tr
                      key={market.symbol}
                      className="border-b border-white/5 transition last:border-0 hover:bg-white/[0.02]"
                    >
                      <td className="px-3 py-5">
                        <p className="font-semibold">
                          {market.symbol}
                        </p>

                        <p className="mt-1 text-xs text-[#8d98aa]">
                          {market.provider}
                        </p>

                        {["NAS100", "EUR/USD"].includes(
                          market.symbol,
                        ) && (
                          <p className="mt-1 text-[10px] text-amber-300">
                            Optional market
                          </p>
                        )}
                      </td>

                      <td className="px-3 py-5">
                        <div className="flex gap-1">
                          {market.timeframes.map((item) => (
                            <span
                              key={item}
                              className="rounded-md bg-[#d7b56d]/10 px-2 py-1 text-xs text-[#d7b56d]"
                            >
                              {item}
                            </span>
                          ))}
                        </div>
                      </td>

                      {["liquidity", "zone", "bos"].map(
                        (item) => (
                          <td
                            key={item}
                            className="px-3 py-5 text-[#657083]"
                          >
                            —
                          </td>
                        ),
                      )}

                      <td className="px-3 py-5">
                        <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-[#8d98aa]">
                          Not scanned
                        </span>
                      </td>

                      <td className="px-3 py-5">
                        <div className="flex gap-2">
                          <Link
                            href={`/workspace/charts?symbol=${encodeURIComponent(market.symbol)}`}
                            className="rounded-lg border border-white/10 px-3 py-2 text-xs text-[#aab4c4] hover:text-white"
                          >
                            Chart
                          </Link>

                          <button
                            type="button"
                            onClick={() =>
                              openScreenshotFor(market)
                            }
                            className="rounded-lg border border-[#d7b56d]/20 bg-[#d7b56d]/10 px-3 py-2 text-xs text-[#d7b56d]"
                          >
                            Screenshot
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {!filteredMarkets.length && (
                <div className="py-12 text-center text-sm text-[#8d98aa]">
                  No instruments match your selection.
                </div>
              )}
            </div>
          </section>

          <div className="grid gap-5 lg:grid-cols-2">
            {[
              ["Setup detection", "Developing Setups"],
              ["Strategy validation", "Confirmed Setups"],
            ].map(([label, title]) => (
              <section
                key={title}
                className={`${CARD} p-6`}
              >
                <p className={LABEL}>{label}</p>

                <h3 className="mt-3 text-lg font-semibold">
                  {title}
                </h3>

                <div className="mt-5 rounded-xl border border-dashed border-white/10 bg-[#090d14] px-5 py-12 text-center">
                  <p className="text-sm text-[#aab4c4]">
                    No live market scan has been performed.
                  </p>

                  <p className="mt-2 text-xs text-[#657083]">
                    Results will appear here after
                    market data is connected.
                  </p>
                </div>
              </section>
            ))}
          </div>
        </div>
      )}

      {/* SCREENSHOT ANALYSIS */}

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

                <p className={`mt-2 ${MUTED}`}>
                  Upload your TradingView chart for
                  a Mangoe LSD assessment.
                </p>
              </div>

              <span className="w-fit rounded-full border border-[#d7b56d]/25 bg-[#d7b56d]/5 px-3 py-2 text-xs text-[#d7b56d]">
                Gemini Vision + Local Engine
              </span>
            </div>

            <fieldset
              disabled={analysing}
              className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
            >
              <SelectField
                title="Instrument"
                value={symbol}
                options={MARKETS.map((market) => market.symbol)}
                onChange={changeInstrument}
              />

              <SelectField
                title="Timeframe"
                value={timeframe}
                options={TIMEFRAMES}
                onChange={(value) => {
                  resetAnalysis();
                  setTimeframe(value);
                }}
              />

              <SelectField
                title="Chart provider"
                value={provider}
                options={["Pepperstone", "Tickmill"]}
                onChange={(value) => {
                  resetAnalysis();
                  setProvider(value);
                }}
              />

              <label>
                <span className={LABEL}>Strategy</span>

                <input
                  value="Mangoe LSD"
                  readOnly
                  className={`${FIELD} cursor-default`}
                />
              </label>

              <label>
                <span className={LABEL}>
                  Entry model
                </span>

                <select
                  value={entryModel}
                  className={FIELD}
                  onChange={(event) => {
                    resetAnalysis();
                    setEntryModel(event.target.value);
                  }}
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

              <SelectField
                title="Trading session"
                value={session}
                options={[
                  "All sessions",
                  "London",
                  "New York",
                  "Overlap",
                  "Asia",
                ]}
                onChange={(value) => {
                  resetAnalysis();
                  setSession(value);
                }}
              />
            </fieldset>

            {!["5M", "30M"].includes(timeframe) && (
              <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 text-xs leading-5 text-amber-300">
                The selected timeframe is available
                for observation only. Final Mangoe
                confirmation is restricted to 5M
                and 30M.
              </div>
            )}

            {["NAS100", "EUR/USD"].includes(symbol) && (
              <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs leading-5 text-[#aab4c4]">
                This instrument is available for
                review but is outside the preferred
                instrument list in the supplied playbook.
              </div>
            )}

            {/* FILE INPUT */}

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
              onDragLeave={() => setDragging(false)}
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
                    {imageLoading
                      ? "Loading screenshot..."
                      : "Upload your chart screenshot"}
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
                    PNG, JPG, JPEG or WEBP · Maximum 15 MB
                  </p>
                </div>
              ) : (
                <div>
                  <div className="flex flex-col justify-between gap-3 border-b border-white/10 p-4 sm:flex-row sm:items-center">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {imageFile?.name || "TradingView screenshot"}
                      </p>

                      <p className="mt-1 text-xs text-[#8d98aa]">
                        {imageDimensions}
                        {" · "}
                        {formatFileSize(imageFile?.size ?? 0)}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setFullscreen(true)}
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
                      {imageLoading
                        ? "Loading replacement..."
                        : "Screenshot loaded successfully"}
                    </span>

                    <span className="text-xs text-[#8d98aa]">
                      {symbol} · {timeframe} · {provider}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* SCREENSHOT GUIDANCE */}

            <div className="mt-5 rounded-xl border border-white/10 bg-[#090d14] p-5">
              <p className="text-sm font-medium text-[#d7b56d]">
                For better screenshot analysis
              </p>

              <ul className="mt-3 space-y-2 text-xs leading-5 text-[#8d98aa]">
                <li>
                  • Include the instrument, timeframe
                  and visible price scale.
                </li>
                <li>
                  • Show enough historical candles
                  to evaluate liquidity and structure.
                </li>
                <li>
                  • Keep candle bodies and wicks
                  clearly visible.
                </li>
                <li>
                  • Avoid covering the chart with
                  unnecessary indicators.
                </li>
                <li>
                  • Include candles after a confirmation
                  candle where possible.
                </li>
                <li>
                  • Hide sensitive account and personal
                  information before uploading.
                </li>
              </ul>
            </div>

            {/* NOTES */}

            <div className="mt-6">
              <label>
                <span className={LABEL}>
                  Additional notes (optional)
                </span>

                <textarea
                  rows={4}
                  maxLength={1500}
                  value={notes}
                  disabled={analysing}
                  onChange={(event) => {
                    resetAnalysis();
                    setNotes(event.target.value);
                  }}
                  placeholder="Describe what you see on the chart or which part of the setup you want reviewed..."
                  className={`${FIELD} resize-y`}
                />
              </label>

              <p className="mt-2 text-right text-xs text-[#657083]">
                {notes.length} / 1500
              </p>
            </div>

            {/* GEMINI CONSENT */}

            <div className="mt-5 rounded-2xl border border-[#d7b56d]/20 bg-[#d7b56d]/[0.04] p-5">
              <p className={LABEL}>
                Analysis engine
              </p>

              <label className="mt-4 flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={geminiConsent}
                  disabled={analysing}
                  onChange={(event) => {
                    resetAnalysis();
                    setGeminiConsent(event.target.checked);
                  }}
                  className="mt-1 h-5 w-5 shrink-0 accent-[#d7b56d]"
                />

                <span>
                  <span className="block text-sm font-semibold text-[#d7b56d]">
                    Enable Gemini Vision analysis
                  </span>

                  <span className="mt-2 block text-xs leading-5 text-[#aab4c4]">
                    I agree to send this screenshot,
                    selected chart details and optional
                    notes through TshedzaFx to Google
                    Gemini when I click Analyse Screenshot.
                  </span>
                </span>
              </label>

              <p className="mt-4 text-xs leading-5 text-[#8d98aa]">
                TshedzaFx does not save screenshots
                through this analysis API. Google
                processes the submitted information
                under its applicable API terms and
                data-use policies. Do not include
                confidential information.
              </p>

              <div className="mt-4 rounded-xl border border-white/10 bg-[#090d14] p-4">
                <p className="text-sm font-medium">
                  {geminiConsent
                    ? "Gemini Vision + Automatic Fallback"
                    : "Local Browser Engine Only"}
                </p>

                <p className="mt-2 text-xs leading-5 text-[#8d98aa]">
                  {geminiConsent
                    ? "Gemini will assess your visible Mangoe LSD conditions. If unavailable, the local engine will check image quality."
                    : "Your image stays on this device. Local processing checks image quality only and cannot confirm trading setups."}
                </p>
              </div>
            </div>

            {/* ANALYSE BUTTON */}

            <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-medium">
                  {analysing
                    ? "Analysis in progress"
                    : imageFile
                      ? "Screenshot ready for review"
                      : "Waiting for screenshot"}
                </p>

                <p className="mt-1 text-xs leading-5 text-[#8d98aa]">
                  {geminiConsent
                    ? "AI-assisted Mangoe LSD screenshot assessment"
                    : "Local image quality assessment"}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                {analysing && (
                  <button
                    type="button"
                    onClick={cancelAnalysis}
                    className={GHOST_BUTTON}
                  >
                    Cancel
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void analyseScreenshot()}
                  disabled={
                    !imageFile ||
                    analysing ||
                    imageLoading
                  }
                  className={`${GOLD_BUTTON} flex items-center justify-center gap-3`}
                >
                  {analysing && (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#10141c]/30 border-t-[#10141c]" />
                  )}

                  {analysing
                    ? "Analysing..."
                    : result
                      ? "Analyse Again"
                      : "Analyse Screenshot"}
                </button>
              </div>
            </div>

            {/* PROGRESS */}

            {analysing && (
              <div
                role="status"
                aria-live="polite"
                className="mt-5 rounded-xl border border-[#d7b56d]/20 bg-[#d7b56d]/5 p-5"
              >
                <div className="flex items-center gap-3">
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#d7b56d]/20 border-t-[#d7b56d]" />

                  <p className="text-sm font-medium text-[#d7b56d]">
                    {progress}
                  </p>
                </div>

                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full w-full animate-pulse rounded-full bg-[#d7b56d]/70" />
                </div>

                <p className="mt-3 text-xs text-[#8d98aa]">
                  Please keep this page open while
                  your chart is being processed.
                </p>
              </div>
            )}

            {/* ERROR */}

            {error && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-red-400/20 bg-red-400/5 p-4 text-sm text-red-400"
              >
                <p>{error}</p>

                {loginRequired && (
                  <Link
                    href="/login"
                    className="mt-3 inline-block underline"
                  >
                    Return to login
                  </Link>
                )}
              </div>
            )}

            {fallbackMessage && (
              <div
                role="status"
                className="mt-5 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4"
              >
                <p className="text-sm font-medium text-amber-300">
                  Local Browser Engine
                </p>

                <p className="mt-2 text-xs leading-5 text-[#aab4c4]">
                  {fallbackMessage}
                </p>

                <p className="mt-2 text-xs leading-5 text-amber-300">
                  No trading setup has been confirmed
                  by local image processing.
                </p>
              </div>
            )}
          </section>

          {/* ANALYSIS RESULT HEADER */}

          <div
            ref={resultsRef}
            className="scroll-mt-24"
          >
            {result && analysis && (
              <section className={`${CARD} p-6`}>
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div>
                    <p className={LABEL}>
                      Mangoe LSD · Analysis Results
                    </p>

                    <h2 className="mt-3 text-2xl font-semibold">
                      {symbol} · {timeframe}
                    </h2>

                    <p className="mt-2 text-sm text-[#8d98aa]">
                      {provider} · {entryModel} · {session}
                    </p>
                  </div>

                  <div className="sm:text-right">
                    <p className="text-sm font-medium text-[#d7b56d]">
                      {result.engine}
                    </p>

                    <p className="mt-2 text-xs text-[#8d98aa]">
                      {new Date(
                        result.analysedAt,
                      ).toLocaleString("en-GB", {
                        timeZone: "Africa/Johannesburg",
                      })}{" "}
                      SAST
                    </p>
                  </div>
                </div>

                <div
                  aria-live="polite"
                  className="mt-6 rounded-2xl border border-white/10 bg-[#090d14] p-5"
                >
                  <p className={LABEL}>
                    Screenshot setup classification
                  </p>

                  <p
                    className={`mt-3 text-2xl font-semibold ${
                      STATUS_COLOURS[
                        result.classification.status
                      ]
                    }`}
                  >
                    {
                      STATUS_LABELS[
                        result.classification.status
                      ]
                    }
                  </p>

                  <p className="mt-3 text-sm leading-6 text-[#aab4c4]">
                    {result.classification.reason}
                  </p>

                  {result.classification.confirmedModel && (
                    <p className="mt-3 text-sm text-[#d7b56d]">
                      Entry model:{" "}
                      {result.classification.confirmedModel}
                    </p>
                  )}

                  {confirmed && (
                    <p className="mt-4 rounded-lg border border-amber-400/20 bg-amber-400/5 p-3 text-xs leading-5 text-amber-300">
                      This classification is based on
                      AI interpretation of a static
                      screenshot. Independently verify
                      the candle sequence and price levels
                      on your broker chart. It is not
                      a live execution signal.
                    </p>
                  )}
                </div>

                {chartMismatch && (
                  <div className="mt-5 rounded-xl border border-red-400/20 bg-red-400/5 p-4 text-sm text-red-300">
                    The instrument or timeframe could
                    not be matched to your selected
                    chart. Check the selection and
                    screenshot before reviewing levels.
                  </div>
                )}

                <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {(
                    [
                      "PASSED",
                      "FAILED",
                      "WAITING",
                      "UNABLE_TO_VERIFY",
                    ] as LocalCheckStatus[]
                  ).map((status) => (
                    <div
                      key={status}
                      className="rounded-xl border border-white/10 bg-[#090d14] p-4"
                    >
                      <p className={LABEL}>
                        {CHECK_LABELS[status]}
                      </p>

                      <p
                        className={`mt-3 text-3xl font-semibold ${CHECK_COLOURS[status]}`}
                      >
                        {countChecks(status)}
                      </p>
                    </div>
                  ))}
                </div>

                <p className="mt-4 text-xs leading-5 text-[#8d98aa]">
                  {countChecks("PASSED")} of{" "}
                  {visibleRules.length} displayed
                  checks passed. This is a checklist
                  count, not a probability of success.
                  Primary and secondary entries are
                  alternative models.
                </p>

                <div className="mt-6 border-t border-white/10 pt-5">
                  <h3 className="text-lg font-semibold">
                    Analysis Explanation
                  </h3>

                  <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-[#aab4c4]">
                    {analysis.explanation}
                  </p>
                </div>

                {analysis.limitations.length > 0 && (
                  <div className="mt-6 rounded-xl border border-amber-400/15 bg-amber-400/[0.03] p-5">
                    <h3 className="text-sm font-medium text-amber-300">
                      Analysis limitations
                    </h3>

                    <ul className="mt-3 space-y-2">
                      {analysis.limitations.map(
                        (item, index) => (
                          <li
                            key={`${index}-${item}`}
                            className="break-words text-xs leading-5 text-[#aab4c4]"
                          >
                            • {item}
                          </li>
                        ),
                      )}
                    </ul>
                  </div>
                )}

                {isLocal && result.imageMetrics && (
                  <div className="mt-6 rounded-xl border border-white/10 bg-[#090d14] p-5">
                    <h3 className="text-base font-semibold">
                      Local Image Quality
                    </h3>

                    <DetailRows
                      rows={[
                        [
                          "Image dimensions",
                          `${result.imageMetrics.width} × ${result.imageMetrics.height}`,
                        ],
                        [
                          "Estimated image quality",
                          analysis.chartQuality,
                        ],
                        [
                          "Brightness",
                          String(result.imageMetrics.brightness),
                        ],
                        [
                          "Contrast",
                          String(result.imageMetrics.contrast),
                        ],
                        [
                          "Edge sharpness",
                          String(result.imageMetrics.sharpness),
                        ],
                      ]}
                    />

                    <p className="mt-4 text-xs leading-5 text-[#8d98aa]">
                      These measurements describe
                      the uploaded image, not market
                      direction or trading conditions.
                    </p>
                  </div>
                )}

                <p className="mt-6 border-t border-white/10 pt-4 text-xs leading-5 text-[#8d98aa]">
                  {result.disclaimer}
                </p>
              </section>
            )}
          </div>

          {/* CHECKLIST AND REPORT */}

          <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
            <div className="min-w-0 space-y-5">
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
                      setShowChecklist((current) => !current)
                    }
                    className="text-sm text-[#d7b56d]"
                  >
                    {showChecklist ? "Hide" : "Show"}
                  </button>
                </div>

                <p className="mt-3 text-xs leading-5 text-[#8d98aa]">
                  {result
                    ? isLocal
                      ? "Local processing cannot verify the strategy conditions."
                      : "Review the reported evidence for each Mangoe LSD condition."
                    : "The results of each condition will appear after analysis."}
                </p>

                {showChecklist && (
                  <div className="mt-5 space-y-3">
                    {visibleRules.map((rule) => {
                      const check =
                        analysis?.checks[rule.key];

                      return (
                        <div
                          key={rule.id}
                          className="flex items-start gap-3 rounded-xl border border-white/5 bg-[#090d14] p-4"
                        >
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#d7b56d]/10 text-xs font-semibold text-[#d7b56d]">
                            {String(rule.id).padStart(2, "0")}
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-white">
                              {rule.title}
                            </p>

                            <p className="mt-1 text-xs leading-5 text-[#8d98aa]">
                              {rule.description}
                            </p>

                            <p
                              className={`mt-3 text-xs font-semibold ${
                                check
                                  ? CHECK_COLOURS[check.status]
                                  : "text-[#657083]"
                              }`}
                            >
                              {check
                                ? CHECK_LABELS[check.status]
                                : analysing
                                  ? "Evaluating..."
                                  : "Not evaluated"}
                            </p>

                            {check && (
                              <p className="mt-2 break-words text-xs leading-5 text-[#aab4c4]">
                                {check.evidence}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* TECHNICAL LEVELS */}

              {result && analysis && !isLocal && (
                <section className={`${CARD} p-6`}>
                  <p className={LABEL}>
                    Chart observations
                  </p>

                  <h2 className="mt-2 text-xl font-semibold">
                    Supply, Demand &amp; Liquidity
                  </h2>

                  <DetailRows
                    rows={[
                      ["Demand zone", analysis.demandZone],
                      ["Supply zone", analysis.supplyZone],
                      ["Accuracy zone", analysis.accuracyZone],
                      [
                        "Buy-side liquidity",
                        analysis.buySideLiquidity,
                      ],
                      [
                        "Sell-side liquidity",
                        analysis.sellSideLiquidity,
                      ],
                      [
                        "Break of structure",
                        analysis.structureBreak,
                      ],
                      [
                        "Market structure",
                        analysis.marketStructure,
                      ],
                    ]}
                  />
                </section>
              )}
            </div>

            {/* RIGHT SIDE REPORT */}

            <div className="min-w-0 space-y-5">
              <section className={`${CARD} p-6`}>
                <p className={LABEL}>
                  Analysis report
                </p>

                <h2 className="mt-2 text-xl font-semibold">
                  Setup Summary
                </h2>

                <div className="mt-5 rounded-xl border border-white/10 bg-[#090d14] p-5">
                  <p className={LABEL}>
                    Setup status
                  </p>

                  <p
                    className={`mt-3 text-lg font-semibold ${
                      result
                        ? STATUS_COLOURS[
                            result.classification.status
                          ]
                        : "text-[#aab4c4]"
                    }`}
                  >
                    {result
                      ? STATUS_LABELS[
                          result.classification.status
                        ]
                      : analysing
                        ? "Analysing..."
                        : "Not evaluated"}
                  </p>

                  <p className="mt-3 text-xs leading-5 text-[#8d98aa]">
                    {result
                      ? result.classification.reason
                      : "Upload and analyse your chart to view the assessment."}
                  </p>
                </div>

                <DetailRows
                  rows={[
                    ["Selected instrument", symbol],
                    ["Selected timeframe", timeframe],
                    ["Strategy", "Mangoe LSD"],
                    ["Selected provider", provider],
                    ["Entry model", entryModel],
                    [
                      "Detected instrument",
                      analysis?.detectedSymbol ?? "—",
                    ],
                    [
                      "Detected timeframe",
                      analysis?.detectedTimeframe ?? "—",
                    ],
                    [
                      "Detected provider",
                      analysis?.detectedProvider ?? "—",
                    ],
                    [
                      "Chart quality",
                      analysis?.chartQuality ?? "—",
                    ],
                    [
                      "Market direction",
                      analysis
                        ? readable(analysis.direction)
                        : "—",
                    ],
                    [
                      "Zone type",
                      analysis?.zoneType ?? "—",
                    ],
                    [
                      "Confirmation candle closed",
                      analysis?.confirmationCandleClosed ?? "—",
                    ],
                    [
                      "Confirmed model",
                      result?.classification.confirmedModel ??
                        "—",
                    ],
                    [
                      "Invalidation",
                      analysis?.invalidation ?? "—",
                    ],
                  ]}
                />
              </section>

              {/* PRICE REFERENCES */}

              {result && analysis && !isLocal && (
                <section className={`${CARD} p-6`}>
                  <p className={LABEL}>
                    Playbook references
                  </p>

                  <h3 className="mt-3 text-lg font-semibold">
                    Technical Levels
                  </h3>

                  {chartMismatch ||
                  analysis.chartQuality === "UNCLEAR" ? (
                    <p className="mt-4 text-sm leading-6 text-amber-300">
                      Technical levels are withheld
                      because the selected chart
                      could not be verified reliably.
                    </p>
                  ) : (
                    <DetailRows
                      rows={[
                        [
                          "Entry confirmation reference",
                          analysis.entryReference,
                        ],
                        [
                          "Stop-loss reference",
                          analysis.stopReference,
                        ],
                        [
                          "Potential target reference",
                          analysis.targetReference,
                        ],
                        [
                          "Risk-to-reward reference",
                          analysis.riskRewardReference,
                        ],
                        [
                          "Invalidation condition",
                          analysis.invalidation,
                        ],
                      ]}
                    />
                  )}

                  <p className="mt-5 text-xs leading-5 text-amber-300">
                    These are AI-reported chart
                    references, not executable prices.
                    Verify all levels independently
                    against the original chart.
                  </p>
                </section>
              )}

              {/* MISSING CONDITIONS */}

              <section className={`${CARD} p-6`}>
                <p className={LABEL}>
                  Analysis feedback
                </p>

                <h3 className="mt-3 text-lg font-semibold">
                  Missing Conditions
                </h3>

                {!result ? (
                  <p className={`mt-3 ${MUTED}`}>
                    Missing or unverifiable
                    conditions will appear here
                    after analysis.
                  </p>
                ) : missingRules.length === 0 ? (
                  <p className="mt-4 text-sm leading-6 text-emerald-400">
                    All displayed checklist items
                    were reported as passed. Review
                    the overall classification and
                    limitations separately.
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {missingRules.map((rule) => {
                      const check =
                        result.analysis.checks[rule.key];

                      return (
                        <div
                          key={rule.key}
                          className="rounded-xl border border-white/5 bg-[#090d14] p-4"
                        >
                          <p
                            className={`text-xs font-semibold ${CHECK_COLOURS[check.status]}`}
                          >
                            {CHECK_LABELS[check.status]}
                          </p>

                          <p className="mt-2 text-sm font-medium">
                            {rule.title}
                          </p>

                          <p className="mt-2 break-words text-xs leading-5 text-[#8d98aa]">
                            {check.evidence}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* ANNOTATION LEGEND */}

              <section className={`${CARD} p-6`}>
                <p className={LABEL}>
                  Chart markings
                </p>

                <h3 className="mt-3 text-lg font-semibold">
                  Annotation Legend
                </h3>

                <div className="mt-5 space-y-4">
                  {[
                    ["Demand zone", "bg-blue-500"],
                    ["Supply zone", "bg-red-500"],
                    ["Liquidity", "bg-yellow-400"],
                    ["Break of structure", "bg-purple-500"],
                    ["Confirmation candle", "bg-emerald-400"],
                    ["Invalidated zone", "bg-gray-500"],
                  ].map(([label, colour]) => (
                    <div
                      key={label}
                      className="flex items-center gap-3"
                    >
                      <span
                        className={`h-3 w-3 rounded-sm ${colour}`}
                      />

                      <span className="text-sm text-[#aab4c4]">
                        {label}
                      </span>
                    </div>
                  ))}
                </div>

                <p className="mt-5 text-xs leading-5 text-[#657083]">
                  Automatic drawing is not yet connected.
                  The current analysis provides
                  text-based observations.
                </p>
              </section>
            </div>
          </div>
        </div>
      )}

      {/* HISTORY */}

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
                    <p className="text-lg font-medium">
                      No analysis history
                    </p>

                    <p className="mt-3 text-sm text-[#8d98aa]">
                      Screenshot analysis is currently
                      temporary. History storage has
                      not yet been connected.
                    </p>

                    {result && (
                      <button
                        type="button"
                        onClick={() => setTab("screenshot")}
                        className={`${GOLD_BUTTON} mt-6`}
                      >
                        View Current Analysis
                      </button>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* SETTINGS */}

      {tab === "settings" && (
        <section className={`${CARD} p-6`}>
          <p className={LABEL}>
            Scanner configuration
          </p>

          <h2 className="mt-2 text-2xl font-semibold">
            Scanner Settings
          </h2>

          <p className={`mt-3 ${MUTED}`}>
            Choose your instruments, timeframes
            and notification preferences.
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
                    selectedMarkets.includes(market.symbol)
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
                    onChange={() => {
                      setSelectedMarkets((current) =>
                        toggleValue(current, market.symbol),
                      );

                      setSettingsMessage("");
                    }}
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
                  onClick={() => {
                    setPreferredTimeframes((current) =>
                      toggleValue(current, item),
                    );

                    setSettingsMessage("");
                  }}
                  className={`rounded-xl border px-6 py-3 text-sm transition ${
                    preferredTimeframes.includes(item)
                      ? "border-[#d7b56d]/40 bg-[#d7b56d]/10 text-[#d7b56d]"
                      : "border-white/10 bg-[#090d14] text-[#8d98aa]"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>

            <p className="mt-3 text-xs leading-5 text-[#8d98aa]">
              The Mangoe LSD playbook prioritises
              5M and 30M.
            </p>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-2">
            <SelectField
              title="Notification sound"
              value={soundPreference}
              options={[
                "Alarm",
                "Notification",
                "Voice Alert",
                "Off",
              ]}
              onChange={(value) => {
                setSoundPreference(value);
                setSettingsMessage("");
              }}
            />

            <SelectField
              title="Screenshot chart theme"
              value={chartTheme}
              options={[
                "Automatic",
                "White background",
                "Dark background",
              ]}
              onChange={(value) => {
                setChartTheme(value);
                setSettingsMessage("");
              }}
            />
          </div>

          <div className="mt-7 rounded-xl border border-white/10 bg-[#090d14] p-5">
            <h3 className="text-sm font-medium text-[#d7b56d]">
              Strategy configuration
            </h3>

            <DetailRows
              rows={[
                ["Strategy", "Mangoe LSD"],
                ["Minimum retracement", "2 candles"],
                ["Primary confirmation", "Directional candle close"],
                ["Secondary confirmation", "Previous candle break"],
                ["Preferred session", "07:00 – 15:00 UTC"],
                ["Analysis engine", "Gemini Vision with consent"],
                ["Fallback", "Local image quality processing"],
                ["Simulated signals", "Disabled"],
              ]}
            />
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
            Preferences are saved in this browser.
            Scanner notifications and chart-theme
            processing preferences are not yet
            connected to automatic market scanning.
          </p>
        </section>
      )}

      {/* FOOTER */}

      <section className="rounded-2xl border border-white/5 bg-[#0c1017] p-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["Strategy", "Mangoe LSD", "text-[#d7b56d]"],
            [
              "Screenshot upload",
              "Browser available",
              "text-emerald-400",
            ],
            [
              "Market data",
              "Not connected",
              "text-amber-300",
            ],
            [
              "Image analysis",
              result?.engine ?? "Gemini + Local",
              "text-[#d7b56d]",
            ],
          ].map(([title, value, colour]) => (
            <div key={title}>
              <p className={LABEL}>{title}</p>

              <p className={`mt-2 text-sm ${colour}`}>
                {value}
              </p>
            </div>
          ))}
        </div>

        <p className="mt-5 border-t border-white/5 pt-4 text-xs leading-5 text-[#657083]">
          Session indicators use weekday clock
          schedules and do not account for market
          holidays. Screenshot interpretation may
          contain errors and does not provide live
          broker data or guarantee trading results.
        </p>
      </section>

      {/* FULLSCREEN PREVIEW */}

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
              onClick={() => setFullscreen(false)}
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
}
