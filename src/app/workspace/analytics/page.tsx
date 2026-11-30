import type { ReactNode } from "react";
import Link from "next/link";
import { Bars, EquityChart } from "@/components/charts";
import { PlanGate } from "@/components/plan-gate";
import { Money, PageIntro } from "@/components/ui";
import { adherence, filterTrades, groupStats, rangeLabel, statsFor, worstBest } from "@/lib/analytics";
import { briefing } from "@/lib/ai";
import { SESSIONS } from "@/lib/constants";
import { getStrategies, getTrader, getTrades } from "@/lib/data";
import { factor, pct } from "@/lib/format";
import { INSTRUMENTS } from "@/lib/market";
import { can } from "@/lib/plans";

export const dynamic = "force-dynamic";
export const metadata = { title: "Analytics" };

function one(value: string | string[] | undefined, fallback = "all") {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw || fallback;
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const filters = {
    range: one(sp.range, "90d"),
    symbol: one(sp.symbol),
    session: one(sp.session),
    strategy: one(sp.strategy),
  };
  const trader = await getTrader();
  const [trades, strategies] = await Promise.all([getTrades(), getStrategies()]);
  const rows = filterTrades(trades, filters);
  const closed = rows.filter((trade) => trade.status === "closed");
  const stats = statsFor(closed, trader.startingNav);
  const sessions = groupStats(closed, (trade) => trade.session);
  const strategyStats = groupStats(closed, (trade) => trade.strategyName);
  const symbols = groupStats(closed, (trade) => trade.symbol);
  const emotions = groupStats(closed, (trade) => trade.emotion || "unmarked");
  const process = adherence(closed);
  const edges = worstBest(closed);
  const advanced = can(trader.plan, "advancedAnalytics");
  const money = { base: trader.baseCurrency, rate: trader.usdZar };
  const text = briefing({
    trades: rows,
    company: trader.company,
    base: trader.baseCurrency,
    usdZar: trader.usdZar,
    dailyLossLimit: trader.dailyLossLimit,
  });

  return (
    <div>
      <PageIntro
        kicker="Advanced analytics"
        title="Why it paid. Why it did not."
        lede={text}
      />
      <form className="panel mb-4 grid gap-2 p-3 md:grid-cols-5" method="get">
        <select className="field" name="range" defaultValue={filters.range}>
          <option value="7d">7 days</option>
          <option value="30d">30 days</option>
          <option value="90d">90 days</option>
          <option value="ytd">Year to date</option>
          <option value="all">Full book</option>
        </select>
        <select className="field" name="symbol" defaultValue={filters.symbol}>
          <option value="all">All instruments</option>
          {INSTRUMENTS.map((item) => <option key={item.symbol}>{item.symbol}</option>)}
        </select>
        <select className="field" name="session" defaultValue={filters.session}>
          <option value="all">All sessions</option>
          {SESSIONS.map((item) => <option key={item}>{item}</option>)}
        </select>
        <select className="field" name="strategy" defaultValue={filters.strategy}>
          <option value="all">All strategies</option>
          {strategies.map((item) => <option key={item.id}>{item.name}</option>)}
        </select>
        <button className="btn btn-gold" type="submit">Compare</button>
      </form>
      <p className="mb-4 text-xs text-muted">{rangeLabel(filters.range)} · {stats.trades} closed trades in this cut.</p>
      <div className="grid gap-3 md:grid-cols-4">
        <Stat label="Net" value={<Money usd={stats.net} signed {...money} />} />
        <Stat label="Win rate" value={pct(stats.winRate)} />
        <Stat label="Profit factor" value={factor(stats.profitFactor)} />
        <Stat label="Payoff" value={stats.payoff == null ? "No losses" : stats.payoff.toFixed(2)} />
        <Stat label="Average win" value={<Money usd={stats.avgWin} {...money} />} />
        <Stat label="Average loss" value={<Money usd={stats.avgLoss} {...money} />} />
        <Stat label="Average R" value={stats.avgR == null ? "—" : stats.avgR.toFixed(2)} />
        <Stat label="Frequency" value={`${stats.frequencyPerWeek.toFixed(1)} / week`} />
      </div>
      {advanced ? (
        <div className="mt-4 grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
          <section className="panel p-5">
            <p className="label">Equity and drawdown</p>
            <h2 className="serif mt-2 text-3xl">Max drawdown <Money usd={stats.maxDrawdown} {...money} /></h2>
            <p className="text-sm text-muted">{pct(stats.maxDrawdownPct)} of the equity peak. Fees {""}<Money usd={stats.fees} {...money} /> · swap <Money usd={stats.swap} {...money} />.</p>
            <div className="mt-4"><EquityChart values={stats.equity.map((point) => point.v)} /></div>
          </section>
          <section className="panel p-5">
            <p className="label">Process</p>
            <div className="mt-4 space-y-4 text-sm">
              <p>Followed the plan: {process.followed.trades} trades, {pct(process.followed.winRate)} wins, <Money usd={process.followed.net} signed {...money} />.</p>
              <p>Broke the plan: {process.broke.trades} trades, {pct(process.broke.winRate)} wins, <Money usd={process.broke.net} signed {...money} />.</p>
              {edges.best ? <p>Best trade: <Link className="text-gold" href={`/workspace/journal/${edges.best.id}`}>{edges.best.symbol}</Link> <Money usd={edges.best.pnl} signed {...money} />.</p> : null}
              {edges.worst ? <p>Worst trade: <Link className="text-gold" href={`/workspace/journal/${edges.worst.id}`}>{edges.worst.symbol}</Link> <Money usd={edges.worst.pnl} signed {...money} />.</p> : null}
            </div>
          </section>
        </div>
      ) : (
        <div className="mt-4">
          <PlanGate
            kicker="Pro"
            title="Equity, drawdown and the process cut."
            body="Essential already shows win rate, net, payoff and frequency. Pro opens the equity path, drawdown, and the split between trades that followed the plan and trades that did not."
          />
        </div>
      )}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="panel p-5">
          <p className="label">Sessions</p>
          <div className="mt-4"><Bars rows={sessions.map((item) => ({ label: item.key, value: item.stats.net }))} /></div>
        </section>
        <section className="panel p-5">
          <p className="label">Strategies</p>
          <div className="mt-4"><Bars rows={strategyStats.map((item) => ({ label: item.key, value: item.stats.net }))} /></div>
        </section>
        <section className="panel p-5">
          <p className="label">Instruments</p>
          <div className="mt-4"><Bars rows={symbols.slice(0, 7).map((item) => ({ label: item.key, value: item.stats.net }))} /></div>
        </section>
      </div>
      {advanced ? (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <section className="panel p-5">
            <p className="label">Emotion tags</p>
            <div className="mt-4"><Bars rows={emotions.map((item) => ({ label: item.key, value: item.stats.net }))} /></div>
          </section>
          <section className="panel p-5">
            <p className="label">Strategy cards</p>
            <div className="mt-4 space-y-4">
              {strategies.map((strategy) => {
                const stat = strategyStats.find((item) => item.key === strategy.name);
                return (
                  <article key={strategy.id}>
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-lg" style={{ color: strategy.color }}>{strategy.name}</h3>
                      <span className="text-xs text-muted">{strategy.active ? strategy.timeframe : "Inactive"}</span>
                    </div>
                    <p className="mt-1 text-sm leading-6 text-muted">{strategy.rules}</p>
                    <p className="mt-1 text-xs text-muted">{stat ? `${stat.stats.trades} trades · ${pct(stat.stats.winRate)} · PF ${factor(stat.stats.profitFactor)}` : "No trades in this cut."}</p>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="panel px-4 py-4">
      <p className="label">{label}</p>
      <p className="mono mt-2 text-2xl">{value}</p>
    </div>
  );
}
