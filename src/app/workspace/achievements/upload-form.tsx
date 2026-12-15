"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function AchievementUpload() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    const data = new FormData(form);

    setPending(true);
    setMessage("");

    try {
      const response = await fetch("/api/achievements/upload", {
        method: "POST",
        body: data,
      });

      const result = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(result.error ?? "Upload failed.");
      }

      form.reset();
      setMessage("Uploaded successfully.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="panel mb-6 grid gap-3 p-4">
      <div className="grid gap-3 md:grid-cols-3">
        <select className="field" name="kind" defaultValue="certificates" required>
          <option value="certificates">Certificate</option>
          <option value="withdrawals">Withdrawal proof</option>
        </select>

        <input
          className="field"
          type="password"
          name="uploadKey"
          placeholder="Upload key"
          autoComplete="off"
          required
        />

        <input
          className="field"
          type="file"
          name="file"
          accept="image/jpeg,image/png,image/webp"
          required
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button className="btn btn-gold" disabled={pending} type="submit">
          {pending ? "Uploading…" : "Upload"}
        </button>

        <span className="text-xs text-muted">
          JPG, PNG, or WebP · maximum 4 MB
        </span>

        {message ? <span className="text-sm text-muted">{message}</span> : null}
      </div>
    </form>
  );
}
