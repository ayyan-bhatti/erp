"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useBooks } from "@/lib/store";
import { daysBetween, dmy, today } from "@/lib/format";
import { DOC_FIELDS, expiryState } from "@/lib/payroll";
import { Badge, Empty, PageHeader, Segmented } from "@/components/ui";
import { DataTable } from "@/components/DataTable";

type W = "30" | "60" | "90" | "all";

export default function ExpiryPage() {
  const { company, data } = useBooks();
  const router = useRouter();
  const [w, setW] = useState<W>("60");

  const rows = useMemo(() => {
    const out: { id: string; eid: string; name: string; doc: string; date: string; left: number; state: ReturnType<typeof expiryState> }[] = [];
    for (const e of data.employees.filter((x) => x.status === "active")) {
      for (const [k, label] of DOC_FIELDS) {
        const date = e[k];
        if (!date) continue;
        const left = daysBetween(today(), date);
        if (w !== "all" && left > Number(w)) continue;
        out.push({ id: e.id + k, eid: e.id, name: e.name, doc: label, date, left, state: expiryState(date, undefined, Number(w === "all" ? 60 : w)) });
      }
    }
    return out.sort((a, b) => a.left - b.left);
  }, [data.employees, w]);

  return (
    <>
      <PageHeader title="Document expiry" sub="Passports, visas, Emirates IDs, labour cards and insurance, soonest first. Renew early: MOHRE fines run per day." />
      <DataTable
        rows={rows}
        rowKey={(r) => r.id}
        onRowClick={(r) => router.push(`/hr/employees/${r.eid}`)}
        searchText={(r) => `${r.name} ${r.doc}`}
        exportName={`document-expiry-${company.name}`}
        toolbar={<Segmented<W> value={w} onChange={setW} options={[{ value: "30", label: "30 days" }, { value: "60", label: "60 days" }, { value: "90", label: "90 days" }, { value: "all", label: "Everything" }]} />}
        empty={<Empty title="Nothing expiring in this window" body="Good. Check a longer window to plan ahead." />}
        columns={[
          { key: "name", header: "Employee", cell: (r) => <span className="font-medium">{r.name}</span>, value: (r) => r.name },
          { key: "doc", header: "Document", cell: (r) => r.doc, value: (r) => r.doc },
          { key: "date", header: "Expires", cell: (r) => <span className="num text-[13px]">{dmy(r.date)}</span>, value: (r) => r.date },
          {
            key: "left", header: "Status", align: "right",
            cell: (r) => r.left < 0 ? <Badge tone="bad" dot>Expired {-r.left} day{r.left === -1 ? "" : "s"} ago</Badge> : r.left <= 30 ? <Badge tone="bad" dot>{r.left} day{r.left === 1 ? "" : "s"} left</Badge> : r.left <= 60 ? <Badge tone="warn" dot>{r.left} days left</Badge> : <Badge tone="ok" dot>{r.left} days left</Badge>,
            value: (r) => r.left,
          },
        ]}
      />
    </>
  );
}
