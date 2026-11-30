"use client";

import { useState, useTransition } from "react";
import { restoreWidgets, saveWidgets } from "@/lib/actions";
import type { WidgetView } from "@/lib/types";

export function ArrangeDesk({ widgets }: { widgets: WidgetView[] }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(widgets);
  const [pending, start] = useTransition();

  function persist(next: WidgetView[]) {
    setItems(next);
    start(async () => {
      await saveWidgets(next.map((item, index) => ({ id: item.id, visible: item.visible, sortOrder: index })));
    });
  }

  function move(index: number, direction: number) {
    const next = [...items];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    const [row] = next.splice(index, 1);
    if (!row) return;
    next.splice(target, 0, row);
    persist(next);
  }

  return (
    <div className="no-print">
      <button className="btn btn-ghost" type="button" onClick={() => setOpen((value) => !value)}>
        {open ? "Close arranger" : "Arrange the desk"}
      </button>
      {open ? (
        <div className="panel mt-3 p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="label">Show, hide, reorder</p>
            <button className="text-xs text-gold" type="button" disabled={pending} onClick={() => start(async () => { await restoreWidgets(); })}>Restore default</button>
          </div>
          <ul className="space-y-2">
            {items.map((item, index) => (
              <li key={item.id} className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 px-3 py-2">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={item.visible}
                    onChange={(event) => {
                      const next = items.map((row) => row.id === item.id ? { ...row, visible: event.target.checked } : row);
                      persist(next);
                    }}
                  />
                  {item.title}
                </label>
                <span className="flex gap-2 text-xs">
                  <button type="button" onClick={() => move(index, -1)}>Up</button>
                  <button type="button" onClick={() => move(index, 1)}>Down</button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
