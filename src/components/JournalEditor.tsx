"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import type { Journal, JournalLine } from "@/lib/types";
import { useBooks, useStore } from "@/lib/store";
import { money, r2, today, uid } from "@/lib/format";
import { Button, Card, Field, Input, PageHeader, Select } from "./ui";

const blank = (): JournalLine => ({ id: uid(), accountId: "", debit: 0, credit: 0, memo: "" });

export function JournalEditor({ existing }: { existing?: Journal }) {
  const { data } = useBooks();
  const upsert = useStore((s) => s.upsert);
  const nextNumber = useStore((s) => s.nextNumber);
  const peekNumber = useStore((s) => s.peekNumber);
  const router = useRouter();
  const [j, setJ] = useState<Journal>(() => existing ?? { id: uid(), number: "", date: today(), memo: "", lines: [blank(), blank()], createdAt: new Date().toISOString() });
  const [err, setErr] = useState("");
  const accounts = [...data.accounts].filter((a) => !a.archived).sort((a, b) => a.code.localeCompare(b.code));
  const setLine = (id: string, p: Partial<JournalLine>) => setJ((s) => ({ ...s, lines: s.lines.map((l) => (l.id === id ? { ...l, ...p } : l)) }));

  const dr = r2(j.lines.reduce((s, l) => s + (l.debit || 0), 0));
  const cr = r2(j.lines.reduce((s, l) => s + (l.credit || 0), 0));
  const diff = r2(dr - cr);

  const save = () => {
    setErr("");
    const lines = j.lines.filter((l) => l.accountId && (l.debit || l.credit));
    if (lines.length < 2) return setErr("A journal needs at least two lines with amounts.");
    if (lines.some((l) => l.debit && l.credit)) return setErr("A line can have a debit or a credit, not both.");
    if (diff !== 0) return setErr(`Debits and credits differ by ${money(Math.abs(diff))}.`);
    for (const l of lines) {
      const a = data.accounts.find((x) => x.id === l.accountId);
      if ((a?.system === "receivable" || a?.system === "payable") && !l.partyId) return setErr(`Choose the ${a.system === "receivable" ? "customer" : "supplier"} on the ${a.name} line.`);
    }
    const rec = { ...j, lines, number: j.number || nextNumber("journal") };
    upsert("journals", rec);
    router.push(`/journals/${rec.id}`);
  };

  return (
    <>
      <PageHeader
        back={existing ? `/journals/${existing.id}` : "/journals"}
        title={existing ? `Edit journal ${existing.number}` : "New journal entry"}
        sub={existing ? undefined : <>For accruals, depreciation, corrections and opening balances. Will be numbered <span className="num text-ink-2">{peekNumber("journal")}</span>.</>}
      />
      <Card>
        <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
          <Field label="Date"><Input type="date" value={j.date} onChange={(e) => setJ({ ...j, date: e.target.value })} /></Field>
          <Field label="Narration"><Input value={j.memo} onChange={(e) => setJ({ ...j, memo: e.target.value })} placeholder="e.g. Depreciation for the month" /></Field>
        </div>
      </Card>
      <Card className="mt-4" pad={false}>
        <div className="overflow-x-auto">
          <table className="tbl min-w-[820px]">
            <thead><tr><th style={{ width: 280 }}>Account</th><th style={{ width: 200 }}>Customer / supplier</th><th>Line memo</th><th className="r" style={{ width: 130 }}>Debit</th><th className="r" style={{ width: 130 }}>Credit</th><th style={{ width: 40 }} /></tr></thead>
            <tbody>
              {j.lines.map((l) => {
                const a = data.accounts.find((x) => x.id === l.accountId);
                const partyKind = a?.system === "receivable" ? "customer" : a?.system === "payable" ? "supplier" : null;
                return (
                  <tr key={l.id}>
                    <td>
                      <Select className="h-8" value={l.accountId} onChange={(e) => setLine(l.id, { accountId: e.target.value, partyId: undefined })}>
                        <option value="">Choose account…</option>
                        {accounts.map((x) => <option key={x.id} value={x.id}>{x.code} · {x.name}</option>)}
                      </Select>
                    </td>
                    <td>
                      {partyKind ? (
                        <Select className="h-8" value={l.partyId ?? ""} onChange={(e) => setLine(l.id, { partyId: e.target.value || undefined })}>
                          <option value="">Choose…</option>
                          {data.parties.filter((p) => p.kind === partyKind).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </Select>
                      ) : <span className="text-[13px] text-ink-3">—</span>}
                    </td>
                    <td><Input className="h-8" value={l.memo} onChange={(e) => setLine(l.id, { memo: e.target.value })} /></td>
                    <td><Input className="h-8" type="number" step="0.01" min={0} value={l.debit || ""} onChange={(e) => setLine(l.id, { debit: Number(e.target.value), credit: 0 })} /></td>
                    <td><Input className="h-8" type="number" step="0.01" min={0} value={l.credit || ""} onChange={(e) => setLine(l.id, { credit: Number(e.target.value), debit: 0 })} /></td>
                    <td><button onClick={() => setJ((s) => ({ ...s, lines: s.lines.length > 2 ? s.lines.filter((x) => x.id !== l.id) : s.lines }))} className="rounded p-1.5 text-ink-3 hover:bg-bad-soft hover:text-bad" aria-label="Remove line"><Trash2 size={15} /></button></td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3}><Button size="sm" onClick={() => setJ((s) => ({ ...s, lines: [...s.lines, blank()] }))}><Plus size={14} /> Add line</Button></td>
                <td className="r num">{money(dr)}</td>
                <td className="r num">{money(cr)}</td>
                <td />
              </tr>
              {diff !== 0 && <tr><td colSpan={3} className="font-normal text-bad">Out of balance</td><td colSpan={2} className="r num text-bad">{money(Math.abs(diff))}</td><td /></tr>}
            </tfoot>
          </table>
        </div>
      </Card>
      {err && <p className="mt-3 text-sm text-bad">{err}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={() => router.back()}>Cancel</Button>
        <Button variant="primary" onClick={save} disabled={diff !== 0}>Save journal</Button>
      </div>
    </>
  );
}
