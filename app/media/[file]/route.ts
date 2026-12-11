import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { readImage } from "@/lib/media";

export const dynamic = "force-dynamic";

/** Serves a photo uploaded in the admin section. A file never changes once stored. */
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  if (!ACCOUNTS_ENABLED) return new Response(null, { status: 404 });
  const { file } = await params;
  const image = await readImage(file);
  if (!image) return new Response(null, { status: 404 });

  return new Response(new Uint8Array(image.bytes), {
    headers: {
      "Content-Type": image.contentType,
      "Content-Length": String(image.bytes.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
