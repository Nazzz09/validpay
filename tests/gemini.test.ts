import { describe, expect, it, vi } from "vitest";
import {
  parseExtractionResponse,
  stripJsonFences,
  withRetry,
  ExtractionInconclusiveError,
} from "@/lib/gemini";

const validJson = JSON.stringify({
  amount: 500,
  utr: "412345678901",
  receiver: "Sharma Kirana Store",
  timestamp: "25 Dec 2026, 10:30 AM",
  status: "success",
  ui_anomalies: [],
  confidence: 0.95,
});

describe("parseExtractionResponse", () => {
  it("parses clean JSON with all fields", () => {
    const parsed = parseExtractionResponse(validJson);
    expect(parsed.amount).toBe(500);
    expect(parsed.utr).toBe("412345678901");
    expect(parsed.status).toBe("success");
  });

  it("strips ```json fences before parsing", () => {
    const fenced = "```json\n" + validJson + "\n```";
    expect(stripJsonFences(fenced)).toBe(validJson);
    expect(parseExtractionResponse(fenced).amount).toBe(500);
  });

  it("throws ExtractionInconclusiveError on invalid JSON (route returns 422)", () => {
    expect(() => parseExtractionResponse("not json at all")).toThrow(
      ExtractionInconclusiveError,
    );
  });

  it("throws on schema mismatch", () => {
    expect(() => parseExtractionResponse(JSON.stringify({ amount: "five hundred" }))).toThrow(
      ExtractionInconclusiveError,
    );
  });
});

describe("withRetry", () => {
  it("retries on 429 and then succeeds", async () => {
    const sleep = vi.fn(async () => {});
    let calls = 0;
    const result = await withRetry(
      async () => {
        calls++;
        if (calls < 3) {
          const err = new Error("429 Too Many Requests") as Error & { status: number };
          err.status = 429;
          throw err;
        }
        return "ok";
      },
      { sleep, random: () => 0 },
    );
    expect(result).toBe("ok");
    expect(calls).toBe(3);
    expect(sleep).toHaveBeenCalledTimes(2);
  });

  it("respects server retryDelay", async () => {
    const sleep = vi.fn(async () => {});
    let calls = 0;
    await withRetry(
      async () => {
        calls++;
        if (calls === 1) {
          const err = new Error('503 unavailable, "retryDelay": "2s"') as Error & {
            status: number;
          };
          err.status = 503;
          throw err;
        }
        return "ok";
      },
      { sleep, random: () => 0 },
    );
    expect(sleep).toHaveBeenCalledWith(2000);
  });

  it("does not retry non-retryable errors", async () => {
    const sleep = vi.fn(async () => {});
    await expect(
      withRetry(
        async () => {
          throw new Error("400 bad request");
        },
        { sleep },
      ),
    ).rejects.toThrow("400");
    expect(sleep).not.toHaveBeenCalled();
  });

  it("gives up after max attempts", async () => {
    const sleep = vi.fn(async () => {});
    let calls = 0;
    await expect(
      withRetry(
        async () => {
          calls++;
          const err = new Error("503") as Error & { status: number };
          err.status = 503;
          throw err;
        },
        { sleep, random: () => 0 },
      ),
    ).rejects.toThrow("503");
    expect(calls).toBe(3);
  });
});
