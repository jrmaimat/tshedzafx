import { Calculators } from "@/components/calculators";
import { PageIntro } from "@/components/ui";
import { getTrader } from "@/lib/data";

export const dynamic = "force-dynamic";
export const metadata = { title: "Calculators" };

export default async function CalculatorsPage() {
  const trader = await getTrader();
  return (
    <div>
      <PageIntro
        kicker="Trading calculators"
        title="Size the trade before the click."
        lede="Position size, planned risk, potential profit and reward-to-risk. The worked example starts at R50,000, risking 1%, which is R500."
      />
      <Calculators
        base={trader.baseCurrency}
        usdZar={trader.usdZar}
        referenceBalance={trader.referenceBalance}
        riskPercent={trader.riskPercent}
      />
    </div>
  );
}
