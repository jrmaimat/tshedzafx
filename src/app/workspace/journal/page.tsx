import Link from "next/link";
import { ExportCsv } from "@/components/export-csv";
import { Money, OutcomePill, PageIntro, SidePill } from "@/components/ui";
import { filterTrades } from "@/lib/analytics";
import { CATEGORIES, EMOTIONS, SESSIONS } from "@/lib/constants";
import { sastStamp } from "@/lib/format";
import { can } from "@/lib/plans";
import { getStrategies, getTrader, getTrades } from "@/lib/data";
export const dynamic = "force-dynamic";
export const metadata = { title: "Journal" };

function one(value: string | string[] | undefined, fallback = "all") {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw || fallback;
}

export default async function JournalPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const filters = {
    range: one(sp.range),
    symbol: one(sp.symbol),
    session: one(sp.session),
    strategy: one(sp.strategy),
    outcome: one(sp.outcome),
    emotion: one(sp.emotion),
    account: one(sp.account),
    q: one(sp.q, ""),
  };
  const trader = await getTrader();
const [trades, strategies] = await Promise.all([
  getTrades(),
  getStrategies(),
]);
  const rows = filterTrades(trades, filters);
  const money = { base: trader.baseCurrency, rate: trader.usdZar };

  return (
    <div>
      <PageIntro
        kicker="Trading journal"
        title="Every decision, still visible."
        lede="Record the entry, the stop, the session, the strategy and the reason. The P&L is the last line, not the only one."
        action={
          <div className="flex gap-2">
            <ExportCsv trades={rows} enabled={can(trader.plan, "exports")} />
            <Link href="/workspace/journal/new" className="btn btn-gold">New trade</Link>
          </div>
        }
      />
      <form className="panel mb-4 grid gap-2 p-3 md:grid-cols-4 xl:grid-cols-8" method="get">
        <input className="field" name="q" placeholder="Search notes" defaultValue={filters.q} />
        <Select name="range" value={filters.range} options={[["all", "All time"], ["7d", "7 days"], ["30d", "30 days"], ["90d", "90 days"], ["month", "This month"], ["ytd", "Year"]]} />
        <Select
  name="symbol"
  value={filters.symbol}
  options={[
    ["all", "All symbols"],
    ["XAUUSD", "XAUUSD"],
    ["USD/JPY", "USD/JPY"],
    ["GBP/JPY", "GBP/JPY"],
    ["NAS100", "NAS100"],
    ["EUR/USD", "EUR/USD"],
    ["GBP/JPY", "GBP/JPY"],
    ["GBP/CAD", "GBP/CAD"],
    ["CHF/JPY", "CHF/JPY"],
  ]}
/>
        <Select name="session" value={filters.session} options={[["all", "All sessions"], ...SESSIONS.map((item) => [item, item] as [string, string])]} />
        <Select
  name="strategy"
  value={filters.strategy}
  options={[
    ["all", "All strategies"],
    ["LSD", "LSD"],
    ["NEWS", "NEWS"],
    ["0.75", "0.75"],
  ]}
/>
        <Select name="outcome" value={filters.outcome} options={[["all", "All results"], ["win", "Wins"], ["loss", "Losses"], ["breakeven", "Breakeven"], ["open", "Open"]]} />
        <Select name="emotion" value={filters.emotion} options={[["all", "All emotions"], ...EMOTIONS.map((item) => [item, item] as [string, string])]} />
       <Select
  name="account"
  value={filters.account}
  options={[
    ["all", "All accounts"],
    ["GFT", "GFT"],
    ["Equity Edge", "Equity Edge"],
    ["Personal", "Personal"],
    ["Other", "Other"],
  ]}
/>
        <div className="flex gap-2 md:col-span-2">
          <button className="btn btn-gold" type="submit">Filter</button>
          <Link href="/workspace/journal" className="btn btn-ghost">Clear</Link>
        </div>
      </form>
      <div className="panel scroll-x p-2">
        <table className="data min-w-[980px]">
          <thead>
            <tr>
              <th>Opened</th>
              <th>Symbol</th>
              <th>Side</th>
              <th>Entry</th>
              <th>Exit</th>
              <th>Size</th>
              <th>Session</th>
              <th>Strategy</th>
              <th>Grade</th>
              <th>Result</th>
              <th>Net</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((trade) => (
              <tr key={trade.id}>
                <td className="text-muted">{sastStamp(trade.openedAt)}</td>
                <td><Link className="mono" href={`/workspace/journal/${trade.id}`}>{trade.symbol}</Link></td>
                <td><SidePill side={trade.side} /></td>
                <td className="mono">{trade.entryPrice}</td>
                <td className="mono">{trade.exitPrice ?? "—"}</td>
                <td className="mono">{trade.size}</td>
                <td>{trade.session}</td>
                <td>{trade.strategyName}</td>
                <td>{trade.grade}</td>
                <td><OutcomePill outcome={trade.outcome} /></td>
                <td className="mono"><Money usd={trade.pnl} signed {...money} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 ? <p className="px-4 py-8 text-sm text-muted">Nothing in this cut of the book. Clear the filter or record the trade you are remembering.</p> : null}
      </div>
    </div>
  );
}

function Select({ name, value, options }: { name: string; value: string; options: [string, string][] }) {
  return (
    <select className="field" name={name} defaultValue={value}>
      {options.map(([optionValue, label]) => (
        <option key={optionValue} value={optionValue}>{label}</option>
      ))}
    </select>
  );
}
