// The shape a product has in the database and in the admin editor, and the
// rules it must pass before it is saved. Used in the browser (the editor) and
// on the server (the action that saves it) — keep it free of server imports.

import {
  COMPOSITIONS,
  DURATIONS,
  GRAFT_FORMATS,
  GRAFT_TYPES,
  INDICATIONS,
  MEMBRANE_MATERIALS,
  TISSUE_ORIGINS,
  specKeysOf,
  type Product,
  type ProductFacets,
} from "../data/products";

/** Languages a product can be translated into; English is the original. */
export const EDIT_LOCALES = ["ar", "fr", "de", "ru"] as const;
export type EditLocale = (typeof EDIT_LOCALES)[number];
export const LOCALE_NAMES: Record<EditLocale, string> = {
  ar: "Arabic",
  fr: "French",
  de: "German",
  ru: "Russian",
};

/** The text of a product in one language. */
export interface CopyFields {
  subcategory: string;
  composition: string;
  tagline: string;
  description: string;
  /** Regulatory status / certificates line, e.g. "K-FDA cleared". */
  regulatory: string;
  /** Specification table values, keyed like `specKeysOf(category)`. */
  specs: Record<string, string>;
}

/** What the `products.doc` column holds: the English text and everything language-neutral. */
export interface ProductDoc extends CopyFields {
  facets: ProductFacets;
  particleSize: string[];
  packaging: string[];
  relatedProducts: string[];
}

/** What `products.translations` holds. A missing or empty field falls back to English. */
export type ProductTranslations = Partial<Record<EditLocale, Partial<CopyFields>>>;

export interface DraftSize {
  /** Key of an existing size; null for one added in the editor. */
  id: string | null;
  label: string;
  /** Manufacturer's model number; may be empty. */
  sku: string;
}

/** The editor's form state. */
export interface ProductDraft {
  slug: string;
  name: string;
  category: Product["category"];
  published: boolean;
  sortOrder: number;
  image: string;
  en: CopyFields;
  translations: Record<EditLocale, CopyFields>;
  facets: {
    type: string;
    format: string;
    duration: string;
    origin: string;
    membraneMaterial: string;
    composition: string;
    indications: string[];
  };
  sizes: DraftSize[];
  particleSize: string[];
  packaging: string[];
  relatedProducts: string[];
}

/** Paths under /products that are pages of their own, so no product may use them. */
export const RESERVED_SLUGS = ["bone-graft-material", "membrane", "new"];

export const LIMITS = {
  name: 80,
  slug: 60,
  subcategory: 80,
  composition: 120,
  tagline: 300,
  description: 3000,
  regulatory: 160,
  spec: 160,
  sizes: 30,
  sizeLabel: 40,
  sku: 40,
  listItems: 12,
  listItem: 80,
  related: 6,
} as const;

export function emptyCopy(): CopyFields {
  return { subcategory: "", composition: "", tagline: "", description: "", regulatory: "", specs: {} };
}

export function emptyDraft(category: Product["category"] = "bone-graft"): ProductDraft {
  return {
    slug: "",
    name: "",
    category,
    published: false,
    sortOrder: 0,
    image: "",
    en: emptyCopy(),
    translations: { ar: emptyCopy(), fr: emptyCopy(), de: emptyCopy(), ru: emptyCopy() },
    facets: { type: "", format: "", duration: "", origin: "", membraneMaterial: "", composition: "", indications: [] },
    sizes: [],
    particleSize: [],
    packaging: [],
    relatedProducts: [],
  };
}

/** "Titan Gide® XL" → "titan-gide-xl" */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, LIMITS.slug);
}

/** "15 × 20 mm" → "15x20mm" */
export function sizeKey(label: string): string {
  return label.toLowerCase().replace(/×/g, "x").replace(/\s+/g, "");
}

// ---------------------------------------------------------------------------
// Validation. Everything the browser sends is re-checked here; the result is
// a clean draft built field by field, never the object that came in.
// ---------------------------------------------------------------------------

export type ParseResult = { ok: true; draft: ProductDraft } | { ok: false; message: string };

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max) : "";
}

/** Like `text`, but keeps paragraph breaks. */
function longText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim().replace(/\s+/g, " "))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}

function list(value: unknown, maxItems: number, maxLength: number): string[] {
  if (!Array.isArray(value)) return [];
  const items = value.map((v) => text(v, maxLength)).filter(Boolean);
  return [...new Set(items)].slice(0, maxItems);
}

function oneOf<T extends string>(value: unknown, options: readonly T[]): T | "" {
  return typeof value === "string" && (options as readonly string[]).includes(value) ? (value as T) : "";
}

function copyFields(value: unknown, specKeys: readonly string[]): CopyFields {
  const v = (value ?? {}) as Record<string, unknown>;
  const specsIn = (v.specs ?? {}) as Record<string, unknown>;
  const specs: Record<string, string> = {};
  for (const key of specKeys) {
    const s = text(specsIn[key], LIMITS.spec);
    if (s) specs[key] = s;
  }
  return {
    subcategory: text(v.subcategory, LIMITS.subcategory),
    composition: text(v.composition, LIMITS.composition),
    tagline: text(v.tagline, LIMITS.tagline),
    description: longText(v.description, LIMITS.description),
    regulatory: text(v.regulatory, LIMITS.regulatory),
    specs,
  };
}

export function parseDraft(input: unknown): ParseResult {
  const fail = (message: string): ParseResult => ({ ok: false, message });
  if (!input || typeof input !== "object") return fail("Nothing to save.");
  const v = input as Record<string, unknown>;

  const name = text(v.name, LIMITS.name);
  if (!name) return fail("Give the product a name.");

  const slug = text(v.slug, LIMITS.slug);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    return fail("The web address may contain only lowercase letters, digits and hyphens, e.g. titan-gide.");
  }
  if (RESERVED_SLUGS.includes(slug)) return fail(`“${slug}” is used by another page. Choose a different web address.`);

  const category = oneOf(v.category, ["bone-graft", "membrane"] as const);
  if (!category) return fail("Choose a category.");
  const specKeys = specKeysOf(category);

  const en = copyFields(v.en, specKeys);
  if (!en.subcategory) return fail("Fill in the short type line, e.g. “Allograft · Particulate”.");
  if (!en.composition) return fail("Fill in the composition.");
  if (!en.tagline) return fail("Fill in the short summary.");
  if (!en.description) return fail("Fill in the description.");
  if (!en.specs.material) return fail("Fill in the material in the specifications.");
  if (category === "membrane" && (!en.specs.resorptionTime || !en.specs.handling)) {
    return fail("A membrane needs a resorption time and a handling note in the specifications.");
  }

  const t = (v.translations ?? {}) as Record<string, unknown>;
  const translations = {
    ar: copyFields(t.ar, specKeys),
    fr: copyFields(t.fr, specKeys),
    de: copyFields(t.de, specKeys),
    ru: copyFields(t.ru, specKeys),
  };

  const f = (v.facets ?? {}) as Record<string, unknown>;
  const origin = oneOf(f.origin, TISSUE_ORIGINS);
  if (!origin) return fail("Choose the tissue origin.");
  const isGraft = category === "bone-graft";
  const facets: ProductDraft["facets"] = {
    origin,
    duration: oneOf(f.duration, DURATIONS),
    type: isGraft ? oneOf(f.type, GRAFT_TYPES) : "",
    format: isGraft ? oneOf(f.format, GRAFT_FORMATS) : "",
    composition: isGraft ? oneOf(f.composition, COMPOSITIONS) : "",
    membraneMaterial: isGraft ? "" : oneOf(f.membraneMaterial, MEMBRANE_MATERIALS),
    indications: (Array.isArray(f.indications) ? f.indications : []).filter(
      (i, n, all): i is string => typeof i === "string" && (INDICATIONS as readonly string[]).includes(i) && all.indexOf(i) === n
    ),
  };

  if (!Array.isArray(v.sizes ?? [])) return fail("The sizes are not valid.");
  const sizesIn = (v.sizes ?? []) as unknown[];
  if (sizesIn.length > LIMITS.sizes) return fail(`A product can have at most ${LIMITS.sizes} sizes.`);
  const sizes: DraftSize[] = [];
  const seen = new Set<string>();
  for (const raw of sizesIn) {
    const s = (raw ?? {}) as Record<string, unknown>;
    const label = text(s.label, LIMITS.sizeLabel);
    if (!label) return fail("Every size needs a label, e.g. 0.5cc or 15 × 20 mm. Remove empty rows.");
    const key = sizeKey(label);
    if (!/^[a-z0-9.,x/+-]+$/.test(key)) return fail(`“${label}” is not a valid size label.`);
    if (seen.has(key)) return fail(`The size “${label}” is listed twice.`);
    seen.add(key);
    sizes.push({
      id: typeof s.id === "string" && s.id.startsWith(`${slug}:`) ? s.id.slice(0, 120) : null,
      label,
      sku: text(s.sku, LIMITS.sku),
    });
  }

  const sortOrder = Number.isInteger(v.sortOrder) ? Math.max(0, Math.min(9999, v.sortOrder as number)) : 0;
  const image = typeof v.image === "string" && /^\/(products|media)\/[a-z0-9._-]+$/i.test(v.image) ? v.image : "";

  return {
    ok: true,
    draft: {
      slug,
      name,
      category,
      published: v.published === true,
      sortOrder,
      image,
      en,
      translations,
      facets,
      sizes,
      particleSize: list(v.particleSize, LIMITS.listItems, LIMITS.listItem),
      packaging: list(v.packaging, LIMITS.listItems, LIMITS.listItem),
      relatedProducts: list(v.relatedProducts, LIMITS.related, LIMITS.slug).filter((s) => s !== slug),
    },
  };
}

/** The clean draft as the two JSON columns. */
export function draftToColumns(draft: ProductDraft): { doc: ProductDoc; translations: ProductTranslations } {
  const facets: ProductFacets = {
    origin: draft.facets.origin as ProductFacets["origin"],
    indications: draft.facets.indications as ProductFacets["indications"],
  };
  if (draft.facets.type) facets.type = draft.facets.type as ProductFacets["type"];
  if (draft.facets.format) facets.format = draft.facets.format as ProductFacets["format"];
  if (draft.facets.duration) facets.duration = draft.facets.duration as ProductFacets["duration"];
  if (draft.facets.composition) facets.composition = draft.facets.composition as ProductFacets["composition"];
  if (draft.facets.membraneMaterial) {
    facets.membraneMaterial = draft.facets.membraneMaterial as ProductFacets["membraneMaterial"];
  }

  const translations: ProductTranslations = {};
  for (const locale of EDIT_LOCALES) {
    const copy = draft.translations[locale];
    const kept: Partial<CopyFields> = {};
    if (copy.subcategory) kept.subcategory = copy.subcategory;
    if (copy.composition) kept.composition = copy.composition;
    if (copy.tagline) kept.tagline = copy.tagline;
    if (copy.description) kept.description = copy.description;
    if (copy.regulatory) kept.regulatory = copy.regulatory;
    if (Object.keys(copy.specs).length > 0) kept.specs = copy.specs;
    if (Object.keys(kept).length > 0) translations[locale] = kept;
  }

  return {
    doc: {
      ...draft.en,
      facets,
      particleSize: draft.particleSize,
      packaging: draft.packaging,
      relatedProducts: draft.relatedProducts,
    },
    translations,
  };
}

/** A stored product back into the editor's form state. */
export function columnsToDraft(row: {
  slug: string;
  name: string;
  category: string;
  published: boolean;
  sortOrder: number;
  image: string;
  doc: ProductDoc;
  translations: ProductTranslations;
}, sizes: DraftSize[]): ProductDraft {
  const copy = (c: Partial<CopyFields> | undefined): CopyFields => ({ ...emptyCopy(), ...c, specs: { ...(c?.specs ?? {}) } });
  const f = row.doc.facets;
  return {
    slug: row.slug,
    name: row.name,
    category: row.category === "membrane" ? "membrane" : "bone-graft",
    published: row.published,
    sortOrder: row.sortOrder,
    image: row.image,
    en: copy(row.doc),
    translations: {
      ar: copy(row.translations.ar),
      fr: copy(row.translations.fr),
      de: copy(row.translations.de),
      ru: copy(row.translations.ru),
    },
    facets: {
      type: f.type ?? "",
      format: f.format ?? "",
      duration: f.duration ?? "",
      origin: f.origin ?? "",
      membraneMaterial: f.membraneMaterial ?? "",
      composition: f.composition ?? "",
      indications: [...(f.indications ?? [])],
    },
    sizes,
    particleSize: [...(row.doc.particleSize ?? [])],
    packaging: [...(row.doc.packaging ?? [])],
    relatedProducts: [...(row.doc.relatedProducts ?? [])],
  };
}
