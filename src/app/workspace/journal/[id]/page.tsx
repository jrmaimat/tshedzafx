import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TradeForm } from "@/components/trade-form";
import { Money, OutcomePill, SidePill } from "@/components/ui";
import { deleteTradeForm } from "@/lib/actions";
import { getAccounts, getStrategies, getTrade, getTrader } from "@/lib/data";
import { durationLabel, sastStamp } from "@/lib/format";
import { formatPrice } from "@/lib/market";

export const dynamic = "force-dynamic";

export default async function TradePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const trade = await getTrade(Number(id));
  if (!trade) notFound();
  const [trader, accounts, strategies] = await Promise.all([getTrader(), getAccounts(), getStrategies()]);
  const money = { base: trader.baseCurrency, rate: trader.usdZar };

  return (
    <div>
      <Link href="/workspace/journal" className="text-sm text-muted">Back to the journal</Link>
      <div className="mt-4 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="panel p-6">
          <div className="flex flex-wrap items-center gap-3">
            <p className="serif text-5xl tracking-tight">{trade.symbol}</p>
            <SidePill side={trade.side} />
            <OutcomePill outcome={trade.outcome} />
            <span className="rounded-full border border-white/10 px-3 py-1 text-xs uppercase tracking-[0.14em]">{trade.grade}</span>
          </div>
          <p className="mt-3 text-sm text-muted">{trade.strategyName} · {trade.session} · {trade.timeframe} · {trade.accountName}</p>
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
            <Price k="Entry" v={formatPrice(trade.symbol, trade.entryPrice)} />
            <Price k="Exit" v={trade.exitPrice ? formatPrice(trade.symbol, trade.exitPrice) : "Open"} />
            <Price k="Stop" v={trade.stopLoss ? formatPrice(trade.symbol, trade.stopLoss) : "—"} />
            <Price k="Target" v={trade.takeProfit ? formatPrice(trade.symbol, trade.takeProfit) : "—"} />
          </div>
          <div className="mt-6 grid gap-3 md:grid-cols-3">
            <Price k="Net" v={<Money usd={trade.pnl} signed {...money} />} />
            <Price k="R multiple" v={trade.rMultiple == null ? "—" : trade.rMultiple.toFixed(2)} />
            <Price k="Held" v={durationLabel(trade.openedAt, trade.closedAt)} />
          </div>
          <div className="mt-6 space-y-4 text-sm leading-6">
            <Block title="Why the entry" body={trade.entryReason || "No reason recorded."} />
            <Block title="Why the exit" body={trade.exitReason || "Still open, or the exit was not written down."} />
            <Block title="Notes" body={trade.notes || "No notes."} />
          </div>
          <p className="mt-5 text-xs text-muted">
            Opened {sastStamp(trade.openedAt)} SAST
            {trade.closedAt ? ` · closed ${sastStamp(trade.closedAt)}` : ""} · {trade.source}
            {trade.externalId ? ` · ${trade.externalId}` : ""} · fees <Money usd={trade.fees} {...money} /> · emotion {trade.emotion} · plan {trade.followedPlan ? "followed" : "broken"}
          </p>
          <form action={deleteTradeForm} className="mt-4">
            <input type="hidden" name="id" value={trade.id} />
            <button className="text-xs text-rose" type="submit">Delete this trade</button>
          </form>
        </section>
        <aside className="space-y-4">
          <div className="panel overflow-hidden">
            {trade.screenshot ? (
              <img src={trade.screenshot} alt={`Chart screenshot for ${trade.symbol}`} className="max-h-[420px] w-full object-contain" />
            ) : (
              <div className="p-5">
                <p className="label">No screenshot attached</p>
                <p className="mt-2 text-sm leading-6 text-muted">Upload the broker chart on the form below. A reconstructed sample chart is not a substitute for the screenshot you saw when you clicked.</p>
              </div>
            )}
          </div>
          <div className="panel p-5 text-sm leading-6 text-muted">
            <p className="label">Category</p>
            <p className="mt-2 text-paper">{trade.category || "Uncategorised"}</p>
            <p className="mt-4">Planned risk {trade.riskAmount ? <Money usd={trade.riskAmount} {...money} /> : "not recorded"} {trade.riskPercent ? `· ${trade.riskPercent.toFixed(2)}% of the account snapshot` : ""}.</p>
          </div>
        </aside>
      </div>
      <div className="mt-8">
        <h2 className="serif mb-4 text-3xl">Revise the record</h2>
        <TradeForm
          trade={trade}
          accounts={accounts}
          strategies={strategies}
          base={trader.baseCurrency}
          usdZar={trader.usdZar}
          referenceBalance={trader.referenceBalance}
        />
      </div>
    </div>
  );
}

function Price({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div>
      <p className="label">{k}</p>
      <p className="mono mt-1 text-lg">{v}</p>
    </div>
  );
}

function Block({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <p className="label">{title}</p>
      <p className="mt-1">{body}</p>
    </div>
  );
}
