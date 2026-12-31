"use client";

import { useState, useTransition } from "react";
import { connectAccount, setAccountStatus, syncAccount } from "@/lib/actions";
import { PLATFORMS } from "@/lib/constants";
import { sastStamp } from "@/lib/format";
import type { AccountView } from "@/lib/types";

export function IntegrationsBoard({ accounts, limit, plan }: { accounts: AccountView[]; limit: number; plan: string }) {
  const [platform, setPlatform] = useState("TradeLocker");
  const isPersonal = platform === "Personal";
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const connected = accounts.filter((account) => account.status === "connected").length;

  return (
    <div className="space-y-5">
      <div className="panel p-5">
        <p className="label">{connected} connected · limit {limit} on {plan}</p>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
          These bridges are simulated read-only imports for the sample desk. A production connection would need the broker’s authorised API, investor password or read-only token. TshedzaFx does not place orders.
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {accounts.map((account) => (
          <article key={account.id} className="panel p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-lg">{account.name}</p>
                <p className="text-sm text-muted">{account.platform} · {account.broker} · {account.accountNumber}</p>
              </div>
              <span className={`text-xs uppercase tracking-[0.14em] ${account.status === "connected" ? "text-mint" : "text-muted"}`}>{account.status}</span>
            </div>
            <p className="mono mt-3 text-2xl">{account.currency} {account.equity.toLocaleString("en-ZA", { maximumFractionDigits: 2 })}</p>
            <p className="text-xs text-muted">Balance {account.balance.toLocaleString("en-ZA", { maximumFractionDigits: 2 })} · {account.book} · {account.leverage}</p>
            {account.note ? <p className="mt-2 text-sm leading-6 text-muted">{account.note}</p> : null}
            <p className="mt-2 text-xs text-muted">{account.lastSync ? `Last import check ${sastStamp(account.lastSync)}` : "Not synced"}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn btn-ghost px-3 py-2 text-xs" type="button" disabled={pending} onClick={() => start(async () => {
                const result = await syncAccount(account.id);
                setMessage(result.ok ? result.message || "Synced" : result.error);
                setError(result.ok ? "" : result.error);
              })}>Import sample history</button>
              <button className="btn btn-ghost px-3 py-2 text-xs" type="button" onClick={() => start(async () => {
                const result = await setAccountStatus(account.id, account.status === "connected" ? "disconnected" : "connected");
                if (!result.ok) setError(result.error);
              })}>
                {account.status === "connected" ? "Disconnect" : "Reconnect"}
              </button>
            </div>
          </article>
        ))}
      </div>
      <form
        className="panel grid gap-3 p-5 md:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setError("");
          start(async () => {
            const result = await connectAccount({
              platform,
              name: String(data.get("name") || (isPersonal ? "Personal Account" : "")),
              broker: String(data.get("broker") || (isPersonal ? "Personal" : "")),
              accountNumber: String(data.get("accountNumber") || (isPersonal ? `PERSONAL-${Date.now()}` : "")),
              currency: String(data.get("currency") || "USD"),
              book: String(data.get("book") || "live"),
              balance: Number(data.get("balance") || 10000),
              importSample: !isPersonal && data.get("importSample") === "on",
            });
            if (!result.ok) setError(result.error);
            else {
              setMessage(result.message || "Connected");
              event.currentTarget.reset();
            }
          });
        }}
      >
        <div className="md:col-span-2">
          <p className="label">Register a bridge</p>
          <h2 className="serif mt-2 text-3xl">Connect a platform</h2>
        </div>
        <label className="text-sm">
          <span className="label">Platform</span>
          <select name="platform" className="field mt-2" value={platform} onChange={(event) => setPlatform(event.target.value)}>
            {PLATFORMS.map((item) => <option key={item.name}>{item.name}</option>)}
            <option value="Personal">Personal</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="label">{isPersonal ? "Broker (optional)" : "Broker or venue"}</span>
          <input name="broker" className="field mt-2" placeholder={isPersonal ? "Optional" : "Your broker"} />
        </label>
        <label className="text-sm">
          <span className="label">Account name</span>
          <input name="name" className="field mt-2" placeholder="Company book" />
        </label>
        <label className="text-sm">
          <span className="label">Account number {isPersonal ? "(created automatically)" : ""}</span>
          <input name="accountNumber" className="field mt-2" placeholder={isPersonal ? "Generated automatically" : "88421"} required={!isPersonal} />
        </label>
        <label className="text-sm">
          <span className="label">Currency</span>
          <select name="currency" className="field mt-2" defaultValue="USD">
            <option>USD</option>
            <option>ZAR</option>
            <option>USDT</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="label">Book</span>
          <select name="book" className="field mt-2" defaultValue="live">
            <option value="live">Live</option>
            <option value="demo">Demo</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="label">{isPersonal ? "Your starting balance (enter any amount)" : "Imported balance"}</span>
          <input name="balance" className="field mt-2" defaultValue={isPersonal ? "" : "10000"} placeholder={isPersonal ? "Enter your balance" : "10000"} required={isPersonal} min="0.01" type="number" step="0.01" inputMode="decimal" />
        </label>
        {!isPersonal ? <label className="flex items-end gap-2 text-sm">
          <input type="checkbox" name="importSample" defaultChecked />
          Import the sample history for this platform
        </label> : <p className="text-sm text-muted md:col-span-2">Personal accounts use the balance you enter above. No fixed account size or sample history is applied.</p>}
        {isPersonal ? <p className="text-xs text-muted md:col-span-2">You can enter any starting balance in USD, ZAR or USDT. The balance and equity will both start at this amount.</p> : null}
        {error ? <p className="text-sm text-rose md:col-span-2">{error}</p> : null}
        {message ? <p className="text-sm text-gold md:col-span-2">{message}</p> : null}
        <button className="btn btn-gold w-fit" disabled={pending} type="submit">Connect</button>
      </form>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {PLATFORMS.map((item) => (
          <button key={item.name} type="button" className="panel p-4 text-left" onClick={() => setPlatform(item.name)}>
            <p className="text-lg">{item.name}</p>
            <p className="text-xs uppercase tracking-[0.14em] text-gold">{item.kind}</p>
            <p className="mt-2 text-sm leading-6 text-muted">{item.note}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
