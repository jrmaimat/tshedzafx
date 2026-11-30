import { TradeForm } from "@/components/trade-form";
import { PageIntro } from "@/components/ui";
import { getAccounts, getStrategies, getTrader } from "@/lib/data";

export const dynamic = "force-dynamic";
export const metadata = { title: "New trade" };

export default async function NewTradePage() {
  const [trader, accounts, strategies] = await Promise.all([getTrader(), getAccounts(), getStrategies()]);
  return (
    <div>
      <PageIntro
        kicker="Journal"
        title="Write the decision before the memory edits it."
        lede="Prices calculate the result. You still have to say why you were there."
      />
      <TradeForm
        accounts={accounts}
        strategies={strategies}
        base={trader.baseCurrency}
        usdZar={trader.usdZar}
        referenceBalance={trader.referenceBalance}
      />
    </div>
  );
}
