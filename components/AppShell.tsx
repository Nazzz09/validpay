import Link from "next/link";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/check", label: "Check" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/ledger", label: "Hisaab" },
];

export default function AppShell({
  active,
  children,
}: {
  active: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#f4f1ea] text-[#111110]">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b-2 border-[#111110] px-4 py-3 sm:px-8">
        <Link href="/" className="display-font shrink-0 text-2xl font-black uppercase leading-none">
          ValidPay<sup className="text-xs">®</sup>
        </Link>
        <span className="hidden text-sm font-bold uppercase tracking-widest lg:inline">(CODE &amp; CO.)</span>
        <nav className="hidden flex-wrap items-center gap-x-6 gap-y-1 text-sm font-bold sm:flex">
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
            className={`flex-1 px-1 py-3.5 text-center text-[13px] font-extrabold ${active === n.href ? "bg-[#111110] text-[#f4f1ea]" : ""}`}
          >
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
