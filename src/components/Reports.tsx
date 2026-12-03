"use client";

import { useMemo, type ReactNode } from "react";
import Link from "next/link";
import { Download, Printer } from "lucide-react";
import { useBooks, useEntries } from "@/lib/store";
import { aging, balanceSheet, docTotals, isPosted, lineCalc, profitAndLoss, runStock, trialBalance, vatReturn, type Section } from "@/lib/ledger";
import { dmy, money, r2 } from "@/lib/format";
import { emirateName } from "@/lib/uae";
import { sourceHref } from "@/lib/docmeta";
import { downloadCsv } from "@/lib/csv";
import { Button, Money, PageHeader } from "./ui";
import { PeriodPicker, usePeriod } from "./Period";

// ---------------------------------------------------------------------------
// Frame
// ---------------------------------------------------------------------------

function ReportFrame({ title, period, picker, onExport, children }: { title: string; period: string; picker: ReactNode; onExport?: () => void; children: ReactNode }) {
  const { company } = useBooks();
  return (
    <>
      <PageHeader
        back="/reports"
        title={title}
        actions={
          <>
            {picker}
            {onExport && <Button onClick={onExport}><Download size={15} /> Excel</Button>}
            <Button onClick={() => window.print()}><Printer size={15} /> Print</Button>
          </>
        }
      />
      <div className="print-sheet rounded-lg border border-line bg-surface">
        <div className="border-b border-line px-6 py-4">
          <p className="font-display text-lg font-semibold">{company.legalName || company.name}</p>
          <p className="text-[13px] text-ink-3">{title} · {period}{company.vatRegistered ? ` · TRN ${company.trn}` : ""}</p>
        </div>
        {children}
      </div>
    </>
  );
}

function SectionRows({ sections, title, total, link = true }: { sections: Section[]; title: string; total: number; link?: boolean }) {
  return (
    <>
      <tr><td colSpan={2} className="bg-paper/60 pt-4 text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-2">{title}</td></tr>
      {sections.map((s) => (
        <SectionBlock key={s.group} s={s} link={link} multi={sections.length > 1} />
      ))}
      <tr><td className="font-semibold">Total {title.toLowerCase()}</td><td className="r num font-semibold">{money(total, { brackets: true })}</td></tr>
    </>
  );
}

function SectionBlock({ s, link, multi }: { s: Section; link: boolean; multi: boolean }) {
  return (
    <>
      {multi && <tr><td colSpan={2} className="pt-3 text-[13px] font-medium text-ink-2">{s.group}</td></tr>}
      {s.rows.map((r) => (
        <tr key={r.account.id}>
          <td className="pl-8 text-[13.5px]">{link ? <Link href={`/accounts/${r.account.id}`} className="hover:underline">{r.account.name}</Link> : r.account.name}</td>
          <td className="r num">{money(r.amount, { brackets: true })}</td>
        </tr>
      ))}
      {multi && <tr><td className="pl-8 text-[13px] text-ink-3">Total {s.group.toLowerCase()}</td><td className="r num text-ink-2">{money(s.total, { brackets: true })}</td></tr>}
    </>
  );
}

const periodText = (from: string, to: string) => `${dmy(from)} to ${dmy(to)}`;

// ---------------------------------------------------------------------------
// Profit & loss
// ---------------------------------------------------------------------------

export function ProfitLoss() {
  const { company, data } = useBooks();
  const entries = useEntries();
  const p = usePeriod("this_year");
  const pl = useMemo(() => profitAndLoss(data.accounts, entries, p.from, p.to), [data.accounts, entries, p.from, p.to]);
  const revenue = pl.income.filter((s) => s.group === "Revenue");
  const other = pl.income.filter((s) => s.group !== "Revenue");
  const cos = pl.expense.filter((s) => s.group === "Cost of sales");
  const opex = pl.expense.filter((s) => s.group !== "Cost of sales");
  const margin = pl.revenue ? (pl.grossProfit / pl.revenue) * 100 : 0;
  const exp = () => downloadCsv(`profit-loss-${company.name}`, ["Section", "Account", "Amount"], [
    ...pl.income.flatMap((s) => s.rows.map((r) => [s.group, r.account.name, r.amount])),
    ...pl.expense.flatMap((s) => s.rows.map((r) => [s.group, r.account.name, r.amount])),
    ["", "Gross profit", pl.grossProfit], ["", "Net profit", pl.netProfit],
  ]);
  return (
    <ReportFrame title="Profit & loss" period={periodText(p.from, p.to)} picker={<PeriodPicker p={p} />} onExport={exp}>
      <table className="tbl">
        <tbody>
          <SectionRows sections={revenue} title="Revenue" total={pl.revenue} />
          <SectionRows sections={cos} title="Cost of sales" total={pl.cos} />
          <tr className="bg-brand-soft/60"><td className="font-semibold">Gross profit <span className="ml-2 text-[12px] font-normal text-ink-3">{margin.toFixed(1)}% margin</span></td><td className="r num font-semibold">{money(pl.grossProfit, { brackets: true })}</td></tr>
          {other.length > 0 && <SectionRows sections={other} title="Other income" total={pl.otherIncome} />}
          <SectionRows sections={opex} title="Expenses" total={pl.opex} />
        </tbody>
        <tfoot>
          <tr><td className="text-[15px]">Net profit {pl.netProfit < 0 && "(loss)"}</td><td className={`r num text-[15px] ${pl.netProfit < 0 ? "text-bad" : ""}`}>AED {money(pl.netProfit, { brackets: true })}</td></tr>
        </tfoot>
      </table>
    </ReportFrame>
  );
}

// ---------------------------------------------------------------------------
// Balance sheet
// ---------------------------------------------------------------------------

export function BalanceSheet() {
  const { company, data } = useBooks();
  const entries = useEntries();
  const p = usePeriod("this_month");
  const bs = useMemo(() => balanceSheet(data.accounts, entries, p.to), [data.accounts, entries, p.to]);
  const diff = r2(bs.totalAssets - bs.totalLiabilities - bs.totalEquity);
  const exp = () => downloadCsv(`balance-sheet-${company.name}`, ["Section", "Group", "Account", "Amount"], [
    ...bs.assets.flatMap((s) => s.rows.map((r) => ["Assets", s.group, r.account.name, r.amount])),
    ...bs.liabilities.flatMap((s) => s.rows.map((r) => ["Liabilities", s.group, r.account.name, r.amount])),
    ...bs.equity.flatMap((s) => s.rows.map((r) => ["Equity", s.group, r.account.name, r.amount])),
    ["Equity", "", "Profit to date", bs.profitToDate],
  ]);
  return (
    <ReportFrame title="Balance sheet" period={`As at ${dmy(p.to)}`} picker={<PeriodPicker p={p} single />} onExport={exp}>
      <table className="tbl">
        <tbody>
          <SectionRows sections={bs.assets} title="Assets" total={bs.totalAssets} />
          <SectionRows sections={bs.liabilities} title="Liabilities" total={bs.totalLiabilities} />
          <tr><td colSpan={2} className="bg-paper/60 pt-4 text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-2">Equity</td></tr>
          {bs.equity.flatMap((s) => s.rows).map((r) => (
            <tr key={r.account.id}><td className="pl-8 text-[13.5px]"><Link className="hover:underline" href={`/accounts/${r.account.id}`}>{r.account.name}</Link></td><td className="r num">{money(r.amount, { brackets: true })}</td></tr>
          ))}
          <tr><td className="pl-8 text-[13.5px]">Profit to date (not yet closed)</td><td className="r num">{money(bs.profitToDate, { brackets: true })}</td></tr>
          <tr><td className="font-semibold">Total equity</td><td className="r num font-semibold">{money(bs.totalEquity, { brackets: true })}</td></tr>
        </tbody>
        <tfoot>
          <tr><td>Liabilities + equity</td><td className="r num">AED {money(bs.totalLiabilities + bs.totalEquity, { brackets: true })}</td></tr>
        </tfoot>
      </table>
      <p className={`border-t border-line px-6 py-3 text-[13px] ${diff === 0 ? "text-ok" : "text-bad"}`}>{diff === 0 ? "Balanced: assets equal liabilities plus equity." : `Out of balance by ${money(diff)}.`}</p>
    </ReportFrame>
  );
}

// ---------------------------------------------------------------------------
// Trial balance
// ---------------------------------------------------------------------------

export function TrialBalance() {
  const { company, data } = useBooks();
  const entries = useEntries();
  const p = usePeriod("this_month");
  const rows = useMemo(() => trialBalance(data.accounts, entries, p.to), [data.accounts, entries, p.to]);
  const dr = r2(rows.reduce((s, r) => s + r.debit, 0));
  const cr = r2(rows.reduce((s, r) => s + r.credit, 0));
  return (
    <ReportFrame title="Trial balance" period={`As at ${dmy(p.to)}`} picker={<PeriodPicker p={p} single />} onExport={() => downloadCsv(`trial-balance-${company.name}`, ["Code", "Account", "Debit", "Credit"], rows.map((r) => [r.account.code, r.account.name, r.debit, r.credit]))}>
      <table className="tbl">
        <thead><tr><th style={{ width: 90 }}>Code</th><th>Account</th><th className="r">Debit</th><th className="r">Credit</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.account.id}>
              <td className="num text-[13px] text-ink-2">{r.account.code}</td>
              <td><Link href={`/accounts/${r.account.id}`} className="hover:underline">{r.account.name}</Link></td>
              <td className="r"><Money value={r.debit} dashZero={false} className={r.debit ? "" : "text-transparent"} /></td>
              <td className="r"><Money value={r.credit} dashZero={false} className={r.credit ? "" : "text-transparent"} /></td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr><td colSpan={2}>Total {dr === cr ? <span className="ml-2 text-[12px] font-normal text-ok">Balanced</span> : <span className="ml-2 text-[12px] font-normal text-bad">Difference {money(dr - cr)}</span>}</td><td className="r num">{money(dr)}</td><td className="r num">{money(cr)}</td></tr></tfoot>
      </table>
    </ReportFrame>
  );
}

// ---------------------------------------------------------------------------
// VAT return
// ---------------------------------------------------------------------------

function VatBox({ no, label, amount, vat, strong, muted }: { no: string; label: string; amount?: number; vat?: number; strong?: boolean; muted?: boolean }) {
  return (
    <tr className={strong ? "bg-paper/60" : ""}>
      <td className="num w-14 text-[13px] text-ink-3">{no}</td>
      <td className={`${strong ? "font-semibold" : ""} ${muted ? "text-ink-3" : ""}`}>{label}</td>
      <td className="r num">{amount === undefined ? "" : money(amount, { brackets: true })}</td>
      <td className={`r num ${strong ? "font-semibold" : ""}`}>{vat === undefined ? "" : money(vat, { brackets: true })}</td>
    </tr>
  );
}

export function VatReturnReport() {
  const { company, data } = useBooks();
  const p = usePeriod("last_quarter");
  const v = useMemo(() => vatReturn(company, data, p.from, p.to), [company, data, p.from, p.to]);
  if (!company.vatRegistered) {
    return (
      <ReportFrame title="VAT return (VAT 201)" period="" picker={null}>
        <p className="px-6 py-10 text-sm text-ink-2">This company isn&apos;t VAT registered. Turn VAT on in <Link className="text-brand underline" href="/settings">Settings</Link> once you have a TRN.</p>
      </ReportFrame>
    );
  }
  const exp = () => downloadCsv(`vat-return-${p.from}-${p.to}`, ["Box", "Description", "Amount (AED)", "VAT (AED)"], [
    ...v.byEmirate.map((e, i) => [`1${"abcdefg"[i]}`, `Standard rated supplies in ${emirateName(e.emirate)}`, e.amount, e.vat]),
    ["4", "Zero rated supplies", v.zeroRated, ""], ["5", "Exempt supplies", v.exempt, ""],
    ["8", "Totals", v.totalSales.amount, v.totalSales.vat], ["9", "Standard rated expenses", v.expenses.amount, v.expenses.vat],
    ["11", "Totals", v.expenses.amount, v.expenses.vat], ["12", "Total value of due tax", "", v.dueTax], ["13", "Total value of recoverable tax", "", v.recoverable], ["14", "Payable tax for the period", "", v.payable],
  ]);
  return (
    <ReportFrame title="VAT return (VAT 201)" period={periodText(p.from, p.to)} picker={<PeriodPicker p={p} />} onExport={exp}>
      <table className="tbl">
        <thead><tr><th>Box</th><th>VAT on sales and all other outputs</th><th className="r">Amount (AED)</th><th className="r">VAT amount (AED)</th></tr></thead>
        <tbody>
          {v.byEmirate.map((e, i) => <VatBox key={e.emirate} no={`1${"abcdefg"[i]}`} label={`Standard rated supplies in ${emirateName(e.emirate)}`} amount={e.amount} vat={e.vat} />)}
          <VatBox no="2" label="Tax refunds provided to tourists" amount={0} vat={0} muted />
          <VatBox no="3" label="Supplies subject to the reverse charge" amount={0} vat={0} muted />
          <VatBox no="4" label="Zero rated supplies" amount={v.zeroRated} />
          <VatBox no="5" label="Exempt supplies" amount={v.exempt} />
          <VatBox no="6" label="Goods imported into the UAE" amount={0} vat={0} muted />
          <VatBox no="8" label="Totals" amount={v.totalSales.amount} vat={v.totalSales.vat} strong />
        </tbody>
        <thead><tr><th /><th>VAT on expenses and all other inputs</th><th /><th /></tr></thead>
        <tbody>
          <VatBox no="9" label="Standard rated expenses" amount={v.expenses.amount} vat={v.expenses.vat} />
          <VatBox no="10" label="Supplies subject to the reverse charge" amount={0} vat={0} muted />
          <VatBox no="11" label="Totals" amount={v.expenses.amount} vat={v.expenses.vat} strong />
        </tbody>
        <thead><tr><th /><th>Net VAT due</th><th /><th /></tr></thead>
        <tbody>
          <VatBox no="12" label="Total value of due tax for the period" vat={v.dueTax} />
          <VatBox no="13" label="Total value of recoverable tax for the period" vat={v.recoverable} />
        </tbody>
        <tfoot>
          <tr><td className="num text-ink-3">14</td><td>{v.payable >= 0 ? "Payable tax for the period" : "Refundable tax for the period"}</td><td /><td className="r num text-[15px]">AED {money(Math.abs(v.payable))}</td></tr>
        </tfoot>
      </table>
      <p className="border-t border-line px-6 py-3 text-[12.5px] text-ink-3">
        Worked out from posted invoices, credit notes, POS sales and bills dated in the period. Boxes 2, 3, 6 and 10 (tourist refunds, reverse charge, imports) aren&apos;t tracked yet. Check them before you file on EmaraTax. The return is due 28 days after the period ends.
      </p>
    </ReportFrame>
  );
}

// ---------------------------------------------------------------------------
// Aging
// ---------------------------------------------------------------------------

export function AgingReport({ kind }: { kind: "customer" | "supplier" }) {
  const { company, data } = useBooks();
  const p = usePeriod("this_month");
  const rows = useMemo(() => aging(company, data, kind, p.to), [company, data, kind, p.to]);
  const tot = rows.reduce((s, r) => ({ current: s.current + r.current, d30: s.d30 + r.d30, d60: s.d60 + r.d60, d90: s.d90 + r.d90, over90: s.over90 + r.over90, total: s.total + r.total }), { current: 0, d30: 0, d60: 0, d90: 0, over90: 0, total: 0 });
  const title = kind === "customer" ? "Receivables aging" : "Payables aging";
  return (
    <ReportFrame title={title} period={`As at ${dmy(p.to)}`} picker={<PeriodPicker p={p} single />} onExport={() => downloadCsv(`${kind === "customer" ? "receivables" : "payables"}-aging`, ["Name", "Not due", "1-30", "31-60", "61-90", "90+", "Total"], rows.map((r) => [r.name, r.current, r.d30, r.d60, r.d90, r.over90, r.total]))}>
      <table className="tbl">
        <thead><tr><th>{kind === "customer" ? "Customer" : "Supplier"}</th><th className="r">Not yet due</th><th className="r">1–30 days</th><th className="r">31–60</th><th className="r">61–90</th><th className="r">Over 90</th><th className="r">Total</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.partyId}>
              <td><Link href={`/parties/${kind}s/${r.partyId}`} className="font-medium hover:underline">{r.name}</Link></td>
              <td className="r"><Money value={r.current} /></td>
              <td className="r"><Money value={r.d30} /></td>
              <td className="r"><Money value={r.d60} /></td>
              <td className="r"><Money value={r.d90} className={r.d90 ? "text-warn" : ""} /></td>
              <td className="r"><Money value={r.over90} className={r.over90 ? "font-medium text-bad" : ""} /></td>
              <td className="r"><Money value={r.total} strong /></td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-ink-3">Nothing outstanding.</td></tr>}
        </tbody>
        <tfoot><tr><td>Total</td>{[tot.current, tot.d30, tot.d60, tot.d90, tot.over90, tot.total].map((v, i) => <td key={i} className="r num">{money(v)}</td>)}</tr></tfoot>
      </table>
    </ReportFrame>
  );
}

// ---------------------------------------------------------------------------
// Sales analysis
// ---------------------------------------------------------------------------

export function SalesByCustomer() {
  const { company, data } = useBooks();
  const p = usePeriod("this_year");
  const vatOn = company.vatRegistered;
  const rows = useMemo(() => {
    const m = new Map<string, { name: string; count: number; net: number; vat: number; total: number }>();
    for (const d of data.docs) {
      if (!isPosted(d) || d.date < p.from || d.date > p.to || !["invoice", "pos", "credit_note"].includes(d.kind)) continue;
      const key = d.partyId ?? "walkin";
      const name = data.parties.find((x) => x.id === d.partyId)?.name ?? "Walk-in (POS)";
      const t = docTotals(d, vatOn);
      const sign = d.kind === "credit_note" ? -1 : 1;
      const cur = m.get(key) ?? { name, count: 0, net: 0, vat: 0, total: 0 };
      cur.count += d.kind === "credit_note" ? 0 : 1;
      cur.net += sign * t.net;
      cur.vat += sign * t.vat;
      cur.total += sign * t.total;
      m.set(key, cur);
    }
    return [...m.entries()].map(([id, v]) => ({ id, ...v })).sort((a, b) => b.net - a.net);
  }, [data, p.from, p.to, vatOn]);
  const total = r2(rows.reduce((s, r) => s + r.net, 0));
  return (
    <ReportFrame title="Sales by customer" period={periodText(p.from, p.to)} picker={<PeriodPicker p={p} />} onExport={() => downloadCsv("sales-by-customer", ["Customer", "Documents", "Net", "VAT", "Total"], rows.map((r) => [r.name, r.count, r2(r.net), r2(r.vat), r2(r.total)]))}>
      <table className="tbl">
        <thead><tr><th>Customer</th><th className="r">Invoices</th><th className="r">Share</th><th className="r">Net sales</th>{vatOn && <th className="r">VAT</th>}<th className="r">Total</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="font-medium">{r.id === "walkin" ? r.name : <Link className="hover:underline" href={`/parties/customers/${r.id}`}>{r.name}</Link>}</td>
              <td className="r num">{r.count}</td>
              <td className="r"><span className="inline-flex items-center gap-2"><span className="h-1.5 rounded-full bg-[var(--color-series-1)]" style={{ width: `${Math.max(2, (r.net / Math.max(total, 1)) * 80)}px` }} /><span className="num w-12 text-[13px] text-ink-2">{((r.net / Math.max(total, 1)) * 100).toFixed(1)}%</span></span></td>
              <td className="r"><Money value={r.net} strong /></td>
              {vatOn && <td className="r"><Money value={r.vat} className="text-ink-2" /></td>}
              <td className="r"><Money value={r.total} /></td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr><td>Total</td><td className="r num">{rows.reduce((s, r) => s + r.count, 0)}</td><td /><td className="r num">{money(total)}</td>{vatOn && <td className="r num">{money(rows.reduce((s, r) => s + r.vat, 0))}</td>}<td className="r num">{money(rows.reduce((s, r) => s + r.total, 0))}</td></tr></tfoot>
      </table>
    </ReportFrame>
  );
}

export function SalesByItem() {
  const { company, data } = useBooks();
  const p = usePeriod("this_year");
  const vatOn = company.vatRegistered;
  const rows = useMemo(() => {
    const st = runStock(company, data);
    const m = new Map<string, { name: string; unit: string; qty: number; net: number; cost: number }>();
    for (const d of data.docs) {
      if (!isPosted(d) || d.date < p.from || d.date > p.to || !["invoice", "pos", "credit_note"].includes(d.kind)) continue;
      const sign = d.kind === "credit_note" ? -1 : 1;
      for (const l of d.lines) {
        const it = l.itemId ? data.items.find((i) => i.id === l.itemId) : undefined;
        const key = it?.id ?? `free:${l.description}`;
        const cur = m.get(key) ?? { name: it?.name ?? l.description, unit: it?.unit ?? "", qty: 0, net: 0, cost: 0 };
        cur.qty += sign * l.qty;
        cur.net += sign * lineCalc(l, vatOn).net;
        if (it?.trackStock) cur.cost += sign * l.qty * (st.avgCost[it.id] ?? it.costPrice);
        m.set(key, cur);
      }
    }
    return [...m.entries()].map(([id, v]) => ({ id, ...v, margin: v.net ? ((v.net - v.cost) / v.net) * 100 : 0 })).sort((a, b) => b.net - a.net);
  }, [company, data, p.from, p.to, vatOn]);
  return (
    <ReportFrame title="Sales by item" period={periodText(p.from, p.to)} picker={<PeriodPicker p={p} />} onExport={() => downloadCsv("sales-by-item", ["Item", "Qty", "Net sales", "Est. cost", "Margin %"], rows.map((r) => [r.name, r2(r.qty), r2(r.net), r2(r.cost), r2(r.margin)]))}>
      <table className="tbl">
        <thead><tr><th>Item</th><th className="r">Quantity</th><th className="r">Net sales</th><th className="r">Est. cost</th><th className="r">Gross margin</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="font-medium">{r.id.startsWith("free:") ? r.name : <Link href={`/items/${r.id}`} className="hover:underline">{r.name}</Link>}</td>
              <td className="r num">{r2(r.qty)} <span className="text-xs text-ink-3">{r.unit}</span></td>
              <td className="r"><Money value={r.net} strong /></td>
              <td className="r"><Money value={r.cost} className="text-ink-2" /></td>
              <td className="r num text-[13px]">{r.cost ? `${r.margin.toFixed(1)}%` : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t border-line px-6 py-3 text-[12.5px] text-ink-3">Cost uses today&apos;s average cost, so margins are a close estimate. The P&amp;L uses the exact cost at the time of each sale.</p>
    </ReportFrame>
  );
}

// ---------------------------------------------------------------------------
// Stock
// ---------------------------------------------------------------------------

export function StockSummary() {
  const { company, data } = useBooks();
  const p = usePeriod("this_month");
  const st = useMemo(() => runStock(company, data, p.to), [company, data, p.to]);
  const rows = data.items.filter((i) => i.trackStock).map((i) => ({ i, qty: r2(st.qty[i.id] ?? 0), value: st.value[i.id] ?? 0, avg: st.avgCost[i.id] ?? i.costPrice })).sort((a, b) => b.value - a.value);
  const total = r2(rows.reduce((s, r) => s + r.value, 0));
  return (
    <ReportFrame title="Stock summary" period={`As at ${dmy(p.to)}`} picker={<PeriodPicker p={p} single />} onExport={() => downloadCsv("stock-summary", ["Code", "Item", "Qty", "Unit", "Avg cost", "Value"], rows.map((r) => [r.i.sku, r.i.name, r.qty, r.i.unit, r2(r.avg), r2(r.value)]))}>
      <table className="tbl">
        <thead><tr><th>Code</th><th>Item</th><th className="r">On hand</th><th className="r">Avg cost</th><th className="r">Value</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.i.id}>
              <td className="num text-[13px] text-ink-2">{r.i.sku}</td>
              <td><Link href={`/items/${r.i.id}`} className="font-medium hover:underline">{r.i.name}</Link></td>
              <td className="r num">{r.qty} <span className="text-xs text-ink-3">{r.i.unit}</span></td>
              <td className="r"><Money value={r.avg} className="text-ink-2" /></td>
              <td className="r"><Money value={r.value} strong /></td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr><td colSpan={4}>Total stock value</td><td className="r num">AED {money(total)}</td></tr></tfoot>
      </table>
    </ReportFrame>
  );
}

// ---------------------------------------------------------------------------
// Day book
// ---------------------------------------------------------------------------

export function DayBook() {
  const { data } = useBooks();
  const entries = useEntries();
  const p = usePeriod("this_month");
  const accounts = useMemo(() => new Map(data.accounts.map((a) => [a.id, a])), [data.accounts]);
  const parties = useMemo(() => new Map(data.parties.map((x) => [x.id, x.name])), [data.parties]);
  const rows = entries.filter((e) => e.date >= p.from && e.date <= p.to);
  return (
    <ReportFrame title="Day book" period={periodText(p.from, p.to)} picker={<PeriodPicker p={p} />} onExport={() => downloadCsv("daybook", ["Date", "Document", "Account", "Party", "Details", "Debit", "Credit"], rows.map((e) => [e.date, e.source.number, accounts.get(e.accountId)?.name ?? "", e.partyId ? parties.get(e.partyId) ?? "" : "", e.memo, e.debit, e.credit]))}>
      <table className="tbl">
        <thead><tr><th>Date</th><th>Document</th><th>Account</th><th>Details</th><th className="r">Debit</th><th className="r">Credit</th></tr></thead>
        <tbody>
          {rows.slice(-600).reverse().map((e, i) => {
            const href = sourceHref(e);
            return (
              <tr key={i}>
                <td className="num text-[13px] text-ink-2">{dmy(e.date)}</td>
                <td className="num text-[13px]">{href ? <Link className="hover:underline" href={href}>{e.source.number}</Link> : e.source.number}</td>
                <td className="text-[13px]">{accounts.get(e.accountId)?.name}{e.partyId && <span className="block text-xs text-ink-3">{parties.get(e.partyId)}</span>}</td>
                <td className="max-w-[300px] truncate text-[13px] text-ink-2">{e.memo}</td>
                <td className="r num">{e.debit ? money(e.debit) : ""}</td>
                <td className="r num">{e.credit ? money(e.credit) : ""}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot><tr><td colSpan={4}>Total</td><td className="r num">{money(rows.reduce((s, e) => s + e.debit, 0))}</td><td className="r num">{money(rows.reduce((s, e) => s + e.credit, 0))}</td></tr></tfoot>
      </table>
    </ReportFrame>
  );
}
