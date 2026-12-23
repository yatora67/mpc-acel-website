import { useState } from "react";
import type { Product } from "../lib/shop";

const peso = (n: number) => n.toLocaleString("en-PH", { style: "currency", currency: "PHP", minimumFractionDigits: Number.isInteger(n) ? 0 : 2 });
const words = { soon: "Coming soon", available: "Available", preorder: "Pre-order", soldout: "Sold out" };
const first = { available: 0, preorder: 1, soon: 2, soldout: 3 };
const cost = (p: Product) => p.price ?? Infinity;
const orders = {
  first: { label: "Available first", by: (a: Product, b: Product) => first[a.stock] - first[b.stock] },
  name: { label: "Name, A to Z", by: (a: Product, b: Product) => a.name.localeCompare(b.name, "en", { numeric: true }) },
  low: { label: "Price, low to high", by: (a: Product, b: Product) => (cost(a) === cost(b) ? 0 : cost(a) - cost(b)) },
  high: { label: "Price, high to low", by: (a: Product, b: Product) => (cost(a) === cost(b) ? 0 : a.price === undefined ? 1 : b.price === undefined ? -1 : b.price - a.price) },
};

function Item({ product: p }: { product: Product }) {
  const [shown, setShown] = useState(0);
  const [option, setOption] = useState<string | null>(null);
  const pictures = p.pictures ?? [], picture = pictures[shown], open = p.stock === "available" || p.stock === "preorder", sends = p.order?.includes("{option}"), missing = sends && p.variants && !option;
  return (
    <li className={p.stock}>
      <div className="picture">
        {picture ? <img src={picture.src} srcSet={picture.srcSet} sizes="(orientation: portrait) 46vw, 22vw" width={picture.width} height={picture.height} alt={picture.alt} loading="lazy" decoding="async" />
          : <svg viewBox="0 0 100 100" aria-hidden="true"><path d="M36 24l-20 11 7 15 8-4v32h38V46l8 4 7-15-20-11c-4 8-24 8-28 0z" /></svg>}
        {pictures.length > 1 && <div className="choices" role="group" aria-label={`Pictures of ${p.name}`}>
          {pictures.map((o, i) => <button key={o.src} type="button" aria-label={`Picture ${i + 1}: ${o.alt}`} aria-pressed={i === shown} onClick={() => setShown(i)}>{i + 1}</button>)}
        </div>}
      </div>
      <h3>{p.name}</h3>
      <p>{p.price !== undefined && <b>{peso(p.price)}</b>} <span>{words[p.stock]}</span></p>
      {p.variants && !sends && <p>{p.variants.name}: {p.variants.options.map((o) => (o.soldOut ? `${o.label} (sold out)` : o.label)).join(", ")}</p>}
      {p.variants && sends && open && <div className="choices" role="group" aria-label={`${p.variants.name} of ${p.name}`}>
        {p.variants.options.map((o) => <button key={o.label} type="button" aria-pressed={option === o.label} disabled={o.soldOut} aria-label={o.soldOut ? `${o.label}, sold out` : undefined} onClick={() => setOption(o.label)}>{o.label}</button>)}
      </div>}
      {p.order && open && (missing ? <p className="order wait">Choose a {p.variants!.name.toLowerCase()} to order</p>
        : <a className="order" href={p.order.replace("{option}", encodeURIComponent(option ?? ""))} target="_blank" rel="noreferrer">{p.stock === "preorder" ? "Pre-order" : "Order"}<span className="unseen"> {p.name}, opens the order form</span></a>)}
    </li>
  );
}

/** Everything the shop has, below the showroom. From four items on it can be narrowed to one kind and sorted. */
export default function Goods({ products }: { products: Product[] }) {
  const kinds = [...new Set(products.flatMap((p) => p.kind ?? []))], [kind, setKind] = useState<string>(), [order, setOrder] = useState<keyof typeof orders>("first"), long = products.length > 3;
  const list = products.filter((p) => !kind || p.kind === kind).sort(orders[order].by);
  return (
    <>
      {long && <div className="find">
        {kinds.length > 1 && <div className="kinds" role="group" aria-label="Show">
          {[undefined, ...kinds].map((k) => <button key={k ?? ""} type="button" aria-pressed={k === kind} onClick={() => setKind(k)}>{k ?? "All"}</button>)}
        </div>}
        <label>Sort by <select value={order} onChange={(e) => setOrder(e.target.value as keyof typeof orders)}>{Object.entries(orders).map(([k, o]) => <option key={k} value={k}>{o.label}</option>)}</select></label>
      </div>}
      <p className="unseen" role="status">{kind ? `${list.length} ${list.length === 1 ? "item" : "items"} in ${kind}` : ""}</p>
      <ul className="goods">{list.map((p) => <Item key={p.id} product={p} />)}</ul>
    </>
  );
}
