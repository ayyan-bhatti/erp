"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useBooks, useEntries } from "@/lib/store";
import { debitNormal, TYPE_LABEL } from "@/lib/coa";
import { dmy, iso, money, r2, today } from "@/lib/format";
import { sourceHref } from "@/lib/docmeta";
import { downloadCsv } from "@/lib/csv";
import { Button, Empty, Field, Input, PageHeader } from "@/components/ui";

export default function LedgerPage() {
  const { id } = useParams<{ id: string }>();
  const { company, data } = useBooks();
  const entries = useEntries();
  const acc = data.accounts.find((a) => a.id === id);
  const now = new Date();
  const [from, setFrom] = useState(iso(new Date(now.getFullYear(), now.getMonth() - 2, 1)));
  const [to, setTo] = useState(today());

  const view = useMemo(() => {
    if (!acc) return null;
    const dn = debitNormal(acc.type);
    const mine = entries.filter((e) => e.accountId === acc.id);
    const opening = r2(mine.filter((e) => e.date < from).reduce((s, e) => s + (dn ? e.debit - e.credit : e.credit - e.debit), 0));
    let run = opening;
    const parties = new Map(data.parties.map((p) => [p.id, p.name]));
    const rows = mine.filter((e) => e.date >= from && e.date <= to).map((e) => {
      run = r2(run + (dn ? e.debit - e.credit : e.credit - e.debit));
      return { e, run, party: e.partyId ? parties.get(e.partyId) : undefined };
    });
    return { opening, rows, closing: run, dr: r2(rows.reduce((s, r) => s + r.e.debit, 0)), cr: r2(rows.reduce((s, r) => s + r.e.credit, 0)) };
  }, [acc, entries, from, to, data.parties]);

  if (!acc || !view) return <Empty title="Account not found" />;

  return (
    <>
      <PageHeader
        back="/accounts"
        title={acc.name}
        sub={<><span className="num">{acc.code}</span> · {TYPE_LABEL[acc.type]} · {acc.group}</>}
        actions={
          <Button onClick={() => downloadCsv(`ledger-${acc.code}-${company.name}`, ["Date", "Document", "Party", "Details", "Debit", "Credit", "Balance"], view.rows.map((r) => [r.e.date, r.e.source.number, r.party ?? "", r.e.memo, r.e.debit, r.e.credit, r.run]))}>
            Excel
          </Button>
        }
      />
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <Field label="From"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-8" /></Field>
        <Field label="To"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-8" /></Field>
      </div>
      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="tbl">
          <thead>
            <tr><th>Date</th><th>Document</th><th>Party</th><th>Details</th><th className="r">Debit</th><th className="r">Credit</th><th className="r">Balance</th></tr>
          </thead>
          <tbody>
            <tr><td className="num text-[13px] text-ink-2">{dmy(from)}</td><td colSpan={5} className="text-ink-3">Opening balance</td><td className="r num font-medium">{money(view.opening, { brackets: true })}</td></tr>
            {view.rows.map((r, i) => {
              const href = sourceHref(r.e);
              return (
                <tr key={i}>
                  <td className="num text-[13px] text-ink-2">{dmy(r.e.date)}</td>
                  <td className="num text-[13px]">{href ? <Link href={href} className="hover:underline">{r.e.source.number}</Link> : r.e.source.number}</td>
                  <td className="text-[13px]">{r.party ?? ""}</td>
                  <td className="max-w-[320px] truncate text-[13px] text-ink-2">{r.e.memo}</td>
                  <td className="r num">{r.e.debit ? money(r.e.debit) : ""}</td>
                  <td className="r num">{r.e.credit ? money(r.e.credit) : ""}</td>
                  <td className="r num">{money(r.run, { brackets: true })}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr><td colSpan={4}>Movement in period</td><td className="r num">{money(view.dr)}</td><td className="r num">{money(view.cr)}</td><td className="r num">{money(view.closing, { brackets: true })}</td></tr>
          </tfoot>
        </table>
      </div>
    </>
  );
}
