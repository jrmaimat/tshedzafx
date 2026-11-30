"use client";

import type { TradeView } from "@/lib/types";

function cell(value: string | number | null | undefined) {
  const text = value == null ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export function ExportCsv({ trades, enabled }: { trades: TradeView[]; enabled: boolean }) {
  function download() {
    const header = ["opened_sast", "symbol", "side", "status", "entry", "exit", "stop", "target", "size", "session", "strategy", "outcome", "pnl_usd", "fees", "emotion", "followed_plan", "notes"];
    const lines = trades.map((trade) =>
      [
        trade.openedAt,
        trade.symbol,
        trade.side,
        trade.status,
        trade.entryPrice,
        trade.exitPrice,
        trade.stopLoss,
        trade.takeProfit,
        trade.size,
        trade.session,
        trade.strategyName,
        trade.outcome,
        trade.pnl.toFixed(2),
        trade.fees,
        trade.emotion,
        trade.followedPlan ? "yes" : "no",
        trade.notes,
      ].map(cell).join(","),
    );
    const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "tshedzafx-journal.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <button className="btn btn-ghost" type="button" disabled={!enabled} onClick={download} title={enabled ? "Download this filter" : "Exports are on the Pro plan"}>
      {enabled ? "Export CSV" : "Export on Pro"}
    </button>
  );
}
