// ---------------------------------------------------------------------------
// Product catalog — single source of truth for all 7 Medistan SKUs
//
// Two kinds of data live here:
//   • Language-neutral structure — ids, facets, volumes, particle sizes, images.
//     Filtering and matching ALWAYS run on these, never on prose.
//   • English copy — subcategory/composition/tagline/description/spec values.
//     This is the canonical source AND the fallback when a locale is missing a
//     translation; localized copy comes from `dictionaries/*.json` → `catalog`.
// ---------------------------------------------------------------------------

export interface BaseSpecs {
  material: string;
  storage?: string;
}

export interface BoneGraftSpecs extends BaseSpecs {
  specType: 'bone-graft';
  remodelingTime?: string;
  sterilization?: string;
  format?: string;
  density?: string;
  handling?: string;
  porosity?: string;
  resorption?: string;
  hydrophilicity?: string;
}

export interface MembraneSpecs extends BaseSpecs {
  specType: 'membrane';
  resorptionTime: string;
  handling: string;
  tearResistance?: string;
  memory?: string;
  thickness?: string;
}

export type ProductSpecs = BoneGraftSpecs | MembraneSpecs;

// ---------------------------------------------------------------------------
// Facets — language-neutral keys every filter matches against
// ---------------------------------------------------------------------------

export const GRAFT_TYPES = ['allograft', 'xenograft'] as const;
export type GraftType = (typeof GRAFT_TYPES)[number];

export const GRAFT_FORMATS = ['particulate', 'syringe', 'high-density', 'granules'] as const;
export type GraftFormat = (typeof GRAFT_FORMATS)[number];

/** Remodeling (bone grafts) or resorption (membranes) window. */
export const DURATIONS = ['3-4', '4-6', '5-6', 'permanent'] as const;
export type Duration = (typeof DURATIONS)[number];

export const TISSUE_ORIGINS = ['human', 'bovine', 'porcine'] as const;
export type TissueOrigin = (typeof TISSUE_ORIGINS)[number];

export const MEMBRANE_MATERIALS = ['collagen', 'pericardium'] as const;
export type MembraneMaterial = (typeof MEMBRANE_MATERIALS)[number];

export const COMPOSITIONS = ['100-cortical', '80-20', '70-30', 'bovine-cancellous'] as const;
export type Composition = (typeof COMPOSITIONS)[number];

/** Clinical indication keys — labels and long-form copy live in dictionaries. */
export const INDICATIONS = [
  'socket-preservation',
  'sinus-augmentation',
  'ridge-augmentation',
  'general-bone-augmentation',
  'extraction-sockets',
  'implant-dehiscence',
  'minimally-invasive-gbr',
  'horizontal-ridge-augmentation',
  'large-bony-defects',
  'aesthetic-zone-augmentation',
  'sinus-lifts',
  'long-term-volume-maintenance',
  'gbr',
  'gtr',
  'large-ridge-augmentation',
  'complex-gbr',
  'sinus-floor-protection',
] as const;
export type Indication = (typeof INDICATIONS)[number];

/** The rows of the specification table, per category, in display order. */
export const BONE_GRAFT_SPEC_KEYS = [
  'material',
  'remodelingTime',
  'sterilization',
  'format',
  'density',
  'porosity',
  'resorption',
  'hydrophilicity',
  'handling',
  'storage',
] as const;
export const MEMBRANE_SPEC_KEYS = [
  'material',
  'resorptionTime',
  'handling',
  'tearResistance',
  'memory',
  'thickness',
  'storage',
] as const;

export function specKeysOf(category: Product['category']): readonly string[] {
  return category === 'bone-graft' ? BONE_GRAFT_SPEC_KEYS : MEMBRANE_SPEC_KEYS;
}

/** One size a product is sold in; `id` is its key in `product_variants`. */
export interface ProductSize {
  id: string;
  label: string;
  sku: string | null;
}

export interface ProductFacets {
  type?: GraftType;
  format?: GraftFormat;
  /** Absent when the manufacturer has not published a figure (Bone Us Allo). */
  duration?: Duration;
  origin: TissueOrigin;
  membraneMaterial?: MembraneMaterial;
  composition?: Composition;
  indications: Indication[];
}

export interface Product {
  id: string;
  slug: string;
  /** Brand name — never translated. */
  name: string;
  category: 'bone-graft' | 'membrane';
  facets: ProductFacets;
  subcategory: string;
  composition: string;
  tagline: string;
  description: string;
  specs: ProductSpecs;
  /** Available volumes/weights for bone grafts (cc or g — see unit in value string) */
  volumes?: string[];
  /**
   * Particle size range(s). String for single option; string[] for products
   * with multiple selectable particle size variants (e.g. Titan-X/B).
   */
  particleSize?: string | string[];
  /** Available dimensions for membrane products */
  dimensions?: string[];
  packaging?: string[];
  /** Manufacturer's model number per size, where the catalogue lists one. */
  models?: Record<string, string>;
  image: string;
  relatedProducts: string[];
  /**
   * Regulatory status / certificates line, e.g. "K-FDA cleared". Absent in
   * this file: the site-wide default from the dictionaries is shown instead.
   * Set per product once the catalogue is managed in the admin section.
   */
  regulatory?: string;
  /** Filled in by `lib/catalogue.ts`; not written by hand. */
  sizes?: ProductSize[];
  /** False for a product hidden from the site. Absent means visible. */
  published?: boolean;
}

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

export const products: Product[] = [
  // ── Bone Graft Materials ─────────────────────────────────────────────────

  {
    id: 'renew-oss',
    slug: 'renew-oss',
    name: 'Renew Oss™',
    category: 'bone-graft',
    facets: {
      type: 'allograft',
      format: 'particulate',
      duration: '3-4',
      origin: 'human',
      composition: '80-20',
      indications: ['socket-preservation', 'sinus-augmentation', 'ridge-augmentation'],
    },
    subcategory: 'Allograft · Particulate',
    composition: '80% Cortical / 20% Cancellous',
    tagline:
      'A premium allograft particulate designed for predictable bone regeneration. Combines structural integrity with rapid remodeling.',
    description:
      'Renew Oss™ is a premium mineralized human allograft particulate engineered for predictable guided bone regeneration. Its 80/20 cortical-to-cancellous ratio delivers optimal structural support during the critical early healing phase while the cancellous component accelerates revascularization and cellular infiltration. The 0.2–1.0 mm particulate size range provides excellent handling characteristics and adapts to irregular defect morphologies. Gamma irradiation sterilization ensures sterility without compromising the osteoinductive protein matrix.',
    specs: {
      specType: 'bone-graft',
      material: 'Mineralized Human Allograft',
      remodelingTime: '3–4 Months',
      sterilization: 'Gamma Irradiation',
      format: 'Particulate (0.2 mm – 1.0 mm)',
      storage: 'Room Temperature',
    },
    volumes: ['0.3cc', '0.6cc', '1.0cc'],
    particleSize: '0.2 – 1.0 mm',
    image: '/products/renew-oss.webp',
    relatedProducts: ['diaderm-m', 'titan-gide'],
  },

  {
    id: 'do-bone',
    slug: 'do-bone',
    name: 'Do Bone™',
    category: 'bone-graft',
    facets: {
      type: 'allograft',
      format: 'syringe',
      duration: '3-4',
      origin: 'human',
      composition: '70-30',
      indications: ['extraction-sockets', 'implant-dehiscence', 'minimally-invasive-gbr'],
    },
    subcategory: 'Allograft · Syringe',
    composition: '70% Cortical / 30% Cancellous',
    tagline:
      "High-performance allograft in an ergonomic delivery syringe. The 'Golden Ratio' provides enhanced revascularization while maintaining volume.",
    description:
      'Do Bone™ combines the regenerative power of a 70/30 cortical-to-cancellous allograft with the precision of a pre-filled delivery syringe. The "Golden Ratio" formulation is specifically calibrated to maximize revascularization speed while maintaining sufficient cortical structure for volume stability. The ergonomic syringe format allows surgeons to deliver graft material exactly where needed, minimizing handling and contamination risk. Instant rehydration makes chair-side preparation effortless.',
    specs: {
      specType: 'bone-graft',
      material: 'Mineralized Human Allograft',
      remodelingTime: '3–4 Months',
      handling: 'Instant rehydration, precise placement',
      storage: 'Room Temperature',
    },
    volumes: ['0.25cc', '0.5cc', '1.0cc'],
    particleSize: '0.4 – 0.71 mm',
    image: '/products/do-bone.webp',
    relatedProducts: ['diaderm-m', 'titan-gide'],
  },

  {
    id: 'bone-us-allo',
    slug: 'bone-us-allo',
    name: 'Bone Us Allo',
    category: 'bone-graft',
    facets: {
      type: 'allograft',
      format: 'particulate',
      // No remodeling window published by the manufacturer yet.
      origin: 'human',
      composition: '70-30',
      indications: ['socket-preservation', 'ridge-augmentation', 'general-bone-augmentation'],
    },
    subcategory: 'Allograft · Particulate',
    composition: '70% Cortical / 30% Cancellous',
    tagline: 'Balanced cortical-cancellous allograft particulate for versatile clinical applications.',
    description:
      'Bone Us Allo is a mineralized human allograft particulate offering a balanced 70/30 cortical-to-cancellous ratio designed for versatile general bone augmentation. The balanced blend of structural cortical bone and revascularizing cancellous bone delivers medium remodeling speed — faster than pure cortical grafts yet more volume-stable than high-cancellous formulations. This makes it an adaptable choice for socket preservation, ridge augmentation, and general bone defect filling where predictable, moderately-paced remodeling is the goal.',
    specs: {
      specType: 'bone-graft',
      material: 'Mineralized Human Allograft',
      sterilization: 'Gamma Irradiation',
      format: 'Particulate',
      storage: 'Room Temperature',
    },
    volumes: ['0.35cc', '0.6cc', '1.1cc'],
    particleSize: '0.25 – 0.71 mm',
    image: '/products/bone-us-allo.webp',
    relatedProducts: ['diaderm-m', 'titan-gide'],
  },

  {
    id: 'titan-bone',
    slug: 'titan-bone',
    name: 'Titan Bone™',
    category: 'bone-graft',
    facets: {
      type: 'allograft',
      format: 'high-density',
      duration: '5-6',
      origin: 'human',
      composition: '100-cortical',
      indications: ['horizontal-ridge-augmentation', 'large-bony-defects'],
    },
    subcategory: 'Allograft · High-Density',
    composition: '100% Cortical',
    tagline:
      'Maximum structural stability. Designed for cases where space maintenance and slow, steady remodeling are the priority.',
    description:
      'Titan Bone™ is engineered for the most demanding structural bone regeneration cases. At 100% mineralized cortical composition, it offers the highest density and compression resistance in the Medistan allograft range. This makes it the material of choice when space maintenance is paramount — particularly in horizontal ridge augmentation cases where collapsing membranes or soft tissue pressure may compromise healing. The slower 5–6 month remodeling timeline allows for complete bone integration before prosthetic loading.',
    specs: {
      specType: 'bone-graft',
      material: '100% Mineralized Cortical Bone',
      remodelingTime: '5–6 Months',
      density: 'High (Resists compression)',
      storage: 'Room Temperature',
    },
    volumes: ['0.25cc', '0.6cc', '1.1cc'],
    particleSize: '0.425 – 0.710 mm',
    image: '/products/titan-bone.webp',
    relatedProducts: ['diaderm-m', 'titan-gide'],
  },

  {
    id: 'titan-x',
    slug: 'titan-x',
    name: 'Titan-X® / Titan-B™',
    category: 'bone-graft',
    facets: {
      type: 'xenograft',
      format: 'granules',
      duration: 'permanent',
      origin: 'bovine',
      composition: 'bovine-cancellous',
      indications: ['aesthetic-zone-augmentation', 'sinus-lifts', 'long-term-volume-maintenance'],
    },
    subcategory: 'Xenograft · Bovine',
    composition: 'Bovine Cancellous',
    tagline:
      'Anorganic bovine bone mineral matrix. A permanent, osteoconductive scaffold for extreme volume stability and aesthetics.',
    description:
      'Titan-X®/Titan-B™ is an anorganic bovine bone mineral matrix processed to remove all organic components while preserving the native hydroxyapatite crystalline structure. The highly interconnected 70–80% porosity network facilitates rapid blood clot formation, cellular adhesion, and neovascularization. Its near-permanent scaffold properties make it uniquely suited for aesthetic zone cases where long-term volume maintenance is critical. The hydrophilic surface chemistry ensures instant blood uptake for optimal handling in the surgical field.',
    specs: {
      specType: 'bone-graft',
      material: 'Anorganic Bovine Mineral',
      porosity: '70%–80% Interconnected',
      resorption: 'Very Slow (Permanent Scaffold)',
      hydrophilicity: 'Excellent (Wicks blood instantly)',
      storage: 'Room Temperature',
    },
    // Xenograft measured in grams (weight), not cc (volume), because anorganic
    // bovine mineral is dispensed by mass rather than volume.
    volumes: ['0.25g', '0.5g', '1.0g', '2.0g'],
    // Titan-B offers 2 particle size options; Titan-X offers 3.
    // All available variants are listed here for filter/display purposes.
    particleSize: ['0.2 – 1.0 mm', '0.5 – 1.2 mm', '1.0 – 2.0 mm', '1.2 – 1.7 mm'],
    image: '/products/titan-x.webp',
    relatedProducts: ['diaderm-m', 'titan-gide'],
  },

  // ── Membranes ─────────────────────────────────────────────────────────────

  {
    id: 'diaderm-m',
    slug: 'diaderm-m',
    name: 'Diaderm® M',
    category: 'membrane',
    facets: {
      duration: '3-4',
      origin: 'porcine',
      membraneMaterial: 'collagen',
      indications: ['gbr', 'gtr'],
    },
    subcategory: 'Collagen Membrane',
    composition: 'Atelocollagen',
    tagline:
      'Biodegradable barrier membrane. Highly biocompatible with low immunogenicity, designed for routine protection of graft sites.',
    description:
      'Diaderm® M is a Type I porcine atelocollagen membrane manufactured using a proprietary purification process that minimizes immunogenic epitopes. The result is a highly biocompatible barrier membrane with predictable 3–4 month resorption that aligns with the bone regeneration timeline. Its flexible, conformable structure adapts to complex three-dimensional defect geometries, and the high draping effect ensures intimate contact with adjacent tissues — essential for creating the protected space that allows bone regeneration to occur undisturbed.',
    specs: {
      specType: 'membrane',
      material: 'Type I Porcine Atelocollagen',
      resorptionTime: '3–4 Months',
      handling: 'Flexible, high draping effect',
      thickness: '0.3 mm',
      storage: 'Room Temperature',
    },
    dimensions: ['15 × 30 mm'],
    models: { '15 × 30 mm': 'DTG-10002' },
    image: '/products/diaderm-m.webp',
    relatedProducts: ['renew-oss', 'do-bone'],
  },

  {
    id: 'titan-gide',
    slug: 'titan-gide',
    name: 'Titan Gide®',
    category: 'membrane',
    facets: {
      duration: '4-6',
      origin: 'bovine',
      membraneMaterial: 'pericardium',
      indications: ['large-ridge-augmentation', 'complex-gbr', 'sinus-floor-protection'],
    },
    subcategory: 'Pericardium Membrane',
    composition: 'Bovine Pericardium',
    tagline:
      'Premium long-term barrier. Naturally dense multi-directional fiber structure provides exceptional strength and longer protection.',
    description:
      'Titan Gide® leverages the natural multi-directional fiber architecture of bovine pericardium to deliver exceptional mechanical strength in a resorbable membrane. The dense collagen network resists tearing during suturing and membrane tacking, making it the preferred choice for large augmentations and complex GBR procedures where membrane stability is critical. Its extended 4–6 month barrier function — significantly longer than standard collagen membranes — provides protection throughout the entire critical healing phase. When hydrated, the membrane softens to zero-memory, draping naturally over the augmented site.',
    specs: {
      specType: 'membrane',
      material: 'Bovine Pericardium',
      resorptionTime: '4–6 Months (Extended Barrier)',
      handling: 'Zero-memory when hydrated',
      tearResistance: 'High (Suitable for suturing/tacking)',
      memory: 'Zero-memory when hydrated',
      thickness: '0.3 ± 0.2 mm',
      storage: 'Room Temperature',
    },
    dimensions: ['15 × 20 mm', '20 × 30 mm', '30 × 40 mm', '80 × 80 mm'],
    models: {
      '15 × 20 mm': 'TB-1520',
      '20 × 30 mm': 'TB-2030',
      '30 × 40 mm': 'TB-3040',
      '80 × 80 mm': 'TB-8080',
    },
    image: '/products/titan-gide.webp',
    relatedProducts: ['titan-x', 'titan-bone'],
  },
];

// ---------------------------------------------------------------------------
// Helper functions
// ---------------------------------------------------------------------------

export function getProductsByCategory(
  category: Product['category']
): Product[] {
  return products.filter((p) => p.category === category);
}

export function getProductBySlug(slug: string): Product | undefined {
  return products.find((p) => p.slug === slug);
}

export function getRelatedProducts(product: Product): Product[] {
  return product.relatedProducts
    .map((slug) => products.find((p) => p.slug === slug))
    .filter((p): p is Product => p !== undefined);
}

// ---------------------------------------------------------------------------
// Type guard helpers for narrowing specs
// ---------------------------------------------------------------------------

export function isBoneGraftSpecs(specs: ProductSpecs): specs is BoneGraftSpecs {
  return specs.specType === 'bone-graft';
}

export function isMembraneSpecs(specs: ProductSpecs): specs is MembraneSpecs {
  return specs.specType === 'membrane';
}
