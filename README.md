# ValidPay — Payment valid hai, ya sirf photo hai?

AI fraud-prevention agent for small Indian retailers (kirana, mobile, tea-stall shops) who lose money to fake UPI "Payment Successful" screenshots at busy counters. Built by CODE & CO. for Craftathon.

**Flow:** Shopkeeper enters expected amount → taps **Screenshot Check Karo** → uploads/photographs the customer's payment screen → Gemini Vision extracts amount, receiver, timestamp, UTR → deterministic rule checks (amount match, duplicate UTR, status, UI anomalies, confidence) → explainable Hindi verdict in seconds:

- ✅ **Green — सत्यापित (Verified)** → auto-enters hisaab ledger
- ⚠️ **Yellow — बैंक ऐप में जांचें (Check Bank App)**
- 🚨 **Red — उच्च जोखिम (High Fake Risk)** → evidence packet download + 1930 complaint draft

> **Honest guardrail:** A screenshot alone can never prove bank credit. ValidPay risk-scores the screenshot and forces a bank-app check on Yellow/Red. Green means "no risk signals found", not a bank guarantee.

## Stack

Next.js (App Router) + TypeScript + Tailwind CSS + Supabase/PostgreSQL (RLS) + Gemini Vision (`gemini-3.5-flash-lite`) + Upstash rate limiting + Vercel.

Security built in: application-layer AES-256-GCM encryption of amount/UTR/receiver, SHA-256 UTR dedup hash, redacted extraction storage (no plaintext UTR in DB), RLS per shop, auth-derived shop identity (client `shopId` never trusted), IP + shop rate limits before the paid AI call, server-side image size/MIME re-validation, CSRF Origin check, no stack traces to users.

## Setup (go-live steps)

### 1. Supabase
1. Create a project at https://supabase.com (free tier is fine).
2. Open **SQL Editor** and run `supabase/migrations/20261225000000_validpay_init.sql` (or `supabase db push` with the CLI). This creates `shops` + `transactions`, the `utr_hash` index, RLS policies, and the signup trigger that auto-creates a shop.
3. In **Authentication → Providers**, keep Email enabled. For a hackathon demo you may turn **off** "Confirm email" so signup logs in instantly.
4. Copy from **Project Settings → API**: Project URL, `anon` key, `service_role` key.

### 2. Gemini
Create an API key at https://aistudio.google.com/apikey.

### 3. Upstash (rate limiting)
Create a Redis database at https://console.upstash.com and copy the REST URL + token. (In production the verify API fails closed with 503 if Upstash is not configured.)

### 4. Environment variables
Copy `.env.local.example` to `.env.local` and fill in:

| Variable | Where from | Secret? |
|---|---|---|
| `GEMINI_API_KEY` | AI Studio | Yes |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase API settings | No |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase API settings | No (RLS-protected) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase API settings | Yes — never expose to browser |
| `ENCRYPTION_KEY` | `openssl rand -hex 32` | Yes — losing it makes stored fields unreadable |
| `UPSTASH_REDIS_REST_URL` | Upstash console | Yes |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash console | Yes |

### 5. Run locally
```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests (crypto, verdict, gemini parsing/retry, image, env)
npm run typecheck
npm run build
```
Sign up with your shop name, then check a screenshot. Synthetic demo fixtures are in `fixtures/` (clearly labelled, not real payments).

### 6. Deploy to Vercel
1. Push this repo to GitHub (`.env.local` is gitignored — verify it is absent).
2. Import the repo at https://vercel.com/new (Next.js preset, defaults fine).
3. Add **all** env vars above in **Project Settings → Environment Variables**, marking secret values as **Secret** type.
4. Deploy, then run the demo script below on the production URL.
5. In Supabase **Authentication → URL Configuration**, add your Vercel URL as Site URL / redirect URL.

## Demo script (90 seconds)

Use the synthetic fixtures in `fixtures/` — never real customer screenshots.

1. **Green:** Expected amount `500`, upload `demo-green-500.png` → ✅ सत्यापित, ledger entry added. Open **Hisaab** to show it (UTR masked).
2. **Red — amount edited:** Expected amount `500`, upload `demo-red-amount-50.png` → 🚨 amount mismatch. Download the evidence packet, copy the 1930 draft.
3. **Red — duplicate UTR:** Upload `demo-green-500.png` again with amount `500` → 🚨 duplicate UTR (same UTR reused).
4. **Yellow:** Upload `demo-yellow-blurry.png` → ⚠️ low confidence, "bank app mein jaanchen".
5. **Guardrail line:** "Screenshot akela bank credit साबित नहीं करता — isiliye Yellow/Red par hum bank-app check force karte hain."

## Project structure

```
app/page.tsx              One-button check UI (auth-guarded)
app/login/page.tsx        Shop login / signup
app/ledger/page.tsx       Hisaab ledger (masked UTR)
app/api/verify/route.ts   Auth + rate limit + Gemini + verdict + encrypted store
components/VerifyForm.tsx Hindi verdict UI, evidence download, 1930 copy
lib/verdict.ts            Pure rule engine (unit-tested)
lib/crypto.ts             AES-256-GCM + SHA-256 hashing
lib/gemini.ts             Gemini Vision extraction, JSON parsing, 429/503 retry
lib/ratelimit.ts          Upstash IP + shop sliding windows
lib/image.ts              Server-side size + magic-byte MIME validation
lib/env.ts                Zod env validation (lazy, server-only)
supabase/migrations/      Schema + RLS + signup trigger
tests/                    Vitest unit tests
fixtures/                 Synthetic demo screenshots
VERIFICATION.md           Phase-by-phase PASS/FAIL/BLOCKED evidence
```

## Landing + UI upgrade (25 Dec 2026)

- Public landing page at `/` for everyone, logged in or out; the check
  app lives at `/check` (auth-protected, redirects to `/login`): cream/ink studio style,
  giant masked-line hero "PAYMENT VALID HAI, YA SIRF PHOTO HAI?", marquee
  strips, count-up problem stats, numbered How-it-works rows, verdict
  colour blocks, judge demo section, giant ValidPay® footer.
- 100-tile transaction photo wall: 4 marquee rows (opposite directions,
  pause on hover, `prefers-reduced-motion` respected) built from 12 real
  Pexels transaction/shop photos (Pexels License) with varied crops and
  illustrative amount/verdict chips. Photos are served from the Pexels CDN
  (repo pushes are text-only); credits in `CREDITS.md`, data in `lib/photos.ts`.
- Dashboard (`/dashboard`): today's checks, Green/Yellow/Red mix, verified
  total, fraud blocked, recent checks (RLS session client, masked UTR).
- Hisaab: search, verdict filter chips, CSV export.
- Check screen: drag-and-drop upload glow, checking step animation,
  animated risk meter, one-tap code-generated demo samples
  (genuine / fake amount / fake UI — synthetic, canvas-drawn).
- PWA manifest + SVG icon (`public/manifest.webmanifest`, `public/icon.svg`).
- Motion is CSS + IntersectionObserver only; no animation library.

## Counter features (26 Dec 2026)

- **Udhaar Khata** (`/udhaar`): customers, udhaar/payment entries, FIFO balance + age,
  total outstanding, search, one-tap WhatsApp reminder (wa.me, user sends manually).
- **Daily Closing** (`/closing`): today's Green/Yellow/Red totals, udhaar given/collected,
  cash drawer expected-vs-counted difference, copy/WhatsApp closing summary.
- **Stock + Expiry alerts** (`/stock`): items with qty, low-stock threshold, expiry date;
  urgency-sorted list, +/- qty, dashboard alert banner.

**One-time DB setup:** run `supabase/migrations/20261226000000_validpay_counter.sql`
in the Supabase SQL Editor. Until then these pages show a "Setup pending" notice
instead of crashing; all other features keep working.
