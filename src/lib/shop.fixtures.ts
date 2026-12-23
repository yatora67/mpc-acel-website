import type { Product } from "./shop";

// Made-up items to test the Shop with. Never in the real site: only `npm run dev` and `vite build --mode test`, with ?shop=test in the address.
const picture = (label: string, shade: string, height = 600) => ({
  src: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="${height}"><rect width="600" height="${height}" fill="${shade}"/><text x="300" y="${height / 2}" fill="#eff3ff" font-size="60" text-anchor="middle" font-family="sans-serif">${label}</text></svg>`)}`,
  width: 600, height, alt: `Test picture: ${label}`,
});
export const fixtures: Product[] = [
  { id: "t1", name: "Test shirt", price: 350, stock: "available", order: "https://example.invalid/1?size={option}", pictures: [picture("Front", "#2746b8"), picture("Back", "#17246b")], variants: { name: "Size", options: ["XS", "S", "M", "L", "XL", "2XL"].map((label) => ({ label, soldOut: label === "L" })) } },
  { id: "t2", name: "Test lanyard with a rather long name that wraps", price: 1250.5, stock: "preorder", order: "https://example.invalid/2", pictures: [picture("Tall", "#0d1640", 900)] },
  { id: "t3", name: "Test pin", price: 60, stock: "soldout", order: "https://example.invalid/3", pictures: [picture("Pin", "#8e9be0")] },
  { id: "t4", name: "Test mug", price: 220, stock: "available", pictures: [] },
  { id: "t5", name: "Test hoodie", price: 990, stock: "available", order: "https://example.invalid/5", pictures: [picture("Hoodie", "#2746b8")], variants: { name: "Color", options: [{ label: "Navy" }, { label: "White" }] } },
];
