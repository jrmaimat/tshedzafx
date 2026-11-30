export function money(amount: number, currency: "USD" | "ZAR" = "USD") {
  return new Intl.NumberFormat(currency === "ZAR" ? "en-ZA" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function fromUsd(amountUsd: number, base: string, usdZar: number) {
  return base === "ZAR" ? amountUsd * usdZar : amountUsd;
}

export function displayMoney(amountUsd: number, base: string, usdZar: number) {
  return money(fromUsd(amountUsd, base, usdZar), base === "ZAR" ? "ZAR" : "USD");
}

export function signedMoney(amountUsd: number, base: string, usdZar: number) {
  const value = fromUsd(amountUsd, base, usdZar);
  const formatted = money(Math.abs(value), base === "ZAR" ? "ZAR" : "USD");
  if (value > 0.004) return `+${formatted}`;
  if (value < -0.004) return `−${formatted}`;
  return formatted;
}

export function pct(value: number, digits = 1) {
  if (!Number.isFinite(value)) return "—";
  return `${(value * 100).toFixed(digits)}%`;
}

export function num(value: number, digits = 2) {
  if (!Number.isFinite(value)) return "—";
  return value.toLocaleString("en-ZA", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  });
}

export function factor(value: number | null) {
  if (value == null) return "No losses";
  if (!Number.isFinite(value)) return "—";
  return value.toFixed(2);
}

export function sastParts(date = new Date()) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Johannesburg",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return Object.fromEntries(fmt.formatToParts(date).map((part) => [part.type, part.value]));
}

export function sastYmd(date = new Date()) {
  const key = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Johannesburg",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  const [y, m, d] = key.split("-").map(Number);
  return { y, m, d, key };
}

export function addCalendarDays(y: number, m: number, d: number, days: number) {
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const key = dt.toISOString().slice(0, 10);
  return {
    y: dt.getUTCFullYear(),
    m: dt.getUTCMonth() + 1,
    d: dt.getUTCDate(),
    key,
  };
}

export function weekdayIndex(y: number, m: number, d: number) {
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function sastHour(date = new Date()) {
  return Number(sastParts(date).hour || "0");
}

export function sessionNow(date = new Date()) {
  const hour = sastHour(date);
  const london = hour >= 10 && hour < 19;
  const ny = hour >= 15 || hour < 1;
  const asia = hour >= 2 && hour < 11;
  let name = "Between sessions";
  if (london && hour >= 15) name = "London / New York overlap";
  else if (london) name = "London";
  else if (hour >= 15) name = "New York";
  else if (asia) name = "Asia";
  return { hour, name, london, ny, asia };
}

export function greeting(name: string, date = new Date()) {
  const hour = sastHour(date);
  const part = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return `${part}, ${name.split(" ")[0]}.`;
}

export function sastLong(date = new Date()) {
  return new Intl.DateTimeFormat("en-ZA", {
    timeZone: "Africa/Johannesburg",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}

export function sastStamp(value: string | Date) {
  return new Intl.DateTimeFormat("en-ZA", {
    timeZone: "Africa/Johannesburg",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function sastDateLabel(value: string | Date) {
  return new Intl.DateTimeFormat("en-ZA", {
    timeZone: "Africa/Johannesburg",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function fromSast(date: string, time: string) {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) return null;
  return new Date(Date.UTC(y, m - 1, d, hh - 2, mm, 0));
}

export function toSastFields(value: string | Date | null) {
  if (!value) return { date: "", time: "" };
  const parts = sastParts(new Date(value));
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

export function nowSastFields() {
  return toSastFields(new Date());
}

export function durationLabel(openedAt: string, closedAt: string | null) {
  const end = closedAt ? new Date(closedAt).getTime() : Date.now();
  const mins = Math.max(0, Math.round((end - new Date(openedAt).getTime()) / 60000));
  if (mins < 90) return `${mins}m`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}

export function clsx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export function pnlTone(value: number) {
  if (value > 0.5) return "text-mint";
  if (value < -0.5) return "text-rose";
  return "text-muted";
}

export function titleCase(value: string) {
  return value.replace(/\b\w/g, (char) => char.toUpperCase());
}
