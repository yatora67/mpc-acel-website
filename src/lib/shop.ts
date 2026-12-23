export type Picture = { src: string; /** Other sizes, for example "/shop/shirt-400.webp 400w, /shop/shirt-800.webp 800w" */ srcSet?: string; width: number; height: number; alt: string };
export type Variant = { label: string; soldOut?: boolean };
export type Product = {
  id: string;
  name: string;
  /** In Philippine pesos */
  price: number;
  pictures: Picture[];
  /** For example { name: "Size", options: [{ label: "S" }, { label: "M", soldOut: true }] } */
  variants?: { name: string; options: Variant[] };
  stock: "available" | "preorder" | "soldout";
  /**
   * The approved order form or shop page. Without it the item is shown but cannot be ordered.
   * If the form can receive the chosen size, write {option} where it goes, and the sizes become buttons. Otherwise they are listed as text.
   */
  order?: string;
};

/**
 * The merch in the Shop. Only add items the organization has approved: name, price, pictures (in public/shop),
 * stock and order link. While this is empty the Shop says "Merch coming soon".
 */
export const products: Product[] = [];
