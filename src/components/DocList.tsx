"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import type { DocMeta } from "@/lib/docmeta";
import { useBooks } from "@/lib/store";
import { allocatedByDoc, docOutstanding, docTotals, isPosted } from "@/lib/ledger";
import { dmy, money, r2 } from "@/lib/format";
import { Button, Empty, Money, PageHeader, Segmented, Stat } from "./ui";
import { DataTable } from "./DataTable";
import { docStatusLabel } from "./DocStatus";

type Filter = "all" | "open" | "overdue" | "paid" | "draft";

export function DocList({ meta }: { meta: DocMeta }) {
  const { company, data } = useBooks();
  const router = useRouter();
  const vatOn = company.vatRegistered;
  const [filter, setFilter] = useState<Filter>("all");

  const rows = useMemo(() => {
    const alloc = allocatedByDoc(data.payments);
    const parties = new Map(data.parties.map((p) => [p.id, p]));
    return data.docs
      .filter((d) => d.kind === meta.kind)
      .map((d) => {
        const t = docTotals(d, vatOn);
        const due = d.kind === "invoice" || d.kind === "bill" ? (d.status === "posted" ? docOutstanding(d, vatOn, alloc) : t.total) : 0;
        const st = docStatusLabel(d, vatOn, alloc);
        return { d, total: t.total, vat: t.vat, due, party: parties.get(d.partyId ?? "")?.name ?? "Walk-in", status: st };
      })
      .sort((a, b) => b.d.date.localeCompare(a.d.date) || b.d.number.localeCompare(a.d.number));
  }, [data, meta.kind, vatOn]);

  const filtered = rows.filter((r) => {
    if (filter === "all") return true;
    if (filter === "draft") return r.d.status === "draft";
    if (filter === "paid") return r.status.label === "Paid" || r.status.label === "Invoiced";
    if (filter === "overdue") return r.status.label === "Overdue" || r.status.label === "Expired";
    return ["Unpaid", "Part paid", "Overdue", "Open"].includes(r.status.label);
  });

  const posted = rows.filter((r) => isPosted(r.d));
  const ym = new Date().toISOString().slice(0, 7);
  const thisMonth = r2(posted.filter((r) => r.d.date.startsWith(ym)).reduce((a, r) => a + r.total, 0));
  const outstanding = r2(posted.reduce((a, r) => a + r.due, 0));
  const overdue = r2(rows.filter((r) => r.status.label === "Overdue").reduce((a, r) => a + r.due, 0));
  const payable = meta.kind === "invoice" || meta.kind === "bill";

  return (
    <>
      <PageHeader
        title={meta.plural}
        sub={
          meta.kind === "invoice" ? "Tax invoices to customers. Posting one adds it to the books and the VAT return."
            : meta.kind === "bill" ? "Supplier invoices. Stock items go into inventory, everything else to the expense you choose."
            : meta.kind === "quotation" ? "Price offers. They don't touch the books until converted to an invoice."
            : "Returns and corrections against invoices. Reduces sales and output VAT."
        }
        actions={<Button variant="primary" href={`/documents/${meta.slug}/new`}><Plus size={15} /> New {meta.single.toLowerCase()}</Button>}
      />

      {rows.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="This month" value={<span className="num">{money(thisMonth)}</span>} sub={`${posted.filter((r) => r.d.date.startsWith(ym)).length} documents`} />
          {payable && <Stat label={meta.kind === "invoice" ? "Still to collect" : "Still to pay"} value={<span className="num">{money(outstanding)}</span>} />}
          {payable && <Stat label="Overdue" value={<span className="num">{money(overdue)}</span>} tone={overdue > 0 ? "bad" : undefined} />}
          <Stat label="Drafts" value={rows.filter((r) => r.d.status === "draft").length} sub="Not in the books yet" />
        </div>
      )}

      <DataTable
        rows={filtered}
        rowKey={(r) => r.d.id}
        onRowClick={(r) => router.push(`/documents/${meta.slug}/${r.d.id}`)}
        searchText={(r) => `${r.d.number} ${r.party} ${r.d.reference}`}
        exportName={`${meta.slug}-${company.name}`}
        toolbar={
          <Segmented<Filter>
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All" },
              { value: "open", label: payable ? "Unpaid" : "Open" },
              { value: "overdue", label: payable ? "Overdue" : "Expired" },
              ...(payable ? [{ value: "paid" as const, label: "Paid" }] : []),
              { value: "draft", label: "Drafts" },
            ]}
          />
        }
        empty={
          <Empty
            title={rows.length ? "Nothing in this view" : `No ${meta.plural.toLowerCase()} yet`}
            body={rows.length ? "Try another filter." : undefined}
            action={!rows.length && <Button variant="primary" href={`/documents/${meta.slug}/new`}><Plus size={15} /> Create the first one</Button>}
          />
        }
        columns={[
          { key: "number", header: "Number", cell: (r) => <span className="num text-[13px]">{r.d.number}</span>, value: (r) => r.d.number, width: 110 },
          { key: "date", header: "Date", cell: (r) => <span className="num text-[13px] text-ink-2">{dmy(r.d.date)}</span>, value: (r) => r.d.date, width: 100 },
          { key: "party", header: meta.party === "customer" ? "Customer" : "Supplier", cell: (r) => <span className="font-medium">{r.party}</span>, value: (r) => r.party },
          { key: "ref", header: "Reference", cell: (r) => <span className="text-ink-3">{r.d.reference || "—"}</span>, value: (r) => r.d.reference },
          ...(meta.kind !== "credit_note" ? [{ key: "due", header: meta.dueLabel, cell: (r: (typeof rows)[number]) => <span className="num text-[13px] text-ink-2">{dmy(r.d.dueDate)}</span>, value: (r: (typeof rows)[number]) => r.d.dueDate, width: 100 }] : []),
          { key: "status", header: "Status", cell: (r) => <StatusBadge s={r.status} />, value: (r) => r.status.label, width: 110 },
          ...(vatOn ? [{ key: "vat", header: "VAT", align: "right" as const, cell: (r: (typeof rows)[number]) => <Money value={r.vat} className="text-ink-2" />, value: (r: (typeof rows)[number]) => r.vat }] : []),
          { key: "total", header: "Total", align: "right", cell: (r) => <Money value={r.total} />, value: (r) => r.total },
          ...(payable ? [{ key: "balance", header: "Balance", align: "right" as const, cell: (r: (typeof rows)[number]) => <Money value={r.due} strong />, value: (r: (typeof rows)[number]) => r.due }] : []),
        ]}
      />
    </>
  );
}

function StatusBadge({ s }: { s: ReturnType<typeof docStatusLabel> }) {
  const tones = { neutral: "bg-sunken text-ink-2", ok: "bg-ok-soft text-ok", warn: "bg-warn-soft text-warn", bad: "bg-bad-soft text-bad", brand: "bg-brand-soft text-brand-ink", brass: "bg-brass-soft text-brass" };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[12px] font-medium ${tones[s.tone]}`}>
      <span className="size-1.5 rounded-full bg-current" />
      {s.label}
    </span>
  );
}
