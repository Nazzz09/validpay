/**
 * Pure rule engine for the ValidPay verdict. No I/O — fully unit-testable.
 *
 * Priority order (per spec):
 *  1. Amount mismatch            -> RED
 *  2. Duplicate UTR              -> RED
 *  3. Status not "success"       -> YELLOW
 *  4. UI anomalies detected      -> YELLOW
 *  5. Confidence < 0.7           -> YELLOW
 *  6. Otherwise                  -> GREEN
 *
 * A screenshot alone can never prove bank credit; GREEN means "no risk
 * signals found", YELLOW forces a bank-app check, RED means do not release
 * goods.
 */

export type Verdict = "green" | "yellow" | "red";
export type PaymentStatus = "success" | "pending" | "failed" | "unknown";

export interface ExtractedPayment {
  amount: number;
  utr: string;
  receiver: string;
  timestamp: string;
  status: PaymentStatus;
  ui_anomalies: string[];
  confidence: number;
}

export interface VerdictReason {
  code: string;
  en: string;
  hi: string;
}

export interface VerdictResult {
  verdict: Verdict;
  riskScore: number;
  reasons: VerdictReason[];
}

const REASONS: Record<string, { en: string; hi: string }> = {
  amount_mismatch: {
    en: "Screenshot amount does not match the expected amount.",
    hi: "स्क्रीनशॉट की राशि अपेक्षित राशि से मेल नहीं खाती।",
  },
  duplicate_utr: {
    en: "This UTR was already used in an earlier payment at this shop.",
    hi: "यह UTR इस दुकान पर पहले ही इस्तेमाल हो चुका है।",
  },
  missing_utr: {
    en: "No UTR / transaction ID could be read from the screenshot.",
    hi: "स्क्रीनशॉट से UTR / ट्रांज़ैक्शन ID नहीं पढ़ा जा सका।",
  },
  status_not_success: {
    en: "Payment status is not clearly 'successful'.",
    hi: "भुगतान की स्थिति स्पष्ट रूप से 'सफल' नहीं है।",
  },
  ui_anomaly_detected: {
    en: "Edited-looking interface or spelling anomalies were detected.",
    hi: "एडिट किया हुआ इंटरफ़ेस या स्पेलिंग की गड़बड़ी मिली।",
  },
  low_confidence: {
    en: "Screenshot is unclear; extraction confidence is low.",
    hi: "स्क्रीनशॉट साफ़ नहीं है; पढ़ने का भरोसा कम है।",
  },
  all_checks_passed: {
    en: "Amount, status and UTR checks passed with no anomalies.",
    hi: "राशि, स्थिति और UTR की जांच पास हुई, कोई गड़बड़ी नहीं मिली।",
  },
};

function reason(code: string): VerdictReason {
  return { code, ...REASONS[code] };
}

export function evaluateVerdict(
  extracted: ExtractedPayment,
  expectedAmount: number,
  existingUtrHashes: string[],
  utrHash: string,
): VerdictResult {
  const reasons: VerdictReason[] = [];
  let riskScore = 5;

  const amountMatches = Math.abs(extracted.amount - expectedAmount) < 0.01;
  if (!amountMatches) {
    reasons.push(reason("amount_mismatch"));
    riskScore = Math.max(riskScore, 95);
  }

  const hasUtr = extracted.utr.trim().length > 0;
  if (hasUtr && existingUtrHashes.includes(utrHash)) {
    reasons.push(reason("duplicate_utr"));
    riskScore = Math.max(riskScore, 92);
  }

  const isRed = reasons.some(
    (r) => r.code === "amount_mismatch" || r.code === "duplicate_utr",
  );
  if (isRed) {
    return { verdict: "red", riskScore, reasons };
  }

  if (!hasUtr) {
    reasons.push(reason("missing_utr"));
    riskScore = Math.max(riskScore, 55);
  }
  if (extracted.status !== "success") {
    reasons.push(reason("status_not_success"));
    riskScore = Math.max(riskScore, 60);
  }
  if (extracted.ui_anomalies.length > 0) {
    reasons.push(reason("ui_anomaly_detected"));
    riskScore = Math.max(riskScore, 50 + Math.min(extracted.ui_anomalies.length * 5, 20));
  }
  if (extracted.confidence < 0.7) {
    reasons.push(reason("low_confidence"));
    riskScore = Math.max(riskScore, 45);
  }

  if (reasons.length > 0) {
    return { verdict: "yellow", riskScore, reasons };
  }

  return { verdict: "green", riskScore: 5, reasons: [reason("all_checks_passed")] };
}

export interface EvidencePacket {
  product: "ValidPay";
  generated_at: string;
  shop_name: string;
  expected_amount: number;
  screenshot_hash: string;
  extracted_fields: ExtractedPayment;
  verdict: Verdict;
  risk_score: number;
  reasons: VerdictReason[];
}

export function buildEvidencePacket(input: {
  shopName: string;
  expectedAmount: number;
  screenshotHash: string;
  extracted: ExtractedPayment;
  verdict: Verdict;
  riskScore: number;
  reasons: VerdictReason[];
  generatedAt?: Date;
}): EvidencePacket {
  return {
    product: "ValidPay",
    generated_at: (input.generatedAt ?? new Date()).toISOString(),
    shop_name: input.shopName,
    expected_amount: input.expectedAmount,
    screenshot_hash: input.screenshotHash,
    extracted_fields: input.extracted,
    verdict: input.verdict,
    risk_score: input.riskScore,
    reasons: input.reasons,
  };
}

export function buildComplaintDraft(input: {
  shopName: string;
  amount: number;
  utr: string;
  date: Date;
  reasons: VerdictReason[];
}): string {
  const dateStr = input.date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const reasonLines = input.reasons.map((r) => `- ${r.en}`).join("\n");
  return [
    "To,",
    "Cyber Fraud Helpline (1930) / Local Police Station",
    "",
    `Subject: Complaint regarding suspected fake UPI payment screenshot at ${input.shopName}`,
    "",
    `Respected Sir/Madam,`,
    "",
    `On ${dateStr}, a customer at my shop "${input.shopName}" showed a UPI payment screenshot of Rs ${input.amount} (UTR: ${input.utr || "not readable"}) which our ValidPay check flagged as high risk for the following reasons:`,
    reasonLines,
    "",
    "No corresponding credit was received in my bank account. I request you to kindly register my complaint and help trace the fraudster. The evidence packet (screenshot hash and extracted details) is attached.",
    "",
    "Thanking you,",
    input.shopName,
  ].join("\n");
}
