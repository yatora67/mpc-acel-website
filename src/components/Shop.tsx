import { useEffect, useState } from "react";
import { products, type Product } from "../lib/shop";

const peso = (n: number) => n.toLocaleString("en-PH", { style: "currency", currency: "PHP", minimumFractionDigits: Number.isInteger(n) ? 0 : 2 });
const stock = { available: "Available", preorder: "Pre-order", soldout: "Sold out" };

function Item({ product: p, picked }: { product: Product; picked: () => void }) {
  const [shown, setShown] = useState(0);
  const [option, setOption] = useState<string | null>(null);
  const picture = p.pictures[shown], sends = p.order?.includes("{option}");
  return (
    <li>
      {picture && <div className="pictures">
        <img src={picture.src} srcSet={picture.srcSet} sizes="(orientation: portrait) 36vw, 17vw" width={picture.width} height={picture.height} alt={picture.alt} loading="lazy" decoding="async" />
        {p.pictures.length > 1 && <div className="choices" role="group" aria-label={`Pictures of ${p.name}`}>
          {p.pictures.map((o, i) => <button key={o.src} type="button" aria-label={`Picture ${i + 1}: ${o.alt}`} aria-pressed={i === shown} onClick={() => { setShown(i); picked(); }}>{i + 1}</button>)}
        </div>}
      </div>}
      <div className="facts">
        <h3>{p.name}</h3>
        <p><b>{peso(p.price)}</b> <span>{stock[p.stock]}</span></p>
        {p.variants && !sends && <p>{p.variants.name}: {p.variants.options.map((o) => (o.soldOut ? `${o.label} (sold out)` : o.label)).join(", ")}</p>}
        {p.variants && sends && <div className="choices" role="group" aria-label={`${p.variants.name} of ${p.name}`}>
          {p.variants.options.map((o) => (
            <button key={o.label} type="button" aria-pressed={option === o.label} disabled={o.soldOut || p.stock === "soldout"} aria-label={o.soldOut ? `${o.label}, sold out` : undefined} onClick={() => { setOption(o.label); picked(); }}>{o.label}</button>
          ))}
        </div>}
        {p.order && p.stock !== "soldout" && <a className="order" href={p.order.replace("{option}", encodeURIComponent(option ?? ""))} target="_blank" rel="noreferrer">Order<span className="unseen"> {p.name}, opens the order form</span></a>}
      </div>
    </li>
  );
}

/** The merch, run by the graphics card. `picked` makes its light answer. */
export default function Shop({ picked, changed }: { picked: () => void; changed: () => void }) {
  const [list, setList] = useState(products);
  useEffect(() => {
    if (import.meta.env.MODE !== "production" && new URLSearchParams(location.search).get("shop") === "test") void import("../lib/shop.fixtures").then((m) => setList(m.fixtures));
  }, []);
  useEffect(changed, [list]);
  return (
    <section id="shop" data-part="shop" className="sheet right shop" aria-label="Shop" tabIndex={-1}>
      <div className="hold">
        <div className="panel">
          <h2>Shop</h2>
          <div className="reel">
            {list.length ? <ul>{list.map((p) => <Item key={p.id} product={p} picked={picked} />)}</ul> : <p>Merch coming soon.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
