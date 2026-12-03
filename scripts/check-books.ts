// Sanity check: generate the demo company and confirm the books balance.
import { demoCompany } from "../src/lib/seed";
import { buildEntries, trialBalance, profitAndLoss, balanceSheet, vatReturn, aging, runStock } from "../src/lib/ledger";
import { r2 } from "../src/lib/format";

const { company: c, data } = demoCompany();
const company = { ...c, id: "demo" };
const entries = buildEntries(company, data);
const dr = r2(entries.reduce((a, e) => a + e.debit, 0));
const cr = r2(entries.reduce((a, e) => a + e.credit, 0));
console.log("entries", entries.length, "debits", dr, "credits", cr, dr === cr ? "BALANCED" : "UNBALANCED");
const tb = trialBalance(data.accounts, entries);
console.log("TB dr", r2(tb.reduce((a, r) => a + r.debit, 0)), "cr", r2(tb.reduce((a, r) => a + r.credit, 0)));
const today = new Date().toISOString().slice(0, 10);
const pl = profitAndLoss(data.accounts, entries, "0000-01-01", today);
console.log("P&L revenue", pl.revenue, "COS", pl.cos, "GP", pl.grossProfit, "opex", pl.opex, "net", pl.netProfit);
const bs = balanceSheet(data.accounts, entries, today);
console.log("BS assets", bs.totalAssets, "liab", bs.totalLiabilities, "equity", bs.totalEquity, "diff", r2(bs.totalAssets - bs.totalLiabilities - bs.totalEquity));
for (const s of bs.assets) console.log("  ", s.group, s.rows.map((r) => `${r.account.name}=${r.amount}`).join(" | "));
const st = runStock(company, data);
const neg = data.items.filter((i) => (st.qty[i.id] ?? 0) < 0);
console.log("stock items", Object.keys(st.qty).length, "negative:", neg.map((i) => `${i.name}:${st.qty[i.id]}`).join(", ") || "none");
const v = vatReturn(company, data, today.slice(0, 7) + "-01", today);
console.log("VAT this month", JSON.stringify({ sales: v.totalSales, exp: v.expenses, payable: v.payable }));
const ag = aging(company, data, "customer");
console.log("AR aging", ag.map((a) => `${a.name}: ${a.total} (90+ ${a.over90})`).join(" | "));
console.log("docs", data.docs.length, "payments", data.payments.length, "employees", data.employees.length, "payroll runs", data.payroll.length);
const sumOpen = (kind: string) => r2(aging(company, data, kind as "customer" | "supplier").reduce((s, a) => s + a.total, 0));
console.log("AR total", sumOpen("customer"), "AP total", sumOpen("supplier"), "AP 90+", r2(aging(company, data, "supplier").reduce((s, a) => s + a.over90 + a.d90 + a.d60, 0)));
