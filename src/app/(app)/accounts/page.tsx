"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Plus } from "lucide-react";
import type { AccountType } from "@/lib/types";
import { useBooks, useEntries, useStore } from "@/lib/store";
import { naturalBalance } from "@/lib/ledger";
import { TYPE_LABEL } from "@/lib/coa";
import { uid } from "@/lib/format";
import { Button, Field, Input, Modal, Money, PageHeader, Select } from "@/components/ui";

const ORDER: AccountType[] = ["asset", "liability", "equity", "income", "expense"];

export default function AccountsPage() {
  const { data } = useBooks();
  const entries = useEntries();
  const upsert = useStore((s) => s.upsert);
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ code: "", name: "", type: "expense" as AccountType, group: "Operating expenses" });
  const [err, setErr] = useState("");

  const groups = useMemo(() => {
    return ORDER.map((type) => ({
      type,
      rows: data.accounts
        .filter((a) => a.type === type)
        .sort((a, b) => a.code.localeCompare(b.code))
        .map((a) => ({ a, bal: naturalBalance(a, entries) })),
    }));
  }, [data.accounts, entries]);

  const existingGroups = [...new Set(data.accounts.filter((a) => a.type === f.type).map((a) => a.group))];

  const save = () => {
    if (!f.code.trim() || !f.name.trim()) return setErr("Code and name are both needed.");
    if (data.accounts.some((a) => a.code === f.code.trim())) return setErr("That code is taken.");
    upsert("accounts", { id: uid(), code: f.code.trim(), name: f.name.trim(), type: f.type, group: f.group.trim() || TYPE_LABEL[f.type] });
    setAdding(false);
    setF({ ...f, code: "", name: "" });
  };

  return (
    <>
      <PageHeader
        title="Chart of accounts"
        sub="Every account in the books, with its balance today. Accounts with a lock are used automatically by invoices, bills and payroll."
        actions={<Button variant="primary" onClick={() => setAdding(true)}><Plus size={15} /> New account</Button>}
      />
      <div className="space-y-4">
        {groups.map((g) => (
          <div key={g.type} className="overflow-hidden rounded-lg border border-line bg-surface">
            <table className="tbl">
              <thead>
                <tr>
                  <th style={{ width: 90 }}>{TYPE_LABEL[g.type]}</th>
                  <th />
                  <th>Group</th>
                  <th className="r">Balance</th>
                </tr>
              </thead>
              <tbody>
                {g.rows.map(({ a, bal }) => (
                  <tr key={a.id} className="clickable" onClick={() => router.push(`/accounts/${a.id}`)}>
                    <td className="num text-[13px] text-ink-2">{a.code}</td>
                    <td><span className="inline-flex items-center gap-1.5 font-medium">{a.name}{a.system && <Lock size={12} className="text-ink-3" aria-label="System account" />}</span></td>
                    <td className="text-[13px] text-ink-3">{a.group}</td>
                    <td className="r"><Money value={bal} brackets /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
      <Modal open={adding} onClose={() => setAdding(false)} title="New account" footer={<><Button variant="ghost" onClick={() => setAdding(false)}>Cancel</Button><Button variant="primary" onClick={save}>Add account</Button></>}>
        <div className="grid gap-4 sm:grid-cols-[110px_1fr]">
          <Field label="Code"><Input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} className="num" autoFocus /></Field>
          <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Staff transport" /></Field>
          <Field label="Type">
            <Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as AccountType, group: "" })}>
              {ORDER.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
            </Select>
          </Field>
          <Field label="Group" hint="Groups are the headings on the P&L and balance sheet.">
            <Input value={f.group} onChange={(e) => setF({ ...f, group: e.target.value })} list="groups" />
            <datalist id="groups">{existingGroups.map((g) => <option key={g} value={g} />)}</datalist>
          </Field>
        </div>
        {err && <p className="mt-3 text-sm text-bad">{err}</p>}
      </Modal>
    </>
  );
}
