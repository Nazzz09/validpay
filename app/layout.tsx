import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  other: { google: "notranslate" },
  title: "ValidPay — Payment valid hai, ya sirf photo hai?",
  description:
    "AI fraud-prevention agent for small Indian retailers against fake UPI payment screenshots.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi" translate="no" className="notranslate">
      <body className="min-h-screen bg-[#f6f2fc] text-slate-900">
        <header className="bg-[#2e1065] text-white">
          <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
            <Link href="/" className="text-xl font-extrabold tracking-tight">
              Valid<span className="text-[#ff7a1a]">Pay</span>
            </Link>
            <nav className="flex gap-4 text-sm font-medium">
              <Link href="/" className="hover:text-[#ff7a1a]">Check</Link>
              <Link href="/ledger" className="hover:text-[#ff7a1a]">Hisaab</Link>
              <Link href="/login" className="hover:text-[#ff7a1a]">Login</Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
        <footer className="mx-auto max-w-3xl px-4 pb-8 text-center text-xs text-slate-500">
          Screenshot akela bank credit साबित नहीं करता — Yellow/Red पर हमेशा bank app में जांचें।
        </footer>
      </body>
    </html>
  );
}
