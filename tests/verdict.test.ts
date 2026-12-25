import { describe, expect, it } from "vitest";
import {
  evaluateVerdict,
  buildEvidencePacket,
  buildComplaintDraft,
  type ExtractedPayment,
} from "@/lib/verdict";
import { hashUtr } from "@/lib/crypto";

const clean: ExtractedPayment = {
  amount: 500,
  utr: "412345678901",
  receiver: "Sharma Kirana Store",
  timestamp: "25 Dec 2026, 10:30 AM",
  status: "success",
  ui_anomalies: [],
  confidence: 0.95,
};

describe("evaluateVerdict", () => {
  it("clean matching screenshot returns GREEN", () => {
    const result = evaluateVerdict(clean, 500, [], hashUtr(clean.utr));
    expect(result.verdict).toBe("green");
    expect(result.reasons[0].code).toBe("all_checks_passed");
  });

  it("amount mismatch returns RED", () => {
    const result = evaluateVerdict({ ...clean, amount: 50 }, 500, [], hashUtr(clean.utr));
    expect(result.verdict).toBe("red");
    expect(result.reasons.map((r) => r.code)).toContain("amount_mismatch");
  });

  it("duplicate UTR returns RED on second attempt", () => {
    const existing = [hashUtr(clean.utr)];
    const result = evaluateVerdict(clean, 500, existing, hashUtr(clean.utr));
    expect(result.verdict).toBe("red");
    expect(result.reasons.map((r) => r.code)).toContain("duplicate_utr");
  });

  it("non-success status returns YELLOW", () => {
    const result = evaluateVerdict({ ...clean, status: "pending" }, 500, [], hashUtr(clean.utr));
    expect(result.verdict).toBe("yellow");
    expect(result.reasons.map((r) => r.code)).toContain("status_not_success");
  });

  it("UI anomalies return YELLOW", () => {
    const result = evaluateVerdict(
      { ...clean, ui_anomalies: ["Misspelt 'Succesful'"] },
      500,
      [],
      hashUtr(clean.utr),
    );
    expect(result.verdict).toBe("yellow");
    expect(result.reasons.map((r) => r.code)).toContain("ui_anomaly_detected");
  });

  it("low confidence returns YELLOW", () => {
    const result = evaluateVerdict({ ...clean, confidence: 0.5 }, 500, [], hashUtr(clean.utr));
    expect(result.verdict).toBe("yellow");
    expect(result.reasons.map((r) => r.code)).toContain("low_confidence");
  });

  it("RED takes priority over YELLOW signals", () => {
    const result = evaluateVerdict(
      { ...clean, amount: 5, status: "failed", confidence: 0.2 },
      500,
      [],
      hashUtr(clean.utr),
    );
    expect(result.verdict).toBe("red");
  });

  it("reasons include Hindi text", () => {
    const result = evaluateVerdict({ ...clean, amount: 5 }, 500, [], hashUtr(clean.utr));
    expect(result.reasons[0].hi.length).toBeGreaterThan(0);
  });
});

describe("evidence packet + 1930 draft", () => {
  it("evidence packet contains all required fields", () => {
    const packet = buildEvidencePacket({
      shopName: "Sharma Kirana Store",
      expectedAmount: 500,
      screenshotHash: "a".repeat(64),
      extracted: clean,
      verdict: "red",
      riskScore: 95,
      reasons: [{ code: "amount_mismatch", en: "mismatch", hi: "मेल नहीं" }],
      generatedAt: new Date("2026-12-25T10:30:00Z"),
    });
    expect(packet.screenshot_hash).toHaveLength(64);
    expect(packet.extracted_fields.utr).toBe(clean.utr);
    expect(packet.reasons).toHaveLength(1);
    expect(packet.generated_at).toBe("2026-12-25T10:30:00.000Z");
    expect(packet.shop_name).toBe("Sharma Kirana Store");
  });

  it("1930 draft includes shop name, amount, UTR and date", () => {
    const draft = buildComplaintDraft({
      shopName: "Sharma Kirana Store",
      amount: 500,
      utr: "412345678901",
      date: new Date("2026-12-25T10:30:00Z"),
      reasons: [{ code: "duplicate_utr", en: "UTR reused", hi: "UTR दोबारा" }],
    });
    expect(draft).toContain("Sharma Kirana Store");
    expect(draft).toContain("500");
    expect(draft).toContain("412345678901");
    expect(draft).toContain("1930");
    expect(draft).toMatch(/2026/);
  });
});
