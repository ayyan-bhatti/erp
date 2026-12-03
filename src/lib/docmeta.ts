import type { DocKind } from "./types";
import type { Series } from "./store";
import type { Entry } from "./ledger";

export interface DocMeta {
  kind: DocKind;
  slug: string;
  single: string;
  plural: string;
  party: "customer" | "supplier";
  series: Series;
  printTitle: string;
  dueLabel: string;
  refLabel: string;
}

export const DOC_ROUTE: Record<DocKind, DocMeta> = {
  invoice: { kind: "invoice", slug: "invoices", single: "Invoice", plural: "Invoices", party: "customer", series: "invoice", printTitle: "Tax Invoice", dueLabel: "Due date", refLabel: "Customer LPO / ref." },
  quotation: { kind: "quotation", slug: "quotations", single: "Quotation", plural: "Quotations", party: "customer", series: "quotation", printTitle: "Quotation", dueLabel: "Valid until", refLabel: "Project / ref." },
  credit_note: { kind: "credit_note", slug: "credit-notes", single: "Credit note", plural: "Credit notes", party: "customer", series: "credit_note", printTitle: "Tax Credit Note", dueLabel: "Date", refLabel: "Against invoice" },
  bill: { kind: "bill", slug: "bills", single: "Bill", plural: "Bills", party: "supplier", series: "bill", printTitle: "Purchase Bill", dueLabel: "Due date", refLabel: "Supplier invoice no." },
  pos: { kind: "pos", slug: "pos-sales", single: "POS sale", plural: "POS sales", party: "customer", series: "pos", printTitle: "Tax Invoice", dueLabel: "Date", refLabel: "Reference" },
};

export const docMetaBySlug = (slug: string) => Object.values(DOC_ROUTE).find((m) => m.slug === slug);

/** Where a ledger line came from, as a link. */
export function sourceHref(e: Entry): string | undefined {
  if (e.source.type === "doc") return `/documents/${DOC_ROUTE[e.source.kind as DocKind].slug}/${e.source.id}`;
  if (e.source.type === "payment") return `/money/${e.source.kind === "receipt" ? "receipts" : "payments"}/${e.source.id}`;
  if (e.source.type === "journal") return `/journals/${e.source.id}`;
  if (e.source.type === "payroll") return "/hr/payroll";
  return undefined;
}
