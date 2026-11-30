import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EquityChart } from "@/components/charts";
import { PrintButton } from "@/components/print-button";
import { Money } from "@/components/ui";
import { deleteReportForm } from "@/lib/actions";
import { getReport, getTrader } from "@/lib/data";
import { factor, pct, sastDateLabel } from "@/lib/format";
import type { ReportPayload } from "@/lib/reports";
import { can } from "@/lib/plans";

export const dynamic = "force-dynamic";

function asPayload(value: Record<string, unknown>): ReportPayload | null {
  if (!Array.isArray(value.paragraphs) || typeof value.net !== "number") return null;
  return value as unknown as ReportPayload;
}

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = await getReport(Number(id));
  if (!row) notFound();
  const payload = asPayload(row.payload);
  if (!payload) notFound();
  const trader = await getTrader();
  const money = { base: payload.base, rate: payload.usdZar };

  return (
    <article>
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link href="/workspace/reports" className="text-sm text-muted">All reports</Link>
        <div className="flex gap-2">
          {can(trader.plan, "exports") ? <PrintButton /> : null}
          <form action={deleteReportForm}>
            <input type="hidden" name="id" value={row.id} />
            <button className="btn btn-ghost" type="submit">Delete memo</button>
          </form>
        </div>
      </div>
      <div className="print-sheet rounded-[28px] bg-[#f7f3ec] p-6 text-ink md:p-10">
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#8c6424]">TshedzaFx performance memorandum</p>
        <h1 className="serif mt-3 text-4xl leading-none md:text-6xl">{payload.company}</h1>
        <p className="mt-3 text-sm">{payload.periodLabel} · prepared for {payload.trader}, {payload.role}</p>
        <p className="mt-1 text-xs text-[#4a433a]">Generated {sastDateLabel(payload.generatedAt)} · figures in {payload.base} · not a financial statement</p>
        <div className="mt-8 grid gap-3 sm:grid-cols-4">
          <PaperStat label="Net" value={<Money usd={payload.net} signed ink base={payload.base} rate={payload.usdZar} />} />
          <PaperStat label="Win rate" value={pct(payload.winRate)} />
          <PaperStat label="Profit factor" value={factor(payload.profitFactor)} />
          <PaperStat label="Drawdown" value={<Money usd={payload.maxDrawdown} ink {...money} />} />
        </div>
        <div className="mt-8 space-y-4 text-sm leading-7">
          {payload.paragraphs.map((paragraph) => (
            <p key={paragraph.slice(0, 48)}>{paragraph}</p>
          ))}
        </div>
        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          <Group title="Sessions" rows={payload.sessions} base={payload.base} rate={payload.usdZar} />
          <Group title="Strategies" rows={payload.strategies} base={payload.base} rate={payload.usdZar} />
          <Group title="Instruments" rows={payload.symbols} base={payload.base} rate={payload.usdZar} />
        </div>
        <div className="mt-8">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#8c6424]">Equity path</p>
          <div className="mt-3 text-ink">
            <EquityChart values={payload.equity} tone="gold" />
          </div>
        </div>
        <p className="mt-8 border-t border-black/10 pt-4 text-xs leading-5 text-[#4a433a]">{payload.disclaimer}</p>
        {can(trader.plan, "exports") ? (
          <p className="no-print mt-4 text-xs text-[#4a433a]">Use the browser print dialog to export this memo. The dark desk chrome is hidden when printing.</p>
        ) : null}
      </div>
    </article>
  );
}

function PaperStat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-2xl bg-white/70 px-3 py-3">
      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8c6424]">{label}</p>
      <p className="mono mt-2 text-xl">{value}</p>
    </div>
  );
}

function Group({
  title,
  rows,
  base,
  rate,
}: {
  title: string;
  rows: ReportPayload["sessions"];
  base: string;
  rate: number;
}) {
  return (
    <div>
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#8c6424]">{title}</p>
      <ul className="mt-3 space-y-2 text-sm">
        {rows.map((row) => (
          <li key={row.key} className="flex justify-between gap-3 border-b border-black/10 pb-1">
            <span>{row.key}</span>
            <span className="mono"><Money usd={row.net} signed ink base={base} rate={rate} /></span>
          </li>
        ))}
      </ul>
    </div>
  );
}
