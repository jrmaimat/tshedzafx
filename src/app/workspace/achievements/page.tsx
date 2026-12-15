/* eslint-disable @next/next/no-img-element */

import { sql } from "drizzle-orm";
import { db } from "@/db";
import { PageIntro } from "@/components/ui";
import { AchievementUpload } from "./upload-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Achievements" };

type AchievementRow = {
  id: number;
  kind: string;
  image_data: string;
  created_at: string;
};

function ProofGrid({ title, empty, items }: { title: string; empty: string; items: AchievementRow[] }) {
  return (
    <section>
      <h2 className="serif text-2xl">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-muted">{empty}</p>
      ) : (
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <article key={item.id} className="panel overflow-hidden">
              <img src={item.image_data} alt={title} className="h-56 w-full object-cover" />
              <p className="px-4 py-3 text-xs text-muted">
                {new Date(item.created_at).toLocaleDateString("en-ZA", { dateStyle: "medium" })}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default async function AchievementsPage() {
  const result = await db.execute(
    sql`SELECT id, kind, image_data, created_at FROM achievements ORDER BY created_at DESC`
  );
  const rows = (result as unknown as { rows: AchievementRow[] }).rows ?? [];

  return (
    <div>
      <PageIntro
        kicker="Achievements"
        title="Certificates and withdrawal records."
        lede="Upload the records you want displayed."
      />
      <AchievementUpload />
      <div className="space-y-8">
        <ProofGrid
          title="Certificates"
          empty="No certificates uploaded yet."
          items={rows.filter((item) => item.kind === "certificates")}
        />
        <ProofGrid
          title="Withdrawal proofs"
          empty="No withdrawal proofs uploaded yet."
          items={rows.filter((item) => item.kind === "withdrawals")}
        />
      </div>
    </div>
  );
}
