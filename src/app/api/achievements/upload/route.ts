import { put } from "@vercel/blob";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";

const MAX_SIZE = 4 * 1024 * 1024;

const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: Request) {
  try {
    const form = await request.formData();

    const configuredKey = process.env.ACHIEVEMENTS_UPLOAD_KEY;
    const uploadKey = String(form.get("uploadKey") ?? "");

    if (!configuredKey) {
      return Response.json(
        { error: "Upload key is not configured." },
        { status: 500 },
      );
    }

    if (uploadKey !== configuredKey) {
      return Response.json(
        { error: "Incorrect upload key." },
        { status: 401 },
      );
    }

    const kind = String(form.get("kind") ?? "");

    if (kind !== "certificates" && kind !== "withdrawals") {
      return Response.json(
        { error: "Choose a valid upload category." },
        { status: 400 },
      );
    }

    const file = form.get("file");

    if (!(file instanceof File) || file.size === 0) {
      return Response.json(
        { error: "Choose an image to upload." },
        { status: 400 },
      );
    }

    const extension = extensions[file.type];

    if (!extension) {
      return Response.json(
        { error: "Only JPG, PNG, and WebP images are allowed." },
        { status: 400 },
      );
    }

    if (file.size > MAX_SIZE) {
      return Response.json(
        { error: "The image must be 4 MB or smaller." },
        { status: 400 },
      );
    }

    const pathname =
      `achievements/${kind}/${randomUUID()}.${extension}`;

    const blob = await put(pathname, file, {
      access: "public",
      contentType: file.type,
    });

    return Response.json({ url: blob.url });
  } catch {
    return Response.json(
      { error: "Upload failed. Check the Blob store and try again." },
      { status: 500 },
    );
  }
}
