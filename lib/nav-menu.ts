import type { Locale } from "@/app/[lang]/dictionaries";
import { isBoneGraftSpecs, isMembraneSpecs, type Product } from "@/data/products";
import { getProducts } from "@/lib/catalogue";

export interface NavItem {
  slug: string;
  /** Brand name — never translated. */
  name: string;
  /** One line under the name, in the visitor's language. */
  detail: string;
}

export interface NavMenu {
  boneGrafts: NavItem[];
  membranes: NavItem[];
}

/** "4–6 Months (Extended Barrier)" → "4–6 Months" */
const withoutNote = (value: string) => value.replace(/\s*\([^)]*\)\s*$/, "");

function detailOf(p: Product): string {
  const s = p.specs;
  let extra: string | undefined;
  if (isBoneGraftSpecs(s)) {
    // Allografts without a published remodeling time are told apart by their blend.
    extra = s.remodelingTime ?? (p.facets.type === "allograft" ? p.composition : undefined);
  } else if (isMembraneSpecs(s)) {
    extra = s.resorptionTime;
  }
  return extra ? `${p.subcategory} · ${withoutNote(extra)}` : p.subcategory;
}

/**
 * The products dropdown, built from the catalogue in the visitor's language.
 * The navbar used to keep its own hand-written, English-only copy of this
 * list, which had to be remembered every time a product changed.
 */
export async function getNavMenu(lang: Locale): Promise<NavMenu> {
  const products = await getProducts(lang);
  const items = (category: Product["category"]): NavItem[] =>
    products
      .filter((p) => p.category === category)
      .map((p) => ({ slug: p.slug, name: p.name, detail: detailOf(p) }));
  return { boneGrafts: items("bone-graft"), membranes: items("membrane") };
}
