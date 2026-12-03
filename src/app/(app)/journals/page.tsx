"use client";

import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useBooks } from "@/lib/store";
import { dmy, r2 } from "@/lib/format";
import { Button, Empty, Money, PageHeader } from "@/components/ui";
import { DataTable } from "@/components/DataTable";

export default function JournalsPage() {
  const { company, data } = useBooks();
  const router = useRouter();
  const accounts = new Map(data.accounts.map((a) => [a.id, a.name]));
  const rows = [...data.journals]
    .sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number))
    .map((j) => ({ j, amount: r2(j.lines.reduce((s, l) => s + l.debit, 0)), accts: [...new Set(j.lines.map((l) => accounts.get(l.accountId) ?? ""))].join(", ") }));
  return (
    <>
      <PageHeader title="Journals" sub="Manual entries straight to the ledger, and transfers between cash and bank." actions={<Button variant="primary" href="/journals/new"><Plus size={15} /> New journal</Button>} />
      <DataTable
        rows={rows}
        rowKey={(r) => r.j.id}
        onRowClick={(r) => router.push(`/journals/${r.j.id}`)}
        searchText={(r) => `${r.j.number} ${r.j.memo} ${r.accts}`}
        exportName={`journals-${company.name}`}
        empty={<Empty title="No journals yet" action={<Button variant="primary" href="/journals/new"><Plus size={15} /> New journal</Button>} />}
        columns={[
          { key: "no", header: "Number", cell: (r) => <span className="num text-[13px]">{r.j.number}</span>, value: (r) => r.j.number, width: 110 },
          { key: "date", header: "Date", cell: (r) => <span className="num text-[13px] text-ink-2">{dmy(r.j.date)}</span>, value: (r) => r.j.date, width: 100 },
          { key: "memo", header: "Narration", cell: (r) => <span className="font-medium">{r.j.memo || "—"}</span>, value: (r) => r.j.memo },
          { key: "acc", header: "Accounts", cell: (r) => <span className="block max-w-[360px] truncate text-[13px] text-ink-3">{r.accts}</span>, value: (r) => r.accts },
          { key: "amt", header: "Amount", align: "right", cell: (r) => <Money value={r.amount} strong />, value: (r) => r.amount },
        ]}
      />
    </>
  );
}
