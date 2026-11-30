import { IntegrationsBoard } from "@/components/integrations-board";
import { PageIntro } from "@/components/ui";
import { getAccounts, getTrader } from "@/lib/data";
import { accountLimit, planLabel } from "@/lib/plans";

export const dynamic = "force-dynamic";
export const metadata = { title: "Integrations" };

export default async function IntegrationsPage() {
  const [trader, accounts] = await Promise.all([getTrader(), getAccounts()]);
  return (
    <div>
      <PageIntro
        kicker="Broker bridges"
        title="Import the book. Do not become the broker."
        lede="MetaTrader 4, MetaTrader 5, cTrader, TradeLocker, Match-Trader, Tradovate, Binance and Interactive Brokers can be registered here. Connections in this workspace are simulated read-only imports."
      />
      <IntegrationsBoard accounts={accounts} limit={accountLimit(trader.plan)} plan={planLabel(trader.plan)} />
    </div>
  );
}
