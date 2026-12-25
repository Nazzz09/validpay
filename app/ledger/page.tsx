import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { maskUtr, unpackDecrypt } from "@/lib/crypto";

export const dynamic = "force-dynamic";

const BADGE: Record<string, string> = {
  green: "bg-green-100 text-green-800",
  yellow: "bg-amber-100 text-amber-800",
  red: "bg-red-100 text-red-800",
};

export default async function LedgerPage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/login?setup=1");

  let user = null;
  try {
    const result = await supabase.auth.getUser();
    user = result.data.user;
  } catch {
    redirect("/login?setup=1");
  }
  if (!user) redirect("/login");

  const { data: shop } = await supabase
    .from("shops")
    .select("id, shop_name")
    .eq("owner_id", user.id)
    .maybeSingle();

  const { data: rows } = shop
    ? await supabase
        .from("transactions")
        .select("id, amount_encrypted, utr_encrypted, verdict, risk_score, created_at")
        .eq("shop_id", shop.id)
        .order("created_at", { ascending: false })
        .limit(100)
    : { data: [] };

  const entries = (rows ?? []).map((row) => {
    let amount = "—";
    let utrMasked = "••••";
    try {
      amount = `₹${unpackDecrypt(row.amount_encrypted as string)}`;
      utrMasked = maskUtr(unpackDecrypt(row.utr_encrypted as string));
    } catch {
      // Decryption unavailable (key rotated/missing): show placeholders,
      // never crash the ledger or leak raw ciphertext.
    }
    return {
      id: row.id as string,
      amount,
      utrMasked,
      verdict: row.verdict as string,
      riskScore: row.risk_score as number,
      createdAt: new Date(row.created_at as string).toLocaleString("en-IN"),
    };
  });

  const greenTotal = entries
    .filter((e) => e.verdict === "green")
    .reduce((sum, e) => sum + (parseFloat(e.amount.replace("₹", "")) || 0), 0);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold text-[#2e1065]">
        Hisaab Ledger — {shop?.shop_name ?? "My Shop"}
      </h1>
      <p className="text-sm text-slate-600">
        सत्यापित (Green) कुल: <strong>₹{greenTotal}</strong> · UTR हमेशा masked दिखता है।
      </p>
      {entries.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-500">
          अभी कोई check नहीं है। पहला screenshot check करें।
        </p>
      ) : (
        <ul className="space-y-2">
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3"
            >
              <div>
                <div className="font-bold">{entry.amount}</div>
                <div className="text-xs text-slate-500">
                  UTR {entry.utrMasked} · {entry.createdAt}
                </div>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${BADGE[entry.verdict]}`}>
                {entry.verdict.toUpperCase()} · {entry.riskScore}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
