# ValidPay — Phase Verification Report

Built 25 Dec 2026. Evidence from local runs in this workspace.
**BLOCKED** = cannot be verified without live credentials/services (none were
provided); code paths are implemented and unit-tested where feasible.
No real secrets were used or committed; `.env.local` during build contained
clearly-dummy values only and is gitignored + excluded from the source zip.

Test/build summary:
- `npm test` — **30/30 unit tests passed** (4 files: crypto, verdict, gemini, image/env)
- `npm run typecheck` — **PASS** (no errors)
- `npm run build` — **PASS** (Next.js 16, routes `/`, `/login`, `/ledger`, `/api/verify`)
- Runtime smoke (production server, dummy env): `GET /` → 307 to `/login`;
  unauthenticated `POST /api/verify` → **401**; bad `Origin` → **403**

---

## Phase 0 — Scaffold + Env
- [x] PASS `npm run build` succeeds (output above)
- [x] PASS `lib/env.ts` zod schema throws/lists clear errors for missing keys
      (lazy validation so build passes without secrets; unit test
      `missingServerEnvKeys` reports GEMINI_API_KEY etc. by name; route returns
      500 `server_misconfigured` naming missing keys, no stack trace)
- [x] PASS `git status` / `git check-ignore` — `.env.local` ignored
      (`.gitignore: .env*.local`), never staged or committed
- [x] PASS No `NEXT_PUBLIC_` prefix on any secret (grep: none)
- Deps installed: @supabase/supabase-js, @supabase/ssr, @google/generative-ai,
  @upstash/ratelimit, @upstash/redis, zod (+ server-only)

## Phase 1 — Database Schema + RLS
- [x] PASS (by inspection) Migration `supabase/migrations/20261225000000_validpay_init.sql`:
      shops + transactions with packed AES-GCM JSON columns, `utr_hash` index
      (+ shop/utr and shop/created indexes), verdict CHECK, RLS enabled on both
- [x] PASS (by inspection) Policies join correctly:
      `shops.owner_id = auth.uid()` and transactions via
      `exists (select 1 from shops where shops.id = transactions.shop_id and shops.owner_id = auth.uid())`
      (spec's "shop_id matches their own shop" wording fixed to the join)
- [x] PASS (by inspection) Signup trigger `handle_new_user` auto-creates shop
- [ ] BLOCKED Live RLS test (shop A cannot SELECT shop B) — needs a real
      Supabase project + two users. Steps in README §1.
- [x] PASS service_role key never used in client code — grep shows it only in
      `lib/env.ts` schema; request path uses anon key + session + RLS only

## Phase 2 — Encryption
- [x] PASS encrypt→decrypt round-trip (`tests/crypto.test.ts`)
- [x] PASS Same plaintext → different ciphertext/IV (random 16-byte IV)
- [x] PASS Tampered authTag throws on decrypt
- [x] PASS `hashValue("abc")` deterministic, 64 hex chars;
      `hashUtr` trims/removes spaces/uppercases before hashing

## Phase 3 — Gemini Vision API
- [ ] BLOCKED Live extraction (valid screenshot → structured JSON, <10s) —
      needs a real `GEMINI_API_KEY`. Implemented: `gemini-3.5-flash-lite`,
      `responseMimeType: application/json` + responseSchema, anomaly prompt
      (edited fonts, misalignment, app-name spelling, timestamp, UTR format)
- [x] PASS JSON parsing unit-tested: clean JSON, ```json fence stripping,
      invalid JSON / schema mismatch → `ExtractionInconclusiveError` → route 422
- [x] PASS Missing `GEMINI_API_KEY` → clear 500 naming the missing key
      (env gate in route; unit-tested key reporting)
- [x] PASS 429/503 retry unit-tested with mocks: max 3 attempts, exponential
      backoff + jitter, server `retryDelay` respected, non-retryable not retried
- [x] PASS Server-side validation: decoded size ≤3MB (413), magic-byte MIME
      JPEG/PNG/WebP/GIF (415) — unit-tested

## Phase 4 — Rule Engine + Verdict
- [x] PASS Amount mismatch → RED (`amount_mismatch`)
- [x] PASS Duplicate UTR → RED (`duplicate_utr`); lookup scoped to shop via
      `utr_hash` query in route (live DB part BLOCKED with Phase 1)
- [x] PASS Clean matching screenshot → GREEN; status/anomaly/confidence → YELLOW;
      RED priority over YELLOW; Hindi + English reasons (`tests/verdict.test.ts`)
- [x] PASS Evidence packet fields (screenshot_hash, extracted fields, reasons,
      timestamp, shop, expected amount) unit-tested
- [x] PASS 1930 draft includes shop name, amount, UTR, date unit-tested
- [x] PASS Encrypted storage in route; `gemini_raw` stored REDACTED
      (status/timestamp/anomalies/confidence only — deliberate hardening so
      plaintext UTR/amount never lands in DB)

## Phase 5 — Rate Limiting + Auth Guard
- [x] PASS Implemented: Upstash sliding windows IP 10/min + shop 50/day,
      checked before Gemini, 429 + `Retry-After` header
- [ ] BLOCKED Live 11th-request 429 test — needs real Upstash Redis.
      Missing-env behaviour explicit: production fails closed (503),
      development skips with a logged warning
- [x] PASS Unauthenticated `POST /api/verify` → 401 (runtime smoke test)
- [x] PASS Shop derived from session; client `shopId` mismatch → 403
      (code path; live two-shop test BLOCKED with Phase 1)

## Phase 6 — Frontend
- [x] PASS One-button Hindi UI: amount, upload/camera (`capture="environment"`),
      "Screenshot Check Karo", ✅ सत्यापित / ⚠️ बैंक ऐप में जांचें /
      🚨 उच्च जोखिम, Hindi reasons, RED evidence download + copy 1930 draft
- [x] PASS Client validation image/* + ≤3MB with Hindi messages; loading state;
      friendly Hindi errors (401/429/422/network), no raw errors/stack traces
- [x] PASS Unauthenticated `/` → redirect `/login` (307, runtime smoke);
      `/login` with signup (shop name) + login; `/ledger` hisaab view with
      masked UTR and Green total
- [x] PASS Royal Purple + Vivid Orange theme; fluid max-width layout usable at
      375px (no fixed-width elements)
- [ ] BLOCKED Live end-to-end verdict rendering — needs Supabase + Gemini keys.
      No demo auth bypass was added (would weaken the auth spec); synthetic
      fixtures in `fixtures/` + README demo script instead

## Phase 7 — Security Hardening
- [x] PASS Secrets grep (`sk-`, `eyJ…`, `AIza…`): none found in source
- [ ] BLOCKED Vercel env vars as "Secret" type — needs Vercel project (README §6)
- [ ] BLOCKED Live cross-shop RLS session test — needs Supabase (Phase 1)
- [x] PASS Auth: 401 unauthenticated (smoke), 403 wrong shop (code), 403 bad Origin (smoke)
- [x] PASS Input: server re-validates size + MIME by magic bytes
- [x] PASS XSS: no `dangerouslySetInnerHTML` anywhere (grep)
- [x] PASS CSRF: Origin host check on POST (smoke: evil origin → 403)
- [x] PASS Rate limit code active pre-Gemini (live test BLOCKED, Phase 5)
- [x] PASS Errors: generic JSON errors, no stack traces in responses
- [x] PASS Logging: no `console.log` in app/lib; error logs carry codes/names
      only, never decrypted UTR/amount
- [x] PASS Git history grep for api_key/secret/password: only code identifiers
      (env names, password field), no values; `.env.local` never committed

## Phase 8 — Bug Pre-checks
- [x] PASS Base64 size: 3MB decoded limit enforced server-side (413) + client-side
- [x] PASS Gemini ```json fences stripped before parse (unit-tested)
- [x] PASS UTR trimmed/normalised before hashing (unit-tested)
- [x] PASS No service_role in client components (grep; only env schema)
- [x] PASS RLS policy joins through shops table (not shop_id = uid)

## Phase 9 — Deployment
- [x] PASS Local git repo initialised + initial commit; `.env.local` absent
- [ ] BLOCKED Push to GitHub — no repo/remote provided by user
- [ ] BLOCKED Vercel import + env vars + production tests — needs user's
      Vercel account and real Supabase/Gemini/Upstash keys. Exact steps: README §6

---

## Landing + UI Upgrade (25 Dec 2026)
- Landing `/` for logged-out, check app for logged-in, `/login` intact;
  translate=no/notranslate kept.
- 100-tile wall from 12 Pexels photos (Pexels License, CREDITS.md);
  each CDN URL verified HTTP 200 image/jpeg before shipping.
- Dashboard/ledger read via RLS session client; amounts decrypted
  server-side only, UTR masked; CSV export contains masked UTR only.
- Demo samples are canvas-generated synthetic images (no binary fixtures).
- npm test / typecheck / build re-run after upgrade (see commit).

## Photo Motion + CODE & CO. Branding (25 Dec 2026)
- Personal name removed from UI/README; landing header/hero/footer,
  app header and login read CODE & CO.
- Hero panel cycles 10 licensed Indian shop/QR-payment photos one by
  one (crossfade + Ken Burns, 01/10 counter, caption chip, progress
  bar, hover-pause, tap-next, reduced-motion respected).
- Scroll photo cards (kirana / QR scan / chai stall) with mask reveal
  + rAF parallax; 100-tile wall refreshed from 14 Pexels photos.
- User's watermarked Getty/agency reference photos NOT published;
  closest licensed subjects used (CREDITS.md). Each new CDN URL
  verified HTTP 200 image/jpeg.
- npm test 30/30, typecheck PASS, build PASS after change.

- Routing/branding fix (25 Dec 2026): `/` always landing; check app moved
  to `/check` (auth redirect to `/login`); login success -> `/check`;
  landing CTA/demo -> `/check`; DB shop name no longer rendered in
  header/check/dashboard/ledger labels (CODE & CO. shown instead);
  header wrap/spacing fixed. npm test 30/30, typecheck PASS, build PASS
  (routes /, /check, /dashboard, /ledger, /login, /api/verify).

## Counter features (26 Dec 2026)
- Udhaar Khata / Daily Closing / Stock-Expiry alerts added (`/udhaar`, `/closing`, `/stock`).
- Migration `20261226000000_validpay_counter.sql`: udhaar_customers, udhaar_entries,
  stock_items, shop FK, RLS own-shop policies, indexes, Data API grants.
- Pages degrade gracefully before migration runs ("Setup pending" notice via
  missing-table detection); dashboard cards likewise.
- Server actions: session-derived shop, zod validation, customer-ownership check,
  phone normalised, never logged; no service-role in client path.
- `npm test` 40/40 (10 new counter tests), typecheck PASS, build PASS
  (routes `/`, `/check`, `/closing`, `/dashboard`, `/ledger`, `/login`, `/stock`, `/udhaar`).
- Shelf-photo AI stock extraction skipped (manual add; avoids extra Gemini cost/latency).
