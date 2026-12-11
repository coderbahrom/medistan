import "server-only";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { media } from "@/db/schema";

// Uploaded photos. The bytes are stored as they arrive — the site's image
// optimizer resizes them when they are shown — so the checks here are about
// what is accepted, not about making it smaller.

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const TYPES = {
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg",
} as const;
type ImageType = keyof typeof TYPES;

/** What the bytes actually are, whatever the browser called them. */
function sniff(bytes: Buffer): ImageType | null {
  if (bytes.length >= 12 && bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP") {
    return "image/webp";
  }
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "image/png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  return null;
}

export type StoreImageResult = { ok: true; path: string } | { ok: false; message: string };

/** Saves an uploaded photo and returns the path it is served at. */
export async function storeImage(file: File): Promise<StoreImageResult> {
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, message: "The photo is larger than 5 MB. Export a smaller one." };
  const bytes = Buffer.from(await file.arrayBuffer());
  const type = sniff(bytes);
  if (!type) return { ok: false, message: "The photo must be a WebP, PNG or JPEG image." };

  const id = randomBytes(16).toString("hex");
  await getDb().insert(media).values({ id, contentType: type, bytes });
  return { ok: true, path: `/media/${id}.${TYPES[type]}` };
}

/** The stored photo for a file name such as "3f…c1.webp", or null. */
export async function readImage(fileName: string): Promise<{ contentType: string; bytes: Buffer } | null> {
  const match = /^([a-f0-9]{32})\.(webp|png|jpg)$/.exec(fileName);
  if (!match) return null;
  const [row] = await getDb()
    .select({ contentType: media.contentType, bytes: media.bytes })
    .from(media)
    .where(eq(media.id, match[1]));
  if (!row || TYPES[row.contentType as ImageType] !== match[2]) return null;
  return row;
}

/** Removes an uploaded photo that nothing refers to any more. Other paths are left alone. */
export async function deleteImage(path: string): Promise<void> {
  const match = /^\/media\/([a-f0-9]{32})\.(webp|png|jpg)$/.exec(path);
  if (match) await getDb().delete(media).where(eq(media.id, match[1]));
}
