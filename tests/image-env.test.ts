import { describe, expect, it } from "vitest";
import { validateImageBase64, detectImageMime, MAX_IMAGE_BYTES } from "@/lib/image";
import { missingServerEnvKeys } from "@/lib/env";

// Minimal 1x1 transparent PNG
const PNG_1X1 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=";

describe("validateImageBase64", () => {
  it("accepts a valid PNG and detects MIME by magic bytes", () => {
    const result = validateImageBase64(PNG_1X1);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.mime).toBe("image/png");
  });

  it("accepts data-URL prefixed base64", () => {
    const result = validateImageBase64(`data:image/png;base64,${PNG_1X1}`);
    expect(result.ok).toBe(true);
  });

  it("rejects non-image bytes with 415", () => {
    const notImage = Buffer.from("hello world, not an image").toString("base64");
    const result = validateImageBase64(notImage);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(415);
  });

  it("rejects oversized decoded images with 413", () => {
    const big = Buffer.alloc(MAX_IMAGE_BYTES + 1);
    // PNG magic so size is the failing check, not type
    big[0] = 0x89; big[1] = 0x50; big[2] = 0x4e; big[3] = 0x47;
    big[4] = 0x0d; big[5] = 0x0a; big[6] = 0x1a; big[7] = 0x0a;
    const result = validateImageBase64(big.toString("base64"));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(413);
  });

  it("rejects missing image", () => {
    expect(validateImageBase64("").ok).toBe(false);
    expect(validateImageBase64(undefined).ok).toBe(false);
  });

  it("detects JPEG magic bytes", () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(detectImageMime(jpeg)).toBe("image/jpeg");
  });
});

describe("missingServerEnvKeys", () => {
  it("reports missing keys by name (route returns clear 500)", () => {
    const missing = missingServerEnvKeys();
    // Test env only sets ENCRYPTION_KEY; the rest must be reported missing.
    expect(missing).toContain("GEMINI_API_KEY");
    expect(missing).toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(missing).not.toContain("ENCRYPTION_KEY");
  });
});
