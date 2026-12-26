"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireShop } from "@/lib/counter-server";
import { normalizePhone } from "@/lib/counter";

const uuid = z.string().uuid();
const amount = z.coerce.number().positive().max(10_000_000);

function done(paths: string[]) {
  for (const p of paths) revalidatePath(p);
}

/* ---------------- Udhaar ---------------- */

export async function addUdhaarCustomer(formData: FormData) {
  const parsed = z
    .object({
      name: z.string().trim().min(1).max(80),
      phone: z.string().trim().max(20).optional().default(""),
    })
    .safeParse({ name: formData.get("name"), phone: formData.get("phone") ?? "" });
  if (!parsed.success) return;
  const phone = parsed.data.phone ? normalizePhone(parsed.data.phone) : null;
  if (parsed.data.phone && !phone) return; // invalid phone: reject, never log it
  const ctx = await requireShop();
  if (!ctx.shopId) return;
  await ctx.supabase.from("udhaar_customers").insert({
    shop_id: ctx.shopId,
    name: parsed.data.name,
    phone: phone ? phone.slice(2) : null,
  });
  done(["/udhaar", "/dashboard", "/closing"]);
}

export async function addUdhaarEntry(formData: FormData) {
  const parsed = z
    .object({
      customerId: uuid,
      kind: z.enum(["udhaar", "payment"]),
      amount,
      note: z.string().trim().max(200).optional().default(""),
    })
    .safeParse({
      customerId: formData.get("customerId"),
      kind: formData.get("kind"),
      amount: formData.get("amount"),
      note: formData.get("note") ?? "",
    });
  if (!parsed.success) return;
  const ctx = await requireShop();
  if (!ctx.shopId) return;
  // Verify the customer belongs to this shop (RLS also enforces).
  const { data: cust } = await ctx.supabase
    .from("udhaar_customers")
    .select("id")
    .eq("id", parsed.data.customerId)
    .eq("shop_id", ctx.shopId)
    .maybeSingle();
  if (!cust) return;
  await ctx.supabase.from("udhaar_entries").insert({
    shop_id: ctx.shopId,
    customer_id: parsed.data.customerId,
    kind: parsed.data.kind,
    amount: parsed.data.amount,
    note: parsed.data.note || null,
  });
  done(["/udhaar", "/dashboard", "/closing"]);
}

export async function deleteUdhaarCustomer(formData: FormData) {
  const parsed = z.object({ customerId: uuid }).safeParse({ customerId: formData.get("customerId") });
  if (!parsed.success) return;
  const ctx = await requireShop();
  if (!ctx.shopId) return;
  await ctx.supabase
    .from("udhaar_customers")
    .delete()
    .eq("id", parsed.data.customerId)
    .eq("shop_id", ctx.shopId);
  done(["/udhaar", "/dashboard", "/closing"]);
}

/* ---------------- Stock ---------------- */

export async function addStockItem(formData: FormData) {
  const parsed = z
    .object({
      name: z.string().trim().min(1).max(100),
      qty: z.coerce.number().int().min(0).max(1_000_000),
      lowThreshold: z.coerce.number().int().min(0).max(100_000).default(5),
      expiryDate: z
        .string()
        .trim()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional()
        .or(z.literal("")),
    })
    .safeParse({
      name: formData.get("name"),
      qty: formData.get("qty"),
      lowThreshold: formData.get("lowThreshold") || 5,
      expiryDate: formData.get("expiryDate") ?? "",
    });
  if (!parsed.success) return;
  const ctx = await requireShop();
  if (!ctx.shopId) return;
  await ctx.supabase.from("stock_items").insert({
    shop_id: ctx.shopId,
    name: parsed.data.name,
    qty: parsed.data.qty,
    low_threshold: parsed.data.lowThreshold,
    expiry_date: parsed.data.expiryDate || null,
  });
  done(["/stock", "/dashboard"]);
}

export async function adjustStockQty(formData: FormData) {
  const parsed = z
    .object({ itemId: uuid, delta: z.coerce.number().int().min(-1000).max(1000) })
    .safeParse({ itemId: formData.get("itemId"), delta: formData.get("delta") });
  if (!parsed.success || parsed.data.delta === 0) return;
  const ctx = await requireShop();
  if (!ctx.shopId) return;
  const { data: item } = await ctx.supabase
    .from("stock_items")
    .select("qty")
    .eq("id", parsed.data.itemId)
    .eq("shop_id", ctx.shopId)
    .maybeSingle();
  if (!item) return;
  const next = Math.max(0, Number(item.qty) + parsed.data.delta);
  await ctx.supabase
    .from("stock_items")
    .update({ qty: next, updated_at: new Date().toISOString() })
    .eq("id", parsed.data.itemId)
    .eq("shop_id", ctx.shopId);
  done(["/stock", "/dashboard"]);
}

export async function deleteStockItem(formData: FormData) {
  const parsed = z.object({ itemId: uuid }).safeParse({ itemId: formData.get("itemId") });
  if (!parsed.success) return;
  const ctx = await requireShop();
  if (!ctx.shopId) return;
  await ctx.supabase
    .from("stock_items")
    .delete()
    .eq("id", parsed.data.itemId)
    .eq("shop_id", ctx.shopId);
  done(["/stock", "/dashboard"]);
}
