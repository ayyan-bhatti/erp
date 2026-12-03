"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useBooks } from "@/lib/store";
import { dmy, money, r2 } from "@/lib/format";
import { DOC_FIELDS, expiryState, grossOf, serviceYears } from "@/lib/payroll";
import { Badge, Button, Empty, Money, PageHeader, Segmented, Stat } from "@/components/ui";
import { DataTable } from "@/components/DataTable";

export default function EmployeesPage() {
  const { company, data } = useBooks();
  const router = useRouter();
  const [f, setF] = useState<"active" | "left" | "all">("active");

  const rows = useMemo(
    () =>
      data.employees.map((e) => {
        const states = DOC_FIELDS.map(([k]) => expiryState(e[k], undefined, 60));
        const worst = states.includes("expired") ? "expired" : states.includes("soon") ? "soon" : "ok";
        return { e, gross: grossOf(e), years: serviceYears(e.joinDate), worst };
      }),
    [data.employees],
  );
  const shown = rows.filter((r) => f === "all" || r.e.status === f);
  const active = rows.filter((r) => r.e.status === "active");

  return (
    <>
      <PageHeader title="Employees" sub="Staff files with salary, WPS details and document expiry." actions={<Button variant="primary" href="/hr/employees/new"><Plus size={15} /> New employee</Button>} />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Active staff" value={active.length} />
        <Stat label="Monthly payroll" value={<span className="num">{money(active.reduce((a, r) => a + r.gross, 0))}</span>} sub="Gross, before overtime" />
        <Stat label="Documents expired" value={active.filter((r) => r.worst === "expired").length} tone={active.some((r) => r.worst === "expired") ? "bad" : undefined} />
        <Stat label="Expiring in 60 days" value={active.filter((r) => r.worst === "soon").length} tone={active.some((r) => r.worst === "soon") ? "warn" : undefined} />
      </div>
      <DataTable
        rows={shown}
        rowKey={(r) => r.e.id}
        onRowClick={(r) => router.push(`/hr/employees/${r.e.id}`)}
        searchText={(r) => `${r.e.name} ${r.e.code} ${r.e.designation} ${r.e.department} ${r.e.nationality}`}
        exportName={`employees-${company.name}`}
        initialSort={{ key: "code", dir: "asc" }}
        toolbar={<Segmented value={f} onChange={setF} options={[{ value: "active", label: "Active" }, { value: "left", label: "Left" }, { value: "all", label: "All" }]} />}
        empty={<Empty title={data.employees.length ? "Nobody in this view" : "No employees yet"} action={!data.employees.length && <Button variant="primary" href="/hr/employees/new"><Plus size={15} /> Add the first one</Button>} />}
        columns={[
          { key: "code", header: "Code", cell: (r) => <span className="num text-[13px] text-ink-2">{r.e.code}</span>, value: (r) => r.e.code, width: 100 },
          { key: "name", header: "Name", cell: (r) => <span><span className="font-medium">{r.e.name}</span><span className="block text-xs text-ink-3">{r.e.designation}</span></span>, value: (r) => r.e.name },
          { key: "dept", header: "Department", cell: (r) => <span className="text-[13px] text-ink-2">{r.e.department}</span>, value: (r) => r.e.department },
          { key: "nat", header: "Nationality", cell: (r) => <span className="text-[13px] text-ink-2">{r.e.nationality}</span>, value: (r) => r.e.nationality },
          { key: "join", header: "Joined", cell: (r) => <span className="num text-[13px] text-ink-2">{dmy(r.e.joinDate)}</span>, value: (r) => r.e.joinDate },
          { key: "years", header: "Service", align: "right", cell: (r) => <span className="num text-[13px]">{r.years.toFixed(1)} y</span>, value: (r) => r2(r.years) },
          { key: "docs", header: "Documents", cell: (r) => r.worst === "expired" ? <Badge tone="bad" dot>Expired</Badge> : r.worst === "soon" ? <Badge tone="warn" dot>Expiring</Badge> : <Badge tone="ok" dot>In date</Badge>, value: (r) => r.worst },
          { key: "gross", header: "Gross / month", align: "right", cell: (r) => <Money value={r.gross} strong />, value: (r) => r.gross },
        ]}
      />
    </>
  );
}
