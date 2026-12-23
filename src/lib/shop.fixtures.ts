import type { Product } from "./shop";

// Made-up items to test the showroom with. Never in the real site: only `npm run dev` and `vite build --mode test`, with ?shop=24 in the address.
const picture = (label: string, shade: string, height = 750) => ({
  src: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="${height}"><rect width="600" height="${height}" fill="${shade}"/><text x="300" y="${height / 2}" fill="#eff3ff" font-size="60" text-anchor="middle" font-family="sans-serif">${label}</text></svg>`)}`,
  width: 600, height, alt: `Test picture: ${label}`,
});
const sizes = (off = "") => ({ name: "Size", options: ["XS", "S", "M", "L", "XL", "2XL"].map((label) => ({ label, soldOut: label === off })) });
const base: Product[] = [
  { id: "t1", name: "Test shirt", kind: "Apparel", price: 350, stock: "available", model: "shirt", order: "https://example.invalid/1?size={option}", pictures: [picture("Front", "#2746b8"), picture("Back", "#17246b")], variants: sizes("L") },
  { id: "t2", name: "Test lanyard with a rather long name that wraps", kind: "Accessories", price: 1250.5, stock: "preorder", model: "lanyard", order: "https://example.invalid/2", pictures: [picture("Tall", "#33489f", 1100)] },
  { id: "t3", name: "Test pin", kind: "Accessories", price: 60, stock: "soldout", order: "https://example.invalid/3", pictures: [picture("Pin", "#8e9be0", 400)] },
  { id: "t4", name: "Test mug", kind: "Home", price: 220, stock: "available", order: "https://example.invalid/4" },
  { id: "t5", name: "Test hoodie", kind: "Apparel", price: 990, stock: "available", order: "https://example.invalid/5", pictures: [picture("Hoodie", "#2746b8")], variants: { name: "Color", options: [{ label: "Navy" }, { label: "White" }] } },
  { id: "t6", name: "Test cap", kind: "Apparel", stock: "soon" },
];
export const fixtures = (count: number): Product[] => Array.from({ length: count }, (_, i) => ({ ...base[i % base.length], id: `t${i}`, name: i < base.length ? base[i].name : `${base[i % base.length].name} ${i + 1}`, model: i < base.length ? base[i].model : undefined }));
