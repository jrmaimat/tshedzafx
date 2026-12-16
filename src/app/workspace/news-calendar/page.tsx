import { PageIntro } from "@/components/ui";

export const metadata = { title: "News Calendar" };

export default function NewsCalendarPage() {
  return (
    <div>
      <PageIntro
        kicker="Market context"
        title="News calendar"
        lede="Economic events filtered to your trading instruments."
      />

      <div className="panel p-5">
        <p className="text-sm text-muted">
          The calendar page is ready. The economic-event feed will be
          connected next.
        </p>
      </div>
    </div>
  );
}
