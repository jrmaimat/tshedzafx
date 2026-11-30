import { ema, sma } from "@/lib/indicators";
import type { Candle } from "@/lib/market";

export function EquityChart({
  values,
  height = 180,
  tone = "gold",
}: {
  values: number[];
  height?: number;
  tone?: "gold" | "mint" | "rose";
}) {
  if (values.length < 2) {
    return <p className="text-sm text-muted">Not enough closed trades to draw a curve.</p>;
  }
  const width = 720;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const coords = values.map((value, index) => {
    const x = (index / (values.length - 1)) * (width - 8) + 4;
    const y = 16 + ((max - value) / span) * (height - 32);
    return [x, y] as const;
  });
  const line = coords.map((point, index) => `${index === 0 ? "M" : "L"}${point[0].toFixed(1)},${point[1].toFixed(1)}`).join(" ");
  const area = `${line} L${coords[coords.length - 1]?.[0] ?? width},${height - 4} L${coords[0]?.[0] ?? 0},${height - 4} Z`;
  const color = tone === "mint" ? "#3dbe8b" : tone === "rose" ? "#e36b6b" : "#e0b15a";
  const last = values[values.length - 1] ?? 0;
  const first = values[0] ?? 0;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label="Equity curve">
      <path d={area} fill={color} opacity="0.13" />
      <path d={line} fill="none" stroke={color} strokeWidth="2.4" strokeLinejoin="round" />
      {[0.25, 0.5, 0.75].map((step) => (
        <line key={step} x1="0" x2={width} y1={height * step} y2={height * step} stroke="rgba(243,236,224,0.06)" />
      ))}
      <text x="8" y="16" fill="#b7aea3" fontSize="11" fontFamily="IBM Plex Mono, monospace">
        {max.toFixed(0)}
      </text>
      <text x="8" y={height - 6} fill="#b7aea3" fontSize="11" fontFamily="IBM Plex Mono, monospace">
        {min.toFixed(0)} · {last >= first ? "up" : "down"} from start
      </text>
    </svg>
  );
}

export function Bars({
  rows,
  signed = true,
}: {
  rows: { label: string; value: number }[];
  signed?: boolean;
}) {
  const max = Math.max(...rows.map((row) => Math.abs(row.value)), 1);
  return (
    <div className="space-y-3">
      {rows.map((row) => {
        const width = Math.max(4, (Math.abs(row.value) / max) * 100);
        const positive = row.value >= 0;
        return (
          <div key={row.label}>
            <div className="mb-1 flex items-center justify-between gap-3 text-sm">
              <span>{row.label}</span>
              <span className={`mono ${signed ? (positive ? "text-mint" : "text-rose") : ""}`}>
                {row.value.toFixed(0)}
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/5">
              <div className={`h-2 rounded-full ${positive ? "bg-mint" : "bg-rose"}`} style={{ width: `${width}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

type Overlay = { sma: boolean; ema: boolean; rsi: boolean; midline: boolean };

export function CandleSvg({
  candles,
  levels = [],
  overlays,
  height = 360,
  interactive = false,
  crosshair,
}: {
  candles: Candle[];
  levels?: number[];
  overlays?: Overlay;
  height?: number;
  interactive?: boolean;
  crosshair?: { x: number; y: number } | null;
}) {
  if (candles.length < 2) return null;
  const width = 1000;
  const rsiOn = Boolean(overlays?.rsi);
  const priceH = rsiOn ? height * 0.74 : height - 28;
  const pad = { l: 12, r: 72, t: 16, b: 8 };
  const highs = candles.map((candle) => candle.high);
  const lows = candles.map((candle) => candle.low);
  let max = Math.max(...highs, ...levels);
  let min = Math.min(...lows, ...levels.filter((level) => level > 0));
  const span = max - min || 1;
  max += span * 0.08;
  min -= span * 0.08;
  const innerW = width - pad.l - pad.r;
  const innerH = priceH - pad.t - pad.b;
  const slot = innerW / candles.length;
  const yOf = (price: number) => pad.t + ((max - price) / (max - min)) * innerH;
  const closes = candles.map((candle) => candle.close);
  const smaLine = overlays?.sma ? sma(closes, 20) : [];
  const emaLine = overlays?.ema ? ema(closes, 50) : [];
  const pathFor = (series: Array<number | null>) =>
    series
      .map((value, index) => (value == null ? null : `${index === series.findIndex((item) => item != null) ? "M" : "L"}${(pad.l + index * slot + slot / 2).toFixed(1)},${yOf(value).toFixed(1)}`))
      .filter(Boolean)
      .join(" ");
  const volumes = candles.map((candle) => candle.volume);
  const maxVol = Math.max(...volumes, 1);
  const midline = overlays?.midline ? closes.reduce((sum, value) => sum + value, 0) / closes.length : null;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label="Candlestick chart">
      {[0, 0.25, 0.5, 0.75, 1].map((step) => {
        const price = max - (max - min) * step;
        const y = yOf(price);
        return (
          <g key={step}>
            <line x1={pad.l} x2={width - pad.r} y1={y} y2={y} stroke="rgba(243,236,224,0.06)" />
            <text x={width - pad.r + 8} y={y + 4} fill="#b7aea3" fontSize="12" fontFamily="IBM Plex Mono, monospace">
              {price.toFixed(price > 100 ? 1 : price > 10 ? 3 : 5)}
            </text>
          </g>
        );
      })}
      {candles.map((candle, index) => {
        const x = pad.l + index * slot + slot / 2;
        const up = candle.close >= candle.open;
        const color = up ? "#3dbe8b" : "#e36b6b";
        const bodyTop = yOf(Math.max(candle.open, candle.close));
        const bodyBot = yOf(Math.min(candle.open, candle.close));
        const volH = (candle.volume / maxVol) * 28;
        return (
          <g key={candle.time}>
            <line x1={x} x2={x} y1={yOf(candle.high)} y2={yOf(candle.low)} stroke={color} strokeWidth="1.2" />
            <rect x={x - Math.max(1.2, slot * 0.32)} y={bodyTop} width={Math.max(2.4, slot * 0.64)} height={Math.max(1.2, bodyBot - bodyTop)} fill={color} />
            <rect x={x - slot * 0.28} y={priceH - volH} width={slot * 0.56} height={volH} fill={color} opacity="0.28" />
          </g>
        );
      })}
      {overlays?.sma ? <path d={pathFor(smaLine)} fill="none" stroke="#f3eee6" strokeWidth="1.4" /> : null}
      {overlays?.ema ? <path d={pathFor(emaLine)} fill="none" stroke="#e0b15a" strokeWidth="1.5" /> : null}
      {midline != null ? (
        <line x1={pad.l} x2={width - pad.r} y1={yOf(midline)} y2={yOf(midline)} stroke="#8ebfd8" strokeDasharray="4 4" />
      ) : null}
      {levels.map((level) => (
        <g key={level}>
          <line x1={pad.l} x2={width - pad.r} y1={yOf(level)} y2={yOf(level)} stroke="rgba(224,177,90,0.75)" strokeDasharray="6 5" />
          <text x={pad.l + 6} y={yOf(level) - 4} fill="#e0b15a" fontSize="11" fontFamily="IBM Plex Mono, monospace">
            {level}
          </text>
        </g>
      ))}
      {interactive && crosshair ? (
        <>
          <line x1={crosshair.x} x2={crosshair.x} y1={pad.t} y2={priceH} stroke="rgba(243,236,224,0.35)" />
          <line x1={pad.l} x2={width - pad.r} y1={crosshair.y} y2={crosshair.y} stroke="rgba(243,236,224,0.35)" />
        </>
      ) : null}
    </svg>
  );
}

export function priceAt(candles: Candle[], levels: number[], yRatio: number) {
  if (!candles.length) return 0;
  const highs = candles.map((candle) => candle.high);
  const lows = candles.map((candle) => candle.low);
  let max = Math.max(...highs, ...levels);
  let min = Math.min(...lows, ...levels.filter((level) => level > 0));
  const span = max - min || 1;
  max += span * 0.08;
  min -= span * 0.08;
  return max - yRatio * (max - min);
}
