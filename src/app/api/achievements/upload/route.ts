import { sql } from "drizzle-orm";
import { db } from "@/db";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const kind = String(form.get("kind") ?? "");
    const file = form.get("file");

    if (kind !== "certificates" && kind !== "withdrawals") {
      return Response.json({ error: "Choose Certificates or Withdrawal proofs." }, { status: 400 });
    }

    if (!(file instanceof File) || file.size === 0) {
      return Response.json({ error: "Choose an image to upload." }, { status: 400 });
    }

    const extensions: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    };

    if (!extensions[file.type]) {
      return Response.json({ error: "Only JPG, PNG, and WebP images are allowed." }, { status: 400 });
    }

    if (file.size > 4 * 1024 * 1024) {
      return Response.json({ error: "The image must be 4 MB or smaller." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const dataUrl = `data:${file.type};base64,${buffer.toString("base64")}`;

    await db.execute(
      sql`INSERT INTO achievements (kind, image_data) VALUES (${kind}, ${dataUrl})`
    );

    return Response.json({ ok: true });
  } catch (error) {
    console.error("Achievement upload failed:", error);
    return Response.json(
      { error: error instanceof Error ? error.message : "Upload failed." },
      { status: 500 }
    );
  }
}
