import { BacktestLab } from "@/components/backtest-lab";
import { PlanGate } from "@/components/plan-gate";
import { PageIntro } from "@/components/ui";
import { getBacktests, getTrader } from "@/lib/data";
import { can } from "@/lib/plans";

export const dynamic = "force-dynamic";
export const metadata = { title: "Backtesting" };

export default async function BacktestPage() {
  const trader = await getTrader();
  const saved = await getBacktests();
  return (
    <div>
      <PageIntro
        kicker="Backtesting"
        title="Test the rule before it touches capital."
        lede="A 15-minute breakout with a 20-pip stop and a 40-pip target can be walked through the sample. The lab reports wins, losses, drawdown and whether the blocks were consistent. It does not promise the future."
      />
      {can(trader.plan, "backtest") ? <BacktestLab saved={saved} /> : (
        <PlanGate
          kicker="Pro"
          title="The backtesting studio is on Pro."
          body="Essential keeps the journal and the charts. Pro lets you run breakout, pullback, mean-reversion and momentum rules against the modeled sample, then keep the result next to the live book."
        />
      )}
    </div>
  );
}
