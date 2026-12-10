import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Licence documents live in `./uploads`, outside `public/`, and are only ever
 * served to admins. In the Docker image the working directory is /app, so this
 * is /app/uploads — the mounted volume.
 *
 * Every path is built as cwd + "uploads" + name on purpose: a statically
 * scoped path is what lets the bundler see that nothing else in the project is
 * read from here. A configurable directory makes it trace the whole repo.
 */
function filePath(key: string): string {
  return path.join(process.cwd(), "uploads", key);
}

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const SIGNATURES: { mime: string; ext: string; test: (b: Buffer) => boolean }[] = [
  { mime: "application/pdf", ext: "pdf", test: (b) => b.subarray(0, 5).toString("latin1") === "%PDF-" },
  { mime: "image/jpeg", ext: "jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: "image/png", ext: "png", test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  {
    mime: "image/webp",
    ext: "webp",
    test: (b) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP",
  },
];

export type UploadError = "too-large" | "bad-type";

/**
 * Stores a licence document. The type comes from the file's own bytes, not
 * from the name or the Content-Type the browser sent, and the stored name is
 * generated here — nothing user-supplied ever reaches the file system path.
 */
export async function saveLicenseFile(
  file: File
): Promise<{ key: string; mime: string } | { error: UploadError }> {
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) return { error: "too-large" };
  const bytes = Buffer.from(await file.arrayBuffer());
  const kind = SIGNATURES.find((s) => s.test(bytes));
  if (!kind) return { error: "bad-type" };

  const key = `${randomUUID()}.${kind.ext}`;
  await mkdir(path.join(process.cwd(), "uploads"), { recursive: true });
  await writeFile(filePath(key), bytes, { mode: 0o600 });
  return { key, mime: kind.mime };
}

// Keys are generated above; refuse anything that is not exactly that shape.
const KEY_SHAPE = /^[0-9a-f-]{36}\.(pdf|jpg|png|webp)$/;

/** Removes a document that a resubmission has replaced. Missing files are fine. */
export async function deleteLicenseFile(key: string): Promise<void> {
  if (!KEY_SHAPE.test(key)) return;
  await unlink(filePath(key)).catch(() => {});
}

export async function readLicenseFile(key: string): Promise<Buffer | null> {
  if (!KEY_SHAPE.test(key)) return null;
  try {
    return await readFile(filePath(key));
  } catch {
    return null;
  }
}
