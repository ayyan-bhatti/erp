"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, UserPlus } from "lucide-react";
import type { Doc, DocLine, Emirate, Party, VatCode } from "@/lib/types";
import type { DocMeta } from "@/lib/docmeta";
import { useBooks, useStore } from "@/lib/store";
import { addDays, money, today, uid, r2 } from "@/lib/format";
import { docTotals, lineCalc, runStock } from "@/lib/ledger";
import { EMIRATES, VAT_CODES } from "@/lib/uae";
import { Button, Card, Field, Input, PageHeader, Select, Textarea } from "./ui";
import { PartyModal } from "./PartyForm";

const blankLine = (vat: VatCode = "SR"): DocLine => ({ id: uid(), description: "", qty: 1, rate: 0, discount: 0, vat });

export function DocEditor({ meta, existing }: { meta: DocMeta; existing?: Doc }) {
  const { company, data } = useBooks();
  const upsert = useStore((s) => s.upsert);
  const nextNumber = useStore((s) => s.nextNumber);
  const peekNumber = useStore((s) => s.peekNumber);
  const router = useRouter();
  const isBill = meta.kind === "bill";
  const vatOn = company.vatRegistered;
  const defVat: VatCode = vatOn ? "SR" : "OS";

  const [doc, setDoc] = useState<Doc>(
    () =>
      existing ?? {
        id: uid(),
        kind: meta.kind,
        number: "",
        date: today(),
        dueDate: addDays(today(), meta.kind === "quotation" ? 15 : 30),
        partyId: undefined,
        reference: "",
        placeOfSupply: company.emirate,
        lines: [blankLine(defVat)],
        notes: "",
        status: "draft",
        createdAt: new Date().toISOString(),
      },
  );
  const [partyModal, setPartyModal] = useState(false);
  const [err, setErr] = useState("");

  const parties = useMemo(() => data.parties.filter((p) => p.kind === meta.party).sort((a, b) => a.name.localeCompare(b.name)), [data.parties, meta.party]);
  const expenseAccounts = useMemo(() => data.accounts.filter((a) => a.type === "expense" && !a.archived && a.system !== "cogs").sort((a, b) => a.code.localeCompare(b.code)), [data.accounts]);
  const stock = useMemo(() => runStock(company, data), [company, data]);
  const totals = docTotals(doc, vatOn);

  const set = <K extends keyof Doc>(k: K, v: Doc[K]) => setDoc((d) => ({ ...d, [k]: v }));
  const setLine = (id: string, patch: Partial<DocLine>) => setDoc((d) => ({ ...d, lines: d.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));

  const pickParty = (id: string, fresh?: Party) => {
    const p = fresh ?? data.parties.find((x) => x.id === id);
    setDoc((d) => ({
      ...d,
      partyId: id || undefined,
      placeOfSupply: p?.emirate ?? d.placeOfSupply,
      dueDate: p && meta.kind !== "quotation" ? addDays(d.date, p.creditDays) : d.dueDate,
    }));
  };

  const pickItem = (lineId: string, itemId: string) => {
    const it = data.items.find((i) => i.id === itemId);
    if (!it) return setLine(lineId, { itemId: undefined });
    setLine(lineId, { itemId: it.id, description: it.name, rate: isBill ? it.costPrice : it.salePrice, vat: vatOn ? it.vat : "OS" });
  };

  const save = (post: boolean) => {
    setErr("");
    if (!doc.partyId) return setErr(`Choose a ${meta.party}.`);
    const lines = doc.lines.filter((l) => l.description.trim() || l.itemId);
    if (!lines.length) return setErr("Add at least one line.");
    if (lines.some((l) => !l.qty || l.qty < 0)) return setErr("Every line needs a quantity above zero.");
    if (lines.some((l) => l.rate < 0)) return setErr("Rates can't be negative.");
    const number = doc.number || nextNumber(meta.series);
    const rec: Doc = { ...doc, lines, number, status: meta.kind === "quotation" ? "posted" : post ? "posted" : "draft" };
    upsert("docs", rec);
    router.push(`/documents/${meta.slug}/${rec.id}`);
  };

  const party = data.parties.find((p) => p.id === doc.partyId);

  return (
    <>
      <PageHeader
        back={existing ? `/documents/${meta.slug}/${existing.id}` : `/documents/${meta.slug}`}
        title={existing ? `Edit ${meta.single.toLowerCase()} ${existing.number}` : `New ${meta.single.toLowerCase()}`}
        sub={existing ? undefined : <>Will be numbered <span className="num text-ink-2">{peekNumber(meta.series)}</span></>}
      />

      <Card>
        <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
          <Field label={meta.party === "customer" ? "Customer" : "Supplier"}>
            <div className="flex gap-2">
              <Select value={doc.partyId ?? ""} onChange={(e) => pickParty(e.target.value)}>
                <option value="">Choose…</option>
                {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
              <Button onClick={() => setPartyModal(true)} title={`New ${meta.party}`} className="shrink-0 px-2.5"><UserPlus size={15} /></Button>
            </div>
            {party && (
              <span className="mt-1 block truncate text-xs text-ink-3">
                {party.trn ? `TRN ${party.trn}` : "No TRN on file"} · {party.creditDays} days credit
              </span>
            )}
          </Field>
          <Field label={meta.kind === "bill" ? "Bill date" : "Date"}>
            <Input type="date" value={doc.date} onChange={(e) => { const v = e.target.value; setDoc((d) => ({ ...d, date: v, dueDate: party && meta.kind !== "quotation" ? addDays(v, party.creditDays) : d.dueDate })); }} />
          </Field>
          {meta.kind !== "credit_note" && (
            <Field label={meta.dueLabel}>
              <Input type="date" value={doc.dueDate} onChange={(e) => set("dueDate", e.target.value)} />
            </Field>
          )}
          <Field label={meta.refLabel}>
            <Input value={doc.reference} onChange={(e) => set("reference", e.target.value)} />
          </Field>
          {!isBill && vatOn && (
            <Field label="Place of supply" hint="Decides which emirate box this lands in on the VAT return.">
              <Select value={doc.placeOfSupply} onChange={(e) => set("placeOfSupply", e.target.value as Emirate)}>
                {EMIRATES.map((em) => <option key={em.code} value={em.code}>{em.name}</option>)}
              </Select>
            </Field>
          )}
        </div>
      </Card>

      {/* Lines */}
      <Card className="mt-4" pad={false}>
        <div className="overflow-x-auto">
          <table className="tbl min-w-[880px]">
            <thead>
              <tr>
                <th style={{ width: 210 }}>Item</th>
                <th>Description</th>
                {isBill && <th style={{ width: 190 }}>Expense account</th>}
                <th className="r" style={{ width: 80 }}>Qty</th>
                <th className="r" style={{ width: 110 }}>Rate</th>
                <th className="r" style={{ width: 100 }}>Discount</th>
                {vatOn && <th style={{ width: 150 }}>VAT</th>}
                <th className="r" style={{ width: 110 }}>Amount</th>
                <th style={{ width: 40 }} />
              </tr>
            </thead>
            <tbody>
              {doc.lines.map((l) => {
                const c = lineCalc(l, vatOn);
                const it = l.itemId ? data.items.find((i) => i.id === l.itemId) : undefined;
                const onHand = it?.trackStock ? r2(stock.qty[it.id] ?? 0) : null;
                const short = !isBill && meta.kind !== "quotation" && meta.kind !== "credit_note" && onHand !== null && l.qty > onHand;
                const tracked = !!(it && it.kind === "goods" && it.trackStock);
                return (
                  <tr key={l.id} className="align-top">
                    <td>
                      <Select value={l.itemId ?? ""} onChange={(e) => pickItem(l.id, e.target.value)} className="h-8">
                        <option value="">Free text</option>
                        {data.items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                      </Select>
                      {onHand !== null && (
                        <span className={`mt-1 block text-[11.5px] ${short ? "text-bad" : "text-ink-3"}`}>
                          {r2(onHand)} {it?.unit} in stock{short ? " · not enough" : ""}
                        </span>
                      )}
                    </td>
                    <td><Input className="h-8" value={l.description} onChange={(e) => setLine(l.id, { description: e.target.value })} placeholder="What is it?" /></td>
                    {isBill && (
                      <td>
                        {tracked ? (
                          <span className="block pt-1.5 text-[12.5px] text-ink-3">Goes to stock</span>
                        ) : (
                          <Select className="h-8" value={l.accountId ?? ""} onChange={(e) => setLine(l.id, { accountId: e.target.value || undefined })}>
                            <option value="">Purchases – non-stock</option>
                            {expenseAccounts.map((a) => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}
                          </Select>
                        )}
                      </td>
                    )}
                    <td><Input className="h-8" type="number" step="any" min={0} value={l.qty} onChange={(e) => setLine(l.id, { qty: Number(e.target.value) })} /></td>
                    <td><Input className="h-8" type="number" step="0.01" min={0} value={l.rate} onChange={(e) => setLine(l.id, { rate: Number(e.target.value) })} /></td>
                    <td><Input className="h-8" type="number" step="0.01" min={0} value={l.discount} onChange={(e) => setLine(l.id, { discount: Number(e.target.value) })} /></td>
                    {vatOn && (
                      <td>
                        <Select className="h-8" value={l.vat} onChange={(e) => setLine(l.id, { vat: e.target.value as VatCode })}>
                          {VAT_CODES.map((v) => <option key={v.code} value={v.code}>{v.label}</option>)}
                        </Select>
                      </td>
                    )}
                    <td className="r pt-3"><span className="num">{money(c.net)}</span></td>
                    <td>
                      <button
                        onClick={() => setDoc((d) => ({ ...d, lines: d.lines.length > 1 ? d.lines.filter((x) => x.id !== l.id) : [blankLine(defVat)] }))}
                        className="mt-1 rounded p-1.5 text-ink-3 hover:bg-bad-soft hover:text-bad"
                        aria-label="Remove line"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-6 border-t border-line p-5 md:flex-row md:items-start md:justify-between">
          <div className="w-full max-w-md space-y-4">
            <Button size="sm" onClick={() => setDoc((d) => ({ ...d, lines: [...d.lines, blankLine(defVat)] }))}><Plus size={14} /> Add line</Button>
            <Field label={meta.kind === "bill" ? "Internal note" : "Notes printed on the document"}>
              <Textarea rows={3} value={doc.notes} onChange={(e) => set("notes", e.target.value)} placeholder={meta.kind === "quotation" ? "e.g. Prices valid 15 days. Delivery within 48 hours of LPO." : ""} />
            </Field>
          </div>
          <dl className="w-full max-w-xs space-y-1.5 text-sm">
            <TotalRow label="Subtotal" value={totals.gross} />
            {totals.discount > 0 && <TotalRow label="Discount" value={-totals.discount} />}
            {vatOn && <TotalRow label="Taxable amount" value={totals.net} />}
            {vatOn && <TotalRow label="VAT" value={totals.vat} />}
            <div className="mt-2 flex items-baseline justify-between border-t border-line-strong pt-2.5">
              <dt className="font-semibold">Total</dt>
              <dd className="num text-lg font-semibold">AED {money(totals.total)}</dd>
            </div>
          </dl>
        </div>
      </Card>

      {err && <p className="mt-3 text-sm text-bad">{err}</p>}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={() => router.back()}>Cancel</Button>
        {meta.kind !== "quotation" && <Button onClick={() => save(false)}>Save as draft</Button>}
        <Button variant="primary" onClick={() => save(true)}>
          {meta.kind === "quotation" ? "Save quotation" : existing?.status === "posted" ? "Save changes" : `Save & post ${meta.single.toLowerCase()}`}
        </Button>
      </div>

      {partyModal && <PartyModal open kind={meta.party} onClose={() => setPartyModal(false)} onSaved={(p) => pickParty(p.id, p)} />}
    </>
  );
}

function TotalRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between">
      <dt className="text-ink-2">{label}</dt>
      <dd className="num">{money(value)}</dd>
    </div>
  );
}
