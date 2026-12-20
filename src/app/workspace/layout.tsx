import "server-only";

import type { ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { WorkspaceShell } from "@/components/workspace-shell";
import {
  getNotifications,
  getTrader,
  getTrades,
} from "@/lib/data";
import {
  requireAuth,
  logoutUser,
} from "@/lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Secure server-side logout action.
async function signOutAction(): Promise<void> {
  "use server";

  // Revoke the current session and clear the session cookie.
  await logoutUser();

  // Return to the login page.
  redirect("/login");
}

export default async function WorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Require a valid authenticated session.
  const user = await requireAuth();

  // Load the authenticated trader profile.
  const trader = await getTrader();

  // Prevent access to another trader's workspace.
  if (trader.id !== user.traderId) {
    notFound();
  }

  // Load workspace information.
  const [notifications, trades] = await Promise.all([
    getNotifications(),
    getTrades(),
  ]);

  return (
    <WorkspaceShell
      trader={trader}
      notifications={notifications}
      signOutAction={signOutAction}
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
