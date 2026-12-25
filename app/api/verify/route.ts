import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { missingServerEnvKeys } from "@/lib/env";
import { validateImageBase64, stripDataUrlPrefix } from "@/lib/image";
import { extractPaymentFromScreenshot, ExtractionInconclusiveError } from "@/lib/gemini";
import {
  evaluateVerdict,
  buildEvidencePacket,
  buildComplaintDraft,
} from "@/lib/verdict";
import { hashBytes, hashUtr, maskUtr, packEncrypted } from "@/lib/crypto";
import { checkRateLimits, clientIpFromHeaders } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const maxDuration = 30;

const requestSchema = z.object({
  imageBase64: z.string().min(1),
  expectedAmount: z.number().positive().max(10_000_000),
  // Optional and never trusted: if provided it must match the session shop.
  shopId: z.string().uuid().optional(),
});

function jsonError(status: number, error: string, message: string, headers?: HeadersInit) {
  return NextResponse.json({ error, message }, { status, headers });
}

/** CSRF guard: cookie-authenticated POSTs must come from our own origin. */
function originAllowed(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // non-browser clients (curl) send no Origin
  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  if (!originAllowed(request)) {
    return jsonError(403, "forbidden_origin", "Request origin is not allowed.");
  }

  // Fail clearly (no stack trace) when server configuration is incomplete.
  const missing = missingServerEnvKeys();
  if (missing.length > 0) {
    console.error("ValidPay server misconfiguration, missing env keys:", missing.join(", "));
    return jsonError(
      500,
      "server_misconfigured",
      `Server is not fully configured. Missing: ${missing.join(", ")}. See README setup steps.`,
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "invalid_json", "Request body must be valid JSON.");
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, "invalid_request", "expectedAmount and imageBase64 are required.");
  }
  const { imageBase64, expectedAmount, shopId: clientShopId } = parsed.data;

  // Server-side image validation (size + magic-byte MIME), never trust client.
  const image = validateImageBase64(imageBase64);
  if (!image.ok) {
    return jsonError(image.status, image.error, image.message);
  }

  // Auth guard.
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return jsonError(500, "server_misconfigured", "Supabase is not configured on the server.");
  }
  let user = null;
  try {
    const result = await supabase.auth.getUser();
    user = result.data.user;
  } catch {
    return jsonError(503, "auth_unavailable", "Login service is unavailable. Please try again.");
  }
  if (!user) {
    return jsonError(401, "unauthenticated", "Please log in to check a payment screenshot.");
  }

  // Derive the shop from the session — never trust a client-provided shopId.
  let { data: shop } = await supabase
    .from("shops")
    .select("id, shop_name")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!shop) {
    // Signup trigger normally creates this; fallback for older accounts.
    const { data: created, error: createError } = await supabase
      .from("shops")
      .insert({ owner_id: user.id, shop_name: "My Shop" })
      .select("id, shop_name")
      .single();
    if (createError || !created) {
      console.error("ValidPay shop creation failed:", createError?.code ?? "unknown");
      return jsonError(500, "shop_setup_failed", "Could not set up your shop. Please try again.");
    }
    shop = created;
  }

  if (clientShopId && clientShopId !== shop.id) {
    return jsonError(403, "forbidden_shop", "You cannot submit checks for another shop.");
  }

  // Rate limits BEFORE the paid Gemini call.
  const rate = await checkRateLimits(clientIpFromHeaders(request.headers), shop.id);
  if (!rate.configured && process.env.NODE_ENV !== "production") {
    console.warn("ValidPay: Upstash not configured — rate limiting skipped in development.");
  }
  if (!rate.ok) {
    const retryAfter = rate.retryAfterSeconds ?? 60;
    return jsonError(
      rate.configured ? 429 : 503,
      rate.configured ? "rate_limited" : "rate_limit_unavailable",
      rate.configured
        ? "Too many checks. Please wait and try again."
        : "Rate limiting is not configured; checks are temporarily unavailable.",
      { "Retry-After": String(retryAfter) },
    );
  }

  // Gemini Vision extraction.
  let extracted;
  try {
    extracted = await extractPaymentFromScreenshot(
      stripDataUrlPrefix(imageBase64),
      image.mime,
    );
  } catch (err) {
    if (err instanceof ExtractionInconclusiveError) {
      return jsonError(
        422,
        "extraction_inconclusive",
        "Screenshot could not be read clearly. Please upload a sharper image or check your bank app.",
      );
    }
    // Log enough to diagnose (name/status/message) without leaking secrets:
    // strip the API key and any long base64-looking blob (image data).
    const errName = err instanceof Error ? err.name : "unknown";
    const errStatus =
      typeof err === "object" && err !== null && "status" in err
        ? String((err as { status: unknown }).status)
        : "n/a";
    let errMessage = err instanceof Error ? err.message : String(err);
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) errMessage = errMessage.split(apiKey).join("[redacted]");
    errMessage = errMessage
      .replace(/[A-Za-z0-9+/=_-]{40,}/g, "[redacted]")
      .slice(0, 200);
    console.error(
      `ValidPay extraction failed: name=${errName} status=${errStatus} message=${errMessage}`,
    );
    return jsonError(502, "extraction_failed", "Payment check service is busy. Please try again.");
  }

  // Duplicate-UTR lookup, scoped to this shop only.
  const utrHash = hashUtr(extracted.utr);
  const screenshotHash = hashBytes(image.bytes);
  let existingUtrHashes: string[] = [];
  if (extracted.utr.trim().length > 0) {
    const { data: duplicates, error: dupError } = await supabase
      .from("transactions")
      .select("utr_hash")
      .eq("shop_id", shop.id)
      .eq("utr_hash", utrHash)
      .limit(1);
    if (dupError) {
      console.error("ValidPay duplicate check failed:", dupError.code);
      return jsonError(500, "check_failed", "Could not complete the check. Please try again.");
    }
    existingUtrHashes = (duplicates ?? []).map((row) => row.utr_hash as string);
  }

  const { verdict, riskScore, reasons } = evaluateVerdict(
    extracted,
    expectedAmount,
    existingUtrHashes,
    utrHash,
  );

  // Store encrypted fields. gemini_raw is redacted: no plaintext
  // amount/UTR/receiver ever lands in the database.
  const { error: insertError } = await supabase.from("transactions").insert({
    shop_id: shop.id,
    amount_encrypted: packEncrypted(String(extracted.amount)),
    utr_encrypted: packEncrypted(extracted.utr),
    receiver_encrypted: extracted.receiver ? packEncrypted(extracted.receiver) : null,
    screenshot_hash: screenshotHash,
    utr_hash: utrHash,
    verdict,
    risk_score: riskScore,
    gemini_raw: {
      status: extracted.status,
      timestamp: extracted.timestamp,
      ui_anomalies: extracted.ui_anomalies,
      confidence: extracted.confidence,
    },
  });
  if (insertError) {
    console.error("ValidPay transaction insert failed:", insertError.code);
    return jsonError(500, "save_failed", "Check completed but could not be saved. Please try again.");
  }

  const evidencePacket =
    verdict === "red"
      ? buildEvidencePacket({
          shopName: shop.shop_name,
          expectedAmount,
          screenshotHash,
          extracted,
          verdict,
          riskScore,
          reasons,
        })
      : null;

  const complaintDraft =
    verdict === "red"
      ? buildComplaintDraft({
          shopName: shop.shop_name,
          amount: extracted.amount,
          utr: extracted.utr,
          date: new Date(),
          reasons,
        })
      : null;

  return NextResponse.json({
    verdict,
    riskScore,
    reasons,
    extracted: {
      amount: extracted.amount,
      receiver: extracted.receiver,
      timestamp: extracted.timestamp,
      status: extracted.status,
      ui_anomalies: extracted.ui_anomalies,
      confidence: extracted.confidence,
      utrMasked: maskUtr(extracted.utr),
    },
    screenshotHash,
    evidencePacket,
    complaintDraft,
    ledgerAdded: verdict === "green",
  });
}
