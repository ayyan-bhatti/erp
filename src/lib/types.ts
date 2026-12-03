// Core data model for Mizan. Every record belongs to one company.
// Amounts are stored in AED as plain numbers (2dp is applied when computing totals).

export type ID = string;

export type Emirate =
  | "AUH" // Abu Dhabi
  | "DXB" // Dubai
  | "SHJ" // Sharjah
  | "AJM" // Ajman
  | "UAQ" // Umm Al Quwain
  | "RAK" // Ras Al Khaimah
  | "FUJ"; // Fujairah

/** VAT treatment of a line. SR = standard rated 5%, ZR = zero rated, EX = exempt, OS = out of scope. */
export type VatCode = "SR" | "ZR" | "EX" | "OS";

export interface Company {
  id: ID;
  name: string; // trading name
  legalName: string;
  trn: string; // 15-digit Tax Registration Number
  vatRegistered: boolean;
  emirate: Emirate;
  address: string;
  phone: string;
  email: string;
  licenseNo: string; // trade licence
  molId: string; // MOHRE establishment ID (for WPS)
  employerBankRouting: string; // employer's bank routing code (for WPS)
  bankDetails: string; // printed on invoices
  invoiceFooter: string;
  fyStartMonth: number; // 1-12
  createdAt: string;
}

export type AccountType = "asset" | "liability" | "equity" | "income" | "expense";

/** System accounts the posting engine relies on. */
export type SystemKey =
  | "cash"
  | "bank"
  | "card_clearing"
  | "receivable"
  | "payable"
  | "vat_input"
  | "vat_output"
  | "inventory"
  | "sales"
  | "service_income"
  | "purchases"
  | "cogs"
  | "salaries"
  | "salaries_payable"
  | "staff_advances"
  | "opening_equity"
  | "retained";

export interface Account {
  id: ID;
  code: string;
  name: string;
  type: AccountType;
  group: string; // e.g. "Current assets", "Operating expenses"
  system?: SystemKey;
  isCashOrBank?: boolean;
  archived?: boolean;
}

export type PartyKind = "customer" | "supplier";

export interface Party {
  id: ID;
  kind: PartyKind;
  name: string;
  contact: string;
  trn: string;
  emirate: Emirate;
  phone: string;
  email: string;
  address: string;
  creditDays: number;
  openingBalance: number; // positive = they owe us (customer) / we owe them (supplier)
  createdAt: string;
}

export interface Item {
  id: ID;
  sku: string;
  name: string;
  kind: "goods" | "service";
  unit: string;
  salePrice: number;
  costPrice: number;
  vat: VatCode;
  trackStock: boolean;
  openingQty: number;
  reorderLevel: number;
  barcode: string;
}

export interface DocLine {
  id: ID;
  itemId?: ID;
  description: string;
  qty: number;
  rate: number;
  discount: number; // amount, not percent
  vat: VatCode;
  accountId?: ID; // purchase bills: expense account override
}

export type DocKind = "invoice" | "bill" | "quotation" | "credit_note" | "pos";

export interface Doc {
  id: ID;
  kind: DocKind;
  number: string;
  date: string; // YYYY-MM-DD
  dueDate: string;
  partyId?: ID; // POS walk-in sales may have none
  reference: string; // customer LPO / supplier bill no
  placeOfSupply: Emirate;
  lines: DocLine[];
  notes: string;
  status: "draft" | "posted" | "void";
  /** POS only: where the money went. */
  tenders?: { accountId: ID; amount: number; method: "cash" | "card" | "bank" }[];
  convertedTo?: ID; // quotation -> invoice
  createdAt: string;
}

export interface Allocation {
  docId: ID;
  amount: number;
}

export interface Payment {
  id: ID;
  kind: "receipt" | "payment";
  number: string;
  date: string;
  partyId?: ID;
  /** Cash/bank account money moves in or out of. */
  accountId: ID;
  /** When there is no party, the other side of the entry (e.g. rent expense). */
  counterAccountId?: ID;
  amount: number;
  method: "cash" | "bank_transfer" | "cheque" | "card";
  chequeNo: string;
  chequeDate: string;
  reference: string;
  memo: string;
  allocations: Allocation[];
  createdAt: string;
}

export interface JournalLine {
  id: ID;
  accountId: ID;
  partyId?: ID;
  debit: number;
  credit: number;
  memo: string;
}

export interface Journal {
  id: ID;
  number: string;
  date: string;
  memo: string;
  lines: JournalLine[];
  createdAt: string;
}

export interface StockAdjustment {
  id: ID;
  date: string;
  itemId: ID;
  qty: number; // + in, - out
  reason: string;
}

export interface Employee {
  id: ID;
  code: string;
  name: string;
  nationality: string;
  designation: string;
  department: string;
  joinDate: string;
  status: "active" | "left";
  leftDate: string;
  basic: number;
  housing: number;
  transport: number;
  otherAllowance: number;
  phone: string;
  /** WPS */
  personId: string; // 14-digit MOHRE person ID / labour card personal no.
  bankRouting: string; // 9-digit routing code (agent ID)
  iban: string;
  /** Documents */
  passportNo: string;
  passportExpiry: string;
  emiratesId: string;
  emiratesIdExpiry: string;
  visaExpiry: string;
  labourCardExpiry: string;
  insuranceExpiry: string;
  annualLeaveDays: number; // entitlement per year
}

export interface LeaveRecord {
  id: ID;
  employeeId: ID;
  type: "annual" | "sick" | "unpaid" | "other";
  from: string;
  to: string;
  days: number;
  note: string;
}

export interface PayrollLine {
  employeeId: ID;
  daysPaid: number;
  basic: number;
  allowances: number;
  overtime: number;
  deductions: number;
  note: string;
}

export interface PayrollRun {
  id: ID;
  month: string; // YYYY-MM
  status: "draft" | "posted";
  lines: PayrollLine[];
  postedAt: string;
}

export interface CompanyData {
  accounts: Account[];
  parties: Party[];
  items: Item[];
  docs: Doc[];
  payments: Payment[];
  journals: Journal[];
  adjustments: StockAdjustment[];
  employees: Employee[];
  leaves: LeaveRecord[];
  payroll: PayrollRun[];
  counters: Record<string, number>;
}
