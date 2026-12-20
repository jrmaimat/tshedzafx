import { sql } from "drizzle-orm";
import { db } from "@/db";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    // Require a valid authenticated session before processing uploads.
    const user = await getCurrentUser();

    if (!user) {
      return Response.json(
        {
          error: "Please log in to upload achievements.",
        },
        { status: 401 }
      );
    }

    // Read the upload only after authentication.
    const form = await request.formData();

    const kind = String(form.get("kind") ?? "");
    const file = form.get("file");

    // Validate achievement category.
    if (kind !== "certificates" && kind !== "withdrawals") {
      return Response.json(
        {
          error: "Choose Certificates or Withdrawal proofs.",
        },
        { status: 400 }
      );
    }

    // Validate uploaded file.
    if (!(file instanceof File) || file.size === 0) {
      return Response.json(
        {
          error: "Choose an image to upload.",
        },
        { status: 400 }
      );
    }

    // Allow supported image formats only.
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      return Response.json(
        {
          error: "Only JPG, PNG, and WebP images are allowed.",
        },
        { status: 400 }
      );
    }

    // Maximum image size: 4 MB.
    if (file.size > 4 * 1024 * 1024) {
      return Response.json(
        {
          error: "The image must be 4 MB or smaller.",
        },
        { status: 400 }
      );
    }

    // Convert image to base64 for existing Neon storage.
    const buffer = Buffer.from(await file.arrayBuffer());

    const dataUrl = `data:${file.type};base64,${buffer.toString(
      "base64"
    )}`;

    // Save achievement to the existing database table.
    await db.execute(
      sql`
        INSERT INTO achievements (kind, image_data)
        VALUES (${kind}, ${dataUrl})
      `
    );

    return Response.json({
      ok: true,
    });
  } catch {
    // Do not expose database or authentication error details.
    console.error("Achievement upload failed.");

    return Response.json(
      {
        error: "Upload failed. Please try again.",
      },
      { status: 500 }
    );
  }
}
