import { PageIntro } from "@/components/ui";

export const metadata = { title: "Achievements" };

export default function AchievementsPage() {
  return (
    <div>
      <PageIntro
        kicker="Achievements"
        title="Certificates and withdrawal records."
        lede="Upload the records you want displayed."
      />
      <p className="text-sm text-muted">
        Uploads are being set up.
      </p>
    </div>
  );
}
