"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Upload } from "lucide-react";
import type { Company, CompanyData, Emirate } from "@/lib/types";
import { useBooks, useStore } from "@/lib/store";
import { EMIRATES, validTrn } from "@/lib/uae";
import { downloadText } from "@/lib/csv";
import { today } from "@/lib/format";
import { LICENSE, isLocked } from "@/lib/license";
import { Button, Card, CardHeader, Checkbox, Field, Input, Modal, PageHeader, Select, Textarea } from "@/components/ui";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function SettingsPage() {
  const { company, data } = useBooks();
  const updateCompany = useStore((s) => s.updateCompany);
  const replaceData = useStore((s) => s.replaceData);
  const locked = isLocked();
  const router = useRouter();
  const [c, setC] = useState<Company>(company);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState("");
  const [pending, setPending] = useState<{ company: Company; data: CompanyData } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = <K extends keyof Company>(k: K, v: Company[K]) => { setC((s) => ({ ...s, [k]: v })); setSaved(false); };
  const txt = (k: keyof Company) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(k, e.target.value as never);

  const save = () => {
    setErr("");
    if (!c.name.trim()) return setErr("Trading name is required.");
    if (c.vatRegistered && !validTrn(c.trn)) return setErr("TRN must be 15 digits.");
    updateCompany({ ...c, trn: c.trn.replace(/\s/g, ""), ...(locked ? { legalName: LICENSE.company } : {}) });
    setSaved(true);
  };

  const backup = () => downloadText(`mizan-backup-${company.name.replace(/\W+/g, "-").toLowerCase()}-${today()}.json`, JSON.stringify({ app: "mizan", version: 1, company, data }, null, 2), "application/json");

  const restore = async (f: File) => {
    try {
      const parsed = JSON.parse(await f.text()) as { app?: string; company: Company; data: CompanyData };
      if (parsed.app !== "mizan" || !parsed.company || !parsed.data?.accounts) throw new Error("bad");
      setPending(parsed);
    } catch {
      setErr("That file isn't a Mizan backup.");
    }
  };

  return (
    <>
      <PageHeader title="Settings" sub={company.name} actions={<Button variant="primary" onClick={save}>{saved ? "Saved" : "Save changes"}</Button>} />
      {err && <p className="mb-4 text-sm text-bad">{err}</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Company" sub="Printed on every invoice, voucher and report." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Trading name"><Input value={c.name} onChange={txt("name")} /></Field>
            <Field label="Legal name" hint={locked ? "Fixed by your licence." : undefined}><Input value={locked ? LICENSE.company : c.legalName} onChange={txt("legalName")} disabled={locked} /></Field>
            <Field label="Address" className="sm:col-span-2"><Textarea rows={2} value={c.address} onChange={txt("address")} /></Field>
            <Field label="Phone"><Input value={c.phone} onChange={txt("phone")} /></Field>
            <Field label="Email"><Input value={c.email} onChange={txt("email")} /></Field>
            <Field label="Emirate"><Select value={c.emirate} onChange={(e) => set("emirate", e.target.value as Emirate)}>{EMIRATES.map((e) => <option key={e.code} value={e.code}>{e.name}</option>)}</Select></Field>
            <Field label="Trade licence no."><Input value={c.licenseNo} onChange={txt("licenseNo")} /></Field>
            <Field label="Financial year starts"><Select value={c.fyStartMonth} onChange={(e) => set("fyStartMonth", Number(e.target.value))}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</Select></Field>
          </div>
        </Card>
        <div className="space-y-4">
          <Card>
            <CardHeader title="VAT" />
            <Checkbox label="Registered for VAT" hint="Adds VAT to documents, prints TRN, and turns on the VAT 201 return." checked={c.vatRegistered} onChange={(v) => set("vatRegistered", v)} />
            {c.vatRegistered && <Field label="TRN" className="mt-4"><Input value={c.trn} onChange={txt("trn")} className="num" inputMode="numeric" /></Field>}
          </Card>
          <Card>
            <CardHeader title="WPS" sub="Goes into the SCR line of the salary file." />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="MOHRE establishment ID" hint="13 digits."><Input value={c.molId} onChange={txt("molId")} className="num" inputMode="numeric" /></Field>
              <Field label="Employer bank routing code" hint="9 digits."><Input value={c.employerBankRouting} onChange={txt("employerBankRouting")} className="num" inputMode="numeric" /></Field>
            </div>
          </Card>
        </div>
        <Card>
          <CardHeader title="Invoice printing" />
          <div className="space-y-4">
            <Field label="Bank details" hint="Shown at the foot of invoices and in WhatsApp messages."><Textarea rows={2} value={c.bankDetails} onChange={txt("bankDetails")} placeholder="Bank · A/C no. · IBAN" /></Field>
            <Field label="Terms / footer"><Textarea rows={3} value={c.invoiceFooter} onChange={txt("invoiceFooter")} placeholder="e.g. Goods once sold are returnable within 7 days with the original invoice." /></Field>
          </div>
        </Card>
        <Card>
          <CardHeader title="Your data" sub="Until the cloud database is connected, this company lives only in this browser. Take a backup regularly." />
          <div className="flex flex-wrap gap-2">
            <Button onClick={backup}><Download size={15} /> Download backup</Button>
            <Button onClick={() => fileRef.current?.click()}><Upload size={15} /> Restore from backup</Button>
            <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && restore(e.target.files[0])} />
          </div>
          <p className="mt-3 text-[13px] text-ink-3">
            {data.docs.length} documents · {data.payments.length} receipts and payments · {data.parties.length} customers and suppliers · {data.employees.length} employees
          </p>
        </Card>
      </div>
      <Modal
        open={!!pending}
        onClose={() => setPending(null)}
        title="Restore this backup?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPending(null)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                if (!pending) return;
                const { id: _id, ...profile } = pending.company;
                void _id;
                replaceData(pending.data, locked ? { ...profile, legalName: LICENSE.company } : profile);
                setPending(null);
                router.push("/dashboard");
              }}
            >
              Replace current books
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-2">
          Everything currently in {company.name} will be replaced with the backup
          {pending ? ` of ${pending.company.name} (${pending.data.docs.length} documents)` : ""}. Download a backup of the current books first if you might need them.
        </p>
      </Modal>
    </>
  );
}
