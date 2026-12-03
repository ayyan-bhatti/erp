"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Pencil, SlidersHorizontal, Trash2 } from "lucide-react";
import { useBooks, useStore } from "@/lib/store";
import { runStock, stockMoves } from "@/lib/ledger";
import { dmy, money, r2, today, uid } from "@/lib/format";
import { Button, Card, Empty, Field, Input, Modal, PageHeader, Stat } from "@/components/ui";
import { ItemModal } from "@/components/ItemForm";
import { DOC_ROUTE } from "@/lib/docmeta";

export default function ItemPage() {
  const { id } = useParams<{ id: string }>();
  const { company, data } = useBooks();
  const upsert = useStore((s) => s.upsert);
  const remove = useStore((s) => s.remove);
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const [del, setDel] = useState(false);
  const [adj, setAdj] = useState({ date: today(), counted: "", reason: "Stock count" });
  const item = data.items.find((i) => i.id === id);

  const view = useMemo(() => {
    if (!item) return null;
    const st = runStock(company, data);
    const docs = new Map(data.docs.map((d) => [d.id, d]));
    const parties = new Map(data.parties.map((p) => [p.id, p.name]));
    let bal = 0;
    const moves = stockMoves(company, data)
      .filter((m) => m.itemId === item.id)
      .map((m) => {
        bal = r2(bal + m.qty);
        const d = docs.get(m.sourceId);
        return { m, bal, d, who: d?.partyId ? parties.get(d.partyId) : d?.kind === "pos" ? "Walk-in" : undefined };
      })
      .reverse();
    const sold = data.docs.filter((d) => (d.kind === "invoice" || d.kind === "pos") && d.status === "posted").flatMap((d) => d.lines).filter((l) => l.itemId === item.id);
    const soldQty = r2(sold.reduce((a, l) => a + l.qty, 0));
    const soldValue = r2(sold.reduce((a, l) => a + l.qty * l.rate - l.discount, 0));
    return { qty: r2(st.qty[item.id] ?? 0), value: st.value[item.id] ?? 0, avg: st.avgCost[item.id] ?? item.costPrice, moves, soldQty, soldValue };
  }, [item, company, data]);

  if (!item || !view) return <Empty title="Item not found" />;
  const used = data.docs.some((d) => d.lines.some((l) => l.itemId === item.id));

  const saveAdj = () => {
    const counted = Number(adj.counted);
    if (adj.counted === "" || Number.isNaN(counted)) return;
    const diff = r2(counted - view.qty);
    if (diff !== 0) upsert("adjustments", { id: uid(), date: adj.date, itemId: item.id, qty: diff, reason: adj.reason || "Stock count" });
    setAdjusting(false);
    setAdj({ date: today(), counted: "", reason: "Stock count" });
  };

  const label = (t: string) => ({ opening: "Opening stock", bill: "Purchase", sale: "Sale", return: "Customer return", adjustment: "Adjustment" })[t] ?? t;

  return (
    <>
      <PageHeader
        back="/items"
        title={item.name}
        sub={<><span className="num">{item.sku}</span> · {item.kind === "goods" ? "Product" : "Service"} · per {item.unit}</>}
        actions={
          <>
            {item.trackStock && <Button onClick={() => setAdjusting(true)}><SlidersHorizontal size={15} /> Adjust stock</Button>}
            <Button onClick={() => setEditing(true)}><Pencil size={15} /> Edit</Button>
            {!used && <Button variant="ghost" onClick={() => setDel(true)} title="Delete"><Trash2 size={15} /></Button>}
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {item.trackStock && <Stat label="On hand" value={<><span className="num">{view.qty}</span> <span className="text-sm font-normal text-ink-3">{item.unit}</span></>} tone={view.qty <= item.reorderLevel ? "warn" : undefined} sub={`Reorder at ${item.reorderLevel}`} />}
        {item.trackStock && <Stat label="Stock value" value={<span className="num">{money(view.value)}</span>} sub={`Avg cost ${money(view.avg)}`} />}
        <Stat label="Selling price" value={<span className="num">{money(item.salePrice)}</span>} sub={item.salePrice ? `Margin ${(((item.salePrice - view.avg) / item.salePrice) * 100).toFixed(1)}%` : undefined} />
        <Stat label="Sold to date" value={<span className="num">{money(view.soldValue)}</span>} sub={`${view.soldQty} ${item.unit}`} />
      </div>
      {item.trackStock ? (
        <Card pad={false}>
          <h3 className="px-5 pt-4 text-[15px] font-semibold">Stock movements</h3>
          <table className="tbl mt-2">
            <thead><tr><th>Date</th><th>Type</th><th>Document</th><th>Party</th><th className="r">In</th><th className="r">Out</th><th className="r">Balance</th></tr></thead>
            <tbody>
              {view.moves.slice(0, 200).map(({ m, bal, d, who }, i) => (
                <tr key={i}>
                  <td className="num text-[13px] text-ink-2">{dmy(m.date)}</td>
                  <td className="text-[13px]">{label(m.sourceType)}</td>
                  <td className="num text-[13px]">{d ? <Link className="hover:underline" href={`/documents/${DOC_ROUTE[d.kind].slug}/${d.id}`}>{d.number}</Link> : m.sourceType === "adjustment" ? data.adjustments.find((a) => a.id === m.sourceId)?.reason : "—"}</td>
                  <td className="text-[13px] text-ink-2">{who ?? ""}</td>
                  <td className="r num text-ok">{m.qty > 0 ? m.qty : ""}</td>
                  <td className="r num">{m.qty < 0 ? -m.qty : ""}</td>
                  <td className="r num font-medium">{bal}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : (
        <Card><p className="text-sm text-ink-3">Stock isn&apos;t tracked for this item.</p></Card>
      )}

      {editing && <ItemModal item={item} onClose={() => setEditing(false)} />}
      <Modal open={adjusting} onClose={() => setAdjusting(false)} title="Adjust stock" footer={<><Button variant="ghost" onClick={() => setAdjusting(false)}>Cancel</Button><Button variant="primary" onClick={saveAdj}>Save adjustment</Button></>}>
        <p className="mb-4 text-sm text-ink-2">Enter what you physically counted. The difference from the {view.qty} {item.unit} in the books is posted at average cost.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date"><Input type="date" value={adj.date} onChange={(e) => setAdj({ ...adj, date: e.target.value })} /></Field>
          <Field label={`Counted (${item.unit})`} hint={adj.counted !== "" ? `Difference: ${r2(Number(adj.counted) - view.qty)}` : undefined}><Input type="number" step="any" value={adj.counted} onChange={(e) => setAdj({ ...adj, counted: e.target.value })} autoFocus /></Field>
          <Field label="Reason" className="sm:col-span-2"><Input value={adj.reason} onChange={(e) => setAdj({ ...adj, reason: e.target.value })} placeholder="Stock count, damaged, expired…" /></Field>
        </div>
      </Modal>
      <Modal open={del} onClose={() => setDel(false)} title={`Delete ${item.name}?`} footer={<><Button variant="ghost" onClick={() => setDel(false)}>Keep</Button><Button variant="danger" onClick={() => { remove("items", item.id); router.push("/items"); }}>Delete</Button></>}>
        <p className="text-sm text-ink-2">It isn&apos;t used on any document.</p>
      </Modal>
    </>
  );
}
