import { PageIntro } from "@/components/ui";
import { AchievementUpload } from "./upload-form";

export const metadata = { title: "Achievements" };

export default function AchievementsPage() {
  return (
    <div>
      <PageIntro
        kicker="Achievements"
        title="Certificates and withdrawal records."
        lede="Upload the records you want displayed."
      />

      <AchievementUpload />

      <p className="text-sm text-muted">
        Uploaded records will appear here.
      </p>
    </div>
  );
}
