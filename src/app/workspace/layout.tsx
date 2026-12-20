import "server-only";

import type { ReactNode } from "react";

import { notFound } from "next/navigation";

import { WorkspaceShell } from "@/components/workspace-shell";

import {
  getNotifications,
  getTrader,
  getTrades,
} from "@/lib/data";

import { requireAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const runtime = "nodejs";

export default async function WorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await requireAuth();

  const trader = await getTrader();

  if (trader.id !== user.traderId) {
    notFound();
  }

  const [notifications, trades] =
    await Promise.all([
      getNotifications(),
      getTrades(),
    ]);

  return (
    <WorkspaceShell
      trader={trader}
      notifications={notifications}
      trades={trades.slice(0, 10).map((trade) => ({
        id: trade.id,
        symbol: trade.symbol,
        side: trade.side,
        openedAt: trade.openedAt,
      }))}
    >
      {children}
    </WorkspaceShell>
  );
}
