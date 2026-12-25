/**
 * Server-side image validation. The client is never trusted: decoded size
 * and MIME type (by magic bytes) are re-checked here.
 */

export const MAX_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB decoded

export type ImageMime = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

export function stripDataUrlPrefix(base64: string): string {
  return base64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");
}

export function decodeBase64Image(base64: string): Buffer {
  return Buffer.from(stripDataUrlPrefix(base64), "base64");
}

export function detectImageMime(bytes: Buffer): ImageMime | null {
  if (bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  // GIF: "GIF8"
  if (bytes.toString("ascii", 0, 4) === "GIF8") return "image/gif";
  // WEBP: "RIFF" .... "WEBP"
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") {
    return "image/webp";
  }
  return null;
}

export type ImageValidation =
  | { ok: true; bytes: Buffer; mime: ImageMime }
  | { ok: false; status: number; error: string; message: string };

export function validateImageBase64(imageBase64: unknown): ImageValidation {
  if (typeof imageBase64 !== "string" || imageBase64.length === 0) {
    return { ok: false, status: 400, error: "missing_image", message: "imageBase64 is required" };
  }
  const bytes = decodeBase64Image(imageBase64);
  if (bytes.length === 0) {
    return { ok: false, status: 400, error: "invalid_image", message: "Image data could not be decoded" };
  }
  if (bytes.length > MAX_IMAGE_BYTES) {
    return {
      ok: false,
      status: 413,
      error: "image_too_large",
      message: "Image exceeds the 3MB limit. Please upload a smaller screenshot.",
    };
  }
  const mime = detectImageMime(bytes);
  if (!mime) {
    return {
      ok: false,
      status: 415,
      error: "unsupported_image_type",
      message: "Only JPEG, PNG, WebP or GIF images are supported.",
    };
  }
  return { ok: true, bytes, mime };
}
