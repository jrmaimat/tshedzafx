import { updatePlanForm } from "@/lib/actions";

export function PlanGate({
  kicker,
  title,
  body,
  plan = "pro",
}: {
  kicker: string;
  title: string;
  body: string;
  plan?: "pro" | "elite";
}) {
  return (
    <section className="panel p-8">
      <p className="label">{kicker}</p>
      <h2 className="serif mt-3 text-4xl leading-none">{title}</h2>
      <p className="mt-4 max-w-2xl text-sm leading-6 text-muted">{body}</p>
      <form action={updatePlanForm} className="mt-6">
        <input type="hidden" name="plan" value={plan} />
        <button className="btn btn-gold" type="submit">
          Switch this sample desk to {plan === "elite" ? "Elite" : "Pro"}
        </button>
      </form>
      <p className="mt-3 text-xs text-muted">Plan changes here are a workspace control for the sample desk, not a payment.</p>
    </section>
  );
}
