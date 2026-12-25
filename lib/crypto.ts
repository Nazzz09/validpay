import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Application-layer AES-256-GCM encryption for sensitive transaction fields
 * (amount, UTR, receiver). A fresh random 16-byte IV is generated per call,
 * so encrypting the same plaintext twice yields different ciphertext.
 */

export interface EncryptedValue {
  encrypted: string;
  iv: string;
  authTag: string;
}

function getKey(): Buffer {
  const hex = process.env.ENCRYPTION_KEY;
  if (!hex || !/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error("ENCRYPTION_KEY must be set to 64 hex characters (32 bytes)");
  }
  return Buffer.from(hex, "hex");
}

export function encrypt(plaintext: string): EncryptedValue {
  const iv = randomBytes(16);
  const cipher = createCipheriv("aes-256-gcm", getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return {
    encrypted: encrypted.toString("hex"),
    iv: iv.toString("hex"),
    authTag: cipher.getAuthTag().toString("hex"),
  };
}

export function decrypt(value: EncryptedValue): string {
  const decipher = createDecipheriv("aes-256-gcm", getKey(), Buffer.from(value.iv, "hex"));
  decipher.setAuthTag(Buffer.from(value.authTag, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(value.encrypted, "hex")),
    decipher.final(), // throws if authTag was tampered with
  ]);
  return decrypted.toString("utf8");
}

/** Pack ciphertext + IV + authTag into one JSON string column. */
export function packEncrypted(plaintext: string): string {
  return JSON.stringify(encrypt(plaintext));
}

export function unpackDecrypt(packed: string): string {
  const parsed = JSON.parse(packed) as EncryptedValue;
  return decrypt(parsed);
}

/** SHA-256 hex digest (64 chars). Deterministic. */
export function hashValue(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function hashBytes(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/**
 * Hash a UTR for duplicate detection. Normalises first (trim, remove inner
 * whitespace, uppercase) so " 1234 5678 " and "12345678" dedupe together.
 */
export function hashUtr(utr: string): string {
  return hashValue(utr.trim().replace(/\s+/g, "").toUpperCase());
}

export function maskUtr(utr: string): string {
  const clean = utr.trim().replace(/\s+/g, "");
  if (clean.length <= 4) return "••••";
  return `••••${clean.slice(-4)}`;
}
