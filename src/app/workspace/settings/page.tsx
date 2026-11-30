import { SettingsForm } from "@/components/settings-form";
import { PageIntro } from "@/components/ui";
import { getTrader } from "@/lib/data";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const trader = await getTrader();
  return (
    <div>
      <PageIntro
        kicker="Desk rules"
        title="How this book is measured."
        lede="Base currency, the rand rate, the calculator balance and the daily loss budget. The company name is yours to edit. The sample can be restored."
      />
      <SettingsForm trader={trader} />
    </div>
  );
}
