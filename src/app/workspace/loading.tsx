export default function Loading() {
  return (
    <div className="space-y-4">
      <div className="h-8 w-48 animate-pulse rounded-full bg-white/5" />
      <div className="grid gap-3 md:grid-cols-3">
        <div className="h-28 animate-pulse rounded-3xl bg-white/5" />
        <div className="h-28 animate-pulse rounded-3xl bg-white/5" />
        <div className="h-28 animate-pulse rounded-3xl bg-white/5" />
      </div>
      <div className="h-72 animate-pulse rounded-3xl bg-white/5" />
    </div>
  );
}
