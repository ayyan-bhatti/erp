// Demo company used for sales demos. Dates are generated relative to today so the
// dashboard always looks current.

import type { Company, CompanyData, Doc, DocLine, Emirate, Employee, Item, Party, Payment, PayrollRun, VatCode } from "./types";
import { emptyData, NUMBER_PREFIX, type Series } from "./store";
import { addDays, daysBetween, iso, r2, uid } from "./format";
import { sysAccount, docTotals, buildEntries } from "./ledger";
import { draftLines } from "./payroll";

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function demoCompany(): { company: Omit<Company, "id">; data: CompanyData } {
  const rand = rng(20261202);
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
  const between = (a: number, b: number) => Math.floor(a + rand() * (b - a + 1));
  // Seeded Fisher–Yates: sort(() => rand() - 0.5) differs between JS engines, this does not.
  const shuffle = <T,>(a: T[]) => {
    const out = [...a];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - 7, 1);
  const startIso = iso(start);
  const todayIso = iso(now);

  const company: Omit<Company, "id"> = {
    name: "Al Waha Building Supplies",
    legalName: "Al Waha Building Supplies Trading L.L.C.",
    trn: "100384921600003",
    vatRegistered: true,
    emirate: "DXB",
    address: "Warehouse 14, Street 7, Al Quoz Industrial Area 3, Dubai",
    phone: "+971 4 338 2190",
    email: "accounts@alwaha-demo.ae",
    licenseNo: "DED 784512",
    molId: "1000234567891",
    employerBankRouting: "302620122",
    bankDetails: "Emirates Islamic · A/C 3708 1102 4471 · IBAN AE07 0340 0037 0811 0244 71",
    invoiceFooter: "Goods once sold are returnable within 7 days with the original invoice. Cheques payable to Al Waha Building Supplies Trading L.L.C.",
    fyStartMonth: 1,
    createdAt: start.toISOString(),
  };

  const data = emptyData();
  const A = (k: Parameters<typeof sysAccount>[1]) => sysAccount(data.accounts, k).id;
  const acc = (code: string) => data.accounts.find((a) => a.code === code)!.id;
  const counters: Record<string, number> = {};
  const num = (s: Series) => {
    counters[s] = (counters[s] ?? 0) + 1;
    return `${NUMBER_PREFIX[s]}-${String(counters[s]).padStart(4, "0")}`;
  };

  // ---- Parties
  const cust: [string, string, Emirate, number][] = [
    ["Gulf Crest Contracting LLC", "Rahul Menon", "DXB", 30],
    ["Silverline Interiors", "Fatima Al Hosani", "DXB", 30],
    ["Najd Fit-Out Works", "Omar Khalid", "SHJ", 45],
    ["Blue Dune Properties", "Sarah Collins", "AUH", 30],
    ["Kite Facility Management", "Imran Qureshi", "DXB", 15],
    ["Corniche Villas Maintenance", "Ahmed Saleh", "AJM", 30],
    ["Red Sand Engineering", "Vikram Shetty", "RAK", 60],
    ["Marina Edge Developers", "Lina Haddad", "DXB", 30],
  ];
  const sup: [string, string, Emirate, number][] = [
    ["Emirates Cement Distributors", "Saeed Rashid", "AUH", 30],
    ["Hamdan Steel & Pipes", "Nadeem Akhtar", "SHJ", 45],
    ["Coastal Paints Trading", "Joseph Mathew", "DXB", 30],
    ["Falcon Tools Wholesale", "Arjun Pillai", "DXB", 30],
    ["Oasis Logistics", "Khalid Nasser", "DXB", 15],
  ];
  const mkParty = (kind: Party["kind"], [name, contact, emirate, days]: [string, string, Emirate, number], i: number): Party => ({
    id: uid(), kind, name, contact, emirate, creditDays: days,
    trn: `1003${String(10000000000 + i * 7919337).slice(0, 11)}`,
    phone: `+971 5${between(0, 6)} ${between(100, 999)} ${between(1000, 9999)}`,
    email: `${name.split(" ")[0].toLowerCase()}@example.ae`,
    address: `${pick(["Office", "Unit", "Shop"])} ${between(101, 920)}, ${({ DXB: "Dubai", AUH: "Abu Dhabi", SHJ: "Sharjah", AJM: "Ajman", RAK: "Ras Al Khaimah", UAQ: "Umm Al Quwain", FUJ: "Fujairah" } as const)[emirate]}`,
    openingBalance: i % 3 === 0 ? between(2, 9) * 1000 : 0,
    createdAt: start.toISOString(),
  });
  data.parties = [...cust.map((c, i) => mkParty("customer", c, i + 1)), ...sup.map((s, i) => mkParty("supplier", s, i + 20))];
  const customers = data.parties.filter((p) => p.kind === "customer");
  const suppliers = data.parties.filter((p) => p.kind === "supplier");

  // ---- Items
  const itemSeeds: [string, string, Item["kind"], string, number, number, VatCode, number, number][] = [
    ["CEM-OPC50", "OPC cement 50 kg", "goods", "bag", 21, 14.2, "SR", 600, 150],
    ["STL-T12", "Rebar T12 (12 m)", "goods", "pc", 38, 26.1, "SR", 400, 100],
    ["STL-T16", "Rebar T16 (12 m)", "goods", "pc", 66, 45.5, "SR", 250, 80],
    ["BLK-200", "Hollow block 200 mm", "goods", "pc", 3.6, 2.35, "SR", 3000, 800],
    ["PNT-EMU20", "Emulsion paint 20 L – white", "goods", "drum", 145, 96, "SR", 80, 20],
    ["PNT-PRM18", "Wall primer 18 L", "goods", "drum", 98, 66, "SR", 60, 15],
    ["PVC-110", "PVC pipe 110 mm (6 m)", "goods", "pc", 42, 28, "SR", 150, 40],
    ["TLS-DRL", "Hammer drill 850 W", "goods", "pc", 289, 196, "SR", 18, 5],
    ["TLS-GLV", "Work gloves (dozen)", "goods", "dz", 24, 14, "SR", 120, 30],
    ["SND-WSH", "Washed sand (ton)", "goods", "ton", 58, 39, "SR", 90, 25],
    ["SRV-DLV", "Delivery – within Dubai", "service", "trip", 150, 0, "SR", 0, 0],
    ["SRV-CRN", "Crane offloading", "service", "hour", 220, 0, "SR", 0, 0],
  ];
  data.items = itemSeeds.map(([sku, name, kind, unit, salePrice, costPrice, vat, openingQty, reorderLevel]) => ({
    id: uid(), sku, name, kind, unit, salePrice, costPrice, vat, openingQty, reorderLevel,
    trackStock: kind === "goods", barcode: `629${between(100000000, 999999999)}`,
  }));
  const goods = data.items.filter((i) => i.kind === "goods");
  const services = data.items.filter((i) => i.kind === "service");
  const line = (it: Item, qty: number, rate = it.salePrice, discount = 0): DocLine => ({ id: uid(), itemId: it.id, description: it.name, qty, rate, discount, vat: it.vat });

  const docs: Doc[] = [];
  const payments: Payment[] = [];

  // ---- Walk month by month
  const months: string[] = [];
  for (let d = new Date(start); d <= now; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) months.push(iso(d).slice(0, 7));

  for (const [mi, ym] of months.entries()) {
    const growth = Math.min(1 + mi * 0.06, 1.4);
    const isCurrent = ym === todayIso.slice(0, 7);
    const lastDay = Math.min(new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate(), isCurrent ? now.getDate() : 31);
    const monthShare = isCurrent ? lastDay / 30 : 1; // the current month is only partly done
    const day = (n: number) => `${ym}-${String(Math.min(n, lastDay)).padStart(2, "0")}`;

    // Sales first, so purchases can be sized to what actually moved.
    const demand = new Map<string, number>();
    const take = (it: Item, qty: number) => demand.set(it.id, (demand.get(it.id) ?? 0) + qty);

    const nInv = Math.round(between(10, 13) * growth * monthShare);
    for (let k = 0; k < nInv; k++) {
      const c = pick(customers);
      const date = day(between(1, lastDay));
      if (date > todayIso) continue;
      const lines: DocLine[] = [];
      const pool = shuffle(goods).slice(0, between(2, 4));
      for (const it of pool) {
        const qty = Math.max(1, Math.round(it.openingQty * (0.45 + rand() * 0.45)));
        take(it, qty);
        lines.push(line(it, qty, it.salePrice, rand() < 0.2 ? r2(qty * it.salePrice * 0.03) : 0));
      }
      if (rand() < 0.5) lines.push(line(pick(services), between(1, 3)));
      docs.push({ id: uid(), kind: "invoice", number: num("invoice"), date, dueDate: addDays(date, c.creditDays), partyId: c.id, reference: rand() < 0.6 ? `LPO-${between(2000, 9800)}` : "", placeOfSupply: c.emirate, lines, notes: "", status: "posted", createdAt: date });
    }

    // POS counter sales (walk-in customers)
    let cashTaken = 0, cardTaken = 0;
    for (let k = 0; k < Math.round(between(14, 22) * monthShare); k++) {
      const date = day(between(1, lastDay));
      if (date > todayIso) continue;
      const lines = shuffle(goods).slice(0, between(1, 3)).map((it) => {
        const qty = between(1, it.salePrice < 10 ? 60 : it.salePrice > 200 ? 1 : 6);
        take(it, qty);
        return line(it, qty);
      });
      const total = docTotals({ lines }, true).total;
      const card = rand() < 0.45;
      if (card) cardTaken += total; else cashTaken += total;
      docs.push({ id: uid(), kind: "pos", number: num("pos"), date, dueDate: date, reference: "", placeOfSupply: "DXB", lines, notes: "", status: "posted", tenders: [{ accountId: card ? A("card_clearing") : A("cash"), amount: total, method: card ? "card" : "cash" }], createdAt: date });
    }

    // Supplier bills on the 1st: each supplier replaces what its product lines sold
    for (let b = 0; b < 4; b++) {
      const s = suppliers[b];
      const date = day(1);
      const lines = goods
        .filter((_, gi) => gi % 4 === b)
        .filter((it) => (demand.get(it.id) ?? 0) > 0)
        .map((it) => line(it, Math.ceil((demand.get(it.id) ?? 0) * (1 + rand() * 0.08)), r2(it.costPrice * (0.97 + rand() * 0.06))));
      if (lines.length) docs.push({ id: uid(), kind: "bill", number: num("bill"), date, dueDate: addDays(date, s.creditDays), partyId: s.id, reference: `${s.name.split(" ")[0].slice(0, 3).toUpperCase()}/${between(10000, 99999)}`, placeOfSupply: "DXB", lines, notes: "", status: "posted", createdAt: date });
    }
    // Freight
    {
      const date = day(between(5, 25));
      if (date <= todayIso) docs.push({ id: uid(), kind: "bill", number: num("bill"), date, dueDate: addDays(date, 15), partyId: suppliers[4].id, reference: `OL-${between(1000, 9999)}`, placeOfSupply: "DXB", lines: [{ id: uid(), description: "Freight & container handling", qty: 1, rate: between(18, 35) * 100, discount: 0, vat: "SR", accountId: acc("5100") }], notes: "", status: "posted", createdAt: date });
    }

    // Month-end: bank the counter cash (keep a float) and the card settlements (less 2% merchant fee)
    {
      const date = isCurrent ? null : day(lastDay);
      if (date && cashTaken + cardTaken > 0) {
        const cashDep = r2(cashTaken * 0.9), fee = r2(cardTaken * 0.02);
        data.journals.push({
          id: uid(), number: num("journal"), date, memo: "Counter takings banked", createdAt: date,
          lines: [
            { id: uid(), accountId: A("bank"), debit: r2(cashDep + cardTaken - fee), credit: 0, memo: "Deposit" },
            { id: uid(), accountId: acc("6190"), debit: fee, credit: 0, memo: "Card merchant fees" },
            { id: uid(), accountId: A("cash"), debit: 0, credit: cashDep, memo: "Cash deposited" },
            { id: uid(), accountId: A("card_clearing"), debit: 0, credit: r2(cardTaken), memo: "Card settlement" },
          ],
        });
      }
    }

    // Running expenses paid from bank
    const exp = (code: string, amount: number, memo: string, d: number) => {
      const date = day(d);
      if (date > todayIso) return;
      payments.push({ id: uid(), kind: "payment", number: num("payment"), date, accountId: A("bank"), counterAccountId: acc(code), amount, method: "bank_transfer", chequeNo: "", chequeDate: "", reference: "", memo, allocations: [], createdAt: date });
    };
    exp("6110", between(1900, 2600), "DEWA – warehouse", 8);
    exp("6120", 899, "du business – internet & lines", 10);
    exp("6130", between(2200, 3400), "ENOC fuel cards", 20);
    exp("6190", between(60, 140), "Bank charges", 28);
    if (mi % 3 === 0) exp("6100", 42000, "Warehouse rent – quarterly cheque", 2);
    if (mi === 2) exp("6140", 8450, "Trade licence renewal", 14);
  }

  // A quotation awaiting decision and a credit note for returned goods
  {
    const c = customers[7];
    const date = addDays(todayIso, -3);
    docs.push({ id: uid(), kind: "quotation", number: num("quotation"), date, dueDate: addDays(date, 15), partyId: c.id, reference: "Tower B – podium works", placeOfSupply: c.emirate, lines: [line(goods[0], 900), line(goods[1], 320), line(goods[3], 6000, 3.4), line(services[0], 6)], notes: "Prices valid 15 days. Delivery within 48 hours of LPO.", status: "posted", createdAt: date });
    const inv = docs.find((d) => d.kind === "invoice" && d.partyId === customers[1].id);
    if (inv) {
      const date2 = addDays(inv.date, 4);
      docs.push({ id: uid(), kind: "credit_note", number: num("credit_note"), date: date2, dueDate: date2, partyId: inv.partyId, reference: `Against ${inv.number}`, placeOfSupply: inv.placeOfSupply, lines: [{ ...inv.lines[0], id: uid(), qty: Math.max(1, Math.round(inv.lines[0].qty / 4)), discount: 0 }], notes: "Damaged in transit – returned.", status: "posted", createdAt: date2 });
    }
  }

  // ---- Settle invoices and bills: older ones mostly paid, a few left overdue on purpose
  const sorted = docs.filter((d) => d.kind === "invoice" || d.kind === "bill").sort((a, b) => a.date.localeCompare(b.date));
  for (const d of sorted) {
    const total = docTotals(d, true).total;
    const age = daysBetween(d.date, todayIso);
    const party = data.parties.find((p) => p.id === d.partyId)!;
    const slow = party.name.startsWith("Red Sand") || party.name.startsWith("Corniche");
    const payChance = d.kind === "bill" ? (age > 35 ? 0.97 : age > 15 ? 0.45 : 0) : slow ? (age > 100 ? 0.75 : age > 45 ? 0.35 : 0.05) : age > 40 ? 0.97 : age > 20 ? 0.7 : 0.15;
    const mustPay = d.kind === "bill" && age > 60; // a well-run demo pays its suppliers
    if (rand() > payChance && !mustPay) continue;
    const partial = !mustPay && rand() < 0.12;
    const amount = partial ? r2(total * 0.5) : total;
    const date = addDays(d.date, Math.min(Math.floor(age) - 1, between(8, party.creditDays + 12)));
    if (date > todayIso) continue;
    const cheque = d.kind === "invoice" && rand() < 0.35;
    payments.push({
      id: uid(), kind: d.kind === "invoice" ? "receipt" : "payment", number: num(d.kind === "invoice" ? "receipt" : "payment"),
      date, partyId: d.partyId, accountId: A("bank"), amount, method: cheque ? "cheque" : "bank_transfer",
      chequeNo: cheque ? String(between(100000, 999999)) : "", chequeDate: cheque ? date : "", reference: "", memo: "",
      allocations: [{ docId: d.id, amount }], createdAt: date,
    });
  }

  // ---- People
  const people: [string, string, string, string, number, number][] = [
    ["Mohammed Irfan", "Pakistani", "Store keeper", "Warehouse", 2600, 900],
    ["Joel Fernandes", "Indian", "Sales executive", "Sales", 4500, 1800],
    ["Rashida Begum", "Bangladeshi", "Accounts assistant", "Accounts", 3800, 1500],
    ["Sunil Kumar", "Indian", "Heavy driver", "Logistics", 2400, 800],
    ["Mark Dela Cruz", "Filipino", "Counter sales", "Sales", 2800, 1000],
    ["Ahmed Fathy", "Egyptian", "Operations manager", "Management", 9500, 4000],
    ["Ram Bahadur", "Nepali", "Helper", "Warehouse", 1500, 500],
    ["Nimal Perera", "Sri Lankan", "Light driver", "Logistics", 2200, 700],
  ];
  const expiryOffsets = [-6, 12, 25, 48, 140, 220, 310, 400];
  data.employees = people.map(([name, nationality, designation, department, basic, housing], i): Employee => {
    const join = addDays(startIso, -between(200, 2600));
    const exp = (k: number) => addDays(todayIso, expiryOffsets[(i + k) % expiryOffsets.length] + between(0, 30) * (k % 2));
    return {
      id: uid(), code: `EMP-${String(i + 1).padStart(3, "0")}`, name, nationality, designation, department,
      joinDate: join, status: "active", leftDate: "", basic, housing, transport: designation.includes("driver") ? 0 : 300, otherAllowance: 0,
      phone: `+971 5${between(0, 6)} ${between(100, 999)} ${between(1000, 9999)}`,
      personId: String(between(10000000, 99999999)) + String(between(100000, 999999)),
      bankRouting: pick(["302620122", "803320101", "201120112", "405010101"]),
      iban: `AE${between(10, 99)}0${between(100, 999)}${String(between(1000000, 9999999))}${String(between(10000000, 99999999))}`.slice(0, 23).padEnd(23, "0"),
      passportNo: `${pick(["P", "N", "K", "A"])}${between(1000000, 9999999)}`, passportExpiry: exp(4),
      emiratesId: `784-19${between(70, 99)}-${between(1000000, 9999999)}-${between(1, 9)}`, emiratesIdExpiry: exp(1),
      visaExpiry: exp(0), labourCardExpiry: exp(2), insuranceExpiry: exp(3), annualLeaveDays: 30,
    };
  });

  // Posted payroll for each completed month + WPS transfer from bank
  const runs: PayrollRun[] = [];
  for (const ym of months.slice(0, -1)) {
    const lines = draftLines(ym, data.employees).map((l) => ({ ...l, overtime: rand() < 0.3 ? between(2, 8) * 50 : 0 }));
    runs.push({ id: uid(), month: ym, status: "posted", lines, postedAt: `${ym}-28` });
    const [y, m] = ym.split("-").map(Number);
    const payDate = iso(new Date(y, m, between(2, 5)));
    if (payDate <= todayIso) {
      const net = r2(lines.reduce((a, l) => a + l.basic + l.allowances + l.overtime - l.deductions, 0));
      payments.push({ id: uid(), kind: "payment", number: num("payment"), date: payDate, accountId: A("bank"), counterAccountId: A("salaries_payable"), amount: net, method: "bank_transfer", chequeNo: "", chequeDate: "", reference: "WPS", memo: `WPS salary transfer – ${ym}`, allocations: [], createdAt: payDate });
    }
  }

  // Owner's capital that started the business: 250K, raised if the bank would ever dip
  // below a working float, so the demo never opens with an overdrawn account.
  data.docs = docs;
  data.payments = payments;
  data.payroll = runs;
  const bankId = A("bank");
  const moves = buildEntries({ ...company, id: "demo" }, data)
    .filter((e) => e.accountId === bankId)
    .sort((a, b) => a.date.localeCompare(b.date));
  let run = 0, low = 0;
  for (const e of moves) {
    run += e.debit - e.credit;
    low = Math.min(low, run);
  }
  const capital = 250000 + Math.max(0, Math.ceil((40000 - (250000 + low)) / 50000) * 50000);
  data.journals.push({
    id: uid(), number: num("journal"), date: startIso, memo: "Capital introduced by partners", createdAt: startIso,
    lines: [
      { id: uid(), accountId: bankId, debit: capital, credit: 0, memo: "" },
      { id: uid(), accountId: acc("3000"), debit: 0, credit: capital, memo: "" },
    ],
  });

  // Renumber every series in date order, the way a real company's books read.
  data.docs = docs.sort((a, b) => a.date.localeCompare(b.date));
  data.payments = payments.sort((a, b) => a.date.localeCompare(b.date));
  const seen: Record<string, number> = {};
  const renum = (s: Series) => {
    seen[s] = (seen[s] ?? 0) + 1;
    return `${NUMBER_PREFIX[s]}-${String(seen[s]).padStart(4, "0")}`;
  };
  for (const d of data.docs) d.number = renum(d.kind);
  for (const p of data.payments) p.number = renum(p.kind);
  data.journals.sort((a, b) => a.date.localeCompare(b.date));
  for (const j of data.journals) j.number = renum("journal");
  for (const d of data.docs) {
    if (d.kind !== "credit_note") continue;
    const orig = data.docs.find((x) => x.kind === "invoice" && x.partyId === d.partyId && x.date <= d.date);
    if (orig) d.reference = `Against ${orig.number}`;
  }
  Object.assign(counters, seen);
  data.payroll = runs;
  data.counters = counters;
  return { company, data };
}
