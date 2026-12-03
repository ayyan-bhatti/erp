"use client";

import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useBooks, useEntries } from "@/lib/store";
import { aging, partyBalance } from "@/lib/ledger";
import { emirateName } from "@/lib/uae";
import { Button, Empty, Money, PageHeader } from "@/components/ui";
import { DataTable } from "@/components/DataTable";
import { PartyModal } from "@/components/PartyForm";

export default function PartiesPage() {
  const { kind: slug } = useParams<{ kind: string }>();
  const kind = slug === "customers" ? "customer" : slug === "suppliers" ? "supplier" : null;
  const { company, data } = useBooks();
  const entries = useEntries();
  const router = useRouter();
  const [adding, setAdding] = useState(false);

  const rows = useMemo(() => {
    if (!kind) return [];
    const ag = new Map(aging(company, data, kind).map((r) => [r.partyId, r]));
    const lastDoc = new Map<string, string>();
    for (const d of data.docs) if (d.partyId && (lastDoc.get(d.partyId) ?? "") < d.date) lastDoc.set(d.partyId, d.date);
    return data.parties
      .filter((p) => p.kind === kind)
      .map((p) => {
        const a = ag.get(p.id);
        return { p, balance: partyBalance(p.id, kind, data.accounts, entries), overdue: a ? a.d30 + a.d60 + a.d90 + a.over90 : 0, last: lastDoc.get(p.id) ?? "" };
      })
      .sort((a, b) => b.balance - a.balance);
  }, [company, data, entries, kind]);

  if (!kind) return <Empty title="Page not found" />;
  const label = kind === "customer" ? "Customers" : "Suppliers";

  return (
    <>
      <PageHeader
        title={label}
        sub={kind === "customer" ? "Everyone you sell to on credit, with what they owe and how late it is." : "Everyone you buy from, with what you owe them."}
        actions={<Button variant="primary" onClick={() => setAdding(true)}><Plus size={15} /> New {kind}</Button>}
      />
      <DataTable
        rows={rows}
        rowKey={(r) => r.p.id}
        onRowClick={(r) => router.push(`/parties/${slug}/${r.p.id}`)}
        searchText={(r) => `${r.p.name} ${r.p.contact} ${r.p.trn} ${r.p.phone} ${r.p.email}`}
        exportName={`${slug}-${company.name}`}
        empty={<Empty title={`No ${slug} yet`} action={<Button variant="primary" onClick={() => setAdding(true)}><Plus size={15} /> Add the first one</Button>} />}
        columns={[
          { key: "name", header: "Name", cell: (r) => <span><span className="font-medium">{r.p.name}</span><span className="block text-xs text-ink-3">{r.p.contact}</span></span>, value: (r) => r.p.name },
          { key: "trn", header: "TRN", cell: (r) => <span className="num text-[13px] text-ink-2">{r.p.trn || "—"}</span>, value: (r) => r.p.trn },
          { key: "phone", header: "Phone", cell: (r) => <span className="text-[13px] text-ink-2">{r.p.phone || "—"}</span>, value: (r) => r.p.phone },
          { key: "emirate", header: "Emirate", cell: (r) => <span className="text-[13px] text-ink-2">{emirateName(r.p.emirate)}</span>, value: (r) => r.p.emirate },
          { key: "terms", header: "Terms", align: "right", cell: (r) => <span className="num text-[13px] text-ink-2">{r.p.creditDays}d</span>, value: (r) => r.p.creditDays },
          { key: "overdue", header: "Overdue", align: "right", cell: (r) => <Money value={r.overdue} className={r.overdue > 0 ? "text-bad" : ""} />, value: (r) => r.overdue },
          { key: "balance", header: "Balance", align: "right", cell: (r) => <Money value={r.balance} strong brackets />, value: (r) => r.balance },
        ]}
      />
      {adding && <PartyModal open kind={kind} onClose={() => setAdding(false)} onSaved={(p) => router.push(`/parties/${slug}/${p.id}`)} />}
    </>
  );
}
