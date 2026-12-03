"use client";

import { useState } from "react";
import type { Item, VatCode } from "@/lib/types";
import { uid } from "@/lib/format";
import { VAT_CODES } from "@/lib/uae";
import { useBooks, useStore } from "@/lib/store";
import { Button, Checkbox, Field, Input, Modal, Segmented, Select } from "./ui";

export function ItemModal({ item, onClose, onSaved }: { item?: Item; onClose: () => void; onSaved?: (i: Item) => void }) {
  const { company, data } = useBooks();
  const upsert = useStore((s) => s.upsert);
  const [it, setIt] = useState<Item>(
    () => item ?? { id: uid(), sku: "", name: "", kind: "goods", unit: "pc", salePrice: 0, costPrice: 0, vat: company.vatRegistered ? "SR" : "OS", trackStock: true, openingQty: 0, reorderLevel: 0, barcode: "" },
  );
  const [err, setErr] = useState("");
  const set = <K extends keyof Item>(k: K, v: Item[K]) => setIt((s) => ({ ...s, [k]: v }));

  const save = () => {
    if (!it.name.trim()) return setErr("Name is required.");
    const sku = it.sku.trim() || it.name.trim().slice(0, 3).toUpperCase() + "-" + String(data.items.length + 1).padStart(3, "0");
    if (data.items.some((x) => x.id !== it.id && x.sku.toLowerCase() === sku.toLowerCase())) return setErr("Another item already uses that code.");
    const rec = { ...it, sku, name: it.name.trim(), trackStock: it.kind === "goods" && it.trackStock };
    upsert("items", rec);
    onSaved?.(rec);
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={item ? "Edit item" : "New item"} width={620} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>Save item</Button></>}>
      <div className="mb-4">
        <Segmented<Item["kind"]> value={it.kind} onChange={(v) => set("kind", v)} options={[{ value: "goods", label: "Product" }, { value: "service", label: "Service" }]} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Name" className="sm:col-span-2"><Input autoFocus value={it.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="Code / SKU" hint="Left empty, one is made for you."><Input value={it.sku} onChange={(e) => set("sku", e.target.value)} className="num" /></Field>
        <Field label="Unit"><Input value={it.unit} onChange={(e) => set("unit", e.target.value)} placeholder="pc, bag, kg, hour" /></Field>
        <Field label="Selling price (excl. VAT)"><Input type="number" step="0.01" min={0} value={it.salePrice} onChange={(e) => set("salePrice", Number(e.target.value))} /></Field>
        <Field label="Purchase cost"><Input type="number" step="0.01" min={0} value={it.costPrice} onChange={(e) => set("costPrice", Number(e.target.value))} /></Field>
        {company.vatRegistered && (
          <Field label="VAT">
            <Select value={it.vat} onChange={(e) => set("vat", e.target.value as VatCode)}>
              {VAT_CODES.map((v) => <option key={v.code} value={v.code}>{v.label}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Barcode" className={company.vatRegistered ? "sm:col-span-2" : "sm:col-span-3"} hint="Scan it at the POS counter."><Input value={it.barcode} onChange={(e) => set("barcode", e.target.value)} className="num" /></Field>
      </div>
      {it.kind === "goods" && (
        <div className="mt-5 rounded-md border border-line bg-paper/60 p-4">
          <Checkbox label="Track stock for this item" hint="Mizan keeps quantity and average cost, and books cost of goods sold on every sale." checked={it.trackStock} onChange={(v) => set("trackStock", v)} />
          {it.trackStock && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Opening quantity" hint="On hand when you started using Mizan, valued at purchase cost.">
                <Input type="number" step="any" value={it.openingQty} onChange={(e) => set("openingQty", Number(e.target.value))} />
              </Field>
              <Field label="Reorder level" hint="Warns you on the dashboard below this."><Input type="number" step="any" min={0} value={it.reorderLevel} onChange={(e) => set("reorderLevel", Number(e.target.value))} /></Field>
            </div>
          )}
        </div>
      )}
      {err && <p className="mt-3 text-sm text-bad">{err}</p>}
    </Modal>
  );
}
