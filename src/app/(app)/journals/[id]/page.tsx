"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Pencil, Printer, Trash2 } from "lucide-react";
import { useBooks, useStore } from "@/lib/store";
import { dmy, money, r2 } from "@/lib/format";
import { Button, Empty, Modal, PageHeader } from "@/components/ui";

export default function JournalPage() {
  const { id } = useParams<{ id: string }>();
  const { company, data } = useBooks();
  const remove = useStore((s) => s.remove);
  const router = useRouter();
  const [del, setDel] = useState(false);
  const j = data.journals.find((x) => x.id === id);
  if (!j) return <Empty title="Not found" />;
  const total = r2(j.lines.reduce((s, l) => s + l.debit, 0));
  return (
    <>
      <PageHeader
        back="/journals"
        title={<>Journal <span className="num font-medium text-ink-2">{j.number}</span></>}
        sub={`${dmy(j.date)}${j.memo ? " · " + j.memo : ""}`}
        actions={
          <>
            <Button href={`/journals/${j.id}/edit`}><Pencil size={15} /> Edit</Button>
            <Button onClick={() => window.print()}><Printer size={15} /> Print</Button>
            <Button variant="ghost" onClick={() => setDel(true)} title="Delete"><Trash2 size={15} /></Button>
          </>
        }
      />
      <div className="print-sheet overflow-hidden rounded-lg border border-line bg-surface">
        <div className="hidden px-5 pt-5 print:block">
          <p className="font-display text-lg font-semibold">{company.legalName || company.name}</p>
          <p className="text-sm">Journal voucher {j.number} · {dmy(j.date)}</p>
          {j.memo && <p className="text-sm">{j.memo}</p>}
        </div>
        <table className="tbl">
          <thead><tr><th>Account</th><th>Party</th><th>Memo</th><th className="r">Debit</th><th className="r">Credit</th></tr></thead>
          <tbody>
            {j.lines.map((l) => {
              const a = data.accounts.find((x) => x.id === l.accountId);
              return (
                <tr key={l.id}>
                  <td><Link href={`/accounts/${l.accountId}`} className="hover:underline"><span className="num text-ink-3">{a?.code}</span> {a?.name}</Link></td>
                  <td className="text-[13px]">{data.parties.find((p) => p.id === l.partyId)?.name ?? ""}</td>
                  <td className="text-[13px] text-ink-2">{l.memo}</td>
                  <td className="r num">{l.debit ? money(l.debit) : ""}</td>
                  <td className="r num">{l.credit ? money(l.credit) : ""}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot><tr><td colSpan={3}>Total</td><td className="r num">{money(total)}</td><td className="r num">{money(total)}</td></tr></tfoot>
        </table>
      </div>
      <Modal open={del} onClose={() => setDel(false)} title={`Delete ${j.number}?`} footer={<><Button variant="ghost" onClick={() => setDel(false)}>Keep</Button><Button variant="danger" onClick={() => { remove("journals", j.id); router.push("/journals"); }}>Delete</Button></>}>
        <p className="text-sm text-ink-2">Its lines come out of the ledger.</p>
      </Modal>
    </>
  );
}
