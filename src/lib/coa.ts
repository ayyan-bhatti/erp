import type { Account, AccountType, SystemKey } from "./types";
import { uid } from "./format";

type Seed = [code: string, name: string, type: AccountType, group: string, system?: SystemKey, cashOrBank?: boolean];

/** A sensible starting chart of accounts for a UAE trading / services SME. */
const DEFAULT: Seed[] = [
  ["1000", "Cash in hand", "asset", "Cash and bank", "cash", true],
  ["1010", "Bank – current account", "asset", "Cash and bank", "bank", true],
  ["1020", "Card settlements (POS)", "asset", "Cash and bank", "card_clearing", true],
  ["1100", "Trade receivables", "asset", "Current assets", "receivable"],
  ["1150", "Staff advances", "asset", "Current assets", "staff_advances"],
  ["1200", "Inventory", "asset", "Current assets", "inventory"],
  ["1300", "VAT recoverable (input)", "asset", "Current assets", "vat_input"],
  ["1400", "Prepaid expenses & deposits", "asset", "Current assets"],
  ["1500", "Furniture & equipment", "asset", "Fixed assets"],
  ["1510", "Vehicles", "asset", "Fixed assets"],
  ["2000", "Trade payables", "liability", "Current liabilities", "payable"],
  ["2100", "VAT payable (output)", "liability", "Current liabilities", "vat_output"],
  ["2200", "Salaries payable", "liability", "Current liabilities", "salaries_payable"],
  ["2300", "Accrued expenses", "liability", "Current liabilities"],
  ["2400", "Provision for end-of-service gratuity", "liability", "Non-current liabilities"],
  ["3000", "Owner's capital", "equity", "Equity"],
  ["3100", "Owner's drawings", "equity", "Equity"],
  ["3200", "Retained earnings", "equity", "Equity", "retained"],
  ["3900", "Opening balance equity", "equity", "Equity", "opening_equity"],
  ["4000", "Sales – goods", "income", "Revenue", "sales"],
  ["4100", "Service income", "income", "Revenue", "service_income"],
  ["4900", "Other income", "income", "Other income"],
  ["5000", "Cost of goods sold", "expense", "Cost of sales", "cogs"],
  ["5050", "Purchases – non-stock", "expense", "Cost of sales", "purchases"],
  ["5100", "Freight & customs", "expense", "Cost of sales"],
  ["6000", "Salaries & wages", "expense", "Staff costs", "salaries"],
  ["6010", "Visa & labour fees", "expense", "Staff costs"],
  ["6020", "Staff accommodation", "expense", "Staff costs"],
  ["6030", "Medical insurance", "expense", "Staff costs"],
  ["6100", "Rent", "expense", "Operating expenses"],
  ["6110", "DEWA / utilities", "expense", "Operating expenses"],
  ["6120", "Telephone & internet", "expense", "Operating expenses"],
  ["6130", "Fuel & vehicle running", "expense", "Operating expenses"],
  ["6140", "Trade licence & government fees", "expense", "Operating expenses"],
  ["6150", "Office supplies", "expense", "Operating expenses"],
  ["6160", "Repairs & maintenance", "expense", "Operating expenses"],
  ["6170", "Marketing", "expense", "Operating expenses"],
  ["6180", "Professional fees", "expense", "Operating expenses"],
  ["6190", "Bank charges", "expense", "Operating expenses"],
  ["6900", "Miscellaneous expenses", "expense", "Operating expenses"],
];

export function defaultAccounts(): Account[] {
  return DEFAULT.map(([code, name, type, group, system, cashOrBank]) => ({
    id: uid(),
    code,
    name,
    type,
    group,
    system,
    isCashOrBank: cashOrBank || undefined,
  }));
}

export const TYPE_LABEL: Record<AccountType, string> = {
  asset: "Asset",
  liability: "Liability",
  equity: "Equity",
  income: "Income",
  expense: "Expense",
};

/** Debit-normal accounts grow with debits. */
export const debitNormal = (t: AccountType) => t === "asset" || t === "expense";
