import Link from "next/link";
import { Calculators } from "@/components/calculators";
import { EquityChart } from "@/components/charts";
import { Mark, Wordmark } from "@/components/brand";
import { getAccounts, getTrader, getTrades } from "@/lib/data";
import { factor, pct, signedMoney } from "@/lib/format";
import { PLANS } from "@/lib/constants";
import { tape as marketTape } from "@/lib/market";
import { statsFor } from "@/lib/analytics";
import { formatPrice } from "@/lib/market";

export const dynamic = "force-dynamic";

const modules = [
  { href: "/workspace", index: "01", title: "Main dashboard", body: "A desk you can arrange. Performance, open risk, sessions and the book, in the order you work." },
  { href: "/workspace/journal", index: "02", title: "Trading journal", body: "Entry, stop, target, size, session, strategy, emotion and the reason. Screenshots stay with the decision." },
  { href: "/workspace/analytics", index: "03", title: "Analytics", body: "Win rate, profit factor, average win and loss, payoff, drawdown, frequency and the equity path." },
  { href: "/workspace/charts", index: "04", title: "Charts", body: "Timeframes, indicators, levels and layouts. Open positions sit beside the market you are studying." },
  { href: "/workspace/backtest", index: "05", title: "Backtesting", body: "Walk a rule through history before it touches capital. Wins, losses, drawdown, consistency." },
  { href: "/workspace/ai", index: "06", title: "TshedzaFx AI", body: "Ask which pair paid, which session paid, and whether losses sit with broken risk. Not a signal service." },
  { href: "/workspace/alerts", index: "07", title: "Alerts", body: "A price level can watch itself, so a multi-pair book does not require a second screen all day." },
  { href: "/workspace/reports", index: "08", title: "Reports", body: "A monthly memorandum: profit, cost, risk, strategy and the trades that made the number." },
  { href: "/workspace/calculators", index: "09", title: "Calculators", body: "Position size, planned risk, potential profit and reward-to-risk, before the click." },
  { href: "/workspace/crypto", index: "10", title: "Crypto book", body: "Treasury holdings and allocation, kept apart from the trading journal so the two cannot flatter each other." },
  { href: "/workspace/integrations", index: "11", title: "Integrations", body: "MT4, MT5, cTrader, TradeLocker, Match-Trader, Tradovate, Binance and Interactive Brokers." },
  { href: "/workspace/plans", index: "12", title: "Plans", body: "Essential to start. Pro for the working desk. Elite when the firm wants tighter risk controls." },
];

export default async function HomePage() {
  const trader = await getTrader();
  const [trades, accounts] = await Promise.all([getTrades(), getAccounts()]);
  const closed = trades.filter((trade) => trade.status === "closed");
  const stats = statsFor(closed, trader.startingNav);
  const quotes = marketTape();
  const loop = [...quotes, ...quotes];
  const example = trades.find((trade) => trade.symbol === "EUR/USD" && trade.entryPrice === 1.085);
  const net = signedMoney(stats.net, "ZAR", trader.usdZar);

  return (
    <div className="landing bg-paper text-ink">
      <header className="sticky top-0 z-30 border-b border-black/10 bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
          <Link href="/" className="flex items-center gap-2">
            <Mark className="h-8 w-8 text-gold-deep" />
            <Wordmark />
          </Link>
          <nav className="hidden items-center gap-6 text-sm md:flex">
            <a href="#desk">Desk</a>
            <a href="#journal">Journal</a>
            <a href="#company">Company</a>
            <a href="#plans">Plans</a>
          </nav>
          <Link href="/workspace" className="btn btn-ink">Open the desk</Link>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl items-end gap-10 px-5 pb-8 pt-14 lg:grid-cols-[1.15fr_0.85fr]">
        <div>
          <p className="label text-gold-deep">TshedzaFx · performance desk</p>
          <h1 className="serif mt-4 text-[clamp(3.4rem,8vw,7rem)] leading-[0.88] tracking-[-0.045em]">
            See the reason<br />behind the <span className="text-gold-deep">result.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-ink-soft">
            TshedzaFx is the workspace for people who trade forex, crypto, stocks, futures and indices. It does not stop at how much was made. It keeps the decision, the risk and the habit that produced the number.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/workspace" className="btn btn-ink">Enter the sample desk</Link>
            <a href="#journal" className="btn btn-ghost">Read a worked trade</a>
          </div>
          <p className="mt-6 max-w-lg text-sm leading-6 text-ink-soft">
            Tshedza is Tshivenda for light. The desk is named for that: light on the book, not a brighter P&amp;L.
          </p>
        </div>
        <div className="relative">
          <img
            src="https://images.pexels.com/photos/5833758/pexels-photo-5833758.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=1400&w=1100"
            alt="A trading desk with several monitors in a quiet office"
            className="h-[540px] w-full rounded-[32px] object-cover"
          />
          <div className="absolute -bottom-8 left-4 right-4 rounded-3xl bg-[#12151a] p-5 text-paper shadow-2xl md:left-8">
            <p className="label text-gold">Live sample book · {trader.company}</p>
            <p className="serif mt-2 text-4xl">{net}</p>
            <p className="mt-1 text-sm text-muted">{pct(stats.winRate)} win rate · profit factor {factor(stats.profitFactor)} · {stats.trades} closed trades</p>
          </div>
        </div>
      </section>

      <div className="mt-16 overflow-hidden border-y border-black/10 py-3">
        <div className="ticker-track">
          {loop.map((item, index) => (
            <span key={`${item.symbol}-${index}`} className="mono flex items-center gap-3 px-5 text-sm">
              <span>{item.symbol}</span>
              <span>{formatPrice(item.symbol, item.price)}</span>
              <span className={item.change >= 0 ? "text-[#1f7a4d]" : "text-[#9d2f2f]"}>
                {item.change >= 0 ? "+" : ""}{(item.change * 100).toFixed(2)}%
              </span>
            </span>
          ))}
        </div>
      </div>
      <p className="mx-auto max-w-6xl px-5 pt-3 text-xs text-ink-soft">Modeled sample quotes, so the desk works without a market-data subscription. Journal figures are calculated from recorded trades.</p>

      <section id="desk" className="mx-auto max-w-6xl px-5 py-20">
        <div className="grid gap-8 lg:grid-cols-[0.7fr_1.3fr]">
          <div>
            <p className="label text-gold-deep">01 — The desk</p>
            <h2 className="serif mt-3 text-5xl leading-[0.95]">One workspace. The whole book.</h2>
          </div>
          <p className="text-lg leading-8 text-ink-soft">
            Traders should not need five tabs to know what they did. TshedzaFx keeps the journal, the statistics, the charts, the tests, the alerts and the company memo in one place. The sample desk is already loaded with a South African trading book so you can see the tools working, then edit or reset them.
          </p>
        </div>
        <div className="mt-10 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {modules.map((item) => (
            <Link key={item.href} href={item.href} className="group rounded-3xl border border-black/10 bg-white/40 p-5 transition hover:-translate-y-0.5 hover:border-gold-deep">
              <p className="mono text-xs text-gold-deep">{item.index}</p>
              <h3 className="serif mt-3 text-3xl">{item.title}</h3>
              <p className="mt-2 text-sm leading-6 text-ink-soft">{item.body}</p>
            </Link>
          ))}
        </div>
      </section>

      <section id="journal" className="on-ink bg-[#16130f] text-paper">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 lg:grid-cols-2">
          <div>
            <p className="label text-gold">02 — Worked example</p>
            <h2 className="serif mt-3 text-5xl leading-[0.95]">EUR/USD, written properly.</h2>
            <p className="mt-5 text-lg leading-8 text-muted">
              A buy at 1.08500. Stop at 1.08300. Target at 1.08900. Twenty pips of risk, forty of reward. On a R50,000 reference balance, 1% is R500. The journal keeps the size that matches that risk, the London session, the strategy, and the fact that the target filled without a renegotiated stop.
            </p>
            {example ? (
              <Link href={`/workspace/journal/${example.id}`} className="btn btn-gold mt-6">Open this trade</Link>
            ) : (
              <Link href="/workspace/journal" className="btn btn-gold mt-6">Open the journal</Link>
            )}
          </div>
          <div className="rounded-[28px] border border-white/10 p-6">
            <div className="flex items-center justify-between">
              <p className="mono text-sm text-gold">BUY · EUR/USD · LONDON</p>
              <p className="text-xs text-muted">London Breakout · grade A</p>
            </div>
            <dl className="mt-6 grid grid-cols-2 gap-4">
              <Fact k="Entry" v="1.08500" />
              <Fact k="Stop" v="1.08300" />
              <Fact k="Target" v="1.08900" />
              <Fact k="Size" v="0.14 lots" />
              <Fact k="Planned risk" v="about R500" />
              <Fact k="Result" v={example ? signedMoney(example.pnl, "ZAR", trader.usdZar) : "Target filled"} />
            </dl>
            <p className="mt-6 text-sm leading-6 text-muted">
              {example?.notes || "The reason is recorded with the prices. A win without a reason is just a number."}
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-8 px-5 py-20 lg:grid-cols-[1fr_1fr]">
        <div>
          <p className="label text-gold-deep">03 — Evidence</p>
          <h2 className="serif mt-3 text-5xl leading-[0.95]">The sample book, unvarnished.</h2>
          <p className="mt-4 text-ink-soft leading-7">
            London and gold are doing the carrying. News fades and revenge entries are doing the damage. That is the point of the desk: the number is not allowed to hide the habit.
          </p>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <PaperStat k="Closed trades" v={String(stats.trades)} />
            <PaperStat k="Win rate" v={pct(stats.winRate)} />
            <PaperStat k="Profit factor" v={factor(stats.profitFactor)} />
            <PaperStat k="Average R" v={stats.avgR == null ? "—" : stats.avgR.toFixed(2)} />
          </div>
          <Link href="/workspace/analytics" className="btn btn-ink mt-6">Open analytics</Link>
        </div>
        <div className="on-ink rounded-[28px] bg-[#12151a] p-5 text-paper">
          <p className="label">Equity path of the sample book</p>
          <div className="mt-4">
            <EquityChart values={stats.equity.map((point) => point.v)} />
          </div>
          <p className="mt-3 text-xs text-muted">Connected accounts in the sample: {accounts.map((account) => account.platform).join(", ")}.</p>
        </div>
      </section>

      <section className="on-ink bg-[#12151a] text-paper">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <p className="label text-gold">04 — Size it first</p>
          <h2 className="serif mt-3 text-5xl">R50,000. One percent. R500.</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">Change the balance, the stop or the pair. The lot size updates before anyone has to remember a formula at the click.</p>
          <div className="mt-8">
            <Calculators base="ZAR" usdZar={trader.usdZar} referenceBalance={50000} riskPercent={1} />
          </div>
        </div>
      </section>

      <section id="company" className="mx-auto grid max-w-6xl gap-8 px-5 py-20 lg:grid-cols-2">
        <img
          src="https://images.pexels.com/photos/33702679/pexels-photo-33702679.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=1000&w=1400"
          alt="Johannesburg skyline at twilight"
          className="h-full min-h-80 w-full rounded-[32px] object-cover"
        />
        <div>
          <p className="label text-gold-deep">05 — A company book</p>
          <h2 className="serif mt-3 text-5xl leading-[0.95]">The performance department, not the accountant.</h2>
          <p className="mt-5 leading-7 text-ink-soft">
            A registered South African forex trading company can execute at a supported broker and use TshedzaFx to record, organise and interrogate the book. Each month: profit, loss, drawdown, risk, and which pairs and strategies actually paid. Separate records for separate strategies and accounts.
          </p>
          <p className="mt-4 leading-7 text-ink-soft">
            It will not replace accounting software, bookkeeping, tax records or formal financial statements. Hand the memo to the person who keeps those. Do not ask the journal to pretend it is an audit.
          </p>
          <Link href="/workspace/reports" className="btn btn-ink mt-6">Read a sample memo</Link>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-5 pb-8 md:grid-cols-2">
        <figure className="overflow-hidden rounded-[28px]">
          <img src="https://images.pexels.com/photos/8442325/pexels-photo-8442325.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1200" alt="Close view of gold bars" className="h-72 w-full object-cover" />
          <figcaption className="px-1 py-3 text-sm text-ink-soft">Metals belong in the same journal as the majors. Gold is not a separate notebook.</figcaption>
        </figure>
        <figure className="overflow-hidden rounded-[28px]">
          <img src="https://images.pexels.com/photos/6770515/pexels-photo-6770515.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1200" alt="Bitcoin coins on a laptop showing a market chart" className="h-72 w-full object-cover" />
          <figcaption className="px-1 py-3 text-sm text-ink-soft">Crypto trades and treasury holdings are both here, and they are not added together.</figcaption>
        </figure>
      </section>

      <section id="plans" className="mx-auto max-w-6xl px-5 py-16">
        <p className="label text-gold-deep">06 — Plans</p>
        <h2 className="serif mt-3 text-5xl">Start free. Deepen the desk when the book deserves it.</h2>
        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          {PLANS.map((plan) => (
            <article key={plan.id} className="rounded-[28px] border border-black/10 p-5">
              <h3 className="serif text-4xl">{plan.name}</h3>
              <p className="mono mt-2 text-2xl text-gold-deep">{plan.price}</p>
              <p className="text-xs text-ink-soft">{plan.cadence}</p>
              <ul className="mt-4 space-y-2 text-sm leading-6">
                {plan.features.map((feature) => <li key={feature}>{feature}</li>)}
              </ul>
            </article>
          ))}
        </div>
        <p className="mt-4 max-w-3xl text-xs leading-5 text-ink-soft">
          These are proposed TshedzaFx plans, not features that appear merely by renaming another product. The sample desk can be switched between them so you can see what each one unlocks. No payment is taken here.
        </p>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-20">
        <div className="rounded-[32px] border border-black/10 bg-white/50 p-6 md:p-10">
          <p className="label text-gold-deep">Read this before you trade</p>
          <h2 className="serif mt-3 text-4xl">What TshedzaFx is not.</h2>
          <ul className="mt-5 grid gap-3 text-sm leading-6 text-ink-soft md:grid-cols-2">
            <li>Not a broker. It does not execute orders or hold client money.</li>
            <li>Not financial advice, and not a guaranteed signal generator.</li>
            <li>Not a substitute for accounting, tax records or financial statements.</li>
            <li>Historical results, including backtests, do not guarantee future profitability.</li>
            <li>Chart prices in this workspace are a modeled sample, clearly labelled.</li>
            <li>Broker names are integration targets. The bridges here are simulated imports.</li>
          </ul>
          <Link href="/workspace" className="btn btn-ink mt-6">Open the sample desk</Link>
        </div>
      </section>

      <footer className="border-t border-black/10 px-5 py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-4">
          <div>
            <Wordmark />
            <p className="mt-2 max-w-md text-xs leading-5 text-ink-soft">Johannesburg · Africa/Johannesburg · sample desk for Tshedza Capital (Pty) Ltd</p>
          </div>
          <p className="max-w-md text-xs leading-5 text-ink-soft">
            Photographs: Pexels contributors AlphaTradeZone, Zak H, Zlaťáky.cz and Alesia Kozik. Used as atmosphere, not as portraits of the sample trader.
          </p>
        </div>
      </footer>
    </div>
  );
}

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="label">{k}</dt>
      <dd className="mono mt-1 text-xl">{v}</dd>
    </div>
  );
}

function PaperStat({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-2xl border border-black/10 px-4 py-3">
      <p className="label">{k}</p>
      <p className="mono mt-2 text-2xl">{v}</p>
    </div>
  );
}
