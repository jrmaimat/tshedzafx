// ======================================================
// TSHEDZAFX SIGNAL SCANNER
// Free Local Browser Engine + Image Compression
// This engine does NOT replace Gemini Vision.
// It checks image quality only and never invents a signal.
// ======================================================

export type ScannerContext = {
  symbol: string;
  timeframe: string;
  provider: string;
  entryModel: string;
  session: string;
};

export type LocalCheckStatus =
  | "PASSED"
  | "FAILED"
  | "WAITING"
  | "UNABLE_TO_VERIFY";

export type LocalRuleCheck = {
  status: LocalCheckStatus;
  evidence: string;
};

export type LocalCheckName =
  | "zone"
  | "liquidity"
  | "retracement"
  | "proximity"
  | "structureBreak"
  | "untouchedZone"
  | "zoneValidity"
  | "retest"
  | "wickRejection"
  | "primaryEntry"
  | "secondaryEntry"
  | "stopPlacement";

export type LocalAnalysisResult = {
  ok: true;
  engine: "Local Browser Engine";
  fallbackUsed: true;
  analysedAt: string;
  selected: ScannerContext;
  classification: {
    status: "UNABLE_TO_VERIFY";
    reason: string;
    confirmedModel: null;
  };
  analysis: {
    detectedSymbol: string;
    detectedTimeframe: string;
    detectedProvider: string;
    chartQuality: "CLEAR" | "PARTIAL" | "UNCLEAR";
    direction: "UNKNOWN";
    zoneType: "UNKNOWN";
    marketStructure: string;
    supplyZone: string;
    demandZone: string;
    buySideLiquidity: string;
    sellSideLiquidity: string;
    structureBreak: string;
    accuracyZone: string;
    confirmationCandleClosed: "UNKNOWN";
    entryReference: string;
    stopReference: string;
    targetReference: string;
    riskRewardReference: string;
    invalidation: string;
    explanation: string;
    limitations: string[];
    checks: Record<LocalCheckName, LocalRuleCheck>;
  };
  summary: {
    totalChecks: number;
    passed: number;
    failed: number;
    waiting: number;
    unableToVerify: number;
    passedChecks: LocalCheckName[];
    failedChecks: LocalCheckName[];
    waitingChecks: LocalCheckName[];
    unverifiableChecks: LocalCheckName[];
  };
  imageMetrics: {
    width: number;
    height: number;
    fileSize: number;
    brightness: number;
    contrast: number;
    sharpness: number;
    blueRatio: number;
    redRatio: number;
    greenRatio: number;
    whiteRatio: number;
    blackRatio: number;
  };
  disclaimer: string;
  screenshotSavedByTshedzaFx: false;
};

const ALL_CHECKS: LocalCheckName[] = [
  "zone",
  "liquidity",
  "retracement",
  "proximity",
  "structureBreak",
  "untouchedZone",
  "zoneValidity",
  "retest",
  "wickRejection",
  "primaryEntry",
  "secondaryEntry",
  "stopPlacement",
];

function applicableChecks(entryModel: string): LocalCheckName[] {
  if (entryModel === "Primary") {
    return ALL_CHECKS.filter((name) => name !== "secondaryEntry");
  }
  if (entryModel === "Secondary") {
    return ALL_CHECKS.filter((name) => name !== "primaryEntry");
  }
  return [...ALL_CHECKS];
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read the screenshot image."));
    };
    img.src = url;
  });
}

function calculateSharpness(
  gray: Uint8ClampedArray,
  width: number,
  height: number,
): number {
  if (width < 3 || height < 3) return 0;
  let sum = 0;
  let sumSq = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const lap =
        4 * gray[i] -
        gray[i - 1] -
        gray[i + 1] -
        gray[i - width] -
        gray[i + width];
      sum += lap;
      sumSq += lap * lap;
      count++;
    }
  }
  if (count === 0) return 0;
  const mean = sum / count;
  return sumSq / count - mean * mean;
}

/**
 * Free local analysis.
 * Checks image quality and basic colour distribution only.
 * It cannot reliably identify Mangoe LSD zones, liquidity,
 * structure breaks, or candle closes from a screenshot.
 */
export async function analyzeImageLocally(
  file: File,
  context: ScannerContext,
): Promise<LocalAnalysisResult> {
  const img = await loadImage(file);
  const width = img.naturalWidth;
  const height = img.naturalHeight;

  if (!width || !height) {
    throw new Error("The screenshot dimensions could not be read.");
  }

  // Analyse a smaller copy for speed.
  const maxSide = 400;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("Image analysis is not available in this browser.");
  }
  ctx.drawImage(img, 0, 0, w, h);

  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;
  const totalPixels = w * h;

  const gray = new Uint8ClampedArray(totalPixels);
  let brightnessSum = 0;
  let blue = 0;
  let red = 0;
  let green = 0;
  let white = 0;
  let black = 0;

  for (let i = 0; i < totalPixels; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    gray[i] = lum;
    brightnessSum += lum;

    if (b > r + 20 && b > g + 10) blue++;
    if (r > g + 20 && r > b + 20) red++;
    if (g > r + 15 && g > b + 10) green++;
    if (r > 200 && g > 200 && b > 200) white++;
    if (r < 50 && g < 50 && b < 50) black++;
  }

  const brightness = brightnessSum / totalPixels;

  let contrastSum = 0;
  for (let i = 0; i < totalPixels; i++) {
    const diff = gray[i] - brightness;
    contrastSum += diff * diff;
  }
  const contrast = Math.sqrt(contrastSum / totalPixels);
  const sharpness = calculateSharpness(gray, w, h);

  let chartQuality: "CLEAR" | "PARTIAL" | "UNCLEAR" = "CLEAR";
  if (
    width < 640 ||
    height < 360 ||
    sharpness < 80 ||
    brightness > 252 ||
    brightness < 3
  ) {
    chartQuality = "UNCLEAR";
  } else if (sharpness < 250 || contrast < 12) {
    chartQuality = "PARTIAL";
  }

  const checks = {} as Record<LocalCheckName, LocalRuleCheck>;
  for (const name of ALL_CHECKS) {
    checks[name] = {
      status: "UNABLE_TO_VERIFY",
      evidence:
        "The local browser engine cannot reliably verify this Mangoe LSD condition from a screenshot. Gemini Vision or manual chart review is required.",
    };
  }

  const selectedChecks = applicableChecks(context.entryModel);

  return {
    ok: true,
    engine: "Local Browser Engine",
    fallbackUsed: true,
    analysedAt: new Date().toISOString(),
    selected: context,
    classification: {
      status: "UNABLE_TO_VERIFY",
      reason:
        "Local analysis checked image quality only. It cannot confirm a Mangoe LSD setup.",
      confirmedModel: null,
    },
    analysis: {
      detectedSymbol: context.symbol,
      detectedTimeframe: context.timeframe,
      detectedProvider: context.provider,
      chartQuality,
      direction: "UNKNOWN",
      zoneType: "UNKNOWN",
      marketStructure: "Unable to verify",
      supplyZone: "Unable to verify",
      demandZone: "Unable to verify",
      buySideLiquidity: "Unable to verify",
      sellSideLiquidity: "Unable to verify",
      structureBreak: "Unable to verify",
      accuracyZone: "Unable to verify",
      confirmationCandleClosed: "UNKNOWN",
      entryReference: "Unable to verify",
      stopReference: "Unable to verify",
      targetReference: "Unable to verify",
      riskRewardReference: "Unable to verify",
      invalidation: "Unable to verify",
      explanation:
        "Local browser analysis completed. This free fallback checked image quality and basic colour distribution only. It cannot reliably identify supply, demand, liquidity, structure breaks, or candle closes from a screenshot. Use Gemini Vision for a Mangoe LSD assessment, or verify the setup manually using your checklist.",
      limitations: [
        "The local engine cannot read instrument, timeframe, or broker labels from the chart. Selected values are shown unverified.",
        "Colour ratios do not prove bullish or bearish direction and are not used as a signal.",
        "Supply, demand, liquidity, BOS, retest, wick rejection, and candle-close conditions cannot be confirmed locally.",
        "Cropped, blurry, or low-resolution screenshots will reduce reliability further.",
        "This is not a live market feed and not financial advice.",
      ],
      checks,
    },
    summary: {
      totalChecks: selectedChecks.length,
      passed: 0,
      failed: 0,
      waiting: 0,
      unableToVerify: selectedChecks.length,
      passedChecks: [],
      failedChecks: [],
      waitingChecks: [],
      unverifiableChecks: selectedChecks,
    },
    imageMetrics: {
      width,
      height,
      fileSize: file.size,
      brightness: Math.round(brightness * 10) / 10,
      contrast: Math.round(contrast * 10) / 10,
      sharpness: Math.round(sharpness),
      blueRatio: Math.round((blue / totalPixels) * 10000) / 100,
      redRatio: Math.round((red / totalPixels) * 10000) / 100,
      greenRatio: Math.round((green / totalPixels) * 10000) / 100,
      whiteRatio: Math.round((white / totalPixels) * 10000) / 100,
      blackRatio: Math.round((black / totalPixels) * 10000) / 100,
    },
    disclaimer:
      "Local fallback analysis only. This is not a live market feed, not a trading signal, and not financial advice. Verify chart observations independently.",
    screenshotSavedByTshedzaFx: false,
  };
}

/**
 * Compress a screenshot in the browser before sending to Gemini.
 * Keeps the upload under the API limit and reduces data use.
 */
export async function compressImageForAnalysis(
  file: File,
  options?: {
    maxWidth?: number;
    maxHeight?: number;
    maxSizeBytes?: number;
    quality?: number;
  },
): Promise<File> {
  const maxWidth = options?.maxWidth ?? 1920;
  const maxHeight = options?.maxHeight ?? 1080;
  const maxSizeBytes = options?.maxSizeBytes ?? 3 * 1024 * 1024;
  const startQuality = options?.quality ?? 0.85;

  try {
    const img = await loadImage(file);
    const width = img.naturalWidth;
    const height = img.naturalHeight;

    const scale = Math.min(1, maxWidth / width, maxHeight / height);
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));

    // Already small enough and within size limit.
    if (scale === 1 && file.size <= maxSizeBytes) {
      return file;
    }

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    // White background for JPEG conversion.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    let quality = startQuality;
    let blob: Blob | null = null;

    while (quality >= 0.5) {
      blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality),
      );
      if (!blob) return file;
      if (blob.size <= maxSizeBytes) break;
      quality -= 0.1;
    }

    if (!blob) return file;

    const baseName = file.name.replace(/\.[^.]+$/, "") || "screenshot";
    return new File([blob], `${baseName}.jpg`, {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } catch {
    // If compression fails, return the original file.
    return file;
  }
}

export function isLocalEngineAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof document !== "undefined" &&
    typeof HTMLCanvasElement !== "undefined"
  );
}
