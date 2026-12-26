"use client";

import { useMemo, useState } from "react";
import {
  customerBalance,
  totalOutstanding,
  whatsappReminderUrl,
  type UdhaarCustomer,
  type UdhaarEntry,
} from "@/lib/counter";
import { addUdhaarCustomer, addUdhaarEntry, deleteUdhaarCustomer } from "@/app/counter-actions";

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const inputCls = "w-full border-2 border-[#111110] bg-white px-3 py-2.5 font-semibold outline-none focus:bg-amber-50";

export default function UdhaarClient({
  customers,
  entries,
}: {
  customers: UdhaarCustomer[];
  entries: UdhaarEntry[];
}) {
  const [query, setQuery] = useState("");
  const balances = useMemo(
    () =>
      customers
        .map((c) => customerBalance(c, entries))
        .sort((a, b) => b.balance - a.balance),
    [customers, entries],
  );
  const shown = balances.filter((b) =>
    b.customer.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <div>
      <div className="mt-6 border-2 border-[#111110] bg-[#111110] p-5 text-[#f4f1ea]">
        <div className="display-font text-5xl font-black">{inr(totalOutstanding(balances))}</div>
        <div className="mt-1 font-semibold">
          Kul Udhaar Baaki · {balances.filter((b) => b.balance > 0).length} graahak
        </div>
      </div>

      <form action={addUdhaarCustomer} className="mt-6 border-2 border-[#111110] bg-white/60 p-4">
        <h2 className="font-extrabold">Naya Graahak Jodo</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <input name="name" required maxLength={80} placeholder="Naam — jaise Sharma Ji" className={inputCls} />
          <input name="phone" inputMode="tel" maxLength={20} placeholder="Mobile (WhatsApp reminder ke liye, optional)" className={inputCls} />
          <button className="btn-fill bg-[#111110] px-6 py-2.5 font-extrabold text-[#f4f1ea]">
            Jodo <span className="arrow">→</span>
          </button>
        </div>
      </form>

      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Graahak khojo…"
        className={`${inputCls} mt-6`}
        aria-label="Graahak khojo"
      />

      {shown.length === 0 ? (
        <p className="mt-4 border border-[#111110] bg-white/60 px-4 py-6 text-center text-sm">
          {customers.length === 0
            ? "Abhi koi graahak nahi hai. Upar se pehla graahak jodo."
            : "Is naam ka koi graahak nahi mila."}
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {shown.map((b) => {
            const wa = whatsappReminderUrl(b.customer, b.balance);
            return (
              <li key={b.customer.id} className="border-2 border-[#111110] bg-white/60 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-lg font-extrabold">{b.customer.name}</div>
                    <div className="text-xs font-semibold opacity-60">
                      {b.balance > 0
                        ? `Baaki ${inr(b.balance)}${b.ageDays != null ? ` · ${b.ageDays} din purana` : ""}`
                        : "Hisaab barabar ✓"}
                      {` · Kul udhaar ${inr(b.totalUdhaar)} · Mila ${inr(b.totalPaid)}`}
                    </div>
                  </div>
                  <div className={`display-font text-3xl font-black ${b.balance > 0 ? "text-red-700" : "text-green-700"}`}>
                    {inr(b.balance)}
                  </div>
                </div>

                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <form action={addUdhaarEntry} className="flex gap-2">
                    <input type="hidden" name="customerId" value={b.customer.id} />
                    <input type="hidden" name="kind" value="udhaar" />
                    <input name="amount" type="number" min="1" step="any" required placeholder="Udhaar ₹" className={inputCls} />
                    <input name="note" maxLength={200} placeholder="Note" className={inputCls} />
                    <button className="shrink-0 border-2 border-[#111110] bg-[#ff7a1a] px-4 font-extrabold">Udhaar</button>
                  </form>
                  <form action={addUdhaarEntry} className="flex gap-2">
                    <input type="hidden" name="customerId" value={b.customer.id} />
                    <input type="hidden" name="kind" value="payment" />
                    <input name="amount" type="number" min="1" step="any" required placeholder="Bhugtan ₹" className={inputCls} />
                    <button className="shrink-0 border-2 border-[#111110] bg-green-600 px-4 font-extrabold text-white">Mila ✓</button>
                  </form>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-3">
                  {wa ? (
                    <a href={wa} target="_blank" rel="noreferrer" className="border-2 border-[#111110] bg-[#25d366] px-4 py-1.5 text-sm font-extrabold">
                      WhatsApp Reminder Bhejo →
                    </a>
                  ) : (
                    <span className="text-xs font-semibold opacity-50">
                      {b.balance > 0 ? "WhatsApp reminder ke liye mobile number chahiye" : ""}
                    </span>
                  )}
                  <form action={deleteUdhaarCustomer} className="ml-auto">
                    <input type="hidden" name="customerId" value={b.customer.id} />
                    <button className="text-xs font-bold text-red-700 underline">Graahak hatao</button>
                  </form>
                </div>

                {b.entries.length > 0 && (
                  <details className="mt-3">
                    <summary className="cursor-pointer text-sm font-bold">Hisaab history ({b.entries.length})</summary>
                    <ul className="mt-2 space-y-1 text-sm">
                      {b.entries.slice(0, 20).map((e) => (
                        <li key={e.id} className="flex justify-between border-b border-[#111110]/15 py-1">
                          <span>
                            {e.kind === "udhaar" ? "Udhaar diya" : "Bhugtan mila"}
                            {e.note ? ` — ${e.note}` : ""}
                            <span className="opacity-50">
                              {" "}· {new Date(e.createdAtIso).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}
                            </span>
                          </span>
                          <strong className={e.kind === "udhaar" ? "text-red-700" : "text-green-700"}>
                            {e.kind === "udhaar" ? "+" : "−"}{inr(e.amount)}
                          </strong>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
