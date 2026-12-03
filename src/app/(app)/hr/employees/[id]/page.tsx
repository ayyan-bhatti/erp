"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { CalendarPlus, Pencil } from "lucide-react";
import type { LeaveRecord } from "@/lib/types";
import { useBooks, useStore } from "@/lib/store";
import { daysBetween, dmy, money, monthLabel, r2, today, uid } from "@/lib/format";
import { DOC_FIELDS, expiryState, gratuity, grossOf, netOf, serviceYears } from "@/lib/payroll";
import { Badge, Button, Card, CardHeader, Empty, Field, Input, Modal, PageHeader, Select, Stat } from "@/components/ui";

export default function EmployeePage() {
  const { id } = useParams<{ id: string }>();
  const { data } = useBooks();
  const upsert = useStore((s) => s.upsert);
  const remove = useStore((s) => s.remove);
  const e = data.employees.find((x) => x.id === id);
  const [leave, setLeave] = useState<LeaveRecord | null>(null);

  const view = useMemo(() => {
    if (!e) return null;
    const leaves = data.leaves.filter((l) => l.employeeId === e.id).sort((a, b) => b.from.localeCompare(a.from));
    const years = serviceYears(e.joinDate, e.status === "left" && e.leftDate ? e.leftDate : today());
    // UAE: 2 days/month after 6 months, full entitlement after a year. Simplified: accrue entitlement pro rata.
    const accrued = r2(years * e.annualLeaveDays);
    const taken = leaves.filter((l) => l.type === "annual").reduce((s, l) => s + l.days, 0);
    const pay = data.payroll.filter((r) => r.status === "posted").map((r) => ({ month: r.month, line: r.lines.find((l) => l.employeeId === e.id) })).filter((x) => x.line).sort((a, b) => b.month.localeCompare(a.month));
    return { leaves, years, accrued, taken, balance: r2(accrued - taken), g: gratuity(e.basic, e.joinDate, e.status === "left" && e.leftDate ? e.leftDate : today()), pay };
  }, [e, data.leaves, data.payroll]);

  if (!e || !view) return <Empty title="Employee not found" />;

  const saveLeave = () => {
    if (!leave) return;
    const days = Math.max(1, daysBetween(leave.from, leave.to) + 1);
    upsert("leaves", { ...leave, days });
    setLeave(null);
  };

  return (
    <>
      <PageHeader
        back="/hr/employees"
        title={<span className="flex items-center gap-3">{e.name} {e.status === "left" ? <Badge>Left</Badge> : <Badge tone="ok" dot>Active</Badge>}</span>}
        sub={<><span className="num">{e.code}</span> · {e.designation} · {e.department} · {e.nationality}</>}
        actions={
          <>
            <Button onClick={() => setLeave({ id: uid(), employeeId: e.id, type: "annual", from: today(), to: today(), days: 1, note: "" })}><CalendarPlus size={15} /> Record leave</Button>
            <Button variant="primary" href={`/hr/employees/${e.id}/edit`}><Pencil size={15} /> Edit</Button>
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Gross salary" value={<span className="num">{money(grossOf(e))}</span>} sub={`Basic ${money(e.basic)}`} />
        <Stat label="Service" value={`${view.years.toFixed(2)} years`} sub={`Since ${dmy(e.joinDate)}`} />
        <Stat label="Gratuity to date" value={<span className="num">{money(view.g.amount)}</span>} sub={view.years < 1 ? "Not due before 1 year" : "Estimate, on basic"} />
        <Stat label="Annual leave balance" value={`${view.balance.toFixed(1)} days`} sub={`${view.taken} taken of ${view.accrued.toFixed(1)} earned`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Documents" />
          <table className="tbl -mx-5 w-[calc(100%+40px)]">
            <tbody>
              {DOC_FIELDS.map(([k, label]) => {
                const st = expiryState(e[k], undefined, 60);
                const left = e[k] ? daysBetween(today(), e[k]) : null;
                const num = k === "passportExpiry" ? e.passportNo : k === "emiratesIdExpiry" ? e.emiratesId : "";
                return (
                  <tr key={k}>
                    <td className="pl-5">{label}{num && <span className="num block text-xs text-ink-3">{num}</span>}</td>
                    <td className="num text-[13px] text-ink-2">{dmy(e[k])}</td>
                    <td className="r pr-5">
                      {st === "missing" ? <Badge>Not on file</Badge> : st === "expired" ? <Badge tone="bad" dot>Expired {-left!}d ago</Badge> : st === "soon" ? <Badge tone="warn" dot>{left} days left</Badge> : <Badge tone="ok" dot>Valid</Badge>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
        <Card>
          <CardHeader title="Pay & WPS" />
          <dl className="space-y-2 text-sm">
            {([["Basic", e.basic], ["Housing", e.housing], ["Transport", e.transport], ["Other", e.otherAllowance]] as const).map(([l, v]) => (
              <div key={l} className="flex justify-between"><dt className="text-ink-2">{l}</dt><dd className="num">{money(v)}</dd></div>
            ))}
            <div className="flex justify-between border-t border-line pt-2 font-semibold"><dt>Gross</dt><dd className="num">{money(grossOf(e))}</dd></div>
            <div className="flex justify-between pt-3"><dt className="text-ink-2">MOHRE person ID</dt><dd className="num">{e.personId || "—"}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-2">Bank routing</dt><dd className="num">{e.bankRouting || "—"}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-2">IBAN</dt><dd className="num">{e.iban || "—"}</dd></div>
          </dl>
        </Card>
        <Card pad={false}>
          <div className="px-5 pt-4"><CardHeader title="Leave" /></div>
          {view.leaves.length === 0 ? <p className="px-5 pb-5 text-sm text-ink-3">No leave recorded.</p> : (
            <table className="tbl">
              <thead><tr><th>Type</th><th>From</th><th>To</th><th className="r">Days</th><th /></tr></thead>
              <tbody>
                {view.leaves.map((l) => (
                  <tr key={l.id}>
                    <td className="capitalize">{l.type}{l.note && <span className="block text-xs text-ink-3">{l.note}</span>}</td>
                    <td className="num text-[13px]">{dmy(l.from)}</td>
                    <td className="num text-[13px]">{dmy(l.to)}</td>
                    <td className="r num">{l.days}</td>
                    <td className="r"><button className="text-xs text-ink-3 hover:text-bad" onClick={() => remove("leaves", l.id)}>Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card pad={false}>
          <div className="px-5 pt-4"><CardHeader title="Salary history" /></div>
          {view.pay.length === 0 ? <p className="px-5 pb-5 text-sm text-ink-3">No posted payroll yet.</p> : (
            <table className="tbl">
              <thead><tr><th>Month</th><th className="r">Days</th><th className="r">Overtime</th><th className="r">Deductions</th><th className="r">Net paid</th></tr></thead>
              <tbody>
                {view.pay.map(({ month, line }) => (
                  <tr key={month}>
                    <td>{monthLabel(month)}</td>
                    <td className="r num">{line!.daysPaid}</td>
                    <td className="r num">{line!.overtime ? money(line!.overtime) : "–"}</td>
                    <td className="r num">{line!.deductions ? money(line!.deductions) : "–"}</td>
                    <td className="r num font-medium">{money(netOf(line!))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      <Modal open={!!leave} onClose={() => setLeave(null)} title="Record leave" footer={<><Button variant="ghost" onClick={() => setLeave(null)}>Cancel</Button><Button variant="primary" onClick={saveLeave}>Save</Button></>}>
        {leave && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Type" className="sm:col-span-2">
              <Select value={leave.type} onChange={(ev) => setLeave({ ...leave, type: ev.target.value as LeaveRecord["type"] })}>
                <option value="annual">Annual leave</option><option value="sick">Sick leave</option><option value="unpaid">Unpaid leave</option><option value="other">Other</option>
              </Select>
            </Field>
            <Field label="From"><Input type="date" value={leave.from} onChange={(ev) => setLeave({ ...leave, from: ev.target.value })} /></Field>
            <Field label="To" hint={`${Math.max(1, daysBetween(leave.from, leave.to) + 1)} calendar days`}><Input type="date" value={leave.to} onChange={(ev) => setLeave({ ...leave, to: ev.target.value })} /></Field>
            <Field label="Note" className="sm:col-span-2"><Input value={leave.note} onChange={(ev) => setLeave({ ...leave, note: ev.target.value })} placeholder="e.g. Home leave, ticket provided" /></Field>
          </div>
        )}
      </Modal>
    </>
  );
}
