"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { Allocation, Payment } from "@/lib/types";
import { useBooks, useStore } from "@/lib/store";
import { allocatedByDoc, docOutstanding, isPosted } from "@/lib/ledger";
import { dmy, money, r2, today, uid } from "@/lib/format";
import { Button, Card, Field, Input, PageHeader, Segmented, Select, Textarea } from "./ui";

type Mode = "party" | "other";

export function PaymentEditor({ kind, existing, preselectDoc }: { kind: "receipt" | "payment"; existing?: Payment; preselectDoc?: string }) {
  const { company, data } = useBooks();
  const upsert = useStore((s) => s.upsert);
  const nextNumber = useStore((s) => s.nextNumber);
  const peekNumber = useStore((s) => s.peekNumber);
  const router = useRouter();
  const isReceipt = kind === "receipt";
  const partyKind = isReceipt ? "customer" : "supplier";
  const docKind = isReceipt ? "invoice" : "bill";
  const slug = isReceipt ? "receipts" : "payments";
  const vatOn = company.vatRegistered;

  const cashAccounts = data.accounts.filter((a) => a.isCashOrBank && !a.archived);
  const pre = preselectDoc ? data.docs.find((d) => d.id === preselectDoc) : undefined;

  const [p, setP] = useState<Payment>(() => {
    if (existing) return existing;
    const base: Payment = {
      id: uid(), kind, number: "", date: today(), partyId: pre?.partyId, accountId: cashAccounts.find((a) => a.system === "bank")?.id ?? cashAccounts[0]?.id,
      amount: 0, method: "bank_transfer", chequeNo: "", chequeDate: "", reference: "", memo: "", allocations: [], createdAt: new Date().toISOString(),
    };
    if (pre) {
      const due = docOutstanding(pre, vatOn, allocatedByDoc(data.payments));
      base.amount = due;
      base.allocations = [{ docId: pre.id, amount: due }];
    }
    return base;
  });
  const [mode, setMode] = useState<Mode>(existing && !existing.partyId ? "other" : "party");
  const [err, setErr] = useState("");
  const set = <K extends keyof Payment>(k: K, v: Payment[K]) => setP((s) => ({ ...s, [k]: v }));

  // Open documents for this party, with what's still due excluding this payment's own allocations
  const openDocs = useMemo(() => {
    if (!p.partyId) return [];
    const others = allocatedByDoc(data.payments.filter((x) => x.id !== p.id));
    return data.docs
      .filter((d) => d.kind === docKind && d.partyId === p.partyId && isPosted(d))
      .map((d) => ({ d, due: docOutstanding(d, vatOn, others) }))
      .filter((x) => x.due > 0.004 || p.allocations.some((a) => a.docId === x.d.id))
      .sort((a, b) => a.d.date.localeCompare(b.d.date));
  }, [data, p.partyId, p.id, p.allocations, docKind, vatOn]);

  const allocated = r2(p.allocations.reduce((a, x) => a + x.amount, 0));
  const unallocated = r2(p.amount - allocated);

  const setAlloc = (docId: string, amount: number) =>
    setP((s) => {
      const rest = s.allocations.filter((a) => a.docId !== docId);
      return { ...s, allocations: amount > 0 ? [...rest, { docId, amount: r2(amount) }] : rest };
    });

  /** Spread the amount over the oldest documents first. */
  const autoAllocate = (amount: number) => {
    let left = amount;
    const allocs: Allocation[] = [];
    for (const { d, due } of openDocs) {
      if (left <= 0) break;
      const take = r2(Math.min(due, left));
      if (take > 0) allocs.push({ docId: d.id, amount: take });
      left = r2(left - take);
    }
    setP((s) => ({ ...s, amount, allocations: allocs }));
  };

  const save = () => {
    setErr("");
    if (!p.accountId) return setErr("Choose the cash or bank account.");
    if (!(p.amount > 0)) return setErr("Enter an amount above zero.");
    if (mode === "party" && !p.partyId) return setErr(`Choose a ${partyKind}.`);
    if (mode === "other" && !p.counterAccountId) return setErr(isReceipt ? "Choose what the money is for (an income account)." : "Choose what the money was spent on.");
    if (allocated > p.amount + 0.004) return setErr("You've allocated more than the amount received.");
    for (const a of p.allocations) {
      const od = openDocs.find((x) => x.d.id === a.docId);
      if (od && a.amount > od.due + 0.004) return setErr(`${od.d.number}: allocation is more than what's due.`);
    }
    const rec: Payment = {
      ...p,
      number: p.number || nextNumber(kind),
      partyId: mode === "party" ? p.partyId : undefined,
      counterAccountId: mode === "other" ? p.counterAccountId : undefined,
      allocations: mode === "party" ? p.allocations : [],
    };
    upsert("payments", rec);
    router.push(`/money/${slug}/${rec.id}`);
  };

  const counterAccounts = data.accounts
    .filter((a) => !a.isCashOrBank && !a.archived && a.system !== "receivable" && a.system !== "payable")
    .filter((a) => (isReceipt ? ["income", "liability", "equity", "asset"].includes(a.type) : ["expense", "liability", "asset", "equity"].includes(a.type)))
    .sort((a, b) => (a.type === (isReceipt ? "income" : "expense") ? -1 : 0) - (b.type === (isReceipt ? "income" : "expense") ? -1 : 0) || a.code.localeCompare(b.code));

  return (
    <>
      <PageHeader
        back={existing ? `/money/${slug}/${existing.id}` : `/money/${slug}`}
        title={existing ? `Edit ${kind} ${existing.number}` : isReceipt ? "Record money received" : "Record money paid"}
        sub={existing ? undefined : <>Will be numbered <span className="num text-ink-2">{peekNumber(kind)}</span></>}
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <Card>
          <div className="mb-4">
            <Segmented<Mode>
              value={mode}
              onChange={setMode}
              options={[
                { value: "party", label: isReceipt ? "From a customer" : "To a supplier" },
                { value: "other", label: isReceipt ? "Other income" : "Expense / other" },
              ]}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {mode === "party" ? (
              <Field label={isReceipt ? "Customer" : "Supplier"} className="sm:col-span-2">
                <Select value={p.partyId ?? ""} onChange={(e) => setP((s) => ({ ...s, partyId: e.target.value || undefined, allocations: [] }))}>
                  <option value="">Choose…</option>
                  {data.parties.filter((x) => x.kind === partyKind).sort((a, b) => a.name.localeCompare(b.name)).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </Select>
              </Field>
            ) : (
              <Field label={isReceipt ? "Income account" : "Spent on"} className="sm:col-span-2" hint={isReceipt ? undefined : "e.g. Rent, DEWA, fuel, salaries payable (for the WPS transfer)."}>
                <Select value={p.counterAccountId ?? ""} onChange={(e) => set("counterAccountId", e.target.value || undefined)}>
                  <option value="">Choose…</option>
                  {counterAccounts.map((a) => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}
                </Select>
              </Field>
            )}
            <Field label="Date">
              <Input type="date" value={p.date} onChange={(e) => set("date", e.target.value)} />
            </Field>
            <Field label="Amount (AED)">
              <Input type="number" step="0.01" min={0} value={p.amount || ""} onChange={(e) => (mode === "party" ? autoAllocate(Number(e.target.value)) : set("amount", Number(e.target.value)))} />
            </Field>
            <Field label={isReceipt ? "Deposited to" : "Paid from"}>
              <Select value={p.accountId} onChange={(e) => set("accountId", e.target.value)}>
                {cashAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </Select>
            </Field>
            <Field label="Method">
              <Select value={p.method} onChange={(e) => set("method", e.target.value as Payment["method"])}>
                <option value="bank_transfer">Bank transfer</option>
                <option value="cheque">Cheque</option>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
              </Select>
            </Field>
            {p.method === "cheque" && (
              <>
                <Field label="Cheque no."><Input value={p.chequeNo} onChange={(e) => set("chequeNo", e.target.value)} className="num" /></Field>
                <Field label="Cheque date" hint="Post-dated cheques: use the date on the cheque."><Input type="date" value={p.chequeDate} onChange={(e) => set("chequeDate", e.target.value)} /></Field>
              </>
            )}
            <Field label="Reference"><Input value={p.reference} onChange={(e) => set("reference", e.target.value)} placeholder="Bank ref., receipt book no." /></Field>
            <Field label="Memo" className="sm:col-span-2"><Textarea rows={2} value={p.memo} onChange={(e) => set("memo", e.target.value)} /></Field>
          </div>
        </Card>

        {mode === "party" && (
          <Card pad={false}>
            <div className="flex items-center justify-between px-5 pt-4">
              <div>
                <h3 className="text-[15px] font-semibold">{isReceipt ? "Apply to invoices" : "Apply to bills"}</h3>
                <p className="text-[13px] text-ink-3">Oldest first. Adjust any line by hand.</p>
              </div>
              {openDocs.length > 0 && <Button size="sm" onClick={() => autoAllocate(r2(openDocs.reduce((a, x) => a + x.due, 0)))}>Settle all</Button>}
            </div>
            {!p.partyId ? (
              <p className="px-5 py-8 text-sm text-ink-3">Choose a {partyKind} to see their open {docKind}s.</p>
            ) : openDocs.length === 0 ? (
              <p className="px-5 py-8 text-sm text-ink-3">No open {docKind}s. The amount will sit on their account as an advance.</p>
            ) : (
              <table className="tbl mt-3">
                <thead>
                  <tr><th>{isReceipt ? "Invoice" : "Bill"}</th><th>Date</th><th className="r">Due</th><th className="r" style={{ width: 130 }}>Apply</th></tr>
                </thead>
                <tbody>
                  {openDocs.map(({ d, due }) => {
                    const cur = p.allocations.find((a) => a.docId === d.id)?.amount ?? 0;
                    return (
                      <tr key={d.id}>
                        <td className="num text-[13px]">{d.number}{d.reference && <span className="block font-sans text-xs text-ink-3">{d.reference}</span>}</td>
                        <td className="num text-[13px] text-ink-2">{dmy(d.date)}</td>
                        <td className="r num">{money(due)}</td>
                        <td><Input className="h-8" type="number" step="0.01" min={0} value={cur || ""} onChange={(e) => setAlloc(d.id, Number(e.target.value))} /></td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr><td colSpan={3}>Allocated</td><td className="r num">{money(allocated)}</td></tr>
                  {unallocated > 0.004 && <tr><td colSpan={3} className="font-normal text-ink-3">Left as advance on account</td><td className="r num font-normal text-ink-3">{money(unallocated)}</td></tr>}
                </tfoot>
              </table>
            )}
          </Card>
        )}
      </div>

      {err && <p className="mt-3 text-sm text-bad">{err}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={() => router.back()}>Cancel</Button>
        <Button variant="primary" onClick={save}>Save {kind}</Button>
      </div>
    </>
  );
}
