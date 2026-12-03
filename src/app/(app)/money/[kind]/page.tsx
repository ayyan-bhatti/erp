"use client";

import { useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useBooks } from "@/lib/store";
import { dmy, money, r2 } from "@/lib/format";
import { Button, Empty, Money, PageHeader, Stat } from "@/components/ui";
import { DataTable } from "@/components/DataTable";

export default function MoneyListPage() {
  const { kind: slug } = useParams<{ kind: string }>();
  const kind = slug === "receipts" ? "receipt" : slug === "payments" ? "payment" : null;
  const { company, data } = useBooks();
  const router = useRouter();

  const rows = useMemo(() => {
    if (!kind) return [];
    const parties = new Map(data.parties.map((p) => [p.id, p.name]));
    const accounts = new Map(data.accounts.map((a) => [a.id, a]));
    return data.payments
      .filter((p) => p.kind === kind)
      .map((p) => ({
        p,
        who: p.partyId ? parties.get(p.partyId) ?? "—" : accounts.get(p.counterAccountId ?? "")?.name ?? "—",
        account: accounts.get(p.accountId)?.name ?? "—",
        unallocated: p.partyId ? r2(p.amount - p.allocations.reduce((a, x) => a + x.amount, 0)) : 0,
      }))
      .sort((a, b) => b.p.date.localeCompare(a.p.date) || b.p.number.localeCompare(a.p.number));
  }, [data, kind]);

  if (!kind) return <Empty title="Page not found" />;
  const ym = new Date().toISOString().slice(0, 7);
  const month = rows.filter((r) => r.p.date.startsWith(ym));
  const isR = kind === "receipt";

  return (
    <>
      <PageHeader
        title={isR ? "Receipts" : "Payments"}
        sub={isR ? "Money in: customer payments, cheques, cash, and other income." : "Money out: supplier payments, expenses, rent, salaries."}
        actions={<Button variant="primary" href={`/money/${slug}/new`}><Plus size={15} /> {isR ? "Record receipt" : "Record payment"}</Button>}
      />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3">
        <Stat label={isR ? "Received this month" : "Paid this month"} value={<span className="num">{money(month.reduce((a, r) => a + r.p.amount, 0))}</span>} sub={`${month.length} ${isR ? "receipts" : "payments"}`} />
        <Stat label="Cheques this month" value={month.filter((r) => r.p.method === "cheque").length} />
        <Stat label="Unallocated (advances)" value={<span className="num">{money(rows.reduce((a, r) => a + r.unallocated, 0))}</span>} />
      </div>
      <DataTable
        rows={rows}
        rowKey={(r) => r.p.id}
        onRowClick={(r) => router.push(`/money/${slug}/${r.p.id}`)}
        searchText={(r) => `${r.p.number} ${r.who} ${r.p.reference} ${r.p.memo} ${r.p.chequeNo}`}
        exportName={`${slug}-${company.name}`}
        empty={<Empty title={`No ${slug} yet`} action={<Button variant="primary" href={`/money/${slug}/new`}><Plus size={15} /> Record the first one</Button>} />}
        columns={[
          { key: "no", header: "Number", cell: (r) => <span className="num text-[13px]">{r.p.number}</span>, value: (r) => r.p.number, width: 110 },
          { key: "date", header: "Date", cell: (r) => <span className="num text-[13px] text-ink-2">{dmy(r.p.date)}</span>, value: (r) => r.p.date, width: 100 },
          { key: "who", header: isR ? "From" : "To / for", cell: (r) => <span className="font-medium">{r.who}</span>, value: (r) => r.who },
          { key: "memo", header: "Memo", cell: (r) => <span className="text-ink-3">{r.p.memo || r.p.reference || "—"}</span>, value: (r) => r.p.memo },
          { key: "method", header: "Method", cell: (r) => <span className="text-[13px] capitalize text-ink-2">{r.p.method.replace("_", " ")}{r.p.chequeNo && <span className="num"> #{r.p.chequeNo}</span>}</span>, value: (r) => r.p.method },
          { key: "acc", header: isR ? "Into" : "From", cell: (r) => <span className="text-[13px] text-ink-2">{r.account}</span>, value: (r) => r.account },
          { key: "amount", header: "Amount", align: "right", cell: (r) => <Money value={r.p.amount} strong />, value: (r) => r.p.amount },
        ]}
      />
    </>
  );
}
