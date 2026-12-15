import { put } from "@vercel/blob";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const kind = String(form.get("kind") ?? "");
    const file = form.get("file");

    if (kind !== "certificates" && kind !== "withdrawals") {
      return Response.json(
        { error: "Choose Certificates or Withdrawal proofs." },
        { status: 400 },
      );
    }

    if (!(file instanceof File) || file.size === 0) {
      return Response.json(
        { error: "Choose an image to upload." },
        { status: 400 },
      );
    }

    const extensions: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    };

    const extension = extensions[file.type];

    if (!extension) {
      return Response.json(
        { error: "Only JPG, PNG, and WebP images are allowed." },
        { status: 400 },
      );
    }

    if (file.size > 4 * 1024 * 1024) {
      return Response.json(
        { error: "The image must be 4 MB or smaller." },
        { status: 400 },
      );
    }

    const pathname =
      `achievements/${kind}/${randomUUID()}.${extension}`;

    const blob = await put(pathname, file, {
      access: "public",
    });

    return Response.json({ url: blob.url });
  } catch (error) {
    console.error("Achievement upload failed:", error);

    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Upload failed for an unknown reason.",
      },
      { status: 500 },
    );
  }
}
