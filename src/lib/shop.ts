export type Picture = { src: string; /** Other sizes, for example "/shop/shirt-400.webp 400w, /shop/shirt-800.webp 800w" */ srcSet?: string; width: number; height: number; alt: string };
export type Product = {
  id: string;
  name: string;
  /** "soon" is shown without a price and cannot be ordered. */
  stock: "soon" | "available" | "preorder" | "soldout";
  /** What stands on the display when it is chosen. A new one is modelled like model/lanyard.py and goes to public/shop. */
  model?: "shirt" | "lanyard";
  /** For example "Apparel". A long list can be filtered by it. */
  kind?: string;
  /** In Philippine pesos */
  price?: number;
  pictures?: Picture[];
  /** For example { name: "Size", options: [{ label: "S" }, { label: "M", soldOut: true }] } */
  variants?: { name: string; options: { label: string; soldOut?: boolean }[] };
  /**
   * The approved order form. Without it the item is shown but cannot be ordered.
   * If the form can receive the chosen size, write {option} where it goes, and the sizes become buttons. Otherwise they are listed as text.
   */
  order?: string;
};

/**
 * The merch in the showroom. Only what the organization has approved: name, price, pictures (in public/shop), stock and order link.
 * While everything is "soon" the page says "Coming Soon." As soon as one item can be bought, a list of all of them follows below.
 */
export const products: Product[] = [
  { id: "org-shirt", name: "Org shirt", kind: "Apparel", stock: "soon", model: "shirt" },
  { id: "lanyard", name: "Lanyard", kind: "Accessories", stock: "soon", model: "lanyard" },
];
