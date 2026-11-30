import type { ReactNode } from "react";
import Link from "next/link";
import { ArrangeDesk } from "@/components/arrange-desk";
import { Bars, EquityChart } from "@/components/charts";
import { Money, OutcomePill, PageIntro, Pill, SidePill } from "@/components/ui";
import { adherence, buildCalendar, groupStats, openRisk, statsFor, todayPnl } from "@/lib/analytics";
import { briefing } from "@/lib/ai";
import { getAccounts, getAlerts, getStrategies, getTrader, getTrades, getWatchlist, getWidgets } from "@/lib/data";
import { greeting, pct, pnlTone, sastLong, sessionNow } from "@/lib/format";
import { formatPrice, quote } from "@/lib/market";
import { can } from "@/lib/plans";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const trader = await getTrader();
  const [trades, accounts, alerts, widgets, watch, strategies] = await Promise.all([
    getTrades(),
    getAccounts(),
    getAlerts(),
    getWidgets(),
    getWatchlist(),
    getStrategies(),
  ]);
  const closed = trades.filter((trade) => trade.status === "closed");
  const open = trades.filter((trade) => trade.status === "open");
  const stats = statsFor(closed, trader.startingNav);
  const sessions = groupStats(closed, (trade) => trade.session);
  const strategyStats = groupStats(closed, (trade) => trade.strategyName);
  const symbols = groupStats(closed, (trade) => trade.symbol);
  const calendar = buildCalendar(trades, 16);
  const risk = openRisk(open);
  const today = todayPnl(trades);
  const process = adherence(closed);
  const text = briefing({
    trades,
    company: trader.company,
    base: trader.baseCurrency,
    usdZar: trader.usdZar,
    dailyLossLimit: trader.dailyLossLimit,
  });
  const session = sessionNow();
  const breach = today < 0 && Math.abs(today) >= trader.dailyLossLimit;
  const maxAbs = Math.max(...calendar.map((day) => Math.abs(day.pnl)), 1);
  const moneyProps = { base: trader.baseCurrency, rate: trader.usdZar };
  const visible = widgets.filter((widget) => widget.visible);

  return (
    <div>
      <PageIntro
        kicker={`${sastLong()} · ${session.name} · SAST`}
        title={greeting(trader.name)}
        lede={text}
        action={<ArrangeDesk widgets={widgets} />}
      />
      {breach ? (
        <div className="mb-5 rounded-3xl border border-rose/40 bg-rose/10 px-5 py-4 text-sm leading-6">
          {can(trader.plan, "eliteTools") ? "Elite circuit: " : "Risk flag: "}
          today&apos;s closed result is past the daily loss budget of <Money usd={-trader.dailyLossLimit} {...moneyProps} />. Stand down new risk until the book is reviewed.
        </div>
      ) : null}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-6">
        {visible.map((widget) => (
          <div key={widget.id} className={spanClass(widget.span)}>
            {widget.key === "kpis" ? (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
                <Kpi label="Net, recorded book" value={<Money usd={stats.net} signed {...moneyProps} />} hint={`${stats.trades} closed trades`} />
                <Kpi label="Win rate" value={pct(stats.winRate)} hint={`${stats.wins} wins · ${stats.losses} losses`} />
                <Kpi label="Profit factor" value={stats.profitFactor == null ? "No losses" : stats.profitFactor.toFixed(2)} hint={`Expectancy ${stats.expectancy.toFixed(0)} USD`} />
                <Kpi label="Average R" value={stats.avgR == null ? "—" : stats.avgR.toFixed(2)} hint="Result divided by planned risk" />
                <Kpi label="Max drawdown" value={<Money usd={-stats.maxDrawdown} {...moneyProps} />} hint={pct(stats.maxDrawdownPct) + " of peak equity"} />
                <Kpi label="Open risk" value={<Money usd={risk} {...moneyProps} />} hint={`${open.length} positions if stops hit`} />
              </div>
            ) : null}
            {widget.key === "equity" ? (
              <section className="panel h-full p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="label">Equity curve</p>
                    <h2 className="serif mt-2 text-3xl">The path, not the last trade</h2>
                  </div>
                  <Pill tone={stats.net >= 0 ? "mint" : "rose"}>{stats.frequencyPerWeek.toFixed(1)} / week</Pill>
                </div>
                {can(trader.plan, "advancedAnalytics") ? (
                  <div className="mt-4">
                    <EquityChart values={stats.equity.map((point) => point.v)} tone={stats.net >= 0 ? "mint" : "rose"} />
                    <p className="mt-2 text-xs text-muted">Starts at the illustrative NAV of {trader.startingNav.toLocaleString("en-US")} USD, then adds closed journal P&amp;L. Open marks are not in the curve.</p>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-muted">Equity and drawdown analysis opens on Pro. The headline numbers above stay available on Essential.</p>
                )}
              </section>
            ) : null}
            {widget.key === "risk" ? (
              <section className="panel h-full p-5">
                <p className="label">Risk desk</p>
                <h2 className="serif mt-2 text-3xl">What can still go wrong</h2>
                <dl className="mt-4 space-y-3 text-sm">
                  <RiskRow label="Today" value={<span className={pnlTone(today)}><Money usd={today} signed {...moneyProps} /></span>} />
                  <RiskRow label="Daily budget" value={<Money usd={trader.dailyLossLimit} {...moneyProps} />} />
                  <RiskRow label="Followed the plan" value={<Money usd={process.followed.net} signed {...moneyProps} />} />
                  <RiskRow label="Broke the plan" value={<Money usd={process.broke.net} signed {...moneyProps} />} />
                  <RiskRow label="Fees + swap" value={<Money usd={stats.fees + stats.swap} {...moneyProps} />} />
                </dl>
                {can(trader.plan, "eliteTools") ? (
                  <p className="mt-4 text-xs leading-5 text-gold">Elite risk control is on. Trades above 1.25% of the account snapshot should be reread before they are repeated.</p>
                ) : (
                  <p className="mt-4 text-xs leading-5 text-muted">Elite adds a louder circuit and a flag on oversized risk. The numbers themselves are already here.</p>
                )}
              </section>
            ) : null}
            {widget.key === "open" ? (
              <section className="panel h-full p-5">
                <div className="flex items-center justify-between">
                  <p className="label">Open book</p>
                  <Link href="/workspace/journal/new" className="text-xs text-gold">Record a trade</Link>
                </div>
                <div className="mt-3 space-y-3">
                  {open.length === 0 ? <p className="text-sm text-muted">Flat. No open risk in the journal.</p> : null}
                  {open.map((trade) => (
                    <Link key={trade.id} href={`/workspace/journal/${trade.id}`} className="block rounded-2xl border border-white/10 px-3 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="mono text-sm">{trade.symbol}</span>
                        <SidePill side={trade.side} />
                      </div>
                      <p className="mt-2 text-xs text-muted">Entry {formatPrice(trade.symbol, trade.entryPrice)} · quote {formatPrice(trade.symbol, quote(trade.symbol))}</p>
                      <p className={`mono mt-1 text-sm ${pnlTone(trade.pnl)}`}><Money usd={trade.pnl} signed {...moneyProps} /></p>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}
            {widget.key === "alerts" ? (
              <section className="panel h-full p-5">
                <div className="flex items-center justify-between">
                  <p className="label">Alerts</p>
                  <Link href="/workspace/alerts" className="text-xs text-gold">Open alerts</Link>
                </div>
                <ul className="mt-3 space-y-2">
                  {alerts.slice(0, 5).map((alert) => (
                    <li key={alert.id} className="flex items-center justify-between gap-3 text-sm">
                      <span className="mono">{alert.symbol} {alert.condition} {formatPrice(alert.symbol, alert.targetPrice)}</span>
                      <Pill tone={alert.status === "triggered" ? "gold" : "mint"}>{alert.status}</Pill>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {widget.key === "sessions" ? (
              <section className="panel h-full p-5">
                <p className="label">Sessions</p>
                <div className="mt-4">
                  <Bars rows={sessions.map((item) => ({ label: item.key, value: item.stats.net }))} />
                </div>
              </section>
            ) : null}
            {widget.key === "strategies" ? (
              <section className="panel h-full p-5">
                <p className="label">Strategies</p>
                <div className="mt-4">
                  <Bars rows={strategyStats.map((item) => ({ label: item.key, value: item.stats.net }))} />
                </div>
              </section>
            ) : null}
            {widget.key === "instruments" ? (
              <section className="panel h-full p-5">
                <p className="label">Instruments</p>
                <div className="mt-4">
                  <Bars rows={symbols.slice(0, 6).map((item) => ({ label: item.key, value: item.stats.net }))} />
                </div>
              </section>
            ) : null}
            {widget.key === "watchlist" ? (
              <section className="panel h-full p-5">
                <div className="flex items-center justify-between">
                  <p className="label">Watchlist</p>
                  <Link href="/workspace/charts" className="text-xs text-gold">Open charts</Link>
                </div>
                <ul className="mt-3 space-y-2">
                  {watch.map((item) => (
                    <li key={item.id} className="flex items-center justify-between text-sm">
                      <span className="mono">{item.symbol}</span>
                      <span className="mono text-muted">{formatPrice(item.symbol, quote(item.symbol))}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {widget.key === "recent" ? (
              <section className="panel p-5">
                <div className="mb-3 flex items-center justify-between">
                  <p className="label">Recent decisions</p>
                  <Link href="/workspace/journal" className="text-xs text-gold">Full journal</Link>
                </div>
                <div className="scroll-x">
                  <table className="data min-w-[760px]">
                    <thead>
                      <tr>
                        <th>When</th>
                        <th>Symbol</th>
                        <th>Side</th>
                        <th>Strategy</th>
                        <th>Session</th>
                        <th>Result</th>
                        <th>Net</th>
                      </tr>
                    </thead>
                    <tbody>
                      {trades.slice(0, 8).map((trade) => (
                        <tr key={trade.id}>
                          <td className="text-muted">{trade.openedAt.slice(0, 10)}</td>
                          <td><Link href={`/workspace/journal/${trade.id}`} className="mono">{trade.symbol}</Link></td>
                          <td><SidePill side={trade.side} /></td>
                          <td>{trade.strategyName}</td>
                          <td>{trade.session}</td>
                          <td><OutcomePill outcome={trade.outcome} /></td>
                          <td className="mono"><Money usd={trade.pnl} signed {...moneyProps} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}
            {widget.key === "calendar" ? (
              <section className="panel p-5">
                <p className="label">P&amp;L calendar · last 16 weeks · SAST</p>
                <div className="mt-4 grid grid-cols-7 gap-1.5 text-[10px] text-muted">
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
                    <span key={day}>{day}</span>
                  ))}
                </div>
                <div className="mt-2 grid grid-cols-7 gap-1.5">
                  {calendar.map((day) => (
                    <div
                      key={day.key}
                      title={`${day.key}: ${day.pnl.toFixed(0)} USD · ${day.count} trades`}
                      className="heat"
                      style={{
                        background: day.future
                          ? "rgba(255,255,255,0.03)"
                          : day.pnl === 0
                            ? "rgba(255,255,255,0.06)"
                            : day.pnl > 0
                              ? `rgba(61,190,139,${0.28 + (Math.abs(day.pnl) / maxAbs) * 0.72})`
                              : `rgba(227,107,107,${0.28 + (Math.abs(day.pnl) / maxAbs) * 0.72})`,
                        outline: day.today ? "1px solid #e0b15a" : undefined,
                      }}
                    />
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        ))}
      </div>
      <section className="mt-4 grid gap-3 lg:grid-cols-3">
        {accounts.map((account) => (
          <article key={account.id} className="panel p-4">
            <p className="label">{account.platform}</p>
            <h3 className="mt-2 text-lg">{account.name}</h3>
            <p className="mono mt-2 text-2xl">{account.currency} {account.equity.toLocaleString("en-ZA", { maximumFractionDigits: 0 })}</p>
            <p className="text-xs text-muted">{account.status} · {account.book} · equity includes open marks at seed, then stays a snapshot until the next import</p>
          </article>
        ))}
      </section>
      <p className="mt-4 text-xs text-muted">Strategies on the desk: {strategies.map((strategy) => strategy.name).join(" · ")}. Inactive cards stay visible so retired ideas cannot be forgotten.</p>
    </div>
  );
}

function spanClass(span: string) {
  if (span === "full") return "md:col-span-6";
  if (span === "wide") return "md:col-span-4";
  if (span === "narrow") return "md:col-span-2";
  if (span === "third") return "md:col-span-2";
  return "md:col-span-3";
}

function Kpi({ label, value, hint }: { label: string; value: ReactNode; hint: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-4">
      <p className="label">{label}</p>
      <p className="mono mt-3 text-xl">{value}</p>
      <p className="mt-2 text-xs text-muted">{hint}</p>
    </div>
  );
}

function RiskRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-2">
      <dt className="text-muted">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
