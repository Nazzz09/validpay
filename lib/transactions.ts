import "server-only";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { maskUtr, unpackDecrypt } from "@/lib/crypto";

export interface TxEntry {
  id: string;
  amount: number | null;
  utrMasked: string;
  verdict: string;
  riskScore: number;
  createdAt: string;
  createdAtIso: string;
}

/** Auth-guarded shop + recent transactions via RLS session client. */
export async function getShopTransactions(limit = 100): Promise<{ shopName: string; entries: TxEntry[] }> {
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
        .limit(limit)
    : { data: [] };

  const entries: TxEntry[] = (rows ?? []).map((row) => {
    let amount: number | null = null;
    let utrMasked = "••••";
    try {
      const parsed = parseFloat(unpackDecrypt(row.amount_encrypted as string));
      amount = Number.isFinite(parsed) ? parsed : null;
      utrMasked = maskUtr(unpackDecrypt(row.utr_encrypted as string));
    } catch {
      // Key rotated/missing: placeholders, never crash or leak ciphertext.
    }
    return {
      id: row.id as string,
      amount,
      utrMasked,
      verdict: row.verdict as string,
      riskScore: row.risk_score as number,
      createdAt: new Date(row.created_at as string).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
      createdAtIso: row.created_at as string,
    };
  });

  return { shopName: shop?.shop_name ?? "My Shop", entries };
}
