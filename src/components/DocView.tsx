"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, Copy, FileOutput, MessageCircle, Pencil, Printer, Trash2, Wallet } from "lucide-react";
import type { Doc } from "@/lib/types";
import type { DocMeta } from "@/lib/docmeta";
import { useBooks, useStore } from "@/lib/store";
import { allocatedByDoc, docOutstanding, docTotals, lineCalc } from "@/lib/ledger";
import { amountInWords, dmy, money, today, uid } from "@/lib/format";
import { emirateName, fmtTrn, vatRate } from "@/lib/uae";
import { Button, Card, Modal, PageHeader } from "./ui";
import { DocStatus } from "./DocStatus";

export function DocView({ meta, doc }: { meta: DocMeta; doc: Doc }) {
  const { company, data } = useBooks();
  const upsert = useStore((s) => s.upsert);
  const remove = useStore((s) => s.remove);
  const nextNumber = useStore((s) => s.nextNumber);
  const router = useRouter();
  const [confirm, setConfirm] = useState<null | "void" | "delete">(null);
  const vatOn = company.vatRegistered;
  const party = data.parties.find((p) => p.id === doc.partyId);
  const totals = docTotals(doc, vatOn);
  const alloc = useMemo(() => allocatedByDoc(data.payments), [data.payments]);
  const due = docOutstanding(doc, vatOn, alloc);
  const settledBy = data.payments.filter((p) => p.allocations.some((a) => a.docId === doc.id));
  const converted = doc.convertedTo ? data.docs.find((d) => d.id === doc.convertedTo) : undefined;
  const payable = (doc.kind === "invoice" || doc.kind === "bill") && doc.status === "posted" && due > 0.004;
  const title = vatOn ? meta.printTitle : meta.printTitle.replace("Tax ", "");

  const convert = () => {
    const inv: Doc = {
      ...doc,
      id: uid(),
      kind: "invoice",
      number: nextNumber("invoice"),
      date: today(),
      dueDate: today(),
      status: "draft",
      lines: doc.lines.map((l) => ({ ...l, id: uid() })),
      notes: "",
      reference: doc.reference,
      convertedTo: undefined,
      createdAt: new Date().toISOString(),
    };
    if (party) inv.dueDate = new Date(Date.now() + party.creditDays * 86400000).toISOString().slice(0, 10);
    upsert("docs", inv);
    upsert("docs", { ...doc, convertedTo: inv.id });
    router.push(`/documents/invoices/${inv.id}/edit`);
  };

  const duplicate = () => {
    const copy: Doc = { ...doc, id: uid(), number: "", date: today(), status: "draft", convertedTo: undefined, lines: doc.lines.map((l) => ({ ...l, id: uid() })), createdAt: new Date().toISOString() };
    copy.number = nextNumber(meta.series);
    upsert("docs", copy);
    router.push(`/documents/${meta.slug}/${copy.id}/edit`);
  };

  const whatsapp = () => {
    const lines = [
      `${title} ${doc.number} from ${company.name}`,
      `Date: ${dmy(doc.date)}${doc.kind === "invoice" ? ` · Due: ${dmy(doc.dueDate)}` : ""}`,
      `Amount: AED ${money(totals.total)}${doc.kind === "invoice" && due < totals.total ? ` (balance AED ${money(due)})` : ""}`,
      company.bankDetails ? `Bank: ${company.bankDetails}` : "",
      "Thank you.",
    ].filter(Boolean);
    const phone = party?.phone.replace(/\D/g, "") ?? "";
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(lines.join("\n"))}`, "_blank", "noopener");
  };

  return (
    <>
      <PageHeader
        back={`/documents/${meta.slug}`}
        title={<span className="flex items-center gap-3">{meta.single} <span className="num font-medium text-ink-2">{doc.number}</span> <DocStatus doc={doc} vatOn={vatOn} alloc={alloc} /></span>}
        sub={party ? party.name : "Walk-in customer"}
        actions={
          <>
            {payable && (
              <Button variant="primary" href={`/money/${doc.kind === "invoice" ? "receipts" : "payments"}/new?doc=${doc.id}`}>
                <Wallet size={15} /> {doc.kind === "invoice" ? "Record receipt" : "Record payment"}
              </Button>
            )}
            {doc.kind === "quotation" && !converted && <Button variant="primary" onClick={convert}><FileOutput size={15} /> Convert to invoice</Button>}
            {doc.status !== "void" && doc.kind !== "pos" && <Button href={`/documents/${meta.slug}/${doc.id}/edit`}><Pencil size={15} /> Edit</Button>}
            <Button onClick={() => window.print()}><Printer size={15} /> Print / PDF</Button>
            {meta.party === "customer" && <Button onClick={whatsapp} title="Send on WhatsApp"><MessageCircle size={15} /> WhatsApp</Button>}
            {doc.kind !== "pos" && <Button variant="ghost" onClick={duplicate} title="Duplicate"><Copy size={15} /></Button>}
            {doc.status === "posted" && doc.kind !== "quotation" && settledBy.length === 0 && (
              <Button variant="ghost" onClick={() => setConfirm("void")} title="Void"><Ban size={15} /></Button>
            )}
            {(doc.status !== "posted" || doc.kind === "quotation") && (
              <Button variant="ghost" onClick={() => setConfirm("delete")} title="Delete"><Trash2 size={15} /></Button>
            )}
          </>
        }
      />

      {converted && (
        <p className="no-print mb-4 rounded-md border border-brand/20 bg-brand-soft px-4 py-2.5 text-sm text-brand-ink">
          Converted to invoice <Link className="num font-medium underline" href={`/documents/invoices/${converted.id}`}>{converted.number}</Link>.
        </p>
      )}
      {doc.status === "draft" && (
        <p className="no-print mb-4 rounded-md border border-warn/25 bg-warn-soft px-4 py-2.5 text-sm text-warn">
          Draft. It isn&apos;t in the books yet. Edit it and choose <b>Save &amp; post</b> when it&apos;s final.
        </p>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
        {/* The printable sheet */}
        <div className="print-sheet relative mx-auto w-full max-w-[860px] rounded-lg border border-line bg-surface px-8 py-9 text-[13px] text-ink sm:px-12">
          {doc.status === "void" && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <span className="rotate-[-18deg] rounded border-4 border-bad/30 px-6 py-2 font-display text-6xl font-semibold uppercase tracking-widest text-bad/25">Void</span>
            </div>
          )}
          <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-ink pb-5">
            <div className="max-w-[60%]">
              <p className="font-display text-[22px] font-semibold leading-tight">{company.legalName || company.name}</p>
              {company.address && <p className="mt-1 text-ink-2">{company.address}</p>}
              <p className="text-ink-2">{[company.phone, company.email].filter(Boolean).join(" · ")}</p>
              {vatOn && <p className="mt-1 font-medium">TRN: <span className="num">{fmtTrn(company.trn)}</span></p>}
            </div>
            <div className="text-right">
              <p className="text-[20px] font-semibold uppercase tracking-[0.12em]">{title}</p>
              <dl className="mt-2 grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 text-right">
                <dt className="text-ink-3">Number</dt><dd className="num font-medium">{doc.number}</dd>
                <dt className="text-ink-3">Date</dt><dd className="num">{dmy(doc.date)}</dd>
                {doc.kind !== "credit_note" && doc.kind !== "pos" && <><dt className="text-ink-3">{meta.dueLabel}</dt><dd className="num">{dmy(doc.dueDate)}</dd></>}
                {doc.reference && <><dt className="text-ink-3">{meta.refLabel.replace(" / ref.", "")}</dt><dd>{doc.reference}</dd></>}
              </dl>
            </div>
          </header>

          <section className="mt-5 grid gap-6 sm:grid-cols-2">
            <div>
              <p className="eyebrow">{meta.party === "customer" ? "Bill to" : "Supplier"}</p>
              <p className="mt-1 font-semibold">{party?.name ?? "Walk-in customer"}</p>
              {party?.address && <p className="text-ink-2">{party.address}</p>}
              {party?.phone && <p className="text-ink-2">{party.phone}</p>}
              {vatOn && party?.trn && <p className="mt-0.5">TRN: <span className="num">{fmtTrn(party.trn)}</span></p>}
            </div>
            {vatOn && meta.party === "customer" && (
              <div className="sm:text-right">
                <p className="eyebrow">Place of supply</p>
                <p className="mt-1">{emirateName(doc.placeOfSupply)}, UAE</p>
              </div>
            )}
          </section>

          <table className="mt-6 w-full border-collapse text-[12.5px]">
            <thead>
              <tr className="border-y border-ink text-left text-[10.5px] uppercase tracking-[0.06em] text-ink-2">
                <th className="py-2 pr-2 font-semibold">#</th>
                <th className="py-2 pr-2 font-semibold">Description</th>
                <th className="py-2 pr-2 text-right font-semibold">Qty</th>
                <th className="py-2 pr-2 text-right font-semibold">Unit price</th>
                {totals.discount > 0 && <th className="py-2 pr-2 text-right font-semibold">Discount</th>}
                {vatOn && <th className="py-2 pr-2 text-right font-semibold">Taxable</th>}
                {vatOn && <th className="py-2 pr-2 text-right font-semibold">VAT</th>}
                <th className="py-2 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody>
              {doc.lines.map((l, i) => {
                const c = lineCalc(l, vatOn);
                const unit = l.itemId ? data.items.find((x) => x.id === l.itemId)?.unit : "";
                return (
                  <tr key={l.id} className="border-b border-line align-top">
                    <td className="py-2 pr-2 text-ink-3">{i + 1}</td>
                    <td className="py-2 pr-2">{l.description}</td>
                    <td className="num py-2 pr-2 text-right">{l.qty} {unit}</td>
                    <td className="num py-2 pr-2 text-right">{money(l.rate)}</td>
                    {totals.discount > 0 && <td className="num py-2 pr-2 text-right">{l.discount ? money(l.discount) : "–"}</td>}
                    {vatOn && <td className="num py-2 pr-2 text-right">{money(c.net)}</td>}
                    {vatOn && <td className="num py-2 pr-2 text-right">{money(c.vat)}<span className="block text-[10.5px] text-ink-3">{l.vat === "SR" ? `${vatRate(l.vat) * 100}%` : l.vat === "ZR" ? "0%" : l.vat === "EX" ? "Exempt" : "O/S"}</span></td>}
                    <td className="num py-2 text-right">{money(c.total)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <section className="mt-5 flex flex-wrap justify-between gap-6">
            <div className="max-w-sm text-ink-2">
              <p className="eyebrow">Amount in words</p>
              <p className="mt-1 text-ink">{amountInWords(totals.total)}</p>
              {doc.notes && <><p className="eyebrow mt-4">Notes</p><p className="mt-1 whitespace-pre-line">{doc.notes}</p></>}
            </div>
            <dl className="w-full max-w-[260px] space-y-1">
              <div className="flex justify-between"><dt className="text-ink-2">Subtotal</dt><dd className="num">{money(totals.gross)}</dd></div>
              {totals.discount > 0 && <div className="flex justify-between"><dt className="text-ink-2">Discount</dt><dd className="num">−{money(totals.discount)}</dd></div>}
              {vatOn && <div className="flex justify-between"><dt className="text-ink-2">Total taxable</dt><dd className="num">{money(totals.net)}</dd></div>}
              {vatOn && <div className="flex justify-between"><dt className="text-ink-2">VAT 5%</dt><dd className="num">{money(totals.vat)}</dd></div>}
              <div className="flex justify-between border-t-2 border-ink pt-1.5 text-[15px] font-semibold"><dt>Total (AED)</dt><dd className="num">{money(totals.total)}</dd></div>
              {(doc.kind === "invoice" || doc.kind === "bill") && doc.status === "posted" && due < totals.total - 0.004 && (
                <>
                  <div className="flex justify-between text-ink-2"><dt>Paid</dt><dd className="num">−{money(totals.total - due)}</dd></div>
                  <div className="flex justify-between font-semibold"><dt>Balance due</dt><dd className="num">{money(due)}</dd></div>
                </>
              )}
            </dl>
          </section>

          {meta.party === "customer" && (company.bankDetails || company.invoiceFooter) && (
            <footer className="mt-8 border-t border-line pt-4 text-[12px] text-ink-2">
              {company.bankDetails && <p><span className="font-medium text-ink">Bank details:</span> {company.bankDetails}</p>}
              {company.invoiceFooter && <p className="mt-1">{company.invoiceFooter}</p>}
            </footer>
          )}
          {meta.party === "customer" && doc.kind !== "pos" && (
            <div className="mt-14 grid grid-cols-2 gap-16 text-[12px] text-ink-2">
              <div className="border-t border-ink-3 pt-1.5">Received by (name, signature &amp; stamp)</div>
              <div className="border-t border-ink-3 pt-1.5 text-right">For {company.legalName || company.name}</div>
            </div>
          )}
        </div>

        {/* Side panel */}
        <aside className="no-print space-y-4">
          <Card>
            <p className="eyebrow">Summary</p>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-ink-2">Total</dt><dd className="num font-medium">{money(totals.total)}</dd></div>
              {(doc.kind === "invoice" || doc.kind === "bill") && (
                <div className="flex justify-between"><dt className="text-ink-2">Balance due</dt><dd className="num font-medium">{money(due)}</dd></div>
              )}
              {vatOn && <div className="flex justify-between"><dt className="text-ink-2">VAT</dt><dd className="num">{money(totals.vat)}</dd></div>}
            </dl>
          </Card>
          {settledBy.length > 0 && (
            <Card>
              <p className="eyebrow">Payments</p>
              <ul className="mt-3 space-y-2.5 text-sm">
                {settledBy.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2">
                    <Link href={`/money/${p.kind === "receipt" ? "receipts" : "payments"}/${p.id}`} className="hover:underline">
                      <span className="num">{p.number}</span>
                      <span className="block text-xs text-ink-3">{dmy(p.date)} · {p.method.replace("_", " ")}</span>
                    </Link>
                    <span className="num">{money(p.allocations.find((a) => a.docId === doc.id)?.amount ?? 0)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {party && (
            <Card>
              <p className="eyebrow">{meta.party === "customer" ? "Customer" : "Supplier"}</p>
              <Link href={`/parties/${party.kind}s/${party.id}`} className="mt-2 block font-medium hover:underline">{party.name}</Link>
              <p className="text-[13px] text-ink-3">{party.contact} {party.phone && `· ${party.phone}`}</p>
              <Link href={`/parties/${party.kind}s/${party.id}`} className="mt-2 inline-block text-[13px] text-brand hover:underline">Statement of account →</Link>
            </Card>
          )}
        </aside>
      </div>

      <Modal
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm === "void" ? `Void ${doc.number}?` : `Delete ${doc.number}?`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(null)}>Keep it</Button>
            <Button
              variant="danger"
              onClick={() => {
                if (confirm === "void") upsert("docs", { ...doc, status: "void" });
                else {
                  remove("docs", doc.id);
                  router.push(`/documents/${meta.slug}`);
                }
                setConfirm(null);
              }}
            >
              {confirm === "void" ? "Void document" : "Delete"}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-2">
          {confirm === "void"
            ? "The document stays on file with its number, marked VOID, and is taken out of the books and the VAT return. This keeps your numbering unbroken for the FTA."
            : "This removes it completely."}
        </p>
      </Modal>
    </>
  );
}
