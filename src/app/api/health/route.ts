import { db } from "@/db";
import { sql } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    // Require a valid authenticated session.
    const user = await getCurrentUser();

    if (!user) {
      return Response.json(
        {
          error: "Authentication required.",
        },
        { status: 401 }
      );
    }

    // Check database connectivity.
    await db.execute(sql`select 1`);

    return Response.json({
      ok: true,
    });
  } catch {
    // Never expose internal database errors.
    return Response.json(
      {
        ok: false,
      },
      { status: 500 }
    );
  }
}
