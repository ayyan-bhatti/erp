"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { MessageCircle, Pencil, Plus, Printer, Trash2 } from "lucide-react";
import { useBooks, useEntries, useStore } from "@/lib/store";
import { aging, sysAccount } from "@/lib/ledger";
import { dmy, iso, money, r2, today } from "@/lib/format";
import { emirateName, fmtTrn } from "@/lib/uae";
import { Button, Card, Empty, Field, Input, Modal, PageHeader, Stat } from "@/components/ui";
import { PartyModal } from "@/components/PartyForm";
import { sourceHref } from "@/lib/docmeta";

export default function PartyPage() {
  const { kind: slug, id } = useParams<{ kind: string; id: string }>();
  const { company, data } = useBooks();
  const entries = useEntries();
  const remove = useStore((s) => s.remove);
  const router = useRouter();
  const party = data.parties.find((p) => p.id === id);
  const [editing, setEditing] = useState(false);
  const [del, setDel] = useState(false);
  const now = new Date();
  const [from, setFrom] = useState(iso(new Date(now.getFullYear(), now.getMonth() - 5, 1)));
  const [to, setTo] = useState(today());

  const view = useMemo(() => {
    if (!party) return null;
    const ctrl = sysAccount(data.accounts, party.kind === "customer" ? "receivable" : "payable");
    const sign = party.kind === "customer" ? 1 : -1;
    const mine = entries.filter((e) => e.accountId === ctrl.id && e.partyId === party.id);
    const opening = r2(mine.filter((e) => e.date < from).reduce((a, e) => a + sign * (e.debit - e.credit), 0));
    let run = opening;
    const lines = mine
      .filter((e) => e.date >= from && e.date <= to)
      .map((e) => {
        run = r2(run + sign * (e.debit - e.credit));
        return { e, balance: run };
      });
    const closing = run;
    const ag = aging(company, data, party.kind, to).find((r) => r.partyId === party.id);
    return { lines, opening, closing, ag };
  }, [party, data, entries, from, to, company]);

  if (!party || !view) return <Empty title="Not found" />;
  const isC = party.kind === "customer";
  const hasActivity = data.docs.some((d) => d.partyId === party.id) || data.payments.some((p) => p.partyId === party.id);
  const overdue = view.ag ? view.ag.d30 + view.ag.d60 + view.ag.d90 + view.ag.over90 : 0;

  const remind = () => {
    const msg = `Dear ${party.contact || party.name},\n\nThis is a friendly reminder from ${company.name}. Your account balance as of ${dmy(to)} is AED ${money(view.closing)}${overdue > 0 ? `, of which AED ${money(overdue)} is overdue` : ""}.\n\n${company.bankDetails ? `Bank: ${company.bankDetails}\n\n` : ""}Thank you.`;
    window.open(`https://wa.me/${party.phone.replace(/\D/g, "")}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
  };

  return (
    <>
      <PageHeader
        back={`/parties/${slug}`}
        title={party.name}
        sub={[party.contact, party.phone, party.email].filter(Boolean).join(" · ")}
        actions={
          <>
            <Button variant="primary" href={isC ? "/documents/invoices/new" : "/documents/bills/new"}><Plus size={15} /> {isC ? "Invoice" : "Bill"}</Button>
            <Button href={`/money/${isC ? "receipts" : "payments"}/new`}>{isC ? "Record receipt" : "Record payment"}</Button>
            {isC && party.phone && <Button onClick={remind}><MessageCircle size={15} /> Remind</Button>}
            <Button onClick={() => window.print()}><Printer size={15} /> Statement</Button>
            <Button variant="ghost" onClick={() => setEditing(true)} title="Edit"><Pencil size={15} /></Button>
            {!hasActivity && <Button variant="ghost" onClick={() => setDel(true)} title="Delete"><Trash2 size={15} /></Button>}
          </>
        }
      />

      <div className="no-print mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label={isC ? "Owes you" : "You owe"} value={<span className="num">{money(view.closing)}</span>} />
        <Stat label="Overdue" value={<span className="num">{money(overdue)}</span>} tone={overdue > 0 ? "bad" : undefined} />
        <Stat label="Over 90 days" value={<span className="num">{money(view.ag?.over90 ?? 0)}</span>} tone={(view.ag?.over90 ?? 0) > 0 ? "bad" : undefined} />
        <Stat label="Credit terms" value={`${party.creditDays} days`} sub={party.trn ? `TRN ${party.trn}` : "No TRN on file"} />
      </div>

      <div className="print-sheet rounded-lg border border-line bg-surface">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <p className="hidden font-display text-lg font-semibold print:block">{company.legalName || company.name}</p>
            <h2 className="text-[15px] font-semibold">Statement of account</h2>
            <p className="text-[13px] text-ink-3">
              {party.name} · {emirateName(party.emirate)}{party.trn && <> · TRN <span className="num">{fmtTrn(party.trn)}</span></>}
            </p>
            <p className="hidden text-[13px] text-ink-3 print:block">{dmy(from)} to {dmy(to)}</p>
          </div>
          <div className="no-print flex items-end gap-2">
            <Field label="From"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-8" /></Field>
            <Field label="To"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-8" /></Field>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr><th>Date</th><th>Document</th><th>Details</th><th className="r">{isC ? "Invoiced" : "Paid"}</th><th className="r">{isC ? "Received" : "Billed"}</th><th className="r">Balance</th></tr>
            </thead>
            <tbody>
              <tr>
                <td className="num text-[13px] text-ink-2">{dmy(from)}</td>
                <td colSpan={4} className="text-ink-3">Opening balance</td>
                <td className="r num font-medium">{money(view.opening)}</td>
              </tr>
              {view.lines.map(({ e, balance }, i) => {
                const href = sourceHref(e);
                return (
                  <tr key={i}>
                    <td className="num text-[13px] text-ink-2">{dmy(e.date)}</td>
                    <td className="num text-[13px]">{href ? <Link href={href} className="hover:underline">{e.source.number}</Link> : e.source.number}</td>
                    <td className="text-[13px] text-ink-2">{e.memo}</td>
                    <td className="r num">{e.debit ? money(e.debit) : ""}</td>
                    <td className="r num">{e.credit ? money(e.credit) : ""}</td>
                    <td className="r num">{money(balance)}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr><td colSpan={5}>Closing balance {isC ? "due to us" : "due by us"}</td><td className="r num">AED {money(view.closing)}</td></tr>
            </tfoot>
          </table>
        </div>
        {view.ag && view.ag.total > 0 && (
          <div className="grid grid-cols-5 border-t border-line text-center text-[12.5px]">
            {([["Not due", view.ag.current], ["1–30", view.ag.d30], ["31–60", view.ag.d60], ["61–90", view.ag.d90], ["90+", view.ag.over90]] as const).map(([l, v]) => (
              <div key={l} className="border-r border-line px-2 py-3 last:border-r-0">
                <p className="text-ink-3">{l} days</p>
                <p className={`num mt-0.5 font-medium ${v > 0 && l !== "Not due" ? "text-bad" : ""}`}>{money(v)}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <Card className="no-print mt-4">
        <p className="eyebrow">Details</p>
        <dl className="mt-3 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
          <div className="flex justify-between gap-4"><dt className="text-ink-3">Address</dt><dd className="text-right">{party.address || "—"}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-ink-3">Emirate</dt><dd>{emirateName(party.emirate)}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-ink-3">Email</dt><dd>{party.email || "—"}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-ink-3">Opening balance</dt><dd className="num">{money(party.openingBalance)}</dd></div>
        </dl>
      </Card>

      {editing && <PartyModal open kind={party.kind} party={party} onClose={() => setEditing(false)} />}
      <Modal open={del} onClose={() => setDel(false)} title={`Delete ${party.name}?`} footer={<><Button variant="ghost" onClick={() => setDel(false)}>Keep</Button><Button variant="danger" onClick={() => { remove("parties", party.id); router.push(`/parties/${slug}`); }}>Delete</Button></>}>
        <p className="text-sm text-ink-2">They have no documents or payments, so nothing else changes.</p>
      </Modal>
    </>
  );
}
