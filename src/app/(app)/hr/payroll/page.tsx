"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";
import { useBooks, useStore } from "@/lib/store";
import { money, monthLabel, r2, uid } from "@/lib/format";
import { draftLines, netOf } from "@/lib/payroll";
import { Badge, Button, Empty, Field, Input, Modal, Money, PageHeader } from "@/components/ui";
import { DataTable } from "@/components/DataTable";

export default function PayrollPage() {
  const { company, data } = useBooks();
  const upsert = useStore((s) => s.upsert);
  const router = useRouter();
  const now = new Date();
  const [month, setMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  const [open, setOpen] = useState(false);
  const exists = data.payroll.find((r) => r.month === month);

  const rows = [...data.payroll]
    .sort((a, b) => b.month.localeCompare(a.month))
    .map((r) => ({
      r,
      gross: r2(r.lines.reduce((s, l) => s + l.basic + l.allowances + l.overtime, 0)),
      ded: r2(r.lines.reduce((s, l) => s + l.deductions, 0)),
      net: r2(r.lines.reduce((s, l) => s + netOf(l), 0)),
    }));

  const start = () => {
    if (exists) return router.push(`/hr/payroll/${exists.id}`);
    const run = { id: uid(), month, status: "draft" as const, lines: draftLines(month, data.employees), postedAt: "" };
    upsert("payroll", run);
    router.push(`/hr/payroll/${run.id}`);
  };

  return (
    <>
      <PageHeader title="Payroll & WPS" sub="Run salaries each month, post them to the books, and download the WPS salary file for your bank." actions={<Button variant="primary" onClick={() => setOpen(true)}><Play size={15} /> Run payroll</Button>} />
      <DataTable
        rows={rows}
        rowKey={(x) => x.r.id}
        onRowClick={(x) => router.push(`/hr/payroll/${x.r.id}`)}
        exportName={`payroll-${company.name}`}
        empty={<Empty title="No payroll yet" body={data.employees.length ? "Run the first month to see it here." : "Add employees first, then run payroll."} action={<Button variant="primary" href={data.employees.length ? undefined : "/hr/employees/new"} onClick={data.employees.length ? () => setOpen(true) : undefined}>{data.employees.length ? "Run payroll" : "Add an employee"}</Button>} />}
        columns={[
          { key: "m", header: "Month", cell: (x) => <span className="font-medium">{monthLabel(x.r.month)}</span>, value: (x) => x.r.month },
          { key: "n", header: "Staff", align: "right", cell: (x) => <span className="num">{x.r.lines.length}</span>, value: (x) => x.r.lines.length },
          { key: "s", header: "Status", cell: (x) => x.r.status === "posted" ? <Badge tone="ok" dot>Posted</Badge> : <Badge tone="brass" dot>Draft</Badge>, value: (x) => x.r.status },
          { key: "g", header: "Gross", align: "right", cell: (x) => <Money value={x.gross} />, value: (x) => x.gross },
          { key: "d", header: "Deductions", align: "right", cell: (x) => <Money value={x.ded} className="text-ink-2" />, value: (x) => x.ded },
          { key: "t", header: "Net pay", align: "right", cell: (x) => <Money value={x.net} strong />, value: (x) => x.net },
        ]}
      />
      <Modal open={open} onClose={() => setOpen(false)} title="Run payroll" footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button variant="primary" onClick={start}>{exists ? "Open existing run" : "Prepare salaries"}</Button></>}>
        <Field label="Salary month" hint={exists ? `${monthLabel(month)} already has a run (${exists.status}).` : `Mizan fills in every active employee, pro-rated for anyone who joined or left in ${monthLabel(month)}.`}>
          <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </Field>
        <p className="mt-4 text-[13px] text-ink-3">Current monthly gross for {data.employees.filter((e) => e.status === "active").length} active staff: <span className="num text-ink">{money(data.employees.filter((e) => e.status === "active").reduce((s, e) => s + e.basic + e.housing + e.transport + e.otherAllowance, 0))}</span></p>
      </Modal>
    </>
  );
}
