"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Employee } from "@/lib/types";
import { useBooks, useStore } from "@/lib/store";
import { money, today, uid } from "@/lib/format";
import { NATIONALITIES } from "@/lib/uae";
import { grossOf } from "@/lib/payroll";
import { Button, Card, CardHeader, Field, Input, PageHeader, Select } from "./ui";

export function blankEmployee(n: number): Employee {
  return {
    id: uid(), code: `EMP-${String(n).padStart(3, "0")}`, name: "", nationality: "Indian", designation: "", department: "", joinDate: today(), status: "active", leftDate: "",
    basic: 0, housing: 0, transport: 0, otherAllowance: 0, phone: "", personId: "", bankRouting: "", iban: "",
    passportNo: "", passportExpiry: "", emiratesId: "", emiratesIdExpiry: "", visaExpiry: "", labourCardExpiry: "", insuranceExpiry: "", annualLeaveDays: 30,
  };
}

export function EmployeeForm({ existing }: { existing?: Employee }) {
  const { data } = useBooks();
  const upsert = useStore((s) => s.upsert);
  const router = useRouter();
  const [e, setE] = useState<Employee>(() => existing ?? blankEmployee(data.employees.length + 1));
  const [err, setErr] = useState("");
  const set = <K extends keyof Employee>(k: K, v: Employee[K]) => setE((s) => ({ ...s, [k]: v }));
  const num = (k: keyof Employee) => (ev: React.ChangeEvent<HTMLInputElement>) => set(k, Number(ev.target.value) as never);
  const txt = (k: keyof Employee) => (ev: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => set(k, ev.target.value as never);

  const save = () => {
    if (!e.name.trim()) return setErr("Name is required.");
    if (!e.joinDate) return setErr("Joining date is required.");
    if (e.personId && !/^\d{14}$/.test(e.personId)) return setErr("MOHRE person ID is 14 digits (or leave it empty for now).");
    if (e.iban && !/^AE\d{21}$/.test(e.iban.replace(/\s/g, ""))) return setErr("A UAE IBAN is AE followed by 21 digits.");
    upsert("employees", { ...e, name: e.name.trim(), iban: e.iban.replace(/\s/g, "").toUpperCase() });
    router.push(`/hr/employees/${e.id}`);
  };

  return (
    <>
      <PageHeader back={existing ? `/hr/employees/${existing.id}` : "/hr/employees"} title={existing ? `Edit ${existing.name}` : "New employee"} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Person" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name (as on passport)" className="sm:col-span-2"><Input value={e.name} onChange={txt("name")} autoFocus /></Field>
            <Field label="Employee code"><Input value={e.code} onChange={txt("code")} className="num" /></Field>
            <Field label="Nationality"><Select value={e.nationality} onChange={txt("nationality")}>{NATIONALITIES.map((n) => <option key={n}>{n}</option>)}</Select></Field>
            <Field label="Designation"><Input value={e.designation} onChange={txt("designation")} /></Field>
            <Field label="Department"><Input value={e.department} onChange={txt("department")} /></Field>
            <Field label="Joining date"><Input type="date" value={e.joinDate} onChange={txt("joinDate")} /></Field>
            <Field label="Mobile"><Input value={e.phone} onChange={txt("phone")} placeholder="+971" /></Field>
            <Field label="Status">
              <Select value={e.status} onChange={txt("status")}><option value="active">Active</option><option value="left">Left the company</option></Select>
            </Field>
            {e.status === "left" && <Field label="Last working day"><Input type="date" value={e.leftDate} onChange={txt("leftDate")} /></Field>}
          </div>
        </Card>
        <Card>
          <CardHeader title="Monthly salary (AED)" sub={<>Gross: <span className="num text-ink">{money(grossOf(e))}</span>. Gratuity is worked out on basic only.</>} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Basic"><Input type="number" step="0.01" min={0} value={e.basic} onChange={num("basic")} /></Field>
            <Field label="Housing allowance"><Input type="number" step="0.01" min={0} value={e.housing} onChange={num("housing")} /></Field>
            <Field label="Transport allowance"><Input type="number" step="0.01" min={0} value={e.transport} onChange={num("transport")} /></Field>
            <Field label="Other allowance"><Input type="number" step="0.01" min={0} value={e.otherAllowance} onChange={num("otherAllowance")} /></Field>
            <Field label="Annual leave (days / year)"><Input type="number" min={0} value={e.annualLeaveDays} onChange={num("annualLeaveDays")} /></Field>
          </div>
          <CardHeader title="WPS" sub="Needed for the salary file your bank uploads to MOHRE." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="MOHRE person ID" hint="14 digits, on the labour card."><Input value={e.personId} onChange={txt("personId")} className="num" inputMode="numeric" /></Field>
            <Field label="Bank routing code" hint="9 digits, from the employee's bank."><Input value={e.bankRouting} onChange={txt("bankRouting")} className="num" inputMode="numeric" /></Field>
            <Field label="IBAN" className="sm:col-span-2"><Input value={e.iban} onChange={txt("iban")} className="num" placeholder="AE00 0000 0000 0000 0000 000" /></Field>
          </div>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="Documents" sub="Mizan warns you 60 days before any of these expire." />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Passport no."><Input value={e.passportNo} onChange={txt("passportNo")} className="num" /></Field>
            <Field label="Passport expiry"><Input type="date" value={e.passportExpiry} onChange={txt("passportExpiry")} /></Field>
            <Field label="Emirates ID"><Input value={e.emiratesId} onChange={txt("emiratesId")} className="num" placeholder="784-xxxx-xxxxxxx-x" /></Field>
            <Field label="Emirates ID expiry"><Input type="date" value={e.emiratesIdExpiry} onChange={txt("emiratesIdExpiry")} /></Field>
            <Field label="Residence visa expiry"><Input type="date" value={e.visaExpiry} onChange={txt("visaExpiry")} /></Field>
            <Field label="Labour card expiry"><Input type="date" value={e.labourCardExpiry} onChange={txt("labourCardExpiry")} /></Field>
            <Field label="Medical insurance expiry"><Input type="date" value={e.insuranceExpiry} onChange={txt("insuranceExpiry")} /></Field>
          </div>
        </Card>
      </div>
      {err && <p className="mt-3 text-sm text-bad">{err}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={() => router.back()}>Cancel</Button>
        <Button variant="primary" onClick={save}>Save employee</Button>
      </div>
    </>
  );
}
