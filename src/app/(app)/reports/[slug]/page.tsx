"use client";

import { useParams } from "next/navigation";
import { AgingReport, BalanceSheet, DayBook, ProfitLoss, SalesByCustomer, SalesByItem, StockSummary, TrialBalance, VatReturnReport } from "@/components/Reports";
import { Empty } from "@/components/ui";

export default function ReportPage() {
  const { slug } = useParams<{ slug: string }>();
  switch (slug) {
    case "profit-loss": return <ProfitLoss />;
    case "balance-sheet": return <BalanceSheet />;
    case "trial-balance": return <TrialBalance />;
    case "vat-return": return <VatReturnReport />;
    case "aging": return <AgingReport kind="customer" />;
    case "payables-aging": return <AgingReport kind="supplier" />;
    case "sales-by-customer": return <SalesByCustomer />;
    case "sales-by-item": return <SalesByItem />;
    case "stock-summary": return <StockSummary />;
    case "daybook": return <DayBook />;
    default: return <Empty title="Report not found" />;
  }
}
