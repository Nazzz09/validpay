"use client";

import { useMemo, useState } from "react";
import type { TxEntry } from "@/lib/transactions";

const BADGE: Record<string, string> = {
  green: "bg-green-600 text-white",
  yellow: "bg-amber-400 text-[#111110]",
  red: "bg-red-600 text-white",
};
const FILTERS = ["all", "green", "yellow", "red"] as const;

export default function LedgerClient({ entries }: { entries: TxEntry[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (filter !== "all" && e.verdict !== filter) return false;
      if (!q) return true;
      return (
        e.utrMasked.toLowerCase().includes(q) ||
        String(e.amount ?? "").includes(q) ||
        e.createdAt.toLowerCase().includes(q)
      );
    });
  }, [entries, query, filter]);

  const greenTotal = visible
    .filter((e) => e.verdict === "green")
    .reduce((s, e) => s + (e.amount ?? 0), 0);

  function exportCsv() {
    const header = "date,amount_inr,utr_masked,verdict,risk_score";
    const lines = visible.map((e) =>
      [e.createdAtIso, e.amount ?? "", e.utrMasked, e.verdict, e.riskScore]
        .map((v) => `"${String(v).replaceAll('"', '""')}"`)
        .join(","),
    );
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "validpay-hisaab.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <p className="text-sm font-medium">
        सत्यापित (Green) कुल: <strong>₹{greenTotal.toLocaleString("en-IN")}</strong> · UTR हमेशा masked दिखता है।
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search — amount, UTR, date…"
          className="min-w-0 flex-1 border-2 border-[#111110] bg-white px-4 py-2.5 outline-none focus:border-[#ff7a1a]"
        />
        <button
          type="button"
          onClick={exportCsv}
          className="btn-fill border-2 border-[#111110] px-4 py-2.5 font-extrabold"
        >
          Export CSV <span className="arrow">↓</span>
        </button>
      </div>

      <div className="flex gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`rounded-full border-2 border-[#111110] px-4 py-1 text-sm font-extrabold uppercase ${
              filter === f ? "bg-[#111110] text-[#f4f1ea]" : "bg-white/60"
            }`}
          >
            {f === "all" ? "All" : `● ${f}`}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="border border-[#111110] bg-white/60 px-4 py-6 text-center text-sm">
          कोई entry नहीं मिली। पहला screenshot check करें या filter बदलें।
        </p>
      ) : (
        <ul className="space-y-2">
          {visible.map((e, i) => (
            <li
              key={e.id}
              className="stagger-in flex items-center justify-between border border-[#111110] bg-white/60 px-4 py-3"
              style={{ animationDelay: `${Math.min(i, 10) * 0.04}s` }}
            >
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
    </div>
  );
}
