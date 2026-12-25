import Link from "next/link";

const NAV = [
  { href: "/", label: "Check" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/ledger", label: "Hisaab" },
];

export default function AppShell({
  active,
  shopName,
  children,
}: {
  active: string;
  shopName?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#f4f1ea] text-[#111110]">
      <header className="flex items-center justify-between border-b-2 border-[#111110] px-4 py-3 sm:px-8">
        <Link href="/" className="display-font text-2xl font-black uppercase">
          ValidPay<sup className="text-xs">®</sup>
        </Link>
        <span className="hidden text-sm font-bold uppercase tracking-widest md:inline">(CODE &amp; CO.)</span>
        {shopName && <span className="hidden text-sm font-semibold lg:inline">({shopName})</span>}
        <nav className="hidden gap-6 text-sm font-bold sm:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={active === n.href ? "text-[#ff7a1a] underline underline-offset-4" : "hover:text-[#ff7a1a]"}
            >
              {n.label}
            </Link>
          ))}
          <Link href="/login" className="hover:text-[#ff7a1a]">Login</Link>
        </nav>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6 pb-24 sm:pb-10">{children}</main>

      <footer className="mx-auto max-w-3xl px-4 pb-24 text-center text-xs opacity-60 sm:pb-8">
        Screenshot akela bank credit साबित नहीं करता — Yellow/Red पर हमेशा bank app में जांचें।
      </footer>

      {/* mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t-2 border-[#111110] bg-[#f4f1ea] sm:hidden">
        {NAV.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={`flex-1 py-3.5 text-center text-sm font-extrabold ${active === n.href ? "bg-[#111110] text-[#f4f1ea]" : ""}`}
          >
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
