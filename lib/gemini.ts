import "server-only";
import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { z } from "zod";
import type { ExtractedPayment } from "./verdict";
import type { ImageMime } from "./image";

export const GEMINI_MODEL = "gemini-3.5-flash-lite";

const extractedSchema = z.object({
  amount: z.number(),
  utr: z.string(),
  receiver: z.string(),
  timestamp: z.string(),
  status: z.enum(["success", "pending", "failed", "unknown"]),
  ui_anomalies: z.array(z.string()),
  confidence: z.number().min(0).max(1),
});

const responseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    amount: { type: Type.NUMBER },
    utr: { type: Type.STRING },
    receiver: { type: Type.STRING },
    timestamp: { type: Type.STRING },
    status: {
      type: Type.STRING,
      format: "enum",
      enum: ["success", "pending", "failed", "unknown"],
    },
    ui_anomalies: { type: Type.ARRAY, items: { type: Type.STRING } },
    confidence: { type: Type.NUMBER },
  },
  required: ["amount", "utr", "receiver", "timestamp", "status", "ui_anomalies", "confidence"],
};

const EXTRACTION_PROMPT = `You are ValidPay's payment-screenshot examiner for Indian small retailers.
Examine this UPI payment screenshot and extract ONLY what is visible:
- amount: the paid amount in INR as a number (0 if unreadable)
- utr: the UTR / transaction ID / reference number exactly as shown ("" if absent)
- receiver: receiver/payee name exactly as shown ("" if absent)
- timestamp: date/time exactly as shown ("" if absent)
- status: "success" only if the screen clearly shows payment successful/completed; "pending", "failed", or "unknown" otherwise
- ui_anomalies: list every sign of editing or faking you can see — edited or mismatched fonts, misaligned text, spelling errors in the app name or labels (e.g. "Paytm" misspelt, "Succesful"), inconsistent or impossible timestamp, suspicious UTR format (wrong length/characters), blurred or pasted-over regions, inconsistent colours/logos. Empty array if none.
- confidence: 0 to 1, how confident you are in the extracted fields. Blurry/cropped images must score low.
Do not guess values that are not visible. Return JSON only.`;

/** Strip ```json fences Gemini sometimes adds despite responseMimeType. */
export function stripJsonFences(text: string): string {
  return text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}

export class ExtractionInconclusiveError extends Error {
  constructor(message = "Extraction inconclusive") {
    super(message);
    this.name = "ExtractionInconclusiveError";
  }
}

export function parseExtractionResponse(text: string): ExtractedPayment {
  let json: unknown;
  try {
    json = JSON.parse(stripJsonFences(text));
  } catch {
    throw new ExtractionInconclusiveError("Gemini response was not valid JSON");
  }
  const parsed = extractedSchema.safeParse(json);
  if (!parsed.success) {
    throw new ExtractionInconclusiveError("Gemini response did not match the expected schema");
  }
  return parsed.data;
}

function errorStatus(err: unknown): number | null {
  if (typeof err === "object" && err !== null && "status" in err) {
    const status = (err as { status: unknown }).status;
    if (typeof status === "number") return status;
  }
  const message = err instanceof Error ? err.message : String(err);
  if (/\b429\b/.test(message)) return 429;
  if (/\b503\b/.test(message)) return 503;
  return null;
}

function retryDelayMs(err: unknown): number | null {
  const message = err instanceof Error ? err.message : String(err);
  const match = message.match(/retryDelay["']?\s*[:=]\s*["']?(\d+(?:\.\d+)?)s/i);
  if (match) return Math.ceil(parseFloat(match[1]) * 1000);
  return null;
}

/**
 * Retry on 429/503 with exponential backoff + jitter, respecting a
 * server-provided retryDelay when present. Max 3 attempts total.
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: {
    maxAttempts?: number;
    baseDelayMs?: number;
    sleep?: (ms: number) => Promise<void>;
    random?: () => number;
  } = {},
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 1000;
  const sleep = options.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const random = options.random ?? Math.random;

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const status = errorStatus(err);
      const retryable = status === 429 || status === 503;
      if (!retryable || attempt === maxAttempts) throw err;
      const serverDelay = retryDelayMs(err);
      const backoff = baseDelayMs * 2 ** (attempt - 1);
      const jitter = Math.floor(random() * 250);
      await sleep(serverDelay ?? backoff + jitter);
    }
  }
  throw lastError;
}

export async function extractPaymentFromScreenshot(
  imageBase64: string,
  mime: ImageMime,
): Promise<ExtractedPayment> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server");
  }
  // @google/genai (not the deprecated @google/generative-ai): the old SDK
  // rejects new AQ.-prefix Gemini API keys with 401
  // ACCESS_TOKEN_TYPE_UNSUPPORTED; this SDK accepts them.
  const ai = new GoogleGenAI({ apiKey });

  const text = await withRetry(async () => {
    const result = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        EXTRACTION_PROMPT,
        { inlineData: { data: imageBase64, mimeType: mime } },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema,
        temperature: 0,
      },
    });
    return result.text ?? "";
  });

  return parseExtractionResponse(text);
}
