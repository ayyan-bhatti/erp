import {
  LayoutGrid, FileText, FileSignature, Undo2, Users, ShoppingCart, Receipt, Truck, ArrowDownLeft, ArrowUpRight, Landmark,
  Boxes, BookOpen, ListTree, IdCard, Wallet, CalendarClock, BarChart3, Settings, Calculator,
  type LucideIcon,
} from "lucide-react";

export interface NavItem { href: string; label: string; icon: LucideIcon; match?: string }
export interface NavGroup { label?: string; items: NavItem[] }

export const NAV: NavGroup[] = [
  { items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutGrid }] },
  {
    label: "Sales",
    items: [
      { href: "/documents/invoices", label: "Invoices", icon: FileText },
      { href: "/documents/quotations", label: "Quotations", icon: FileSignature },
      { href: "/documents/credit-notes", label: "Credit notes", icon: Undo2 },
      { href: "/pos", label: "POS counter", icon: ShoppingCart },
      { href: "/parties/customers", label: "Customers", icon: Users },
    ],
  },
  {
    label: "Purchases",
    items: [
      { href: "/documents/bills", label: "Bills", icon: Receipt },
      { href: "/parties/suppliers", label: "Suppliers", icon: Truck },
    ],
  },
  {
    label: "Money",
    items: [
      { href: "/money/receipts", label: "Receipts", icon: ArrowDownLeft },
      { href: "/money/payments", label: "Payments", icon: ArrowUpRight },
      { href: "/banking", label: "Cash & bank", icon: Landmark },
    ],
  },
  {
    label: "Stock & books",
    items: [
      { href: "/items", label: "Items & stock", icon: Boxes },
      { href: "/journals", label: "Journals", icon: BookOpen },
      { href: "/accounts", label: "Chart of accounts", icon: ListTree },
    ],
  },
  {
    label: "People",
    items: [
      { href: "/hr/employees", label: "Employees", icon: IdCard },
      { href: "/hr/payroll", label: "Payroll & WPS", icon: Wallet },
      { href: "/hr/expiry", label: "Document expiry", icon: CalendarClock },
      { href: "/hr/gratuity", label: "Gratuity", icon: Calculator },
    ],
  },
  {
    label: "Insight",
    items: [
      { href: "/reports", label: "Reports", icon: BarChart3 },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];
