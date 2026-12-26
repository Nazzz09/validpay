import Link from "next/link";
import AppShell from "@/components/AppShell";
import { getShopTransactions } from "@/lib/transactions";
import { getStockData, getUdhaarData, requireShop } from "@/lib/counter-server";
import {
  customerBalance,
  stockAlertCounts,
  todayIstYmd,
  totalOutstanding,
} from "@/lib/counter";

export const dynamic = "force-dynamic";

const BADGE: Record<string, string> = {
  green: "bg-green-600 text-white",
  yellow: "bg-amber-400 text-[#111110]",
  red: "bg-red-600 text-white",
};

export default async function DashboardPage() {
  const [{ entries }, ctx] = await Promise.all([getShopTransactions(200), requireShop()]);
  const [udhaar, stock] = await Promise.all([getUdhaarData(ctx), getStockData(ctx)]);
  const counterSetupPending = udhaar.setupPending || stock.setupPending;
  const outstanding = totalOutstanding(
    udhaar.customers.map((c) => customerBalance(c, udhaar.entries)),
  );
  const alerts = stockAlertCounts(stock.items, todayIstYmd());

  const todayIst = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const isToday = (iso: string) =>
    new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) === todayIst;
  const today = entries.filter((e) => isToday(e.createdAtIso));

  const count = (list: typeof entries, v: string) => list.filter((e) => e.verdict === v).length;
  const verifiedTotal = entries
    .filter((e) => e.verdict === "green")
    .reduce((s, e) => s + (e.amount ?? 0), 0);
  const fraudBlocked = count(entries, "red");
  const total = entries.length || 1;

  const stats = [
    { label: "Aaj ke Checks", value: String(today.length) },
    { label: "Verified Kul (Green)", value: `₹${verifiedTotal.toLocaleString("en-IN")}` },
    { label: "Fraud Blocked (Red)", value: String(fraudBlocked) },
    { label: "Kul Checks", value: String(entries.length) },
  ];

  return (
    <AppShell active="/dashboard">
      <p className="text-sm font-semibold uppercase tracking-widest">(Dashboard — CODE &amp; CO.)</p>
      <h1 className="display-font mt-1 text-5xl font-black uppercase leading-none">Aaj Ka Hisaab</h1>

      <div className="mt-8 grid grid-cols-2 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="border-2 border-[#111110] bg-white/60 p-4">
            <div className="display-font text-4xl font-black">{s.value}</div>
            <div className="mt-1 text-sm font-semibold">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="mt-8 border-2 border-[#111110] bg-white/60 p-4">
        <h2 className="font-extrabold">Verdict Mix</h2>
        <div className="mt-3 flex h-5 w-full overflow-hidden border border-[#111110]" role="img" aria-label={`Green ${count(entries, "green")}, Yellow ${count(entries, "yellow")}, Red ${count(entries, "red")}`}>
          <div className="bg-green-600" style={{ width: `${(count(entries, "green") / total) * 100}%` }} />
          <div className="bg-amber-400" style={{ width: `${(count(entries, "yellow") / total) * 100}%` }} />
          <div className="bg-red-600" style={{ width: `${(count(entries, "red") / total) * 100}%` }} />
        </div>
        <p className="mt-2 text-sm font-semibold">
          ● Green {count(entries, "green")} · ● Yellow {count(entries, "yellow")} · ● Red {count(entries, "red")}
          {" "}(aaj: {count(today, "green")}G / {count(today, "yellow")}Y / {count(today, "red")}R)
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Link href="/udhaar" className="border-2 border-[#111110] bg-white/60 p-4 hover:bg-amber-50">
          <div className="display-font text-4xl font-black">
            {counterSetupPending ? "Setup" : `₹${outstanding.toLocaleString("en-IN")}`}
          </div>
          <div className="mt-1 text-sm font-semibold">Udhaar Baaki →</div>
        </Link>
        <Link href="/stock" className={`border-2 border-[#111110] p-4 hover:bg-amber-50 ${alerts.total > 0 ? "bg-red-100" : "bg-white/60"}`}>
          <div className="display-font text-4xl font-black">
            {counterSetupPending ? "Setup" : alerts.total}
          </div>
          <div className="mt-1 text-sm font-semibold">
            Stock/Expiry Alert{alerts.total > 0 ? ` (${alerts.expired} expired · ${alerts.expiring} expiry · ${alerts.low} kam)` : ""} →
          </div>
        </Link>
        <Link href="/closing" className="border-2 border-[#111110] bg-[#111110] p-4 text-[#f4f1ea] hover:bg-[#2a2a28]">
          <div className="display-font text-4xl font-black">Closing</div>
          <div className="mt-1 text-sm font-semibold">Din ka hisaab tally karo →</div>
        </Link>
      </div>
      {counterSetupPending && (
        <p className="mt-3 border border-[#111110] bg-amber-100 px-4 py-3 text-sm font-semibold">
          Setup pending — Supabase me ek SQL chalana hai (Udhaar/Stock/Closing ke liye).
        </p>
      )}

      <h2 className="display-font mt-10 text-3xl font-black uppercase">Recent Checks</h2>
      {entries.length === 0 ? (
        <p className="mt-4 border border-[#111110] bg-white/60 px-4 py-6 text-center text-sm">
          Abhi koi check nahi hai. <Link href="/check" className="font-bold underline">Pehla screenshot check karein →</Link>
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {entries.slice(0, 10).map((e) => (
            <li key={e.id} className="flex items-center justify-between border border-[#111110] bg-white/60 px-4 py-3">
              <div>
                <div className="font-extrabold">{e.amount != null ? `₹${e.amount.toLocaleString("en-IN")}` : "₹—"}</div>
                <div className="text-xs opacity-60">UTR {e.utrMasked} · {e.createdAt}</div>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${BADGE[e.verdict] ?? "bg-slate-200"}`}>
                {e.verdict.toUpperCase()} · {e.riskScore}
              </span>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}
