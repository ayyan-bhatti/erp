import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Schibsted_Grotesk } from "next/font/google";
import "./globals.css";

// Instrument Sans for the working UI (true tabular figures, so money lines up without a typewriter font).
// Schibsted Grotesk, a newspaper grotesque, for headings and big figures.
const sans = Instrument_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-ui" });
const display = Schibsted_Grotesk({ subsets: ["latin"], weight: ["500", "600", "700", "800"], variable: "--font-head" });

export const metadata: Metadata = {
  title: { default: "Mizan", template: "%s · Mizan" },
  description: "Accounts, VAT, stock, POS and payroll for UAE businesses.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#191715" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  );
}
