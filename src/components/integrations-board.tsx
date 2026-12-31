"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { connectAccount, setAccountStatus, syncAccount } from "@/lib/actions";
import { PLATFORMS } from "@/lib/constants";
import { sastStamp } from "@/lib/format";
import type { AccountView } from "@/lib/types";

const PROP_FIRMS = ["GFT", "Equity Edge"] as const;
const ACCOUNT_SIZES = ["5000", "15000", "25000", "50000", "100000", "150000"];

export function IntegrationsBoard({ accounts, limit, plan }: { accounts: AccountView[]; limit: number; plan: string }) {
  const router = useRouter();
  const [platform, setPlatform] = useState("TradeLocker");
  const [accountMode, setAccountMode] = useState<"existing" | "new">("existing");
  const [existingAccountId, setExistingAccountId] = useState("");
  const [accountSize, setAccountSize] = useState("100000");
  const [stage, setStage] = useState("Step 1");
  const isPersonal = platform === "Personal";
  const isPropFirm = PROP_FIRMS.includes(platform as (typeof PROP_FIRMS)[number]);
  const isManaged = isPersonal || isPropFirm;
  const matchingAccounts = accounts.filter((account) => account.platform === platform);
  const selectedExisting = matchingAccounts.find((account) => account.id === Number(existingAccountId));
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const connected = accounts.filter((account) => account.status === "connected").length;

  function changePlatform(value: string) {
    setPlatform(value);
    setAccountMode("existing");
    setExistingAccountId("");
    setError("");
    setMessage("");
  }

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

      <section className="panel space-y-4 p-5">
        <div>
          <p className="label">Account setup</p>
          <h2 className="serif mt-2 text-3xl">Add or continue an account</h2>
          <p className="mt-2 text-sm text-muted">Continuing uses the existing account record and its latest balance. Creating a new account makes a separate balance and trade history.</p>
        </div>

        <label className="block text-sm">
          <span className="label">Account provider</span>
          <select className="field mt-2" value={platform} onChange={(event) => changePlatform(event.target.value)}>
            <option value="GFT">GFT</option>
            <option value="Equity Edge">Equity Edge</option>
            <option value="Personal">Personal</option>
            <optgroup label="Trading platforms">
              {PLATFORMS.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
            </optgroup>
          </select>
        </label>

        {isManaged ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <button type="button" onClick={() => { setAccountMode("existing"); setMessage(""); setError(""); }} className={`rounded-xl border p-4 text-left ${accountMode === "existing" ? "border-gold bg-gold/10" : "border-white/10"}`}>
              <span className="block font-medium">Continue with existing account</span>
              <span className="mt-1 block text-xs text-muted">Keep its saved balance and trading history.</span>
            </button>
            <button type="button" onClick={() => { setAccountMode("new"); setMessage(""); setError(""); }} className={`rounded-xl border p-4 text-left ${accountMode === "new" ? "border-gold bg-gold/10" : "border-white/10"}`}>
              <span className="block font-medium">Create a new account</span>
              <span className="mt-1 block text-xs text-muted">Create a separate account with its own balance.</span>
            </button>
          </div>
        ) : null}

        {isManaged && accountMode === "existing" ? (
          <div className="space-y-3">
            {matchingAccounts.length ? (
              <>
                <label className="block text-sm">
                  <span className="label">Choose the account to continue</span>
                  <select className="field mt-2" value={existingAccountId} onChange={(event) => setExistingAccountId(event.target.value)}>
                    <option value="">Select an existing {platform} account</option>
                    {matchingAccounts.map((account) => <option key={account.id} value={account.id}>{account.name} · {account.currency} {account.balance.toLocaleString("en-ZA", { maximumFractionDigits: 2 })}</option>)}
                  </select>
                </label>
                {selectedExisting ? (
                  <div className="rounded-xl border border-white/10 p-4">
                    <p className="text-sm font-medium">{selectedExisting.name}</p>
                    <p className="mono mt-1 text-xl">{selectedExisting.currency} {selectedExisting.balance.toLocaleString("en-ZA", { maximumFractionDigits: 2 })}</p>
                    <p className="mt-1 text-xs text-muted">This is the existing account. No new account will be created and its balance will not be reset.</p>
                    <button type="button" className="btn btn-gold mt-3" onClick={() => router.push("/workspace/journal")}>Continue to journal</button>
                  </div>
                ) : <p className="text-sm text-muted">Select the account you want to continue using.</p>}
              </>
            ) : (
              <p className="rounded-xl border border-white/10 p-4 text-sm text-muted">You do not have an existing {platform} account yet. Choose “Create a new account” to add one.</p>
            )}
          </div>
        ) : null}

        {(!isManaged || accountMode === "new") ? (
          <form
            className="grid gap-3 md:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const data = new FormData(form);
              setError("");
              setMessage("");
              const size = Number(accountSize);
              const generatedNumber = isPropFirm ? `${platform.replace(/\\s+/g, "").toUpperCase()}-${size}-${stage.toUpperCase().replace(/\\s+/g, "-")}-${Date.now()}` : isPersonal ? `PERSONAL-${Date.now()}` : String(data.get("accountNumber") || "");
              const accountName = isPropFirm ? `${platform} $${(size / 1000).toLocaleString()}K · ${stage}` : String(data.get("name") || (isPersonal ? "Personal Account" : ""));
              start(async () => {
                const result = await connectAccount({
                  platform,
                  name: accountName,
                  broker: String(data.get("broker") || (isManaged ? platform : "")),
                  accountNumber: generatedNumber,
                  currency: isPropFirm ? "USD" : String(data.get("currency") || "USD"),
                  book: String(data.get("book") || "live"),
                  balance: isPropFirm ? size : Number(data.get("balance") || 0),
                  importSample: !isManaged && data.get("importSample") === "on",
                });
                if (!result.ok) setError(result.error);
                else {
                  setMessage(result.message || "Account created.");
                  form.reset();
                  router.refresh();
                }
              });
            }}
          >
            {isPropFirm ? (
              <>
                <label className="text-sm">
                  <span className="label">Challenge account size</span>
                  <select className="field mt-2" value={accountSize} onChange={(event) => setAccountSize(event.target.value)}>
                    {ACCOUNT_SIZES.map((size) => <option key={size} value={size}>${(Number(size) / 1000).toLocaleString()}K</option>)}
                  </select>
                </label>
                <label className="text-sm">
                  <span className="label">Stage</span>
                  <select className="field mt-2" value={stage} onChange={(event) => setStage(event.target.value)}>
                    <option>Step 1</option><option>Step 2</option><option>Funded</option>
                  </select>
                </label>
                <p className="text-sm text-muted md:col-span-2">Starting balance will be set to the selected challenge size. A new account will be kept separate from all your other GFT or Equity Edge accounts.</p>
              </>
            ) : (
              <>
                <label className="text-sm">
                  <span className="label">{isPersonal ? "Account name" : "Account name"}</span>
                  <input name="name" className="field mt-2" placeholder={isPersonal ? "Personal Account" : "Company book"} />
                </label>
                <label className="text-sm">
                  <span className="label">{isPersonal ? "Broker (optional)" : "Broker or venue"}</span>
                  <input name="broker" className="field mt-2" placeholder={isPersonal ? "Personal" : "Your broker"} />
                </label>
                {!isPersonal ? <label className="text-sm">
                  <span className="label">Account number</span>
                  <input name="accountNumber" className="field mt-2" placeholder="88421" required />
                </label> : null}
                <label className="text-sm">
                  <span className="label">Currency</span>
                  <select name="currency" className="field mt-2" defaultValue="USD"><option>USD</option><option>ZAR</option><option>USDT</option></select>
                </label>
                <label className="text-sm">
                  <span className="label">Starting balance</span>
                  <input name="balance" className="field mt-2" placeholder="Enter your starting balance" required min="0.01" type="number" step="0.01" inputMode="decimal" />
                </label>
                {!isPersonal ? <label className="flex items-end gap-2 text-sm"><input type="checkbox" name="importSample" defaultChecked />Import sample history for this platform</label> : <p className="text-sm text-muted md:col-span-2">Enter the actual starting balance for this personal account. It will remain separate from other personal accounts.</p>}
              </>
            )}
            {error ? <p className="text-sm text-rose md:col-span-2">{error}</p> : null}
            {message ? <p className="text-sm text-gold md:col-span-2">{message}</p> : null}
            <button className="btn btn-gold w-fit" disabled={pending} type="submit">{pending ? "Saving..." : "Create new account"}</button>
          </form>
        ) : null}
        {error && isManaged && accountMode === "existing" ? <p className="text-sm text-rose">{error}</p> : null}
        {message ? <p className="text-sm text-gold">{message}</p> : null}
      </section>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {PLATFORMS.map((item) => (
          <button key={item.name} type="button" className="panel p-4 text-left" onClick={() => changePlatform(item.name)}>
            <p className="text-lg">{item.name}</p>
            <p className="text-xs uppercase tracking-[0.14em] text-gold">{item.kind}</p>
            <p className="mt-2 text-sm leading-6 text-muted">{item.note}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
