"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useBooks } from "@/lib/store";
import { runStock } from "@/lib/ledger";
import { money, r2 } from "@/lib/format";
import { Badge, Button, Empty, Money, PageHeader, Segmented, Stat } from "@/components/ui";
import { DataTable } from "@/components/DataTable";
import { ItemModal } from "@/components/ItemForm";

type F = "all" | "low" | "goods" | "service";

export default function ItemsPage() {
  const { company, data } = useBooks();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState<F>("all");

  const rows = useMemo(() => {
    const st = runStock(company, data);
    return data.items.map((i) => {
      const qty = i.trackStock ? r2(st.qty[i.id] ?? 0) : null;
      const value = i.trackStock ? st.value[i.id] ?? 0 : 0;
      const avg = i.trackStock ? st.avgCost[i.id] ?? i.costPrice : i.costPrice;
      const margin = i.salePrice ? ((i.salePrice - avg) / i.salePrice) * 100 : 0;
      return { i, qty, value, avg, margin, low: qty !== null && qty <= i.reorderLevel };
    });
  }, [company, data]);

  const shown = rows.filter((r) => (f === "low" ? r.low : f === "all" ? true : r.i.kind === f));
  const totalValue = r2(rows.reduce((a, r) => a + r.value, 0));

  return (
    <>
      <PageHeader
        title="Items & stock"
        sub="Products and services you sell or buy. Stock is valued at weighted average cost."
        actions={<Button variant="primary" onClick={() => setAdding(true)}><Plus size={15} /> New item</Button>}
      />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Stock value" value={<span className="num">{money(totalValue)}</span>} sub="At average cost" />
        <Stat label="Items" value={rows.length} sub={`${rows.filter((r) => r.i.kind === "goods").length} products · ${rows.filter((r) => r.i.kind === "service").length} services`} />
        <Stat label="Low or out of stock" value={rows.filter((r) => r.low).length} tone={rows.some((r) => r.low) ? "warn" : undefined} />
        <Stat label="Average margin" value={`${rows.length ? (rows.filter((r) => r.i.kind === "goods").reduce((a, r) => a + r.margin, 0) / Math.max(1, rows.filter((r) => r.i.kind === "goods").length)).toFixed(1) : 0}%`} sub="Products, on selling price" />
      </div>
      <DataTable
        rows={shown}
        rowKey={(r) => r.i.id}
        onRowClick={(r) => router.push(`/items/${r.i.id}`)}
        searchText={(r) => `${r.i.name} ${r.i.sku} ${r.i.barcode}`}
        exportName={`items-${company.name}`}
        initialSort={{ key: "name", dir: "asc" }}
        toolbar={<Segmented<F> value={f} onChange={setF} options={[{ value: "all", label: "All" }, { value: "goods", label: "Products" }, { value: "service", label: "Services" }, { value: "low", label: "Low stock" }]} />}
        empty={<Empty title={rows.length ? "Nothing in this view" : "No items yet"} action={!rows.length && <Button variant="primary" onClick={() => setAdding(true)}><Plus size={15} /> Add your first item</Button>} />}
        columns={[
          { key: "sku", header: "Code", cell: (r) => <span className="num text-[13px] text-ink-2">{r.i.sku}</span>, value: (r) => r.i.sku, width: 110 },
          { key: "name", header: "Item", cell: (r) => <span className="font-medium">{r.i.name}</span>, value: (r) => r.i.name },
          { key: "kind", header: "Type", cell: (r) => <span className="text-[13px] text-ink-2">{r.i.kind === "goods" ? "Product" : "Service"}</span>, value: (r) => r.i.kind },
          { key: "price", header: "Price", align: "right", cell: (r) => <Money value={r.i.salePrice} />, value: (r) => r.i.salePrice },
          { key: "avg", header: "Avg cost", align: "right", cell: (r) => <Money value={r.avg} className="text-ink-2" />, value: (r) => r2(r.avg) },
          { key: "margin", header: "Margin", align: "right", cell: (r) => r.i.salePrice ? <span className="num text-[13px] text-ink-2">{r.margin.toFixed(1)}%</span> : "", value: (r) => r2(r.margin) },
          {
            key: "qty", header: "On hand", align: "right",
            cell: (r) => r.qty === null ? <span className="text-ink-3">—</span> : (
              <span className="inline-flex items-center gap-2">
                {r.low && <Badge tone={r.qty <= 0 ? "bad" : "warn"}>{r.qty <= 0 ? "Out" : "Low"}</Badge>}
                <span className="num">{r.qty}</span><span className="text-xs text-ink-3">{r.i.unit}</span>
              </span>
            ),
            value: (r) => r.qty ?? 0,
          },
          { key: "value", header: "Value", align: "right", cell: (r) => <Money value={r.value} strong />, value: (r) => r2(r.value) },
        ]}
      />
      {adding && <ItemModal onClose={() => setAdding(false)} />}
    </>
  );
}
