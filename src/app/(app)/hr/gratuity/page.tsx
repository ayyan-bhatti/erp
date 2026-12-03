"use client";

import { useMemo, useState } from "react";
import { useBooks } from "@/lib/store";
import { dmy, money, r2, today } from "@/lib/format";
import { gratuity } from "@/lib/payroll";
import { Card, CardHeader, Field, Input, Money, PageHeader, Select, Stat } from "@/components/ui";

export default function GratuityPage() {
  const { data } = useBooks();
  const active = data.employees.filter((e) => e.status === "active");
  const [asOf, setAsOf] = useState(today());
  const [calc, setCalc] = useState({ employeeId: active[0]?.id ?? "", basic: "", join: "", end: today() });

  const rows = useMemo(() => active.map((e) => ({ e, g: gratuity(e.basic, e.joinDate, asOf) })).sort((a, b) => b.g.amount - a.g.amount), [active, asOf]);
  const total = r2(rows.reduce((s, r) => s + r.g.amount, 0));

  const pickEmp = data.employees.find((e) => e.id === calc.employeeId);
  const basic = calc.basic !== "" ? Number(calc.basic) : pickEmp?.basic ?? 0;
  const join = calc.join || pickEmp?.joinDate || today();
  const g = gratuity(basic, join, calc.end);

  return (
    <>
      <PageHeader title="End-of-service gratuity" sub="UAE private sector rules (Federal Decree-Law 33 of 2021): 21 days' basic per year for the first five years, 30 days after, capped at two years' pay." />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <Stat label="Total liability today" value={<span className="num">{money(total)}</span>} sub={`${active.length} active staff`} />
            <Field label="As of"><Input type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} className="h-8" /></Field>
          </div>
          <div className="overflow-x-auto rounded-lg border border-line bg-surface">
            <table className="tbl">
              <thead><tr><th>Employee</th><th>Joined</th><th className="r">Years</th><th className="r">Basic</th><th className="r">Daily wage</th><th className="r">Gratuity</th></tr></thead>
              <tbody>
                {rows.map(({ e, g }) => (
                  <tr key={e.id}>
                    <td className="font-medium">{e.name}</td>
                    <td className="num text-[13px] text-ink-2">{dmy(e.joinDate)}</td>
                    <td className="r num">{g.years.toFixed(2)}</td>
                    <td className="r"><Money value={e.basic} /></td>
                    <td className="r"><Money value={g.daily} className="text-ink-2" /></td>
                    <td className="r">{g.years < 1 ? <span className="text-[13px] text-ink-3">Under 1 year</span> : <Money value={g.amount} strong />}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><td colSpan={5}>Total</td><td className="r num">{money(total)}</td></tr></tfoot>
            </table>
          </div>
          <p className="mt-3 text-[13px] text-ink-3">To book the provision, post a journal: debit Salaries &amp; wages, credit 2400 Provision for end-of-service gratuity, for the change since last month.</p>
        </div>
        <Card>
          <CardHeader title="Calculator" sub="For a settlement or a what-if." />
          <div className="space-y-4">
            <Field label="Employee"><Select value={calc.employeeId} onChange={(e) => setCalc({ ...calc, employeeId: e.target.value, basic: "", join: "" })}>{data.employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}<option value="">Someone else</option></Select></Field>
            <Field label="Basic salary (AED / month)"><Input type="number" value={calc.basic !== "" ? calc.basic : pickEmp?.basic ?? ""} onChange={(e) => setCalc({ ...calc, basic: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Joined"><Input type="date" value={join} onChange={(e) => setCalc({ ...calc, join: e.target.value })} /></Field>
              <Field label="Last day"><Input type="date" value={calc.end} onChange={(e) => setCalc({ ...calc, end: e.target.value })} /></Field>
            </div>
          </div>
          <dl className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-ink-2">Service</dt><dd className="num">{g.years.toFixed(2)} years</dd></div>
            <div className="flex justify-between"><dt className="text-ink-2">Daily basic wage</dt><dd className="num">{money(g.daily)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-2">First 5 years × 21 days</dt><dd className="num">{money(g.firstFive)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-2">After 5 years × 30 days</dt><dd className="num">{money(g.after)}</dd></div>
            {g.capped && <div className="flex justify-between text-warn"><dt>Capped at 2 years&apos; pay</dt><dd className="num">{money(g.cappedAt)}</dd></div>}
            <div className="flex justify-between border-t border-line pt-2 text-base font-semibold"><dt>Gratuity</dt><dd className="num">AED {money(g.amount)}</dd></div>
            {g.years < 1 && <p className="text-[13px] text-ink-3">No gratuity is due for less than one year of continuous service.</p>}
          </dl>
        </Card>
      </div>
    </>
  );
}
