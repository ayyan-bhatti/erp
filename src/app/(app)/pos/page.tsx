"use client";

import { useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { Banknote, CreditCard, Minus, Plus, Printer, ScanLine, Search, Trash2, X } from "lucide-react";
import type { Doc, DocLine, Item } from "@/lib/types";
import { useBooks, useStore } from "@/lib/store";
import { docTotals, lineCalc, runStock, sysAccount } from "@/lib/ledger";
import { dmy, money, r2, today, uid } from "@/lib/format";
import { fmtTrn } from "@/lib/uae";
import { Button, Input, PageHeader, Segmented, Select } from "@/components/ui";

type Tender = "cash" | "card" | "split";

export default function PosPage() {
  const { company, data } = useBooks();
  const upsert = useStore((s) => s.upsert);
  const nextNumber = useStore((s) => s.nextNumber);
  const vatOn = company.vatRegistered;
  const [q, setQ] = useState("");
  const [cart, setCart] = useState<DocLine[]>([]);
  const [customer, setCustomer] = useState("");
  const [tender, setTender] = useState<Tender>("cash");
  const [cashGiven, setCashGiven] = useState("");
  const [cardPart, setCardPart] = useState("");
  const [receipt, setReceipt] = useState<Doc | null>(null);
  const [flash, setFlash] = useState("");
  const scanRef = useRef<HTMLInputElement>(null);

  const stock = useMemo(() => runStock(company, data), [company, data]);
  const items = useMemo(() => {
    const n = q.trim().toLowerCase();
    return data.items.filter((i) => !n || i.name.toLowerCase().includes(n) || i.sku.toLowerCase().includes(n) || i.barcode.includes(n)).sort((a, b) => a.name.localeCompare(b.name));
  }, [data.items, q]);

  const add = (it: Item) => {
    setCart((c) => {
      const ex = c.find((l) => l.itemId === it.id);
      if (ex) return c.map((l) => (l.id === ex.id ? { ...l, qty: l.qty + 1 } : l));
      return [...c, { id: uid(), itemId: it.id, description: it.name, qty: 1, rate: it.salePrice, discount: 0, vat: vatOn ? it.vat : "OS" }];
    });
  };
  const setQty = (id: string, qty: number) => setCart((c) => (qty <= 0 ? c.filter((l) => l.id !== id) : c.map((l) => (l.id === id ? { ...l, qty } : l))));

  const onScan = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    const code = q.trim().toLowerCase();
    const hit = data.items.find((i) => i.barcode.toLowerCase() === code || i.sku.toLowerCase() === code) ?? (items.length === 1 ? items[0] : undefined);
    if (hit) {
      add(hit);
      setQ("");
      setFlash(hit.name);
      setTimeout(() => setFlash(""), 1200);
    }
  };

  const totals = docTotals({ lines: cart }, vatOn);
  const cash = Number(cashGiven) || 0;
  const card = tender === "card" ? totals.total : tender === "split" ? Math.min(Number(cardPart) || 0, totals.total) : 0;
  const cashDue = r2(totals.total - card);
  const change = tender !== "card" && cash > cashDue ? r2(cash - cashDue) : 0;
  const canCharge = cart.length > 0 && (tender === "card" || cash >= cashDue - 0.004 || cashGiven === "");

  const charge = () => {
    if (!cart.length) return;
    const tenders: NonNullable<Doc["tenders"]> = [];
    if (cashDue > 0) tenders.push({ accountId: sysAccount(data.accounts, "cash").id, amount: cashDue, method: "cash" });
    if (card > 0) tenders.push({ accountId: sysAccount(data.accounts, "card_clearing").id, amount: r2(card), method: "card" });
    const doc: Doc = {
      id: uid(), kind: "pos", number: nextNumber("pos"), date: today(), dueDate: today(), partyId: customer || undefined, reference: change ? `Change ${money(change)}` : "",
      placeOfSupply: company.emirate, lines: cart, notes: "", status: "posted", tenders, createdAt: new Date().toISOString(),
    };
    upsert("docs", doc);
    setReceipt(doc);
    setCart([]);
    setCashGiven("");
    setCardPart("");
    setCustomer("");
  };

  // Today at the counter
  const todays = data.docs.filter((d) => d.kind === "pos" && d.date === today() && d.status === "posted");
  const todayCash = r2(todays.flatMap((d) => d.tenders ?? []).filter((t) => t.method === "cash").reduce((a, t) => a + t.amount, 0));
  const todayCard = r2(todays.flatMap((d) => d.tenders ?? []).filter((t) => t.method === "card").reduce((a, t) => a + t.amount, 0));

  return (
    <>
      <div className="no-print">
        <PageHeader
          title="POS counter"
          sub={<>Today: <span className="num text-ink-2">{todays.length}</span> {todays.length === 1 ? "sale" : "sales"} · cash <span className="num text-ink-2">{money(todayCash)}</span> · card <span className="num text-ink-2">{money(todayCard)}</span></>}
        />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
          {/* Catalogue */}
          <section>
            <div className="relative">
              <ScanLine size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
              <input
                ref={scanRef}
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={onScan}
                placeholder="Scan a barcode or type to search, then Enter"
                className="h-11 w-full rounded-lg border border-line-strong bg-surface pl-10 pr-3 text-[15px] placeholder:text-ink-3 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
              />
              {flash && <span className="absolute right-3 top-1/2 -translate-y-1/2 rounded bg-ok-soft px-2 py-0.5 text-xs font-medium text-ok">Added {flash}</span>}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
              {items.map((it) => {
                const qty = it.trackStock ? r2(stock.qty[it.id] ?? 0) : null;
                const inCart = cart.find((l) => l.itemId === it.id)?.qty ?? 0;
                return (
                  <button
                    key={it.id}
                    onClick={() => { add(it); scanRef.current?.focus(); }}
                    className={clsx(
                      "group relative flex h-[104px] flex-col rounded-lg border bg-surface p-3 text-left transition-colors hover:border-brand",
                      inCart ? "border-brand ring-1 ring-brand/20" : "border-line",
                    )}
                  >
                    <span className="line-clamp-2 text-[13.5px] font-medium leading-snug">{it.name}</span>
                    <span className="mt-auto flex items-end justify-between">
                      <span className="num text-[15px] font-semibold">{money(it.salePrice)}</span>
                      {qty !== null && <span className={clsx("text-[11.5px]", qty <= it.reorderLevel ? "text-warn" : "text-ink-3")}>{qty} {it.unit}</span>}
                    </span>
                    {inCart > 0 && <span className="num absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-brand text-[11px] font-semibold text-white">{inCart}</span>}
                  </button>
                );
              })}
              {items.length === 0 && <p className="col-span-full py-10 text-center text-sm text-ink-3"><Search className="mx-auto mb-2" size={18} />No item matches “{q}”.</p>}
            </div>
          </section>

          {/* Cart */}
          <section className="flex flex-col rounded-lg border border-line bg-surface lg:sticky lg:top-6 lg:max-h-[calc(100dvh-120px)]">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h2 className="text-[15px] font-semibold">Current sale</h2>
              {cart.length > 0 && <button onClick={() => setCart([])} className="text-[13px] text-ink-3 hover:text-bad">Clear</button>}
            </div>
            <div className="min-h-[160px] flex-1 overflow-y-auto">
              {cart.length === 0 ? (
                <p className="px-4 py-12 text-center text-sm text-ink-3">Scan or tap items to start a sale.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {cart.map((l) => (
                    <li key={l.id} className="flex items-center gap-2 px-4 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px]">{l.description}</p>
                        <p className="num text-xs text-ink-3">{money(l.rate)} each</p>
                      </div>
                      <div className="flex items-center rounded-md border border-line-strong">
                        <button className="p-1.5 text-ink-2 hover:text-ink" onClick={() => setQty(l.id, l.qty - 1)} aria-label="Less"><Minus size={13} /></button>
                        <input className="num w-10 bg-transparent text-center text-sm outline-none" value={l.qty} onChange={(e) => setQty(l.id, Number(e.target.value) || 0)} />
                        <button className="p-1.5 text-ink-2 hover:text-ink" onClick={() => setQty(l.id, l.qty + 1)} aria-label="More"><Plus size={13} /></button>
                      </div>
                      <span className="num w-20 text-right text-sm">{money(lineCalc(l, vatOn).net)}</span>
                      <button onClick={() => setQty(l.id, 0)} className="p-1 text-ink-3 hover:text-bad" aria-label="Remove"><Trash2 size={14} /></button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="space-y-3 border-t border-line p-4">
              <Select value={customer} onChange={(e) => setCustomer(e.target.value)} className="h-8 text-[13px]">
                <option value="">Walk-in customer</option>
                {data.parties.filter((p) => p.kind === "customer").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
              <dl className="space-y-1 text-sm">
                <div className="flex justify-between text-ink-2"><dt>Subtotal</dt><dd className="num">{money(totals.net)}</dd></div>
                {vatOn && <div className="flex justify-between text-ink-2"><dt>VAT 5%</dt><dd className="num">{money(totals.vat)}</dd></div>}
                <div className="flex items-baseline justify-between pt-1"><dt className="font-semibold">Total</dt><dd className="num text-2xl font-semibold">{money(totals.total)}</dd></div>
              </dl>
              <Segmented<Tender>
                value={tender}
                onChange={setTender}
                options={[
                  { value: "cash", label: <span className="flex items-center gap-1.5"><Banknote size={14} />Cash</span> },
                  { value: "card", label: <span className="flex items-center gap-1.5"><CreditCard size={14} />Card</span> },
                  { value: "split", label: "Split" },
                ]}
              />
              {tender === "split" && (
                <label className="flex items-center justify-between gap-3 text-sm"><span className="text-ink-2">On card</span><Input className="h-8 w-32" type="number" step="0.01" value={cardPart} onChange={(e) => setCardPart(e.target.value)} /></label>
              )}
              {tender !== "card" && (
                <>
                  <label className="flex items-center justify-between gap-3 text-sm"><span className="text-ink-2">Cash received{tender === "split" ? ` (due ${money(cashDue)})` : ""}</span><Input className="h-8 w-32" type="number" step="0.01" value={cashGiven} onChange={(e) => setCashGiven(e.target.value)} placeholder={money(cashDue)} /></label>
                  <div className="flex flex-wrap gap-1.5">
                    {[cashDue, 50, 100, 200, 500].filter((v, i, a) => v > 0 && (i === 0 || v > cashDue) && a.indexOf(v) === i).slice(0, 5).map((v) => (
                      <button key={v} onClick={() => setCashGiven(String(Math.ceil(v)))} className="num rounded border border-line-strong px-2 py-1 text-xs hover:bg-sunken">{Math.ceil(v)}</button>
                    ))}
                  </div>
                  {change > 0 && <p className="flex justify-between rounded-md bg-brass-soft px-3 py-2 text-sm font-medium text-brass"><span>Change to give</span><span className="num">{money(change)}</span></p>}
                </>
              )}
              <Button variant="primary" size="lg" className="w-full" disabled={!canCharge} onClick={charge}>
                Charge {cart.length ? `AED ${money(totals.total)}` : ""}
              </Button>
            </div>
          </section>
        </div>
      </div>

      {receipt && (
        <>
          {/* On screen */}
          <div className="no-print fixed inset-0 z-50 grid place-items-center bg-[#191715]/45 p-4" onClick={() => setReceipt(null)}>
            <div className="w-full max-w-sm rounded-lg bg-surface shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <p className="font-semibold">Sale complete</p>
                <button onClick={() => setReceipt(null)} className="rounded p-1 text-ink-3 hover:bg-sunken" aria-label="Close"><X size={16} /></button>
              </div>
              <div className="max-h-[60vh] overflow-y-auto bg-paper/50 p-4"><Receipt doc={receipt} /></div>
              <div className="flex gap-2 border-t border-line p-3">
                <Button className="flex-1" onClick={() => window.print()}><Printer size={15} /> Print receipt</Button>
                <Button variant="primary" className="flex-1" onClick={() => { setReceipt(null); scanRef.current?.focus(); }}>Next sale</Button>
              </div>
            </div>
          </div>
          {/* On paper (80 mm) */}
          <div className="hidden print:block"><Receipt doc={receipt} /></div>
        </>
      )}
    </>
  );
}

function Receipt({ doc }: { doc: Doc }) {
  const { company, data } = useBooks();
  const vatOn = company.vatRegistered;
  const t = docTotals(doc, vatOn);
  const party = data.parties.find((p) => p.id === doc.partyId);
  return (
    <div className="mx-auto w-[72mm] bg-white px-2 py-3 font-[Consolas,ui-monospace,Menlo,monospace] text-[11px] leading-snug text-black">
      <p className="text-center text-[13px] font-semibold">{company.legalName || company.name}</p>
      {company.address && <p className="text-center">{company.address}</p>}
      {company.phone && <p className="text-center">{company.phone}</p>}
      {vatOn && <p className="text-center">TRN {fmtTrn(company.trn)}</p>}
      <p className="mt-2 border-y border-dashed border-black py-1 text-center font-semibold">{vatOn ? "SIMPLIFIED TAX INVOICE" : "RECEIPT"}</p>
      <p className="mt-1 flex justify-between"><span>{doc.number}</span><span>{dmy(doc.date)} {new Date(doc.createdAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span></p>
      {party && <p>Customer: {party.name}</p>}
      <div className="mt-1 border-t border-dashed border-black pt-1">
        {doc.lines.map((l) => (
          <div key={l.id} className="mb-0.5">
            <p>{l.description}</p>
            <p className="flex justify-between"><span>{l.qty} x {money(l.rate)}</span><span>{money(lineCalc(l, vatOn).net)}</span></p>
          </div>
        ))}
      </div>
      <div className="mt-1 border-t border-dashed border-black pt-1">
        <p className="flex justify-between"><span>Subtotal</span><span>{money(t.net)}</span></p>
        {vatOn && <p className="flex justify-between"><span>VAT 5%</span><span>{money(t.vat)}</span></p>}
        <p className="flex justify-between text-[13px] font-semibold"><span>TOTAL AED</span><span>{money(t.total)}</span></p>
        {doc.tenders?.map((tn, i) => <p key={i} className="flex justify-between capitalize"><span>{tn.method}</span><span>{money(tn.amount)}</span></p>)}
        {doc.reference && <p className="flex justify-between"><span>Change</span><span>{doc.reference.replace("Change ", "")}</span></p>}
      </div>
      <p className="mt-3 text-center">Thank you for your business</p>
    </div>
  );
}
