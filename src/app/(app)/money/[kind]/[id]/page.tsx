"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Pencil, Printer, Trash2 } from "lucide-react";
import { useBooks, useStore } from "@/lib/store";
import { amountInWords, dmy, money } from "@/lib/format";
import { fmtTrn } from "@/lib/uae";
import { Button, Empty, Modal, PageHeader } from "@/components/ui";

export default function MoneyViewPage() {
  const { kind: slug, id } = useParams<{ kind: string; id: string }>();
  const { company, data } = useBooks();
  const remove = useStore((s) => s.remove);
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const p = data.payments.find((x) => x.id === id);
  if (!p) return <Empty title="Not found" body="It may have been deleted." />;
  const isR = p.kind === "receipt";
  const party = data.parties.find((x) => x.id === p.partyId);
  const counter = data.accounts.find((a) => a.id === p.counterAccountId);
  const account = data.accounts.find((a) => a.id === p.accountId);
  const docs = p.allocations.map((a) => ({ a, d: data.docs.find((d) => d.id === a.docId) }));
  const unallocated = p.amount - p.allocations.reduce((s, a) => s + a.amount, 0);

  return (
    <>
      <PageHeader
        back={`/money/${slug}`}
        title={<>{isR ? "Receipt" : "Payment"} <span className="num font-medium text-ink-2">{p.number}</span></>}
        sub={party?.name ?? counter?.name}
        actions={
          <>
            <Button href={`/money/${slug}/${p.id}/edit`}><Pencil size={15} /> Edit</Button>
            <Button onClick={() => window.print()}><Printer size={15} /> Print voucher</Button>
            <Button variant="ghost" onClick={() => setConfirm(true)} title="Delete"><Trash2 size={15} /></Button>
          </>
        }
      />
      <div className="print-sheet mx-auto max-w-[760px] rounded-lg border border-line bg-surface px-10 py-9 text-[13px]">
        <header className="flex items-start justify-between border-b-2 border-ink pb-4">
          <div>
            <p className="font-display text-xl font-semibold">{company.legalName || company.name}</p>
            <p className="text-ink-2">{company.address}</p>
            {company.vatRegistered && <p className="text-ink-2">TRN <span className="num">{fmtTrn(company.trn)}</span></p>}
          </div>
          <div className="text-right">
            <p className="text-lg font-semibold uppercase tracking-[0.12em]">{isR ? "Receipt voucher" : "Payment voucher"}</p>
            <p className="num mt-1">{p.number}</p>
            <p className="num text-ink-2">{dmy(p.date)}</p>
          </div>
        </header>
        <dl className="mt-6 grid grid-cols-[150px_1fr] gap-y-2.5">
          <dt className="text-ink-3">{isR ? "Received from" : "Paid to"}</dt>
          <dd className="font-medium">{party?.name ?? counter?.name ?? "—"}</dd>
          <dt className="text-ink-3">The sum of</dt>
          <dd>{amountInWords(p.amount)}</dd>
          <dt className="text-ink-3">Amount</dt>
          <dd className="num text-lg font-semibold">AED {money(p.amount)}</dd>
          <dt className="text-ink-3">By</dt>
          <dd className="capitalize">
            {p.method.replace("_", " ")}
            {p.chequeNo && <> · cheque <span className="num">{p.chequeNo}</span> dated <span className="num">{dmy(p.chequeDate)}</span></>}
          </dd>
          <dt className="text-ink-3">{isR ? "Deposited to" : "Paid from"}</dt>
          <dd>{account?.name}</dd>
          {p.reference && <><dt className="text-ink-3">Reference</dt><dd>{p.reference}</dd></>}
          {p.memo && <><dt className="text-ink-3">Being</dt><dd>{p.memo}</dd></>}
        </dl>
        {docs.length > 0 && (
          <table className="mt-6 w-full text-[12.5px]">
            <thead>
              <tr className="border-y border-ink text-left text-[10.5px] uppercase tracking-[0.06em] text-ink-2">
                <th className="py-2">Against</th><th className="py-2">Date</th><th className="py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {docs.map(({ a, d }) => (
                <tr key={a.docId} className="border-b border-line">
                  <td className="py-2">
                    {d ? <Link href={`/documents/${d.kind === "invoice" ? "invoices" : "bills"}/${d.id}`} className="num hover:underline">{d.number}</Link> : "—"}
                    {d?.reference && <span className="text-ink-3"> · {d.reference}</span>}
                  </td>
                  <td className="num py-2 text-ink-2">{d ? dmy(d.date) : ""}</td>
                  <td className="num py-2 text-right">{money(a.amount)}</td>
                </tr>
              ))}
              {unallocated > 0.004 && (
                <tr><td className="py-2 text-ink-3" colSpan={2}>On account (advance)</td><td className="num py-2 text-right text-ink-3">{money(unallocated)}</td></tr>
              )}
            </tbody>
          </table>
        )}
        <div className="mt-16 grid grid-cols-3 gap-10 text-[12px] text-ink-2">
          <div className="border-t border-ink-3 pt-1.5">Prepared by</div>
          <div className="border-t border-ink-3 pt-1.5">Approved by</div>
          <div className="border-t border-ink-3 pt-1.5">{isR ? "Customer" : "Receiver"} signature</div>
        </div>
      </div>
      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title={`Delete ${p.number}?`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(false)}>Keep it</Button>
            <Button variant="danger" onClick={() => { remove("payments", p.id); router.push(`/money/${slug}`); }}>Delete</Button>
          </>
        }
      >
        <p className="text-sm text-ink-2">The {isR ? "invoices" : "bills"} it settled will show as unpaid again.</p>
      </Modal>
    </>
  );
}
