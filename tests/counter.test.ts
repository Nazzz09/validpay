import { describe, expect, it } from "vitest";
import {
  computeClosing,
  customerBalance,
  isMissingTableError,
  normalizePhone,
  sortStockByUrgency,
  stockAlertCounts,
  stockUrgency,
  totalOutstanding,
  whatsappReminderUrl,
  type StockItem,
  type UdhaarCustomer,
  type UdhaarEntry,
} from "@/lib/counter";

const cust: UdhaarCustomer = { id: "c1", name: "Sharma Ji", phone: "9876543210", createdAtIso: "2026-12-01T00:00:00Z" };
const entry = (kind: "udhaar" | "payment", amount: number, day: string): UdhaarEntry => ({
  id: `${kind}-${amount}-${day}`,
  customerId: "c1",
  kind,
  amount,
  note: null,
  createdAtIso: `2026-12-${day}T10:00:00Z`,
});

describe("udhaar balance (FIFO age)", () => {
  it("partial payment settles oldest first, age from oldest unpaid", () => {
    const b = customerBalance(cust, [entry("udhaar", 500, "01"), entry("udhaar", 300, "10"), entry("payment", 500, "15")], new Date("2026-12-20T10:00:00Z"));
    expect(b.balance).toBe(300);
    expect(b.ageDays).toBe(10);
  });
  it("settled customer has zero balance and null age", () => {
    const b = customerBalance(cust, [entry("udhaar", 500, "01"), entry("payment", 600, "15")]);
    expect(b.balance).toBe(0);
    expect(b.ageDays).toBeNull();
  });
  it("total outstanding sums balances", () => {
    const b = customerBalance(cust, [entry("udhaar", 750, "01")]);
    expect(totalOutstanding([b, b])).toBe(1500);
  });
});

describe("phone + whatsapp", () => {
  it("normalizes Indian numbers", () => {
    expect(normalizePhone("+91 98765 43210")).toBe("919876543210");
    expect(normalizePhone("09876543210")).toBe("919876543210");
    expect(normalizePhone("12345")).toBeNull();
    expect(normalizePhone(null)).toBeNull();
  });
  it("reminder link only with phone and balance", () => {
    expect(whatsappReminderUrl(cust, 500)).toContain("https://wa.me/919876543210?text=");
    expect(whatsappReminderUrl(cust, 0)).toBeNull();
    expect(whatsappReminderUrl({ ...cust, phone: null }, 500)).toBeNull();
  });
});

const item = (name: string, qty: number, expiryDate: string | null, lowThreshold = 5): StockItem => ({
  id: name, name, qty, lowThreshold, expiryDate, createdAtIso: "2026-12-01T00:00:00Z",
});

describe("stock urgency", () => {
  const today = "2026-12-26";
  it("classifies expired / expiring / low / ok", () => {
    expect(stockUrgency(item("a", 50, "2026-12-25"), today)).toBe("expired");
    expect(stockUrgency(item("b", 50, "2027-01-02"), today)).toBe("expiring");
    expect(stockUrgency(item("c", 5, null), today)).toBe("low");
    expect(stockUrgency(item("d", 50, "2027-06-01"), today)).toBe("ok");
  });
  it("sorts most urgent first and counts alerts", () => {
    const items = [item("ok", 50, null), item("low", 2, null), item("exp", 50, "2026-12-20"), item("soon", 50, "2026-12-30")];
    expect(sortStockByUrgency(items, today).map((i) => i.name)).toEqual(["exp", "soon", "low", "ok"]);
    expect(stockAlertCounts(items, today)).toEqual({ expired: 1, expiring: 1, low: 1, total: 3 });
  });
});

describe("daily closing", () => {
  it("expected drawer and difference", () => {
    const r = computeClosing({
      greenTotal: 5000, greenCount: 10, yellowTotal: 500, yellowCount: 1,
      redTotal: 2000, redCount: 1, udhaarGivenToday: 800, udhaarCollectedToday: 300,
      openingFloat: 1000, cashSales: 2000, cashCounted: 3200,
    }, "26/12/2026");
    expect(r.expectedDrawer).toBe(3300);
    expect(r.difference).toBe(-100);
    expect(r.summaryText).toContain("₹100 kam");
    expect(r.summaryText).toContain("CODE & CO.");
  });
  it("barabar when counted matches", () => {
    const r = computeClosing({
      greenTotal: 0, greenCount: 0, yellowTotal: 0, yellowCount: 0, redTotal: 0, redCount: 0,
      udhaarGivenToday: 0, udhaarCollectedToday: 0, openingFloat: 500, cashSales: 500, cashCounted: 1000,
    }, "26/12/2026");
    expect(r.difference).toBe(0);
    expect(r.summaryText).toContain("barabar");
  });
});

describe("missing table detection", () => {
  it("detects PostgREST / postgres missing-table errors", () => {
    expect(isMissingTableError({ code: "42P01" })).toBe(true);
    expect(isMissingTableError({ code: "PGRST205", message: "Could not find the table" })).toBe(true);
    expect(isMissingTableError({ code: "23505", message: "duplicate key" })).toBe(false);
    expect(isMissingTableError(null)).toBe(false);
  });
});
