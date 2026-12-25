import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

/**
 * Rate limiting, checked BEFORE any Gemini call:
 *  - Per IP:   sliding window 10 requests / 1 minute
 *  - Per shop: sliding window 50 requests / 1 day
 *
 * Behaviour when Upstash env vars are missing:
 *  - Production: FAIL CLOSED (503) — an unprotected Gemini endpoint is a
 *    cost/abuse risk.
 *  - Local development: allowed, but flagged via `configured: false` so the
 *    route can log a warning. This is explicit, never silent.
 */

export interface RateLimitOutcome {
  ok: boolean;
  configured: boolean;
  retryAfterSeconds?: number;
  limit?: number;
  remaining?: number;
}

let ipLimiter: Ratelimit | null = null;
let shopLimiter: Ratelimit | null = null;

function upstashConfigured(): boolean {
  return Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
}

function getLimiters(): { ip: Ratelimit; shop: Ratelimit } {
  if (!ipLimiter || !shopLimiter) {
    const redis = Redis.fromEnv();
    ipLimiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(10, "1 m"),
      prefix: "validpay:ip",
    });
    shopLimiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(50, "1 d"),
      prefix: "validpay:shop",
    });
  }
  return { ip: ipLimiter, shop: shopLimiter };
}

export async function checkRateLimits(ip: string, shopId: string): Promise<RateLimitOutcome> {
  if (!upstashConfigured()) {
    if (process.env.NODE_ENV === "production") {
      return { ok: false, configured: false, retryAfterSeconds: 60 };
    }
    return { ok: true, configured: false };
  }

  const { ip: ipLimit, shop: shopLimit } = getLimiters();

  const ipResult = await ipLimit.limit(ip);
  if (!ipResult.success) {
    return {
      ok: false,
      configured: true,
      retryAfterSeconds: Math.max(1, Math.ceil((ipResult.reset - Date.now()) / 1000)),
      limit: ipResult.limit,
      remaining: ipResult.remaining,
    };
  }

  const shopResult = await shopLimit.limit(shopId);
  if (!shopResult.success) {
    return {
      ok: false,
      configured: true,
      retryAfterSeconds: Math.max(1, Math.ceil((shopResult.reset - Date.now()) / 1000)),
      limit: shopResult.limit,
      remaining: shopResult.remaining,
    };
  }

  return { ok: true, configured: true, limit: shopResult.limit, remaining: shopResult.remaining };
}

export function clientIpFromHeaders(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return headers.get("x-real-ip") ?? "unknown";
}
