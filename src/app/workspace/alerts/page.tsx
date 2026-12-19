```tsx
import { AlertsBoard } from "@/components/alerts-board";
import { PlanGate } from "@/components/plan-gate";
import { getTrader } from "@/lib/data";
import { can } from "@/lib/plans";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Time Alerts | TshedzaFx",
};

export default async function AlertsPage() {
  const trader = await getTrader();

  return (
    <div className="space-y-5">
      {can(trader.plan, "alerts") ? (
        <AlertsBoard traderId={trader.id} />
      ) : (
        <PlanGate
          kicker="Pro"
          title="Trading reminders"
          body="Create time-based reminders and automatic candle-close notifications."
        />
      )}
    </div>
  );
}
