import "server-only";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  isMissingTableError,
  type StockItem,
  type UdhaarCustomer,
  type UdhaarEntry,
} from "@/lib/counter";

type Supabase = NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>;

export interface ShopContext {
  supabase: Supabase;
  userId: string;
  shopId: string | null;
}

/** Auth-guarded session + own shop id (never client-supplied). */
export async function requireShop(): Promise<ShopContext> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/login?setup=1");
  let user = null;
  try {
    user = (await supabase.auth.getUser()).data.user;
  } catch {
    redirect("/login?setup=1");
  }
  if (!user) redirect("/login");
  const { data: shop } = await supabase
    .from("shops")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle();
  return { supabase, userId: user.id, shopId: (shop?.id as string) ?? null };
}

export interface UdhaarData {
  setupPending: boolean;
  customers: UdhaarCustomer[];
  entries: UdhaarEntry[];
}

export async function getUdhaarData(ctx: ShopContext): Promise<UdhaarData> {
  if (!ctx.shopId) return { setupPending: false, customers: [], entries: [] };
  const [custRes, entryRes] = await Promise.all([
    ctx.supabase
      .from("udhaar_customers")
      .select("id, name, phone, created_at")
      .eq("shop_id", ctx.shopId)
      .order("created_at", { ascending: false })
      .limit(500),
    ctx.supabase
      .from("udhaar_entries")
      .select("id, customer_id, kind, amount, note, created_at")
      .eq("shop_id", ctx.shopId)
      .order("created_at", { ascending: false })
      .limit(2000),
  ]);
  if (isMissingTableError(custRes.error) || isMissingTableError(entryRes.error)) {
    return { setupPending: true, customers: [], entries: [] };
  }
  return {
    setupPending: false,
    customers: (custRes.data ?? []).map((r) => ({
      id: r.id as string,
      name: r.name as string,
      phone: (r.phone as string) ?? null,
      createdAtIso: r.created_at as string,
    })),
    entries: (entryRes.data ?? []).map((r) => ({
      id: r.id as string,
      customerId: r.customer_id as string,
      kind: r.kind as "udhaar" | "payment",
      amount: Number(r.amount),
      note: (r.note as string) ?? null,
      createdAtIso: r.created_at as string,
    })),
  };
}

export interface StockData {
  setupPending: boolean;
  items: StockItem[];
}

export async function getStockData(ctx: ShopContext): Promise<StockData> {
  if (!ctx.shopId) return { setupPending: false, items: [] };
  const res = await ctx.supabase
    .from("stock_items")
    .select("id, name, qty, low_threshold, expiry_date, created_at")
    .eq("shop_id", ctx.shopId)
    .order("created_at", { ascending: false })
    .limit(500);
  if (isMissingTableError(res.error)) return { setupPending: true, items: [] };
  return {
    setupPending: false,
    items: (res.data ?? []).map((r) => ({
      id: r.id as string,
      name: r.name as string,
      qty: Number(r.qty),
      lowThreshold: Number(r.low_threshold),
      expiryDate: (r.expiry_date as string) ?? null,
      createdAtIso: r.created_at as string,
    })),
  };
}
