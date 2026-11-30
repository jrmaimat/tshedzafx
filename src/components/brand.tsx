export function Mark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path d="M16 3.2 28 16 16 28.8 4 16Z" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M16 8.2v15.6M10.4 16h11.2" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="16" cy="16" r="1.8" fill="currentColor" />
    </svg>
  );
}

export function Wordmark({ light = false }: { light?: boolean }) {
  return (
    <span className={`serif text-[1.35rem] leading-none tracking-[-0.03em] ${light ? "text-paper" : "text-ink"}`}>
      Tshedza<span className={light ? "text-gold" : "text-gold-deep"}>Fx</span>
    </span>
  );
}
