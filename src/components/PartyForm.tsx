"use client";

import { useState } from "react";
import type { Party, PartyKind, Emirate } from "@/lib/types";
import { uid } from "@/lib/format";
import { EMIRATES, validTrn } from "@/lib/uae";
import { useBooks, useStore } from "@/lib/store";
import { Button, Field, Input, Modal, Select, Textarea } from "./ui";

export function blankParty(kind: PartyKind, emirate: Emirate): Party {
  return { id: uid(), kind, name: "", contact: "", trn: "", emirate, phone: "", email: "", address: "", creditDays: 30, openingBalance: 0, createdAt: new Date().toISOString() };
}

export function PartyModal({ open, onClose, kind, party, onSaved }: { open: boolean; onClose: () => void; kind: PartyKind; party?: Party; onSaved?: (p: Party) => void }) {
  const { company } = useBooks();
  const upsert = useStore((s) => s.upsert);
  const [p, setP] = useState<Party>(() => party ?? blankParty(kind, company.emirate));
  const [err, setErr] = useState("");
  const set = <K extends keyof Party>(k: K, v: Party[K]) => setP((s) => ({ ...s, [k]: v }));
  const label = kind === "customer" ? "customer" : "supplier";

  const save = () => {
    if (!p.name.trim()) return setErr("Name is required.");
    if (p.trn && !validTrn(p.trn)) return setErr("TRN must be 15 digits (or leave it empty).");
    const rec = { ...p, name: p.name.trim(), trn: p.trn.replace(/\s/g, "") };
    upsert("parties", rec);
    onSaved?.(rec);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={party ? `Edit ${label}` : `New ${label}`}
      width={600}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save}>Save {label}</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" className="sm:col-span-2">
          <Input autoFocus value={p.name} onChange={(e) => set("name", e.target.value)} placeholder={kind === "customer" ? "e.g. Gulf Crest Contracting LLC" : "e.g. Emirates Cement Distributors"} />
        </Field>
        <Field label="Contact person">
          <Input value={p.contact} onChange={(e) => set("contact", e.target.value)} />
        </Field>
        <Field label="TRN" hint="Needed on tax invoices over AED 10,000 to VAT-registered buyers.">
          <Input value={p.trn} onChange={(e) => set("trn", e.target.value)} inputMode="numeric" className="num" placeholder="15 digits" />
        </Field>
        <Field label="Phone">
          <Input value={p.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+971" />
        </Field>
        <Field label="Email">
          <Input type="email" value={p.email} onChange={(e) => set("email", e.target.value)} />
        </Field>
        <Field label="Emirate" hint={kind === "customer" ? "Sets the place of supply on the VAT return." : undefined}>
          <Select value={p.emirate} onChange={(e) => set("emirate", e.target.value as Emirate)}>
            {EMIRATES.map((em) => <option key={em.code} value={em.code}>{em.name}</option>)}
          </Select>
        </Field>
        <Field label="Credit terms (days)">
          <Input type="number" min={0} value={p.creditDays} onChange={(e) => set("creditDays", Number(e.target.value))} />
        </Field>
        <Field label="Address" className="sm:col-span-2">
          <Textarea rows={2} value={p.address} onChange={(e) => set("address", e.target.value)} />
        </Field>
        <Field label="Opening balance (AED)" hint={kind === "customer" ? "What they already owed you when you started using Mizan." : "What you already owed them when you started using Mizan."}>
          <Input type="number" step="0.01" value={p.openingBalance} onChange={(e) => set("openingBalance", Number(e.target.value))} />
        </Field>
      </div>
      {err && <p className="mt-3 text-sm text-bad">{err}</p>}
    </Modal>
  );
}
