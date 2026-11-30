import { AiDesk } from "@/components/ai-desk";
import { PlanGate } from "@/components/plan-gate";
import { PageIntro } from "@/components/ui";
import { getMessages, getTrader } from "@/lib/data";
import { can } from "@/lib/plans";

export const dynamic = "force-dynamic";
export const metadata = { title: "TshedzaFx AI" };

export default async function AiPage() {
  const trader = await getTrader();
  const messages = await getMessages();
  return (
    <div>
      <PageIntro
        kicker="TshedzaFx AI"
        title="Ask the book, not the mood."
        lede="Which pair paid, which session paid, whether losses sit with broken risk, which strategy should be retired. The assistant reads the journal. It does not send signals."
      />
      {can(trader.plan, "ai") ? <AiDesk messages={messages} /> : (
        <PlanGate
          kicker="Pro"
          title="The assistant opens on Pro."
          body="TshedzaFx AI explains the trades you have recorded. It will not tell you the next EUR/USD entry, and it will not pretend a backtest is a forecast."
        />
      )}
    </div>
  );
}
