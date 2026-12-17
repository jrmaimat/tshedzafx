import type { ReactNode } from "react";

export const metadata = { title: "Strategy" };

const concepts = [
  {
    title: "Liquidity",
    subtitle: "Money sitting above highs and below lows",
    points: [
      "Stop losses create liquidity, and they often cluster around obvious highs and lows.",
      "Price will often move toward a large liquidity area before making its intended move.",
      "Sweeps of previous highs or lows, sharp wicks and quick false moves can appear before the real move begins.",
      "Within the LSD Model, liquidity provides the roadmap; supply and demand provide the entry areas.",
    ],
  },
  {
    title: "Demand",
    subtitle: "An area where large buyers previously bought heavily",
    points: [
      "Large buyers wait for a discounted price rather than chasing the market.",
      "The zone marks an area where buyers previously took control and where unfilled buy orders may remain.",
      "Price returning to the zone offers another opportunity for buying at a discount.",
      "Retail panic-selling into the area can provide liquidity for larger buyers.",
    ],
  },
  {
    title: "Supply",
    subtitle: "An area where large sellers previously sold heavily",
    points: [
      "Large sellers wait for a premium price rather than selling at a random location.",
      "The zone represents the last area where sellers dominated and where sell orders may remain.",
      "Price returning to the zone offers another opportunity to sell at a premium.",
      "Retail buying into the area can provide liquidity for larger sellers.",
    ],
  },
] as const;

const extraRules = [
  {
    number: "01",
    title: "Candle bodies cannot close inside the zone",
    body: "If a candle body closes inside the zone, the zone becomes invalid. Price must reject it with a wick and close outside the zone.",
  },
  {
    number: "02",
    title: "Liquidity must not touch the zone",
    body: "Once liquidity touches the zone, its orders may already have been filled and the zone loses its edge. Before the entry trigger, no opposing candles may touch the zone: no bearish candles into demand and no bullish candles into supply.",
  },
  {
    number: "03",
    title: "Liquidity must remain near the zone",
    body: "Liquidity should be close enough to affect the setup. It must not touch the zone, but it should not be so far away that it becomes irrelevant.",
  },
  {
    number: "04",
    title: "Require a break of structure",
    body: "After liquidity forms, price must break structure beyond the high or low that created the liquidity. This confirms direction and makes the swing clear.",
  },
  {
    number: "05",
    title: "Liquidity needs at least two candles",
    body: "The retracement that forms the liquidity should contain at least two candles. A single-candle retracement does not create the same clear swing.",
  },
  {
    number: "06",
    title: "Stop-loss and target placement",
    body: "On 30m, place the stop one pip beyond the wick of the candle that entered deepest into the zone. On 5m, align the stop with that wick. Targets can include major highs or lows, gap fills and other zones.",
  },
] as const;

export default function StrategyPage() {
  return (
    <div className="space-y-6 pb-12">
      <section className="panel relative overflow-hidden p-6 md:p-10">
        <div className="absolute inset-y-0 right-0 hidden w-1/3 bg-[radial-gradient(circle_at_center,rgba(224,177,90,0.14),transparent_68%)] lg:block" />

        <div className="relative">
          <p className="label text-gold">
            Mangoe.co · Forex / Futures · Official Playbook
          </p>
          <h1 className="serif mt-4 max-w-4xl text-5xl leading-[0.95] md:text-7xl">
            Liquidity.
            <br />
            Supply. <span className="text-gold">Demand.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-8 text-muted">
            The LSD Model combines three price drivers: where orders are
            likely to rest, where large buyers previously entered, and
            where large sellers previously entered.
          </p>

          <nav className="mt-8 flex flex-wrap gap-2 text-xs">
            <Anchor href="#foundations">Foundations</Anchor>
            <Anchor href="#zones">Drawing zones</Anchor>
            <Anchor href="#entries">Entry models</Anchor>
            <Anchor href="#market">Timeframes &amp; pairs</Anchor>
            <Anchor href="#rules">Extra rules</Anchor>
            <Anchor href="#checklist">Setup checklist</Anchor>
          </nav>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[0.7fr_1.3fr]">
        <div className="panel p-6">
          <p className="label text-gold">Introduction</p>
          <h2 className="serif mt-3 text-4xl">
            Start with the basics
          </h2>
        </div>

        <div className="panel p-6 text-sm leading-7 text-muted md:p-8">
          <p>
            The playbook frames the market around banks, large institutions
            and investors with substantial capital. Its premise is that
            these participants seek logical prices and sufficient liquidity
            to fill large positions.
          </p>
          <p className="mt-4">
            The strategy therefore combines a liquidity-based roadmap with
            supply-and-demand entry areas. Its stated purpose is to keep the
            decision process mechanical: mark the area correctly, wait for
            the required conditions, and follow the complete rule set.
          </p>
        </div>
      </section>

      <section id="foundations" className="scroll-mt-24">
        <SectionHeading
          kicker="Foundations"
          title="The three parts of LSD"
          body="Liquidity supplies the roadmap. Supply and demand supply the possible entry points."
        />

        <div className="grid gap-4 xl:grid-cols-3">
          {concepts.map((concept) => (
            <article key={concept.title} className="panel p-6">
              <p className="label text-gold">{concept.title}</p>
              <h3 className="serif mt-3 text-2xl leading-tight">
                {concept.subtitle}
              </h3>
              <ul className="mt-5 space-y-3 text-sm leading-6 text-muted">
                {concept.points.map((point) => (
                  <li key={point} className="flex gap-3">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section id="zones" className="scroll-mt-24">
        <SectionHeading
          kicker="Mechanical markup"
          title="How to draw zones"
          body="Use the opposite-direction candle immediately before the large move."
        />

        <div className="grid gap-4 lg:grid-cols-2">
          <article className="panel border-mint/20 p-6">
            <p className="label text-mint">Demand zone</p>
            <h3 className="serif mt-3 text-3xl">
              Bearish candle → move up
            </h3>
            <p className="mt-4 text-sm leading-7 text-muted">
              Mark the bearish candle before the large upward move. When
              price returns, the playbook requires a wick rejection and a
              close outside the zone before considering a long entry.
            </p>
          </article>

          <article className="panel border-rose/20 p-6">
            <p className="label text-rose">Supply zone</p>
            <h3 className="serif mt-3 text-3xl">
              Bullish candle → move down
            </h3>
            <p className="mt-4 text-sm leading-7 text-muted">
              Mark the bullish candle before the large downward move. When
              price returns, the playbook requires a wick rejection and a
              close outside the zone before considering a short entry.
            </p>
          </article>
        </div>

        <article className="panel mt-4 p-6 md:p-8">
          <p className="label text-gold">Accuracy zones</p>
          <h3 className="serif mt-3 text-3xl">
            Do not automatically include the furthest wick
          </h3>
          <p className="mt-4 max-w-4xl text-sm leading-7 text-muted">
            When the candle normally used to mark the zone extends beyond
            the next candle, the zone is adjusted instead of marking the
            further wick. The playbook notes that accuracy zones are used
            across forex pairs, but appeared less effective on{" "}
            <strong className="text-paper">XAUUSD 5m</strong> and{" "}
            <strong className="text-paper">NAS100 5m</strong>.
          </p>
        </article>
      </section>

      <section id="entries" className="scroll-mt-24">
        <SectionHeading
          kicker="Entry models"
          title="Prefer the directional close"
          body="The playbook presents the directional close as the entry used in about 90% of situations."
        />

        <div className="grid gap-4 lg:grid-cols-2">
          <article className="panel p-6">
            <p className="label text-gold">Primary · Directional close</p>
            <div className="mt-5 space-y-4">
              <EntryLine
                label="Demand"
                text="Price taps the zone, then a candle closes bullish."
              />
              <EntryLine
                label="Supply"
                text="Price taps the zone, then a candle closes bearish."
              />
            </div>
            <p className="mt-5 text-sm leading-7 text-muted">
              The playbook presents this model as the consistent option
              with its best overall win rate.
            </p>
          </article>

          <article className="panel p-6">
            <p className="label text-gold">Secondary · Break of candle</p>
            <p className="mt-4 text-sm leading-7 text-muted">
              Enter earlier when price moves beyond the previous candle.
              This attempts to anticipate a directional close from an
              earlier point.
            </p>
            <div className="mt-5 rounded-2xl border border-white/10 p-4">
              <p className="text-sm leading-6 text-muted">
                It can improve the entry and reward-to-risk, but it is
                riskier and can experience more losses than waiting for a
                directional close.
              </p>
            </div>
          </article>
        </div>
      </section>

      <section id="market" className="scroll-mt-24">
        <SectionHeading
          kicker="Market selection"
          title="Timeframes, sessions and pairs"
          body="The playbook says these concepts can work elsewhere, but identifies the following as its tested and preferred focus."
        />

        <div className="grid gap-4 lg:grid-cols-3">
          <InfoCard title="Timeframes">
            <p>5m and 30m are the two tested timeframes.</p>
            <p className="mt-3">
              The playbook says either timeframe can be traded, or both.
            </p>
          </InfoCard>

          <InfoCard title="Sessions">
            <p>
              Trade when volume is present: London and the start of New
              York are the sessions highlighted.
            </p>
            <p className="mt-3">
              The author identifies approximately{" "}
              <strong className="text-paper">
                07:00–15:00 UTC
              </strong>{" "}
              as producing the best personal results.
            </p>
          </InfoCard>

          <InfoCard title="Pair focus">
            <PairLine timeframe="30m" pairs="GBP/JPY · CHF/JPY · GBP/CAD" />
            <PairLine
              timeframe="5m"
              pairs="XAUUSD · USD/JPY · GBP/JPY · GBP/CAD"
            />
            <p className="mt-4 text-xs leading-5 text-muted">
              GBPNZD is mentioned in the source, but it is omitted from
              this website’s strategy list.
            </p>
          </InfoCard>
        </div>
      </section>

      <section id="rules" className="scroll-mt-24">
        <SectionHeading
          kicker="Non-negotiable"
          title="The six extra rules"
          body="The playbook says these rules bind the strategy together and should not be separated from the setup."
        />

        <div className="grid gap-4 md:grid-cols-2">
          {extraRules.map((rule) => (
            <article key={rule.number} className="panel p-6">
              <div className="flex items-start gap-4">
                <span className="mono text-sm text-gold">
                  {rule.number}
                </span>
                <div>
                  <h3 className="text-lg font-medium leading-7">
                    {rule.title}
                  </h3>
                  <p className="mt-2 text-sm leading-7 text-muted">
                    {rule.body}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section id="checklist" className="panel scroll-mt-24 p-6 md:p-8">
        <p className="label text-gold">Before entry</p>
        <h2 className="serif mt-3 text-4xl">
          Complete-setup checklist
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-muted">
          Every condition comes from the supplied playbook. An unchecked
          condition means the setup does not yet match the complete model.
        </p>

        <div className="mt-6 grid gap-3 md:grid-cols-2">
          <CheckItem>
            Liquidity above a high or below a low has been identified.
          </CheckItem>
          <CheckItem>
            A valid demand or supply zone has been drawn mechanically.
          </CheckItem>
          <CheckItem>
            Nearby liquidity does not touch the zone.
          </CheckItem>
          <CheckItem>
            Liquidity formed through a retracement of at least two candles.
          </CheckItem>
          <CheckItem>
            Price broke structure after the liquidity formed.
          </CheckItem>
          <CheckItem>
            No candle body has closed inside the zone.
          </CheckItem>
          <CheckItem>
            No opposing candles touched the zone before the entry trigger.
          </CheckItem>
          <CheckItem>
            A directional close has confirmed the entry—or the earlier
            break-of-candle risk has been accepted.
          </CheckItem>
          <CheckItem>
            The stop follows the 5m or 30m deepest-wick rule.
          </CheckItem>
          <CheckItem>
            The target is based on structure, a gap fill or another zone.
          </CheckItem>
        </div>
      </section>
    </div>
  );
}

function Anchor({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      className="rounded-full border border-white/10 px-3 py-2 text-muted transition hover:border-gold/50 hover:text-gold"
    >
      {children}
    </a>
  );
}

function SectionHeading({
  kicker,
  title,
  body,
}: {
  kicker: string;
  title: string;
  body: string;
}) {
  return (
    <div className="mb-5">
      <p className="label text-gold">{kicker}</p>
      <h2 className="serif mt-3 text-4xl md:text-5xl">{title}</h2>
      <p className="mt-3 max-w-3xl text-sm leading-7 text-muted">
        {body}
      </p>
    </div>
  );
}

function EntryLine({
  label,
  text,
}: {
  label: string;
  text: string;
}) {
  return (
    <div className="rounded-2xl bg-white/5 p-4">
      <p className="label">{label}</p>
      <p className="mt-2 text-sm leading-6 text-paper">{text}</p>
    </div>
  );
}

function InfoCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <article className="panel p-6">
      <p className="label text-gold">{title}</p>
      <div className="mt-4 text-sm leading-7 text-muted">
        {children}
      </div>
    </article>
  );
}

function PairLine({
  timeframe,
  pairs,
}: {
  timeframe: string;
  pairs: string;
}) {
  return (
    <div className="mb-3">
      <p className="mono text-xs text-gold">{timeframe}</p>
      <p className="mt-1 text-sm text-paper">{pairs}</p>
    </div>
  );
}

function CheckItem({ children }: { children: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-white/10 p-4 text-sm leading-6 text-muted transition hover:border-gold/40">
      <input type="checkbox" className="mt-1 accent-[#e0b15a]" />
      <span>{children}</span>
    </label>
  );
}
