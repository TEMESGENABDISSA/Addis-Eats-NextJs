import { fromBuffer } from "file-type";

export const ALLOWED_IMAGE_MIMES = ["image/jpeg", "image/png", "image/webp"] as const;

// Magic-number detection: the bytes themselves are the only evidence.
// file.mimetype and file.originalname are strings the caller wrote.
export async function detectImageMime(
  buffer: Buffer,
): Promise<(typeof ALLOWED_IMAGE_MIMES)[number] | undefined> {
  const detected = await fromBuffer(buffer);
  if (detected && (ALLOWED_IMAGE_MIMES as readonly string[]).includes(detected.mime)) {
    return detected.mime as (typeof ALLOWED_IMAGE_MIMES)[number];
  }
  return undefined;
}
