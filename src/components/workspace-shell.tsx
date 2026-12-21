"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import {
  usePathname,
  useRouter,
  unstable_rethrow,
} from "next/navigation";
import {
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react";
import { Mark, Wordmark } from "@/components/brand";
import { InstallApp } from "@/components/install-app";
import { markNotificationsRead } from "@/lib/actions";
import { NAV } from "@/lib/constants";
import { sastStamp, sessionNow } from "@/lib/format";
import { INSTRUMENTS } from "@/lib/market";
import { planLabel } from "@/lib/plans";
import type { NotificationView, TraderView } from "@/lib/types";

type SearchTrade = {
  id: number;
  symbol: string;
  side: string;
  openedAt: string;
};

type WorkspaceShellProps = {
  trader: TraderView;
  notifications: NotificationView[];
  trades: SearchTrade[];
  children: ReactNode;
  signOutAction: () => Promise<void>;
};

export function WorkspaceShell({
  trader,
  notifications,
  trades,
  children,
  signOutAction,
}: WorkspaceShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const [query, setQuery] = useState("");
  const [bell, setBell] = useState(false);
  const [now, setNow] = useState<Date | null>(null);

  const [pending, start] = useTransition();
  const [loggingOut, startLogout] = useTransition();

  const unread = notifications.filter(
    (item) => !item.read
  ).length;

  useEffect(() => {
    setNow(new Date());

    const timer = window.setInterval(
      () => setNow(new Date()),
      30000
    );

    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (document.querySelector("dialog[open]")) {
        return;
      }

      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        setPalette(true);
      }

      if (event.key === "Escape") {
        setPalette(false);
        setBell(false);
      }
    }

    window.addEventListener("keydown", onKey);

    return () =>
      window.removeEventListener("keydown", onKey);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();

    const pages = NAV.flatMap((group) =>
      group.items.map((item) => ({
        href: item.href,
        label: item.label,
        kind: "Page",
      }))
    );

    const symbols = INSTRUMENTS.map((item) => ({
      href: `/workspace/charts?symbol=${encodeURIComponent(
        item.symbol
      )}`,
      label: item.symbol,
      kind: "Chart",
    }));

    const recent = trades.map((trade) => ({
      href: `/workspace/journal/${trade.id}`,
      label: `${trade.side.toUpperCase()} ${trade.symbol}`,
      kind: "Trade",
    }));

    return [...pages, ...symbols, ...recent]
      .filter(
        (item) =>
          !q || item.label.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [query, trades]);

  function handleSignOut() {
    if (loggingOut) return;

    const confirmed = window.confirm(
      "Are you sure you want to log out of TshedzaFx on this device?"
    );

    if (!confirmed) return;

    startLogout(async () => {
      try {
        // The server revokes the session, clears the cookie
        // and redirects to the login page on success.
        await signOutAction();
      } catch (error) {
        // Allow Next.js to complete successful redirects.
        unstable_rethrow(error);

        // Do not assume logout succeeded after an error.
        window.alert(
          "TshedzaFx could not confirm that you have logged out.\n\n" +
            "Please check your internet connection and try again.\n\n" +
            "Your session may still be active."
        );
      }
    });
  }

  const session = sessionNow(now || new Date());

  return (
    <div className="desk">
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[252px] flex-col overflow-y-auto border-r border-white/10 bg-[#0c0f13] transition-transform lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex shrink-0 items-center gap-3 px-5 py-5">
          <span className="text-gold">
            <Mark className="h-8 w-8" />
          </span>

          <div>
            <Wordmark light />

            <p className="mt-1 text-[11px] text-muted">
              Light on the book
            </p>
          </div>
        </div>

        <nav className="min-h-40 flex-1 space-y-5 overflow-y-auto px-3 pb-4">
          {NAV.map((group) => (
            <div key={group.label}>
              <p className="label px-3">
                {group.label}
              </p>

              <div className="mt-2 space-y-1">
                {group.items.map((item) => {
                  const on =
                    item.href === "/workspace"
                      ? pathname === item.href
                      : pathname.startsWith(item.href);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={`block rounded-2xl px-3 py-2.5 ${
                        on
                          ? "bg-white/10 text-gold"
                          : "text-paper/80 hover:bg-white/5"
                      }`}
                    >
                      <span className="block text-sm">
                        {item.label}
                      </span>

                      <span className="block text-[11px] text-muted">
                        {item.hint}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-white/10 px-4 py-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-gold text-sm font-semibold text-ink">
              LM
            </span>

            <div className="min-w-0">
              <p className="truncate text-sm">
                {trader.name}
              </p>

              <p className="truncate text-xs text-muted">
                {trader.company}
              </p>
            </div>
          </div>

          <Link
            href="/workspace/plans"
            className="mt-3 inline-flex rounded-full border border-gold/40 px-3 py-1 text-[11px] uppercase tracking-[0.14em] text-gold"
          >
            {planLabel(trader.plan)}
          </Link>

          <div className="mt-4 border-t border-white/10 pt-3">
            {/* TshedzaFx application installation button */}
            <InstallApp />

            {/* Secure logout button */}
            <button
              type="button"
              onClick={handleSignOut}
              disabled={loggingOut}
              aria-label="Log out of TshedzaFx"
              className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm text-paper/80 transition-colors hover:bg-red-500/10 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="grid h-8 w-8 place-items-center rounded-xl border border-white/10 bg-white/5">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M15 12H4" />
                  <path d="M11 8l-4 4 4 4" />
                  <path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4" />
                </svg>
              </span>

              <span>
                <span className="block">
                  {loggingOut
                    ? "Logging out…"
                    : "Log out"}
                </span>

                <span className="block text-[11px] text-muted">
                  End this session
                </span>
              </span>
            </button>
          </div>
        </div>
      </aside>

      {open ? (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
        />
      ) : null}

      <div className="lg:pl-[252px]">
        <header className="no-print sticky top-0 z-20 flex items-center gap-3 border-b border-white/10 bg-[#090b0e]/90 px-4 py-3 backdrop-blur md:px-6">
          <button
            className="btn btn-ghost px-3 py-2 lg:hidden"
            onClick={() => setOpen(true)}
            type="button"
          >
            Menu
          </button>

          <button
            className="btn btn-ghost hidden min-w-56 justify-between md:inline-flex"
            type="button"
            onClick={() => setPalette(true)}
          >
            <span className="text-muted">
              Search the desk
            </span>

            <span className="mono text-[11px] text-muted">
              Ctrl K
            </span>
          </button>

          <div className="ml-auto flex items-center gap-2">
            <div className="hidden text-right sm:block">
              <p className="mono text-xs text-gold">
                {session.name}
              </p>

              <p className="text-[11px] text-muted">
                {now ? sastStamp(now) : "SAST"} · Johannesburg
              </p>
            </div>

            <Link
              href="/workspace/settings"
              className="btn btn-ghost px-3 py-2 text-xs"
            >
              {trader.baseCurrency}
            </Link>

            <button
              className="btn btn-ghost relative px-3 py-2"
              type="button"
              onClick={() =>
                setBell((value) => !value)
              }
              aria-label="Notifications"
            >
              Bell

              {unread ? (
                <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-gold text-[10px] text-ink">
                  {unread}
                </span>
              ) : null}
            </button>
          </div>

          {bell ? (
            <div className="absolute right-4 top-16 w-[min(100%-2rem,22rem)] rounded-2xl border border-white/10 bg-[#12151a] p-3 shadow-2xl">
              <div className="mb-2 flex items-center justify-between">
                <p className="label">Notices</p>

                <button
                  className="text-xs text-gold"
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      await markNotificationsRead();
                      setBell(false);
                    })
                  }
                >
                  Mark read
                </button>
              </div>

              <div className="max-h-80 space-y-2 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="text-sm text-muted">
                    No notices.
                  </p>
                ) : null}

                {notifications
                  .slice(0, 6)
                  .map((item) => (
                    <article
                      key={item.id}
                      className="rounded-xl bg-white/5 px-3 py-2"
                    >
                      <p className="text-sm">
                        {item.title}
                      </p>

                      <p className="mt-1 text-xs leading-5 text-muted">
                        {item.body}
                      </p>
                    </article>
                  ))}
              </div>
            </div>
          ) : null}
        </header>

        <div className="no-print border-b border-white/10 px-4 py-2 text-[11px] tracking-wide text-muted md:px-6">
          Sample desk · {trader.company} · not a broker,
          not advice, not a live market-data feed
        </div>

        <main className="px-4 py-6 md:px-6 lg:px-8">
          {children}
        </main>

        <footer className="no-print px-4 pb-8 text-xs leading-5 text-muted md:px-8">
          TshedzaFx records and analyses trading decisions.
          It does not execute orders, hold client money,
          or replace accounting, tax records or financial
          statements. Historical and backtested results
          do not guarantee future profitability.
        </footer>
      </div>

      {palette ? (
        <div
          className="fixed inset-0 z-50 grid place-items-start bg-black/60 px-4 pt-[12vh]"
          onClick={() => setPalette(false)}
        >
          <div
            className="w-full max-w-xl rounded-3xl border border-white/10 bg-[#12151a] p-3"
            onClick={(event) => event.stopPropagation()}
          >
            <input
              autoFocus
              value={query}
              onChange={(event) =>
                setQuery(event.target.value)
              }
              placeholder="Pages, symbols, recent trades"
              className="field"
            />

            <div className="mt-2">
              {results.map((item) => (
                <button
                  key={item.href + item.label}
                  className="flex w-full items-center justify-between rounded-2xl px-3 py-3 text-left hover:bg-white/5"
                  type="button"
                  onClick={() => {
                    setPalette(false);
                    setQuery("");
                    router.push(item.href);
                  }}
                >
                  <span>{item.label}</span>

                  <span className="label">
                    {item.kind}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
