"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeftRight, Plus } from "lucide-react";
import { useBooks, useEntries, useStore } from "@/lib/store";
import { naturalBalance } from "@/lib/ledger";
import { addDays, dmy, money, r2, today, uid } from "@/lib/format";
import { Button, Card, Field, Input, Modal, PageHeader, Select } from "@/components/ui";

export default function BankingPage() {
  const { data } = useBooks();
  const entries = useEntries();
  const upsert = useStore((s) => s.upsert);
  const nextNumber = useStore((s) => s.nextNumber);
  const [transfer, setTransfer] = useState(false);
  const [adding, setAdding] = useState(false);
  const cashAccounts = data.accounts.filter((a) => a.isCashOrBank && !a.archived);
  const [t, setT] = useState({ from: cashAccounts[0]?.id ?? "", to: cashAccounts[1]?.id ?? "", amount: "", date: today(), memo: "Cash deposited to bank" });
  const [newAcc, setNewAcc] = useState({ name: "", code: "" });

  const view = useMemo(() => {
    const ids = new Set(cashAccounts.map((a) => a.id));
    const in30 = addDays(today(), -30);
    return cashAccounts.map((a) => {
      const mine = entries.filter((e) => e.accountId === a.id);
      return {
        a,
        balance: naturalBalance(a, entries),
        in30: r2(mine.filter((e) => e.date >= in30).reduce((s, e) => s + e.debit, 0)),
        out30: r2(mine.filter((e) => e.date >= in30).reduce((s, e) => s + e.credit, 0)),
        recent: mine.slice(-8).reverse(),
        ids,
      };
    });
  }, [cashAccounts, entries]);

  const doTransfer = () => {
    const amount = Number(t.amount);
    if (!amount || t.from === t.to) return;
    upsert("journals", {
      id: uid(), number: nextNumber("journal"), date: t.date, memo: t.memo || "Transfer", createdAt: new Date().toISOString(),
      lines: [
        { id: uid(), accountId: t.to, debit: amount, credit: 0, memo: "" },
        { id: uid(), accountId: t.from, debit: 0, credit: amount, memo: "" },
      ],
    });
    setTransfer(false);
    setT({ ...t, amount: "" });
  };

  const addAccount = () => {
    if (!newAcc.name.trim()) return;
    const code = newAcc.code || String(1010 + data.accounts.filter((a) => a.isCashOrBank).length);
    upsert("accounts", { id: uid(), code, name: newAcc.name.trim(), type: "asset", group: "Cash and bank", isCashOrBank: true });
    setAdding(false);
    setNewAcc({ name: "", code: "" });
  };

  const total = r2(view.reduce((s, v) => s + v.balance, 0));

  return (
    <>
      <PageHeader
        title="Cash & bank"
        sub={<>Total across all accounts: <span className="num font-medium text-ink">AED {money(total)}</span></>}
        actions={
          <>
            <Button onClick={() => setAdding(true)}><Plus size={15} /> Add bank account</Button>
            <Button variant="primary" onClick={() => setTransfer(true)}><ArrowLeftRight size={15} /> Transfer</Button>
          </>
        }
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {view.map(({ a, balance, in30, out30, recent }) => (
          <Card key={a.id} pad={false}>
            <div className="px-5 pt-4">
              <p className="text-[13px] text-ink-3">{a.code} · {a.name}</p>
              <p className={`num mt-1 text-2xl font-semibold ${balance < 0 ? "text-bad" : ""}`}>{money(balance)}</p>
              <p className="mt-1 text-xs text-ink-3">Last 30 days: <span className="num text-ok">+{money(in30)}</span> · <span className="num">−{money(out30)}</span></p>
            </div>
            <ul className="mt-3 divide-y divide-line border-t border-line">
              {recent.map((e, i) => (
                <li key={i} className="flex items-center gap-3 px-5 py-2 text-[13px]">
                  <span className="num w-[72px] shrink-0 text-ink-3">{dmy(e.date).slice(0, 5)}</span>
                  <span className="min-w-0 flex-1 truncate text-ink-2">{e.memo}</span>
                  <span className={`num ${e.debit ? "text-ok" : ""}`}>{e.debit ? `+${money(e.debit)}` : `−${money(e.credit)}`}</span>
                </li>
              ))}
              {recent.length === 0 && <li className="px-5 py-4 text-[13px] text-ink-3">No movements yet.</li>}
            </ul>
            <Link href={`/accounts/${a.id}`} className="block border-t border-line px-5 py-2.5 text-[13px] text-brand hover:bg-paper/60">Full ledger →</Link>
          </Card>
        ))}
      </div>

      <Modal open={transfer} onClose={() => setTransfer(false)} title="Move money between accounts" footer={<><Button variant="ghost" onClick={() => setTransfer(false)}>Cancel</Button><Button variant="primary" onClick={doTransfer}>Record transfer</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="From"><Select value={t.from} onChange={(e) => setT({ ...t, from: e.target.value })}>{cashAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
          <Field label="To"><Select value={t.to} onChange={(e) => setT({ ...t, to: e.target.value })}>{cashAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
          <Field label="Amount (AED)"><Input type="number" step="0.01" value={t.amount} onChange={(e) => setT({ ...t, amount: e.target.value })} autoFocus /></Field>
          <Field label="Date"><Input type="date" value={t.date} onChange={(e) => setT({ ...t, date: e.target.value })} /></Field>
          <Field label="Memo" className="sm:col-span-2"><Input value={t.memo} onChange={(e) => setT({ ...t, memo: e.target.value })} /></Field>
        </div>
        {t.from === t.to && <p className="mt-3 text-sm text-bad">Choose two different accounts.</p>}
      </Modal>
      <Modal open={adding} onClose={() => setAdding(false)} title="Add a bank or cash account" footer={<><Button variant="ghost" onClick={() => setAdding(false)}>Cancel</Button><Button variant="primary" onClick={addAccount}>Add account</Button></>}>
        <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
          <Field label="Name"><Input value={newAcc.name} onChange={(e) => setNewAcc({ ...newAcc, name: e.target.value })} placeholder="e.g. ADCB – USD account, Petty cash" autoFocus /></Field>
          <Field label="Code"><Input value={newAcc.code} onChange={(e) => setNewAcc({ ...newAcc, code: e.target.value })} className="num" placeholder="auto" /></Field>
        </div>
      </Modal>
    </>
  );
}
