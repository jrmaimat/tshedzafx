import { AlertsBoard } from "@/components/alerts-board";
import { PlanGate } from "@/components/plan-gate";
import { PageIntro } from "@/components/ui";
import { getAlerts, getTrader } from "@/lib/data";
import { can } from "@/lib/plans";

export const dynamic = "force-dynamic";
export const metadata = { title: "Alerts" };

export default async function AlertsPage() {
  const trader = await getTrader();
  const alerts = await getAlerts();
  return (
    <div>
      <PageIntro
        kicker="Alerts"
        title="A level can watch itself."
        lede="Set a price on EUR/USD, gold, the rand pair or bitcoin. Scan the modeled quote when you want to see the notice. An alert is a reminder, not an order."
      />
      {can(trader.plan, "alerts") ? <AlertsBoard alerts={alerts} /> : (
        <PlanGate
          kicker="Pro"
          title="Alerts are on Pro."
          body="Essential keeps the watchlist. Pro adds in-app notices for price above, below, or at a level, so a multi-pair book does not require a second screen all day."
        />
      )}
    </div>
  );
}
