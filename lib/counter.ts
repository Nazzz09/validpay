/** Pure counter logic: udhaar khata, stock alerts, daily closing. */

export interface UdhaarEntry {
  id: string;
  customerId: string;
  kind: "udhaar" | "payment";
  amount: number;
  note: string | null;
  createdAtIso: string;
}

export interface UdhaarCustomer {
  id: string;
  name: string;
  phone: string | null;
  createdAtIso: string;
}

export interface CustomerBalance {
  customer: UdhaarCustomer;
  balance: number;
  totalUdhaar: number;
  totalPaid: number;
  /** Days since oldest still-unpaid udhaar (FIFO), null if settled. */
  ageDays: number | null;
  entries: UdhaarEntry[];
}

/** FIFO: payments settle oldest udhaar first; age = oldest unpaid remainder. */
export function customerBalance(
  customer: UdhaarCustomer,
  entries: UdhaarEntry[],
  now: Date = new Date(),
): CustomerBalance {
  const mine = entries
    .filter((e) => e.customerId === customer.id)
    .sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));
  const totalUdhaar = mine.filter((e) => e.kind === "udhaar").reduce((s, e) => s + e.amount, 0);
  const totalPaid = mine.filter((e) => e.kind === "payment").reduce((s, e) => s + e.amount, 0);
  const balance = Math.max(0, round2(totalUdhaar - totalPaid));

  let remainingPaid = totalPaid;
  let ageDays: number | null = null;
  for (const e of mine) {
    if (e.kind !== "udhaar") continue;
    if (remainingPaid >= e.amount) {
      remainingPaid = round2(remainingPaid - e.amount);
    } else {
      ageDays = Math.max(
        0,
        Math.floor((now.getTime() - new Date(e.createdAtIso).getTime()) / 86_400_000),
      );
      break;
    }
  }
  if (balance <= 0) ageDays = null;
  return { customer, balance, totalUdhaar: round2(totalUdhaar), totalPaid: round2(totalPaid), ageDays, entries: [...mine].reverse() };
}

export function totalOutstanding(balances: CustomerBalance[]): number {
  return round2(balances.reduce((s, b) => s + b.balance, 0));
}

/** Normalise Indian phone to wa.me digits (91 + 10 digits), null if invalid. */
export function normalizePhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  const ten = digits.length === 12 && digits.startsWith("91") ? digits.slice(2)
    : digits.length === 11 && digits.startsWith("0") ? digits.slice(1)
    : digits.length === 10 ? digits
    : null;
  return ten && /^[6-9]\d{9}$/.test(ten) ? `91${ten}` : null;
}

export function whatsappReminderUrl(customer: UdhaarCustomer, balance: number): string | null {
  const phone = normalizePhone(customer.phone);
  if (!phone || balance <= 0) return null;
  const msg =
    `Namaste ${customer.name} ji, aapka hamari dukaan par ₹${balance.toLocaleString("en-IN")} udhaar baaki hai. ` +
    `Jab suvidha ho, kripya bhugtan kar dein. Dhanyavaad! — ValidPay (CODE & CO.)`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
}

/* ---------------- stock ---------------- */

export interface StockItem {
  id: string;
  name: string;
  qty: number;
  lowThreshold: number;
  expiryDate: string | null; // YYYY-MM-DD
  createdAtIso: string;
}

export type StockUrgency = "expired" | "expiring" | "low" | "ok";

export function stockUrgency(item: StockItem, todayIst: string): StockUrgency {
  if (item.expiryDate) {
    const days = daysBetween(todayIst, item.expiryDate);
    if (days < 0) return "expired";
    if (days <= 7) return "expiring";
  }
  if (item.qty <= item.lowThreshold) return "low";
  return "ok";
}

const URGENCY_RANK: Record<StockUrgency, number> = { expired: 0, expiring: 1, low: 2, ok: 3 };

export function sortStockByUrgency(items: StockItem[], todayIst: string): StockItem[] {
  return [...items].sort((a, b) => {
    const r = URGENCY_RANK[stockUrgency(a, todayIst)] - URGENCY_RANK[stockUrgency(b, todayIst)];
    if (r !== 0) return r;
    const ea = a.expiryDate ?? "9999-12-31";
    const eb = b.expiryDate ?? "9999-12-31";
    if (ea !== eb) return ea.localeCompare(eb);
    return a.qty - b.qty;
  });
}

export function stockAlertCounts(items: StockItem[], todayIst: string) {
  const counts = { expired: 0, expiring: 0, low: 0, total: 0 };
  for (const item of items) {
    const u = stockUrgency(item, todayIst);
    if (u !== "ok") {
      counts[u] += 1;
      counts.total += 1;
    }
  }
  return counts;
}

export function daysBetween(fromYmd: string, toYmd: string): number {
  const ms = Date.parse(`${toYmd}T00:00:00Z`) - Date.parse(`${fromYmd}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

export function todayIstYmd(now: Date = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

export function isTodayIst(iso: string, todayIst: string): boolean {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) === todayIst;
}

/* ---------------- daily closing ---------------- */

export interface ClosingInput {
  greenTotal: number;
  greenCount: number;
  yellowTotal: number;
  yellowCount: number;
  redTotal: number;
  redCount: number;
  udhaarGivenToday: number;
  udhaarCollectedToday: number;
  openingFloat: number;
  cashSales: number;
  cashCounted: number;
}

export interface ClosingResult extends ClosingInput {
  expectedDrawer: number;
  difference: number;
  summaryText: string;
}

export function computeClosing(input: ClosingInput, dateLabel: string): ClosingResult {
  const expectedDrawer = round2(input.openingFloat + input.cashSales + input.udhaarCollectedToday);
  const difference = round2(input.cashCounted - expectedDrawer);
  const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
  const diffText =
    difference === 0 ? "Hisaab barabar ✓"
    : difference > 0 ? `${inr(difference)} zyada`
    : `${inr(Math.abs(difference))} kam`;
  const summaryText =
    `ValidPay Daily Closing (${dateLabel}) — Verified UPI: ${inr(input.greenTotal)} (${input.greenCount}), ` +
    `Yellow check baaki: ${inr(input.yellowTotal)} (${input.yellowCount}), Red blocked: ${inr(input.redTotal)} (${input.redCount}), ` +
    `Udhaar diya: ${inr(input.udhaarGivenToday)}, Udhaar mila: ${inr(input.udhaarCollectedToday)}, ` +
    `Cash bikri: ${inr(input.cashSales)}, Drawer expected: ${inr(expectedDrawer)}, Ginti: ${inr(input.cashCounted)} — ${diffText}. (CODE & CO.)`;
  return { ...input, expectedDrawer, difference, summaryText };
}

/* ---------------- setup detection ---------------- */

/** True when PostgREST says the counter tables do not exist yet. */
export function isMissingTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205" || error.code === "PGRST204") return true;
  const m = (error.message ?? "").toLowerCase();
  return (
    m.includes("does not exist") ||
    m.includes("could not find the table") ||
    m.includes("schema cache")
  );
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
