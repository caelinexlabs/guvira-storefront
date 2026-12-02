// The storefront's own view of the catalog. Every page reads these types,
// never Caelinex's raw shape, so the data source can change without touching
// the UI. They are filled by ./index.ts from the Caelinex Storefront API.

export const CURRENCIES = ["INR", "USD", "CAD", "AED", "EUR"] as const;
export type Currency = (typeof CURRENCIES)[number];

/** Amounts by currency. Only the currencies the shop has priced are present. */
export type Prices = Partial<Record<Currency, number>>;

export type ProductImage = {
  src: string;
  alt: string;
  /** CSS object-position, for photos framed off-centre. */
  position?: string;
};

export type Category = {
  slug: string;
  name: string;
  blurb: string;
  image?: ProductImage;
  /** Products in this category and everything under it. */
  count: number;
  /** Drawn glyph shown on the home tile while the category has no photo. */
  glyph?: "necklace" | "armcuff" | "pendant";
};

export const SORTS = ["relevance", "price-asc", "price-desc"] as const;
export type Sort = (typeof SORTS)[number];

/** What the shop page can be asked for. Parsed once from the URL. */
export type ShopQuery = {
  category?: string;
  sort: Sort;
  /** Chosen filter values by attribute code, e.g. { colour: ["pink", "teal"] }. */
  attrs: Record<string, string[]>;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
};

/** One filter the shop offers (Finish, Colour...), with the choices and how many pieces each has. */
export type Facet = {
  code: string;
  name: string;
  type: string;
  values: {
    slug: string;
    label: string;
    swatch?: string;
    count: number;
    selected: boolean;
  }[];
};

export type PriceRange = { min: number; max: number; currency: Currency };

/** PVD finish options for Guvira demi-fine jewelry. */
export type Finish = "gold" | "rose-gold" | "rhodium";

/** A single Size × Finish variant with its own price and inventory. */
export type ProductVariant = {
  /** Composite key: `${size}|${finish}` — used as cart line ID. */
  id: string;
  size: string;
  finish: Finish;
  prices: Prices;
  /** False while the shop has no price for this variant. */
  priced: boolean;
  /** Available stock for this variant. */
  inventory: number;
  /** Images specific to this finish (fallback to product images). */
  images?: ProductImage[];
};

/** Material specifications for demi-fine jewelry. */
export type MaterialSpecs = {
  baseMetal: "316L stainless steel";
  finish: "18k PVD plating";
  hypoallergenic: boolean;
  waterproof: boolean;
  sweatProof: boolean;
  antiTarnish: boolean;
  pvdThicknessMicrons?: number;
  certifications?: string[];
};

export type Product = {
  /** The id a cart line is added by. */
  id: string;
  slug: string;
  name: string;
  /** Slug and name of the product's own category. */
  category: string;
  categoryName: string;
  /** Small line under the name on cards. */
  line: string;
  flag?: string;
  summary: string;
  description: string;
  details: string[];
  prices: Prices;
  /** False while the shop has no price for it: shown, but not for sale. */
  priced: boolean;
  /** Ring sizes etc., once the shop sets up variants. */
  sizes?: string[];
  /** Available finishes for this product. */
  finishes?: Finish[];
  /** Size × Finish variants with discrete pricing & inventory. */
  variants?: ProductVariant[];
  /** Material specifications (316L stainless steel, 18k PVD, hypoallergenic, etc.). */
  materialSpecs?: MaterialSpecs;
  images: ProductImage[];
};
