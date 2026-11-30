"use client";

export default function WorkspaceError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="panel mx-auto max-w-xl px-6 py-10">
      <p className="label">Desk interrupted</p>
      <h1 className="serif mt-3 text-4xl">This page could not be read.</h1>
      <p className="mt-3 text-sm leading-6 text-muted">{error.message || "The journal query failed."}</p>
      <button className="btn btn-gold mt-6" type="button" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
