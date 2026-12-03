"use client";

import { useMemo } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CalendarClock, PackageMinus, Plus } from "lucide-react";
import { useBooks, useEntries } from "@/lib/store";
import { aging, allocatedByDoc, docOutstanding, docTotals, isPosted, naturalBalance, runStock, sysAccount } from "@/lib/ledger";
import { daysBetween, dmy, iso, money, monthShort, r2, today } from "@/lib/format";
import { expiries } from "@/lib/payroll";
import { Badge, Button, Card, CardHeader, PageHeader } from "@/components/ui";
import { ColumnChart, Legend, SegBar } from "@/components/charts";
import { DOC_ROUTE } from "@/lib/docmeta";

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

const SERIES = [
  { key: "sales", label: "Sales (excl. VAT)", color: "var(--color-series-1)" },
  { key: "costs", label: "Costs", color: "var(--color-series-2)" },
];

// Not due, then warming toward red as debts age.
const AGE_COLORS = ["#00789e", "#d9b46a", "#c98a1e", "#b35a1f", "#b3261e"];

export default function Dashboard() {
  const { company, data } = useBooks();
  const entries = useEntries();
  const t = today();

  const view = useMemo(() => {
    const byId = new Map(data.accounts.map((a) => [a.id, a]));
    // Last six months, oldest first
    const now = new Date();
    const months = Array.from({ length: 6 }, (_, i) => iso(new Date(now.getFullYear(), now.getMonth() - 5 + i, 1)).slice(0, 7));
    const sales: Record<string, number> = {}, costs: Record<string, number> = {};
    for (const e of entries) {
      const ym = e.date.slice(0, 7);
      const a = byId.get(e.accountId);
      if (!a) continue;
      if (a.type === "income") sales[ym] = (sales[ym] ?? 0) + e.credit - e.debit;
      if (a.type === "expense") costs[ym] = (costs[ym] ?? 0) + e.debit - e.credit;
    }
    const chart = months.map((m) => ({ label: monthShort(m), values: { sales: r2(sales[m] ?? 0), costs: r2(costs[m] ?? 0) } }));
    const thisM = months[5], lastM = months[4];

    const cashAccounts = data.accounts.filter((a) => a.isCashOrBank);
    const cash = r2(cashAccounts.reduce((s, a) => s + naturalBalance(a, entries), 0));
    const ar = naturalBalance(sysAccount(data.accounts, "receivable"), entries);
    const ap = naturalBalance(sysAccount(data.accounts, "payable"), entries);

    const ageRows = aging(company, data, "customer", t);
    const buckets = ageRows.reduce((s, r) => ({ current: s.current + r.current, d30: s.d30 + r.d30, d60: s.d60 + r.d60, d90: s.d90 + r.d90, over90: s.over90 + r.over90 }), { current: 0, d30: 0, d60: 0, d90: 0, over90: 0 });
    const overdue = r2(buckets.d30 + buckets.d60 + buckets.d90 + buckets.over90);

    // VAT for the current calendar quarter
    const q = Math.floor(now.getMonth() / 3);
    const qFrom = iso(new Date(now.getFullYear(), q * 3, 1));
    const vatOut = naturalBalance(sysAccount(data.accounts, "vat_output"), entries, qFrom, t);
    const vatIn = naturalBalance(sysAccount(data.accounts, "vat_input"), entries, qFrom, t);

    // Attention
    const alloc = allocatedByDoc(data.payments);
    const parties = new Map(data.parties.map((p) => [p.id, p]));
    const overdueInv = data.docs
      .filter((d) => d.kind === "invoice" && isPosted(d) && d.dueDate < t)
      .map((d) => ({ d, due: docOutstanding(d, company.vatRegistered, alloc) }))
      .filter((x) => x.due > 0.004)
      .sort((a, b) => a.d.dueDate.localeCompare(b.d.dueDate))
      .slice(0, 5);
    const billsDue = data.docs
      .filter((d) => d.kind === "bill" && isPosted(d) && d.dueDate <= iso(new Date(now.getTime() + 7 * 86400000)))
      .map((d) => ({ d, due: docOutstanding(d, company.vatRegistered, alloc) }))
      .filter((x) => x.due > 0.004)
      .sort((a, b) => a.d.dueDate.localeCompare(b.d.dueDate))
      .slice(0, 5);
    const billsOverdue = r2(data.docs
      .filter((d) => d.kind === "bill" && isPosted(d) && d.dueDate < t)
      .reduce((s, d) => s + docOutstanding(d, company.vatRegistered, alloc), 0));
    const stock = runStock(company, data);
    const low = data.items.filter((i) => i.trackStock && i.kind === "goods" && (stock.qty[i.id] ?? 0) <= i.reorderLevel).slice(0, 5);
    const docsExpiring = expiries(data.employees, t, 30).slice(0, 5);

    const recent = [...data.docs].filter((d) => d.kind !== "pos").sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number)).slice(0, 6);

    return {
      chart, thisSales: sales[thisM] ?? 0, lastSales: sales[lastM] ?? 0, cash, ar, ap, overdue, buckets, vatOut, vatIn, qFrom,
      overdueInv, billsDue, billsOverdue, low, stock, docsExpiring, recent, parties, alloc,
    };
  }, [company, data, entries, t]);

  const delta = view.lastSales ? ((view.thisSales - view.lastSales) / view.lastSales) * 100 : 0;
  const dayOfMonth = new Date().getDate();

  return (
    <>
      <PageHeader
        title="Overview"
        sub={`${company.name} · ${new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}`}
        actions={
          <>
            <Button href="/documents/bills/new"><Plus size={15} /> Bill</Button>
            <Button href="/documents/invoices/new" variant="primary"><Plus size={15} /> Invoice</Button>
          </>
        }
      />

      {/* Key figures */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure
          label="Sales this month"
          value={money(view.thisSales)}
          foot={view.lastSales ? <><span className={delta >= 0 ? "text-ok" : "text-bad"}>{delta >= 0 ? "▲" : "▼"} {Math.abs(delta).toFixed(0)}%</span> vs all of last month{dayOfMonth < 20 ? ` (day ${dayOfMonth})` : ""}</> : "Excluding VAT"}
        />
        <Figure label="Customers owe you" value={money(view.ar)} foot={view.overdue > 0 ? <span className="text-bad">{money(view.overdue)} overdue</span> : "Nothing overdue"} href="/reports/aging" />
        <Figure label="You owe suppliers" value={money(view.ap)} foot={view.billsOverdue > 0 ? <span className="text-bad">{money(view.billsOverdue)} overdue</span> : `${view.billsDue.length} bill${view.billsDue.length === 1 ? "" : "s"} due within 7 days`} href="/documents/bills" />
        <Figure label="Cash & bank" value={money(view.cash)} foot={company.vatRegistered ? <>VAT this quarter: <span className="num">{money(view.vatOut - view.vatIn)}</span> {view.vatOut - view.vatIn >= 0 ? "payable" : "refundable"}</> : "All cash and bank accounts"} href="/banking" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardHeader title="Sales and costs" sub="Last six months. Costs include cost of goods sold, salaries and expenses." action={<Legend series={SERIES} />} />
          <ColumnChart data={view.chart} series={SERIES} />
        </Card>

        <Card>
          <CardHeader title="Who owes you, by age" sub="Unpaid invoices by days past due" action={<Link href="/reports/aging" className="text-[13px] text-brand hover:underline">Details</Link>} />
          <SegBar
            parts={[
              { label: "Not yet due", value: view.buckets.current, color: AGE_COLORS[0] },
              { label: "1–30 days", value: view.buckets.d30, color: AGE_COLORS[1] },
              { label: "31–60 days", value: view.buckets.d60, color: AGE_COLORS[2] },
              { label: "61–90 days", value: view.buckets.d90, color: AGE_COLORS[3] },
              { label: "Over 90 days", value: view.buckets.over90, color: AGE_COLORS[4] },
            ]}
          />
          <dl className="mt-4 space-y-2 text-[13px]">
            {([
              ["Not yet due", view.buckets.current],
              ["1–30 days late", view.buckets.d30],
              ["31–60 days late", view.buckets.d60],
              ["61–90 days late", view.buckets.d90],
              ["Over 90 days late", view.buckets.over90],
            ] as const).map(([l, v], i) => (
              <div key={l} className="flex items-center justify-between">
                <dt className="flex items-center gap-2 text-ink-2"><span className="size-2 rounded-sm" style={{ background: AGE_COLORS[i] }} />{l}</dt>
                <dd className="num">{money(v)}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>

      {/* Needs attention */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
        <Panel title="Overdue invoices" icon={<AlertTriangle size={15} className="text-bad" />} href="/reports/aging" empty="Every invoice is within terms.">
          {view.overdueInv.map(({ d, due }) => (
            <Row key={d.id} href={`/documents/invoices/${d.id}`} title={view.parties.get(d.partyId!)?.name ?? "—"} sub={`${d.number} · ${plural(daysBetween(d.dueDate, t), "day")} late`} value={money(due)} />
          ))}
        </Panel>
        <Panel title="Bills to pay" icon={<CalendarClock size={15} className="text-warn" />} href="/documents/bills" empty="No supplier bills due in the next 7 days.">
          {view.billsDue.map(({ d, due }) => (
            <Row key={d.id} href={`/documents/bills/${d.id}`} title={view.parties.get(d.partyId!)?.name ?? "—"} sub={d.dueDate < t ? <>{d.number} · <span className="text-bad">{plural(daysBetween(d.dueDate, t), "day")} overdue</span></> : `${d.number} · due ${dmy(d.dueDate)}`} value={money(due)} />
          ))}
        </Panel>
        <Panel title="Low stock" icon={<PackageMinus size={15} className="text-warn" />} href="/items" empty="Everything is above its reorder level.">
          {view.low.map((i) => (
            <Row key={i.id} href={`/items/${i.id}`} title={i.name} sub={`Reorder at ${i.reorderLevel} ${i.unit}`} value={`${r2(view.stock.qty[i.id] ?? 0)} ${i.unit}`} />
          ))}
        </Panel>
        <Panel title="Staff documents expiring" icon={<CalendarClock size={15} className="text-bad" />} href="/hr/expiry" empty="No visas, IDs or labour cards expire in the next 30 days.">
          {view.docsExpiring.map((x) => (
            <Row
              key={x.employee.id + x.doc}
              href={`/hr/employees/${x.employee.id}`}
              title={x.employee.name}
              sub={`${x.doc} · ${dmy(x.date)}`}
              value={<Badge tone={x.state === "expired" ? "bad" : "warn"}>{x.daysLeft < 0 ? `Expired ${-x.daysLeft}d ago` : `${x.daysLeft} days`}</Badge>}
            />
          ))}
        </Panel>
      </div>

      <Card className="mt-4" pad={false}>
        <div className="flex items-center justify-between px-5 pt-4">
          <h3 className="text-[15px] font-semibold">Latest documents</h3>
        </div>
        <ul className="mt-2 divide-y divide-line">
          {view.recent.map((d) => {
            const meta = DOC_ROUTE[d.kind];
            const total = docTotals(d, company.vatRegistered).total;
            return (
              <li key={d.id}>
                <Link href={`/documents/${meta.slug}/${d.id}`} className="grid grid-cols-[90px_1fr_auto] items-center gap-3 px-5 py-2.5 hover:bg-paper/60 sm:grid-cols-[110px_110px_1fr_auto]">
                  <span className="num text-[13px] text-ink-2">{d.number}</span>
                  <span className="hidden text-[13px] text-ink-3 sm:block">{meta.single} · {dmy(d.date)}</span>
                  <span className="truncate text-sm">{view.parties.get(d.partyId!)?.name ?? "Walk-in"}</span>
                  <span className="num text-sm">{money(total)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}

function Figure({ label, value, foot, href }: { label: string; value: string; foot?: React.ReactNode; href?: string }) {
  const inner = (
    <>
      <p className="text-[13px] text-ink-3">{label}</p>
      <p className="num mt-2 text-[19px] font-semibold leading-none tracking-[-0.03em] sm:text-[26px] lg:text-[22px] xl:text-[27px]">
        <span className="mr-1 block text-[11px] sm:inline sm:align-top sm:text-[12px] font-medium tracking-normal text-ink-3">AED</span>
        {value}
      </p>
      {foot && <p className="mt-2 text-[12.5px] text-ink-3">{foot}</p>}
    </>
  );
  const cls = "block rounded-lg border border-line bg-surface px-4 py-4";
  return href ? <Link href={href} className={`${cls} transition-colors hover:border-line-strong`}>{inner}</Link> : <div className={cls}>{inner}</div>;
}

function Panel({ title, icon, href, empty, children }: { title: string; icon: React.ReactNode; href: string; empty: string; children: React.ReactNode }) {
  const list = Array.isArray(children) ? children : [children];
  const has = list.filter(Boolean).length > 0;
  return (
    <Card pad={false} className="flex flex-col">
      <div className="flex items-center gap-2 px-4 pt-3.5">
        {icon}
        <h3 className="text-sm font-semibold">{title}</h3>
        <Link href={href} className="ml-auto text-ink-3 hover:text-ink" aria-label={`Open ${title}`}><ArrowRight size={15} /></Link>
      </div>
      {has ? <ul className="mt-2 divide-y divide-line">{children}</ul> : <p className="px-4 pb-4 pt-2 text-[13px] text-ink-3">{empty}</p>}
    </Card>
  );
}

function Row({ href, title, sub, value }: { href: string; title: string; sub: React.ReactNode; value: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex items-center gap-3 px-4 py-2 hover:bg-paper/60">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px]">{title}</span>
          <span className="block truncate text-[12px] text-ink-3">{sub}</span>
        </span>
        <span className="num shrink-0 text-[13px]">{value}</span>
      </Link>
    </li>
  );
}
