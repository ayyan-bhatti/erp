// The posting engine. Nothing here is stored: every report is derived from the source
// documents, so the books can never drift out of balance with the invoices behind them.

import type { Account, Company, CompanyData, Doc, DocLine, Emirate, ID, Item, Payment, SystemKey } from "./types";
import { r2, daysBetween, today } from "./format";
import { vatRate } from "./uae";
import { debitNormal } from "./coa";

// ---------------------------------------------------------------------------
// Document maths
// ---------------------------------------------------------------------------

export interface LineCalc {
  gross: number; // qty * rate
  discount: number;
  net: number; // taxable value
  vat: number;
  total: number;
}

export function lineCalc(l: DocLine, vatOn: boolean): LineCalc {
  const gross = r2((l.qty || 0) * (l.rate || 0));
  const discount = r2(l.discount || 0);
  const net = r2(gross - discount);
  const vat = vatOn ? r2(net * vatRate(l.vat)) : 0;
  return { gross, discount, net, vat, total: r2(net + vat) };
}

export interface DocTotals {
  gross: number;
  discount: number;
  net: number;
  vat: number;
  total: number;
}

export function docTotals(d: Pick<Doc, "lines">, vatOn: boolean): DocTotals {
  const t = { gross: 0, discount: 0, net: 0, vat: 0, total: 0 };
  for (const l of d.lines) {
    const c = lineCalc(l, vatOn);
    t.gross += c.gross;
    t.discount += c.discount;
    t.net += c.net;
    t.vat += c.vat;
    t.total += c.total;
  }
  return { gross: r2(t.gross), discount: r2(t.discount), net: r2(t.net), vat: r2(t.vat), total: r2(t.total) };
}

/** Does this document hit the books? */
export const isPosted = (d: Doc) => d.status === "posted" && d.kind !== "quotation";

// ---------------------------------------------------------------------------
// Entries
// ---------------------------------------------------------------------------

export interface Entry {
  date: string;
  accountId: ID;
  partyId?: ID;
  debit: number;
  credit: number;
  memo: string;
  source: { type: "doc" | "payment" | "journal" | "payroll" | "opening" | "adjustment"; id: ID; number: string; kind?: string };
}

export function sysAccount(accounts: Account[], key: SystemKey): Account {
  const a = accounts.find((x) => x.system === key);
  if (!a) throw new Error(`Missing system account: ${key}`);
  return a;
}

// ---- Stock: weighted average cost, processed in date order -----------------

export interface StockMove {
  date: string;
  itemId: ID;
  qty: number; // + in, - out
  unitCost?: number; // known for inflows from bills / opening
  sourceId: ID;
  sourceType: "opening" | "bill" | "sale" | "return" | "adjustment";
  order: number;
}

export interface StockResult {
  qty: Record<ID, number>;
  value: Record<ID, number>;
  avgCost: Record<ID, number>;
  /** Cost of the goods that left on each sale / adjustment (keyed by source id). */
  costOf: Record<ID, number>;
}

export function stockMoves(company: Company, data: CompanyData): StockMove[] {
  const tracked = new Map(data.items.filter((i) => i.kind === "goods" && i.trackStock).map((i) => [i.id, i]));
  const moves: StockMove[] = [];
  const openDate = company.createdAt.slice(0, 10);
  let order = 0;
  for (const it of tracked.values()) {
    if (it.openingQty) moves.push({ date: openDate, itemId: it.id, qty: it.openingQty, unitCost: it.costPrice, sourceId: "open:" + it.id, sourceType: "opening", order: order++ });
  }
  const vatOn = company.vatRegistered;
  for (const d of data.docs) {
    if (!isPosted(d)) continue;
    for (const l of d.lines) {
      if (!l.itemId || !tracked.has(l.itemId) || !l.qty) continue;
      if (d.kind === "bill") {
        const c = lineCalc(l, vatOn);
        moves.push({ date: d.date, itemId: l.itemId, qty: l.qty, unitCost: c.net / l.qty, sourceId: d.id, sourceType: "bill", order: order++ });
      } else if (d.kind === "invoice" || d.kind === "pos") {
        moves.push({ date: d.date, itemId: l.itemId, qty: -l.qty, sourceId: d.id, sourceType: "sale", order: order++ });
      } else if (d.kind === "credit_note") {
        moves.push({ date: d.date, itemId: l.itemId, qty: l.qty, sourceId: d.id, sourceType: "return", order: order++ });
      }
    }
  }
  for (const a of data.adjustments) {
    if (tracked.has(a.itemId)) moves.push({ date: a.date, itemId: a.itemId, qty: a.qty, sourceId: a.id, sourceType: "adjustment", order: order++ });
  }
  // Inflows first on the same day so a same-day purchase can be sold.
  const rank = (m: StockMove) => (m.qty > 0 ? 0 : 1);
  return moves.sort((a, b) => a.date.localeCompare(b.date) || rank(a) - rank(b) || a.order - b.order);
}

export function runStock(company: Company, data: CompanyData, upTo?: string): StockResult {
  const qty: Record<ID, number> = {};
  const value: Record<ID, number> = {};
  const costOf: Record<ID, number> = {};
  const items = new Map(data.items.map((i) => [i.id, i]));
  for (const m of stockMoves(company, data)) {
    if (upTo && m.date > upTo) break;
    const q = qty[m.itemId] ?? 0;
    const v = value[m.itemId] ?? 0;
    const avg = q > 0 ? v / q : items.get(m.itemId)?.costPrice ?? 0;
    if (m.qty > 0) {
      const unit = m.unitCost ?? avg;
      qty[m.itemId] = q + m.qty;
      value[m.itemId] = v + m.qty * unit;
      if (m.sourceType === "return" || m.sourceType === "adjustment") costOf[m.sourceId] = r2((costOf[m.sourceId] ?? 0) - m.qty * unit);
    } else {
      const out = -m.qty;
      const cost = out * avg;
      qty[m.itemId] = q - out;
      value[m.itemId] = v - cost;
      costOf[m.sourceId] = r2((costOf[m.sourceId] ?? 0) + cost);
    }
  }
  const avgCost: Record<ID, number> = {};
  for (const id of Object.keys(qty)) avgCost[id] = qty[id] > 0 ? value[id] / qty[id] : items.get(id)?.costPrice ?? 0;
  for (const id of Object.keys(value)) value[id] = r2(value[id]);
  return { qty, value, avgCost, costOf };
}

// ---- Build all ledger entries ---------------------------------------------

function incomeAccountFor(l: DocLine, item: Item | undefined, accounts: Account[]) {
  if (l.accountId) return l.accountId;
  if (item?.kind === "service") return sysAccount(accounts, "service_income").id;
  return sysAccount(accounts, "sales").id;
}

export function buildEntries(company: Company, data: CompanyData): Entry[] {
  const { accounts } = data;
  const A = (k: SystemKey) => sysAccount(accounts, k).id;
  const items = new Map(data.items.map((i) => [i.id, i]));
  const vatOn = company.vatRegistered;
  const stock = runStock(company, data);
  const out: Entry[] = [];
  const push = (e: Entry) => {
    if (r2(e.debit) === 0 && r2(e.credit) === 0) return;
    out.push({ ...e, debit: r2(e.debit), credit: r2(e.credit) });
  };
  const openDate = company.createdAt.slice(0, 10);

  // Opening balances
  for (const p of data.parties) {
    if (!p.openingBalance) continue;
    const src = { type: "opening" as const, id: p.id, number: "Opening" };
    if (p.kind === "customer") {
      push({ date: openDate, accountId: A("receivable"), partyId: p.id, debit: p.openingBalance, credit: 0, memo: "Opening balance", source: src });
      push({ date: openDate, accountId: A("opening_equity"), debit: 0, credit: p.openingBalance, memo: `Opening – ${p.name}`, source: src });
    } else {
      push({ date: openDate, accountId: A("payable"), partyId: p.id, debit: 0, credit: p.openingBalance, memo: "Opening balance", source: src });
      push({ date: openDate, accountId: A("opening_equity"), debit: p.openingBalance, credit: 0, memo: `Opening – ${p.name}`, source: src });
    }
  }
  for (const it of data.items) {
    if (it.kind !== "goods" || !it.trackStock || !it.openingQty) continue;
    const v = it.openingQty * it.costPrice;
    const src = { type: "opening" as const, id: it.id, number: "Opening stock" };
    push({ date: openDate, accountId: A("inventory"), debit: v, credit: 0, memo: `Opening stock – ${it.name}`, source: src });
    push({ date: openDate, accountId: A("opening_equity"), debit: 0, credit: v, memo: `Opening stock – ${it.name}`, source: src });
  }

  // Documents
  for (const d of data.docs) {
    if (!isPosted(d)) continue;
    const src = { type: "doc" as const, id: d.id, number: d.number, kind: d.kind };
    const t = docTotals(d, vatOn);
    const sign = d.kind === "credit_note" ? -1 : 1;
    const isSale = d.kind === "invoice" || d.kind === "pos" || d.kind === "credit_note";

    if (isSale) {
      // Customer side
      if (d.kind === "pos") {
        const tenders = d.tenders?.length ? d.tenders : [{ accountId: A("cash"), amount: t.total, method: "cash" as const }];
        let paid = 0;
        for (const tn of tenders) {
          paid += tn.amount;
          push({ date: d.date, accountId: tn.accountId, debit: tn.amount, credit: 0, memo: `POS ${d.number}`, source: src });
        }
        const due = r2(t.total - paid);
        if (due !== 0) push({ date: d.date, accountId: A("receivable"), partyId: d.partyId, debit: Math.max(due, 0), credit: Math.max(-due, 0), memo: `POS ${d.number} on account`, source: src });
      } else {
        push({ date: d.date, accountId: A("receivable"), partyId: d.partyId, debit: sign > 0 ? t.total : 0, credit: sign < 0 ? t.total : 0, memo: `${d.kind === "credit_note" ? "Credit note" : "Invoice"} ${d.number}`, source: src });
      }
      // Income lines
      for (const l of d.lines) {
        const c = lineCalc(l, vatOn);
        const acc = incomeAccountFor(l, l.itemId ? items.get(l.itemId) : undefined, accounts);
        push({ date: d.date, accountId: acc, debit: sign < 0 ? c.net : 0, credit: sign > 0 ? c.net : 0, memo: l.description, source: src });
      }
      if (t.vat) push({ date: d.date, accountId: A("vat_output"), debit: sign < 0 ? t.vat : 0, credit: sign > 0 ? t.vat : 0, memo: `Output VAT ${d.number}`, source: src });
      // Cost of goods (negative cost on credit notes = goods back on the shelf)
      const cost = stock.costOf[d.id] ?? 0;
      if (cost) {
        const dr = cost > 0 ? A("cogs") : A("inventory");
        const cr = cost > 0 ? A("inventory") : A("cogs");
        push({ date: d.date, accountId: dr, debit: Math.abs(cost), credit: 0, memo: `Cost of goods ${d.number}`, source: src });
        push({ date: d.date, accountId: cr, debit: 0, credit: Math.abs(cost), memo: `Cost of goods ${d.number}`, source: src });
      }
    } else if (d.kind === "bill") {
      for (const l of d.lines) {
        const c = lineCalc(l, vatOn);
        const it = l.itemId ? items.get(l.itemId) : undefined;
        const acc = it && it.kind === "goods" && it.trackStock ? A("inventory") : l.accountId ?? A("purchases");
        push({ date: d.date, accountId: acc, debit: c.net, credit: 0, memo: l.description, source: src });
      }
      if (t.vat) push({ date: d.date, accountId: A("vat_input"), debit: t.vat, credit: 0, memo: `Input VAT ${d.number}`, source: src });
      push({ date: d.date, accountId: A("payable"), partyId: d.partyId, debit: 0, credit: t.total, memo: `Bill ${d.number}${d.reference ? " / " + d.reference : ""}`, source: src });
    }
  }

  // Stock adjustments
  for (const a of data.adjustments) {
    const cost = stock.costOf[a.id] ?? 0; // + = stock went out
    if (!cost) continue;
    const src = { type: "adjustment" as const, id: a.id, number: "Stock adj." };
    push({ date: a.date, accountId: cost > 0 ? A("cogs") : A("inventory"), debit: Math.abs(cost), credit: 0, memo: a.reason || "Stock adjustment", source: src });
    push({ date: a.date, accountId: cost > 0 ? A("inventory") : A("cogs"), debit: 0, credit: Math.abs(cost), memo: a.reason || "Stock adjustment", source: src });
  }

  // Receipts & payments
  for (const p of data.payments) {
    const src = { type: "payment" as const, id: p.id, number: p.number, kind: p.kind };
    const other = p.partyId ? (p.kind === "receipt" ? A("receivable") : A("payable")) : p.counterAccountId;
    if (!other) continue;
    const memo = p.memo || (p.kind === "receipt" ? "Receipt" : "Payment") + ` ${p.number}`;
    if (p.kind === "receipt") {
      push({ date: p.date, accountId: p.accountId, debit: p.amount, credit: 0, memo, source: src });
      push({ date: p.date, accountId: other, partyId: p.partyId, debit: 0, credit: p.amount, memo, source: src });
    } else {
      push({ date: p.date, accountId: other, partyId: p.partyId, debit: p.amount, credit: 0, memo, source: src });
      push({ date: p.date, accountId: p.accountId, debit: 0, credit: p.amount, memo, source: src });
    }
  }

  // Journals
  for (const j of data.journals) {
    const src = { type: "journal" as const, id: j.id, number: j.number };
    for (const l of j.lines) push({ date: j.date, accountId: l.accountId, partyId: l.partyId, debit: l.debit, credit: l.credit, memo: l.memo || j.memo, source: src });
  }

  // Payroll
  for (const run of data.payroll) {
    if (run.status !== "posted") continue;
    const [y, m] = run.month.split("-").map(Number);
    const last = new Date(y, m, 0).getDate();
    const date = `${run.month}-${String(last).padStart(2, "0")}`;
    const src = { type: "payroll" as const, id: run.id, number: `Payroll ${run.month}` };
    let gross = 0, ded = 0;
    for (const l of run.lines) {
      gross += l.basic + l.allowances + l.overtime;
      ded += l.deductions;
    }
    push({ date, accountId: A("salaries"), debit: gross, credit: 0, memo: `Salaries ${run.month}`, source: src });
    if (ded) push({ date, accountId: A("staff_advances"), debit: 0, credit: ded, memo: `Deductions ${run.month}`, source: src });
    push({ date, accountId: A("salaries_payable"), debit: 0, credit: gross - ded, memo: `Net pay ${run.month}`, source: src });
  }

  return out.sort((a, b) => a.date.localeCompare(b.date));
}

// ---------------------------------------------------------------------------
// Balances & settlement
// ---------------------------------------------------------------------------

/** Natural-sign balance: positive means the account holds what it normally holds. */
export function naturalBalance(acc: Account, entries: Entry[], from?: string, to?: string) {
  let dr = 0, cr = 0;
  for (const e of entries) {
    if (e.accountId !== acc.id) continue;
    if (from && e.date < from) continue;
    if (to && e.date > to) continue;
    dr += e.debit;
    cr += e.credit;
  }
  return r2(debitNormal(acc.type) ? dr - cr : cr - dr);
}

/** How much of each document has been settled by receipts/payments. */
export function allocatedByDoc(payments: Payment[]): Record<ID, number> {
  const m: Record<ID, number> = {};
  for (const p of payments) for (const a of p.allocations) m[a.docId] = r2((m[a.docId] ?? 0) + a.amount);
  return m;
}

export type PayState = "paid" | "partial" | "unpaid" | "overdue";

export function docOutstanding(d: Doc, vatOn: boolean, allocated: Record<ID, number>) {
  const total = docTotals(d, vatOn).total;
  return r2(total - (allocated[d.id] ?? 0));
}

export function payState(d: Doc, vatOn: boolean, allocated: Record<ID, number>, asOf = today()): PayState {
  const total = docTotals(d, vatOn).total;
  const due = docOutstanding(d, vatOn, allocated);
  if (due <= 0.004) return "paid";
  if (d.dueDate && d.dueDate < asOf) return "overdue";
  return due < total ? "partial" : "unpaid";
}

/** Party balance from the control account. Customers: + they owe us. Suppliers: + we owe them. */
export function partyBalance(partyId: ID, kind: "customer" | "supplier", accounts: Account[], entries: Entry[], to?: string) {
  const ctrl = sysAccount(accounts, kind === "customer" ? "receivable" : "payable");
  let dr = 0, cr = 0;
  for (const e of entries) {
    if (e.accountId !== ctrl.id || e.partyId !== partyId) continue;
    if (to && e.date > to) continue;
    dr += e.debit;
    cr += e.credit;
  }
  return r2(kind === "customer" ? dr - cr : cr - dr);
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

export interface TBRow { account: Account; debit: number; credit: number }

export function trialBalance(accounts: Account[], entries: Entry[], to?: string): TBRow[] {
  const sums = new Map<ID, { dr: number; cr: number }>();
  for (const e of entries) {
    if (to && e.date > to) continue;
    const s = sums.get(e.accountId) ?? { dr: 0, cr: 0 };
    s.dr += e.debit;
    s.cr += e.credit;
    sums.set(e.accountId, s);
  }
  return accounts
    .map((account) => {
      const s = sums.get(account.id) ?? { dr: 0, cr: 0 };
      const net = r2(s.dr - s.cr);
      return { account, debit: net > 0 ? net : 0, credit: net < 0 ? -net : 0 };
    })
    .filter((r) => r.debit || r.credit)
    .sort((a, b) => a.account.code.localeCompare(b.account.code));
}

export interface Section { group: string; rows: { account: Account; amount: number }[]; total: number }

function sections(accounts: Account[], entries: Entry[], type: Account["type"], from?: string, to?: string): Section[] {
  const groups = new Map<string, Section>();
  for (const a of accounts.filter((x) => x.type === type).sort((x, y) => x.code.localeCompare(y.code))) {
    const amount = naturalBalance(a, entries, from, to);
    if (!amount) continue;
    const g = groups.get(a.group) ?? { group: a.group, rows: [], total: 0 };
    g.rows.push({ account: a, amount });
    g.total = r2(g.total + amount);
    groups.set(a.group, g);
  }
  return [...groups.values()];
}

export function profitAndLoss(accounts: Account[], entries: Entry[], from: string, to: string) {
  const income = sections(accounts, entries, "income", from, to);
  const expense = sections(accounts, entries, "expense", from, to);
  const sum = (s: Section[]) => r2(s.reduce((a, b) => a + b.total, 0));
  const revenue = sum(income.filter((s) => s.group === "Revenue"));
  const otherIncome = sum(income.filter((s) => s.group !== "Revenue"));
  const cos = sum(expense.filter((s) => s.group === "Cost of sales"));
  const opex = sum(expense.filter((s) => s.group !== "Cost of sales"));
  const grossProfit = r2(revenue - cos);
  const netProfit = r2(grossProfit + otherIncome - opex);
  return { income, expense, revenue, otherIncome, cos, opex, grossProfit, netProfit };
}

export function balanceSheet(accounts: Account[], entries: Entry[], asAt: string) {
  const assets = sections(accounts, entries, "asset", undefined, asAt);
  const liabilities = sections(accounts, entries, "liability", undefined, asAt);
  const equity = sections(accounts, entries, "equity", undefined, asAt);
  const pl = profitAndLoss(accounts, entries, "0000-01-01", asAt).netProfit;
  const sum = (s: Section[]) => r2(s.reduce((a, b) => a + b.total, 0));
  const totalAssets = sum(assets);
  const totalLiabilities = sum(liabilities);
  const totalEquity = r2(sum(equity) + pl);
  return { assets, liabilities, equity, profitToDate: pl, totalAssets, totalLiabilities, totalEquity };
}

export interface VatReturn {
  byEmirate: { emirate: Emirate; amount: number; vat: number }[];
  zeroRated: number;
  exempt: number;
  totalSales: { amount: number; vat: number };
  expenses: { amount: number; vat: number };
  dueTax: number;
  recoverable: number;
  payable: number;
}

/** FTA VAT 201 boxes, computed straight from posted documents in the period. */
export function vatReturn(company: Company, data: CompanyData, from: string, to: string): VatReturn {
  const vatOn = company.vatRegistered;
  const parties = new Map(data.parties.map((p) => [p.id, p]));
  const byEm = new Map<Emirate, { amount: number; vat: number }>();
  let zeroRated = 0, exempt = 0, expAmt = 0, expVat = 0;
  for (const d of data.docs) {
    if (!isPosted(d) || d.date < from || d.date > to) continue;
    const sign = d.kind === "credit_note" ? -1 : 1;
    for (const l of d.lines) {
      const c = lineCalc(l, vatOn);
      if (d.kind === "bill") {
        if (l.vat === "SR") {
          expAmt += c.net;
          expVat += c.vat;
        }
        continue;
      }
      if (l.vat === "SR") {
        const em = d.placeOfSupply || (d.partyId && parties.get(d.partyId)?.emirate) || company.emirate;
        const cur = byEm.get(em) ?? { amount: 0, vat: 0 };
        cur.amount += sign * c.net;
        cur.vat += sign * c.vat;
        byEm.set(em, cur);
      } else if (l.vat === "ZR") zeroRated += sign * c.net;
      else if (l.vat === "EX") exempt += sign * c.net;
    }
  }
  const order: Emirate[] = ["AUH", "DXB", "SHJ", "AJM", "UAQ", "RAK", "FUJ"];
  const byEmirate = order.map((e) => ({ emirate: e, amount: r2(byEm.get(e)?.amount ?? 0), vat: r2(byEm.get(e)?.vat ?? 0) }));
  const sAmt = r2(byEmirate.reduce((a, b) => a + b.amount, 0) + zeroRated + exempt);
  const sVat = r2(byEmirate.reduce((a, b) => a + b.vat, 0));
  return {
    byEmirate,
    zeroRated: r2(zeroRated),
    exempt: r2(exempt),
    totalSales: { amount: sAmt, vat: sVat },
    expenses: { amount: r2(expAmt), vat: r2(expVat) },
    dueTax: sVat,
    recoverable: r2(expVat),
    payable: r2(sVat - expVat),
  };
}

export interface AgingRow { partyId: ID; name: string; current: number; d30: number; d60: number; d90: number; over90: number; total: number }

/** Outstanding invoices (or bills) bucketed by days past due. */
export function aging(company: Company, data: CompanyData, kind: "customer" | "supplier", asOf = today()): AgingRow[] {
  const vatOn = company.vatRegistered;
  const alloc = allocatedByDoc(data.payments);
  const docKind = kind === "customer" ? "invoice" : "bill";
  const rows = new Map<ID, AgingRow>();
  for (const d of data.docs) {
    if (d.kind !== docKind || !isPosted(d) || !d.partyId || d.date > asOf) continue;
    const due = docOutstanding(d, vatOn, alloc);
    if (due <= 0.004) continue;
    const p = data.parties.find((x) => x.id === d.partyId);
    const row = rows.get(d.partyId) ?? { partyId: d.partyId, name: p?.name ?? "—", current: 0, d30: 0, d60: 0, d90: 0, over90: 0, total: 0 };
    const late = daysBetween(d.dueDate || d.date, asOf);
    if (late <= 0) row.current += due;
    else if (late <= 30) row.d30 += due;
    else if (late <= 60) row.d60 += due;
    else if (late <= 90) row.d90 += due;
    else row.over90 += due;
    row.total += due;
    rows.set(d.partyId, row);
  }
  return [...rows.values()].map((r) => ({ ...r, current: r2(r.current), d30: r2(r.d30), d60: r2(r.d60), d90: r2(r.d90), over90: r2(r.over90), total: r2(r.total) })).sort((a, b) => b.total - a.total);
}
