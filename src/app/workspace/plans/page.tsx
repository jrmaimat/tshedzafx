import { updatePlanForm } from "@/lib/actions";
import { PageIntro } from "@/components/ui";
import { PLANS } from "@/lib/constants";
import { getTrader } from "@/lib/data";
import { planLabel } from "@/lib/plans";

export const dynamic = "force-dynamic";
export const metadata = { title: "Plans" };

export default async function PlansPage() {
  const trader = await getTrader();
  return (
    <div>
      <PageIntro
        kicker="Subscription"
        title="Three desks. One journal."
        lede={`This sample desk is on ${planLabel(trader.plan)}. Prices below are proposed TshedzaFx arrangements for the product, not a charge against this workspace, and not features inherited from another platform.`}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        {PLANS.map((plan) => {
          const current = trader.plan === plan.id;
          return (
            <article key={plan.id} className={`panel p-5 ${current ? "border-gold/50" : ""}`}>
              <p className="label">{current ? "Current desk" : "Proposed"}</p>
              <h2 className="serif mt-3 text-4xl">{plan.name}</h2>
              <p className="mono mt-2 text-2xl text-gold">{plan.price}</p>
              <p className="text-xs text-muted">{plan.cadence}</p>
              <p className="mt-4 text-sm leading-6 text-muted">{plan.lede}</p>
              <ul className="mt-4 space-y-2 text-sm">
                {plan.features.map((feature) => (
                  <li key={feature} className="border-t border-white/10 pt-2">{feature}</li>
                ))}
              </ul>
              <form action={updatePlanForm} className="mt-5">
                <input type="hidden" name="plan" value={plan.id} />
                <button className={`btn w-full ${current ? "btn-ghost" : "btn-gold"}`} type="submit">
                  {current ? "Stay on this plan" : `Use ${plan.name} on this desk`}
                </button>
              </form>
            </article>
          );
        })}
      </div>
      <p className="mt-5 max-w-3xl text-xs leading-5 text-muted">
        Essential is the free start: journal, two accounts, imports, a customisable dashboard, analytics, charts and watchlists. Pro adds unlimited accounts, backtesting, TshedzaFx AI, advanced analytics, equity and drawdown, advanced charts, alerts and report exports. Elite is the later desk: premium layouts, a louder daily-loss circuit, and extra flags on oversized risk. Switching here only changes what this sample workspace unlocks.
      </p>
    </div>
  );
}
