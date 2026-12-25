import { describe, expect, it } from "vitest";
import { encrypt, decrypt, hashValue, hashUtr, packEncrypted, unpackDecrypt } from "@/lib/crypto";

describe("AES-256-GCM encryption", () => {
  it("round-trips plaintext", () => {
    expect(decrypt(encrypt("test"))).toBe("test");
    expect(unpackDecrypt(packEncrypted("412345678901"))).toBe("412345678901");
  });

  it("produces different ciphertext for the same plaintext (random IV)", () => {
    const a = encrypt("same-value");
    const b = encrypt("same-value");
    expect(a.encrypted).not.toBe(b.encrypted);
    expect(a.iv).not.toBe(b.iv);
  });

  it("throws when authTag is tampered with", () => {
    const value = encrypt("secret-utr");
    const tampered = { ...value, authTag: "00".repeat(16) };
    expect(() => decrypt(tampered)).toThrow();
  });
});

describe("hashValue", () => {
  it("is deterministic and 64 hex chars", () => {
    const hash = hashValue("abc");
    expect(hash).toBe(hashValue("abc"));
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("hashUtr normalises whitespace and case before hashing", () => {
    expect(hashUtr(" 4123 4567 8901 ")).toBe(hashUtr("412345678901"));
    expect(hashUtr("abc123")).toBe(hashUtr("ABC123"));
  });
});
