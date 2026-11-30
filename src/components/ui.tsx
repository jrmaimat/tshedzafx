import type { ReactNode } from "react";
import Link from "next/link";
import { displayMoney, pnlTone, signedMoney } from "@/lib/format";

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="label">{children}</p>;
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`panel ${className}`}>{children}</section>;
}

export function Money({
  usd,
  base,
  rate,
  signed = false,
  ink = false,
  className = "",
}: {
  usd: number;
  base: string;
  rate: number;
  signed?: boolean;
  ink?: boolean;
  className?: string;
}) {
  const text = signed ? signedMoney(usd, base, rate) : displayMoney(usd, base, rate);
  const tone = !signed
    ? ""
    : ink
      ? usd > 0.5
        ? "text-[#1c6b45]"
        : usd < -0.5
          ? "text-[#9d2c2c]"
          : "text-ink"
      : pnlTone(usd);
  return <span className={`mono ${tone} ${className}`}>{text}</span>;
}

export function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "mint" | "rose" | "gold" | "sky" }) {
  const tones = {
    neutral: "border-white/10 text-muted",
    mint: "border-mint/30 text-mint",
    rose: "border-rose/30 text-rose",
    gold: "border-gold/40 text-gold",
    sky: "border-sky/30 text-sky",
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] uppercase tracking-[0.14em] ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function OutcomePill({ outcome }: { outcome: string }) {
  const tone = outcome === "win" ? "mint" : outcome === "loss" ? "rose" : outcome === "open" ? "gold" : "neutral";
  return <Pill tone={tone}>{outcome}</Pill>;
}

export function SidePill({ side }: { side: string }) {
  return <Pill tone={side === "buy" ? "mint" : "rose"}>{side}</Pill>;
}

export function Empty({ title, body, href, action }: { title: string; body: string; href?: string; action?: string }) {
  return (
    <div className="panel px-6 py-10 text-center">
      <h2 className="serif text-2xl">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">{body}</p>
      {href && action ? (
        <Link href={href} className="btn btn-gold mt-5">
          {action}
        </Link>
      ) : null}
    </div>
  );
}

export function PageIntro({
  kicker,
  title,
  lede,
  action,
}: {
  kicker: string;
  title: string;
  lede?: string;
  action?: ReactNode;
}) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-3xl">
        <Eyebrow>{kicker}</Eyebrow>
        <h1 className="serif mt-2 text-4xl leading-[0.95] tracking-[-0.03em] md:text-5xl">{title}</h1>
        {lede ? <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">{lede}</p> : null}
      </div>
      {action}
    </header>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: string;
}) {
  return (
    <div className="panel px-4 py-4">
      <p className="label">{label}</p>
      <p className={`mono mt-3 text-2xl tracking-tight ${tone || ""}`}>{value}</p>
      {hint ? <p className="mt-2 text-xs leading-5 text-muted">{hint}</p> : null}
    </div>
  );
}
