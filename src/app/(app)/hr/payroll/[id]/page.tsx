"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AlertTriangle, Banknote, FileDown, Printer, RotateCcw, Send, Trash2 } from "lucide-react";
import type { PayrollLine, PayrollRun } from "@/lib/types";
import { useBooks, useStore } from "@/lib/store";
import { sysAccount } from "@/lib/ledger";
import { daysInMonth, buildSif, netOf } from "@/lib/payroll";
import { amountInWords, dmy, money, monthLabel, r2, today, uid } from "@/lib/format";
import { downloadText } from "@/lib/csv";
import { Badge, Button, Empty, Field, Input, Modal, PageHeader, Select, Stat } from "@/components/ui";

export default function PayrollRunPage() {
  const { id } = useParams<{ id: string }>();
  const { company, data } = useBooks();
  const upsert = useStore((s) => s.upsert);
  const remove = useStore((s) => s.remove);
  const nextNumber = useStore((s) => s.nextNumber);
  const router = useRouter();
  const run = data.payroll.find((r) => r.id === id);
  const [payOpen, setPayOpen] = useState(false);
  const [del, setDel] = useState(false);
  const [slips, setSlips] = useState(false);
  const banks = data.accounts.filter((a) => a.isCashOrBank);
  const [pay, setPay] = useState({ accountId: banks.find((a) => a.system === "bank")?.id ?? banks[0]?.id ?? "", date: today() });

  const emp = useMemo(() => new Map(data.employees.map((e) => [e.id, e])), [data.employees]);
  const leaveDays = useMemo(() => {
    if (!run) return {};
    const m: Record<string, number> = {};
    for (const l of data.leaves) if (l.from.startsWith(run.month)) m[l.employeeId] = (m[l.employeeId] ?? 0) + l.days;
    return m;
  }, [data.leaves, run]);

  if (!run) return <Empty title="Payroll run not found" />;
  const draft = run.status === "draft";
  const totals = run.lines.reduce((s, l) => ({ basic: s.basic + l.basic, allow: s.allow + l.allowances, ot: s.ot + l.overtime, ded: s.ded + l.deductions, net: s.net + netOf(l) }), { basic: 0, allow: 0, ot: 0, ded: 0, net: 0 });
  const sif = buildSif(company, run, data.employees, leaveDays);
  const salaryPayable = sysAccount(data.accounts, "salaries_payable");
  const paidAlready = data.payments.some((p) => p.counterAccountId === salaryPayable.id && p.memo.includes(run.month));

  const setLine = (eid: string, patch: Partial<PayrollLine>) => upsert("payroll", { ...run, lines: run.lines.map((l) => (l.employeeId === eid ? { ...l, ...patch } : l)) } as PayrollRun);

  const recordTransfer = () => {
    upsert("payments", {
      id: uid(), kind: "payment", number: nextNumber("payment"), date: pay.date, accountId: pay.accountId, counterAccountId: salaryPayable.id,
      amount: r2(totals.net), method: "bank_transfer", chequeNo: "", chequeDate: "", reference: "WPS", memo: `WPS salary transfer – ${run.month}`, allocations: [], createdAt: new Date().toISOString(),
    });
    setPayOpen(false);
  };

  return (
    <>
      <div className={slips ? "no-print" : ""}>
        <PageHeader
          back="/hr/payroll"
          title={<span className="flex items-center gap-3">Payroll · {monthLabel(run.month)} {draft ? <Badge tone="brass" dot>Draft</Badge> : <Badge tone="ok" dot>Posted</Badge>}</span>}
          sub={draft ? "Adjust overtime and deductions, then post. Posting books salaries expense and what's owed to staff." : `Posted to the books on ${dmy(run.month + "-" + String(daysInMonth(run.month)).padStart(2, "0"))}.`}
          actions={
            draft ? (
              <>
                <Button variant="ghost" onClick={() => setDel(true)} title="Delete draft"><Trash2 size={15} /></Button>
                <Button variant="primary" onClick={() => upsert("payroll", { ...run, status: "posted", postedAt: new Date().toISOString() })}><Send size={15} /> Post payroll</Button>
              </>
            ) : (
              <>
                <Button variant="ghost" onClick={() => upsert("payroll", { ...run, status: "draft" })} title="Back to draft"><RotateCcw size={15} /></Button>
                <Button onClick={() => { setSlips(true); setTimeout(() => window.print(), 50); }}><Printer size={15} /> Payslips</Button>
                <Button onClick={() => downloadText(sif.filename, sif.content)}><FileDown size={15} /> WPS file (.SIF)</Button>
                {!paidAlready && <Button variant="primary" onClick={() => setPayOpen(true)}><Banknote size={15} /> Record salary transfer</Button>}
              </>
            )
          }
        />

        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Staff paid" value={run.lines.length} />
          <Stat label="Gross" value={<span className="num">{money(totals.basic + totals.allow + totals.ot)}</span>} sub={`Overtime ${money(totals.ot)}`} />
          <Stat label="Deductions" value={<span className="num">{money(totals.ded)}</span>} />
          <Stat label="Net to transfer" value={<span className="num">{money(totals.net)}</span>} sub={paidAlready ? "Transfer recorded" : !draft ? "Not yet transferred" : undefined} tone={paidAlready ? "ok" : undefined} />
        </div>

        {!draft && sif.problems.length > 0 && (
          <div className="mb-4 rounded-md border border-warn/30 bg-warn-soft px-4 py-3 text-sm text-warn">
            <p className="flex items-center gap-2 font-medium"><AlertTriangle size={15} /> Fix these before sending the WPS file to the bank</p>
            <ul className="mt-1.5 list-disc pl-6">{sif.problems.slice(0, 8).map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
        )}

        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="tbl min-w-[900px]">
            <thead>
              <tr><th>Employee</th><th className="r">Days</th><th className="r">Basic</th><th className="r">Allowances</th><th className="r" style={{ width: 120 }}>Overtime</th><th className="r" style={{ width: 120 }}>Deductions</th><th style={{ width: 200 }}>Note</th><th className="r">Net</th></tr>
            </thead>
            <tbody>
              {run.lines.map((l) => {
                const e = emp.get(l.employeeId);
                return (
                  <tr key={l.employeeId}>
                    <td><Link href={`/hr/employees/${l.employeeId}`} className="font-medium hover:underline">{e?.name ?? "—"}</Link><span className="block text-xs text-ink-3">{e?.designation}</span></td>
                    <td className="r num">{l.daysPaid}</td>
                    <td className="r num">{money(l.basic)}</td>
                    <td className="r num">{money(l.allowances)}</td>
                    <td>{draft ? <Input className="h-8" type="number" step="0.01" min={0} value={l.overtime || ""} onChange={(ev) => setLine(l.employeeId, { overtime: Number(ev.target.value) })} /> : <span className="num block text-right">{l.overtime ? money(l.overtime) : "–"}</span>}</td>
                    <td>{draft ? <Input className="h-8" type="number" step="0.01" min={0} value={l.deductions || ""} onChange={(ev) => setLine(l.employeeId, { deductions: Number(ev.target.value) })} /> : <span className="num block text-right">{l.deductions ? money(l.deductions) : "–"}</span>}</td>
                    <td>{draft ? <Input className="h-8" value={l.note} onChange={(ev) => setLine(l.employeeId, { note: ev.target.value })} placeholder="e.g. advance recovery" /> : <span className="text-[13px] text-ink-2">{l.note}</span>}</td>
                    <td className="r num font-semibold">{money(netOf(l))}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr><td>Total</td><td /><td className="r num">{money(totals.basic)}</td><td className="r num">{money(totals.allow)}</td><td className="r num">{money(totals.ot)}</td><td className="r num">{money(totals.ded)}</td><td /><td className="r num">{money(totals.net)}</td></tr>
            </tfoot>
          </table>
        </div>
        <p className="mt-3 text-[13px] text-ink-3">Deductions are booked against staff advances. Record an advance as a payment to account 1150 Staff advances, then recover it here.</p>
      </div>

      {/* Payslips (print) */}
      {slips && (
        <div className="hidden print:block">
          {run.lines.map((l) => {
            const e = emp.get(l.employeeId);
            if (!e) return null;
            return (
              <div key={l.employeeId} className="mb-8 break-after-page border border-ink p-6 text-[12px]">
                <div className="flex justify-between border-b border-ink pb-2">
                  <div><p className="text-[15px] font-semibold">{company.legalName || company.name}</p><p>{company.address}</p></div>
                  <div className="text-right"><p className="font-semibold uppercase tracking-widest">Payslip</p><p>{monthLabel(run.month)}</p></div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-x-8 gap-y-1">
                  <p>Name: <b>{e.name}</b></p><p>Code: {e.code}</p>
                  <p>Designation: {e.designation}</p><p>Days paid: {l.daysPaid}</p>
                  <p>IBAN: {e.iban}</p><p>Person ID: {e.personId}</p>
                </div>
                <table className="mt-3 w-full">
                  <tbody>
                    <tr><td>Basic salary</td><td className="text-right">{money(l.basic)}</td></tr>
                    <tr><td>Allowances</td><td className="text-right">{money(l.allowances)}</td></tr>
                    <tr><td>Overtime</td><td className="text-right">{money(l.overtime)}</td></tr>
                    <tr><td>Deductions</td><td className="text-right">−{money(l.deductions)}</td></tr>
                    <tr className="border-t border-ink font-semibold"><td>Net pay (AED)</td><td className="text-right">{money(netOf(l))}</td></tr>
                  </tbody>
                </table>
                <p className="mt-2">{amountInWords(netOf(l))}</p>
                <div className="mt-10 grid grid-cols-2 gap-16"><p className="border-t border-ink pt-1">Employer</p><p className="border-t border-ink pt-1">Employee signature</p></div>
              </div>
            );
          })}
        </div>
      )}
      {slips && <div className="no-print mt-4"><Button onClick={() => setSlips(false)}>Close payslips</Button></div>}

      <Modal open={payOpen} onClose={() => setPayOpen(false)} title="Record the salary transfer" footer={<><Button variant="ghost" onClick={() => setPayOpen(false)}>Cancel</Button><Button variant="primary" onClick={recordTransfer}>Record AED {money(totals.net)}</Button></>}>
        <p className="mb-4 text-sm text-ink-2">Clears salaries payable and takes the net pay out of the bank, once the bank has processed the WPS file.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Paid from"><Select value={pay.accountId} onChange={(e) => setPay({ ...pay, accountId: e.target.value })}>{banks.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
          <Field label="Date"><Input type="date" value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value })} /></Field>
        </div>
      </Modal>
      <Modal open={del} onClose={() => setDel(false)} title="Delete this draft?" footer={<><Button variant="ghost" onClick={() => setDel(false)}>Keep</Button><Button variant="danger" onClick={() => { remove("payroll", run.id); router.push("/hr/payroll"); }}>Delete</Button></>}>
        <p className="text-sm text-ink-2">Nothing has been posted, so the books don&apos;t change.</p>
      </Modal>
    </>
  );
}
