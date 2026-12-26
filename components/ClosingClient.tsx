"use client";

import { useMemo, useState } from "react";
import { computeClosing } from "@/lib/counter";

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const inputCls = "w-full border-2 border-[#111110] bg-white px-3 py-2.5 font-semibold outline-none focus:bg-amber-50";

export interface ClosingBase {
  greenTotal: number;
  greenCount: number;
  yellowTotal: number;
  yellowCount: number;
  redTotal: number;
  redCount: number;
  udhaarGivenToday: number;
  udhaarCollectedToday: number;
  dateLabel: string;
  setupPending: boolean;
}

export default function ClosingClient({ base }: { base: ClosingBase }) {
  const [openingFloat, setOpeningFloat] = useState("");
  const [cashSales, setCashSales] = useState("");
  const [cashCounted, setCashCounted] = useState("");
  const [copied, setCopied] = useState(false);

  const num = (s: string) => {
    const n = parseFloat(s);
    return Number.isFinite(n) && n > 0 ? n : 0;
  };

  const result = useMemo(
    () =>
      computeClosing(
        {
          greenTotal: base.greenTotal,
          greenCount: base.greenCount,
          yellowTotal: base.yellowTotal,
          yellowCount: base.yellowCount,
          redTotal: base.redTotal,
          redCount: base.redCount,
          udhaarGivenToday: base.udhaarGivenToday,
          udhaarCollectedToday: base.udhaarCollectedToday,
          openingFloat: num(openingFloat),
          cashSales: num(cashSales),
          cashCounted: num(cashCounted),
        },
        base.dateLabel,
      ),
    [base, openingFloat, cashSales, cashCounted],
  );

  const rows: [string, string, string?][] = [
    ["Verified UPI (Green)", inr(base.greenTotal), `${base.greenCount} checks`],
    ["Yellow — bank app check baaki", inr(base.yellowTotal), `${base.yellowCount} checks`],
    ["Red — fraud blocked", inr(base.redTotal), `${base.redCount} checks`],
    ["Udhaar diya aaj", inr(base.udhaarGivenToday)],
    ["Udhaar mila aaj", inr(base.udhaarCollectedToday)],
  ];

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(result.summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <div>
      <div className="mt-6 border-2 border-[#111110] bg-white/60">
        {rows.map(([label, value, sub]) => (
          <div key={label} className="flex items-center justify-between border-b border-[#111110]/15 px-4 py-3 last:border-0">
            <span className="font-semibold">
              {label}
              {sub && <span className="ml-2 text-xs opacity-50">{sub}</span>}
            </span>
            <strong className="display-font text-2xl font-black">{value}</strong>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="text-sm font-extrabold">Subah ka float ₹</span>
          <input value={openingFloat} onChange={(e) => setOpeningFloat(e.target.value)} type="number" min="0" step="any" placeholder="0" className={`${inputCls} mt-1`} />
        </label>
        <label className="block">
          <span className="text-sm font-extrabold">Cash bikri aaj ₹</span>
          <input value={cashSales} onChange={(e) => setCashSales(e.target.value)} type="number" min="0" step="any" placeholder="0" className={`${inputCls} mt-1`} />
        </label>
        <label className="block">
          <span className="text-sm font-extrabold">Drawer ginti ₹</span>
          <input value={cashCounted} onChange={(e) => setCashCounted(e.target.value)} type="number" min="0" step="any" placeholder="0" className={`${inputCls} mt-1`} />
        </label>
      </div>

      <div className={`mt-6 border-2 border-[#111110] p-5 ${result.difference === 0 ? "bg-green-100" : result.difference > 0 ? "bg-amber-100" : "bg-red-100"}`}>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="text-sm font-extrabold">Drawer me hona chahiye (float + cash bikri + udhaar mila)</div>
            <div className="display-font text-4xl font-black">{inr(result.expectedDrawer)}</div>
          </div>
          <div className="text-right">
            <div className="text-sm font-extrabold">Farak</div>
            <div className="display-font text-4xl font-black">
              {result.difference === 0 ? "Barabar ✓" : `${result.difference > 0 ? "+" : "−"}${inr(Math.abs(result.difference))}`}
            </div>
          </div>
        </div>
        <p className="mt-3 border-t border-[#111110]/20 pt-3 text-sm font-medium">{result.summaryText}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button onClick={copySummary} className="btn-fill bg-[#111110] px-6 py-2.5 font-extrabold text-[#f4f1ea]">
            {copied ? "Copy ho gaya ✓" : "Closing Summary Copy Karo"}
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(result.summaryText)}`}
            target="_blank"
            rel="noreferrer"
            className="border-2 border-[#111110] bg-[#25d366] px-6 py-2.5 font-extrabold"
          >
            WhatsApp Par Bhejo →
          </a>
        </div>
      </div>
    </div>
  );
}
