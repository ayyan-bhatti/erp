export const REPORTS = [
  { slug: "profit-loss", title: "Profit & loss", group: "Financial statements", blurb: "Revenue, cost of sales, gross profit and expenses for a period." },
  { slug: "balance-sheet", title: "Balance sheet", group: "Financial statements", blurb: "What the business owns and owes on a date." },
  { slug: "trial-balance", title: "Trial balance", group: "Financial statements", blurb: "Every account's debit or credit balance. Always totals equal." },
  { slug: "vat-return", title: "VAT return (VAT 201)", group: "Tax", blurb: "The FTA return boxes by emirate, ready to copy into EmaraTax." },
  { slug: "aging", title: "Receivables aging", group: "Customers & suppliers", blurb: "Who owes you, split by how many days late." },
  { slug: "payables-aging", title: "Payables aging", group: "Customers & suppliers", blurb: "What you owe suppliers, split by how long it has been due." },
  { slug: "sales-by-customer", title: "Sales by customer", group: "Sales", blurb: "Your best customers for a period, with VAT." },
  { slug: "sales-by-item", title: "Sales by item", group: "Sales", blurb: "What sells, in quantity, value and gross margin." },
  { slug: "stock-summary", title: "Stock summary", group: "Stock", blurb: "Quantity and value of everything in stock on a date." },
  { slug: "daybook", title: "Day book", group: "Books", blurb: "Every posting on a day or range, in order." },
] as const;
