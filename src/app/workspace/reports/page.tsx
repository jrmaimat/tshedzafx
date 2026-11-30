import Link from "next/link";
import { PlanGate } from "@/components/plan-gate";
import { PageIntro } from "@/components/ui";
import { generateReportForm } from "@/lib/actions";
import { getReports, getTrader } from "@/lib/data";
import { sastDateLabel } from "@/lib/format";
import { can } from "@/lib/plans";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reports" };

export default async function ReportsPage() {
  const trader = await getTrader();
  const reports = await getReports();
  return (
    <div>
      <PageIntro
        kicker="Professional reports"
        title="A memo the company can read."
        lede="Profit, cost, risk, activity, strategy and the trades that made the month. Evidence, then the accountant. Not a set of financial statements."
      />
      {can(trader.plan, "exports") ? (
        <form action={generateReportForm} className="panel mb-4 flex flex-wrap items-end gap-3 p-4">
          <label className="text-sm">
            <span className="label">Period</span>
            <select name="period" className="field mt-2" defaultValue="30d">
              <option value="month">This month</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="ytd">Year to date</option>
              <option value="all">Full book</option>
            </select>
          </label>
          <button className="btn btn-gold" type="submit">Write the memo</button>
        </form>
      ) : (
        <div className="mb-4">
          <PlanGate
            kicker="Pro"
            title="Formal reports and exports are on Pro."
            body="The analytics page still shows the live book. Pro writes a frozen memorandum you can print or hand to the person who keeps the accounts."
          />
        </div>
      )}
      <div className="grid gap-3">
        {reports.map((report) => (
          <Link key={report.id} href={`/workspace/reports/${report.id}`} className="panel block p-5">
            <p className="label">{sastDateLabel(report.createdAt)} · {report.period}</p>
            <h2 className="serif mt-2 text-3xl">{report.title}</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">{report.summary}</p>
          </Link>
        ))}
        {reports.length === 0 ? <p className="text-sm text-muted">No memorandum yet.</p> : null}
      </div>
    </div>
  );
}
