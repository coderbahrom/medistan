"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { catalogProducts, productVariants } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { deleteImage, storeImage } from "@/lib/media";
import { draftToColumns, parseDraft, sizeKey } from "@/lib/product-record";

export type SaveProductState =
  | { status: "idle" }
  | { status: "saved"; at: number }
  | { status: "error"; message: string };

/**
 * Creates or updates a product with its sizes. The form sends the whole
 * product as JSON in `product`, the photo (when a new one was chosen) in
 * `image`, and `mode` = "create" | "update".
 */
export async function saveProduct(_previous: SaveProductState, formData: FormData): Promise<SaveProductState> {
  await requireAdmin();
  const fail = (message: string): SaveProductState => ({ status: "error", message });

  let input: unknown;
  try {
    input = JSON.parse(String(formData.get("product") ?? ""));
  } catch {
    return fail("The form could not be read. Reload the page and try again.");
  }
  const parsed = parseDraft(input);
  if (!parsed.ok) return fail(parsed.message);
  const draft = parsed.draft;
  const creating = formData.get("mode") === "create";

  const db = getDb();
  const [existing] = await db.select().from(catalogProducts).where(eq(catalogProducts.slug, draft.slug));
  if (creating && existing) return fail(`There is already a product at /products/${draft.slug}. Choose another web address.`);
  if (!creating && !existing) return fail("This product no longer exists.");
  if (existing && existing.category !== draft.category) return fail("A product's category cannot be changed.");

  // Only pair with products that exist.
  const related = draft.relatedProducts.length
    ? (
        await db
          .select({ slug: catalogProducts.slug })
          .from(catalogProducts)
          .where(inArray(catalogProducts.slug, draft.relatedProducts))
      ).map((r) => r.slug)
    : [];
  draft.relatedProducts = draft.relatedProducts.filter((slug) => related.includes(slug));

  let image = existing?.image ?? "";
  const file = formData.get("image");
  let uploaded: string | null = null;
  if (file instanceof File && file.size > 0) {
    const stored = await storeImage(file);
    if (!stored.ok) return fail(stored.message);
    uploaded = stored.path;
    image = stored.path;
  }
  if (!image) return fail("Add a photo of the product.");

  const { doc, translations } = draftToColumns(draft);
  const values = {
    name: draft.name,
    category: draft.category,
    published: draft.published,
    sortOrder: draft.sortOrder,
    image,
    doc,
    translations,
  };

  try {
    await db.transaction(async (tx) => {
      if (existing) {
        await tx.update(catalogProducts).set(values).where(eq(catalogProducts.slug, draft.slug));
      } else {
        await tx.insert(catalogProducts).values({ slug: draft.slug, ...values });
      }

      // Sizes. A row that came from the database keeps its key (and so its
      // price) even when its label is edited; a new row gets a key from its
      // label; whatever is no longer listed is removed, along with its price.
      const current = await tx
        .select({ id: productVariants.id })
        .from(productVariants)
        .where(eq(productVariants.productSlug, draft.slug));
      const currentIds = new Set(current.map((c) => c.id));
      const claimed = new Set(draft.sizes.map((s) => s.id).filter((id): id is string => id !== null && currentIds.has(id)));

      for (const [position, size] of draft.sizes.entries()) {
        let id = size.id !== null && currentIds.has(size.id) ? size.id : null;
        if (id === null) {
          const base = `${draft.slug}:${sizeKey(size.label)}`;
          id = base;
          for (let n = 2; claimed.has(id); n++) id = `${base}-${n}`;
          claimed.add(id);
        }
        const fields = { label: size.label, sku: size.sku || null, sortOrder: position };
        if (currentIds.has(id)) {
          await tx.update(productVariants).set(fields).where(eq(productVariants.id, id));
        } else {
          await tx.insert(productVariants).values({ id, productSlug: draft.slug, ...fields });
        }
      }

      const removed = [...currentIds].filter((id) => !claimed.has(id));
      if (removed.length > 0) await tx.delete(productVariants).where(inArray(productVariants.id, removed));
    });
  } catch (error) {
    if (uploaded) await deleteImage(uploaded);
    throw error;
  }

  // The photo that was replaced is not referred to by anything else.
  if (existing && uploaded && existing.image !== uploaded) await deleteImage(existing.image);

  revalidatePath("/", "layout");
  if (creating) redirect(`/admin/products/${draft.slug}?created=1`);
  return { status: "saved", at: Date.now() };
}

/** Removes a product, its sizes and their prices. Orders already placed keep their own copy. */
export async function deleteProduct(slug: string): Promise<{ ok: false; message: string }> {
  await requireAdmin();
  if (typeof slug !== "string" || !slug) return { ok: false, message: "Unknown product." };

  const db = getDb();
  const [existing] = await db.select({ image: catalogProducts.image }).from(catalogProducts).where(eq(catalogProducts.slug, slug));
  if (!existing) return { ok: false, message: "This product no longer exists." };

  await db.transaction(async (tx) => {
    // Carts lose these lines through the cart's own foreign key.
    await tx.delete(productVariants).where(eq(productVariants.productSlug, slug));
    await tx.delete(catalogProducts).where(eq(catalogProducts.slug, slug));
  });
  await deleteImage(existing.image);

  revalidatePath("/", "layout");
  redirect("/admin/products");
}
