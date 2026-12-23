import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { connect } from "../lib/content";
import { products, type Product } from "../lib/shop";
import type { mountShowroom, Words } from "../lib/showroom";
import Goods from "./Goods";

type Showroom = Awaited<ReturnType<typeof mountShowroom>>;
/** After this long the page goes on without the showroom. */
const PATIENCE = 15000;

type Props = {
  /** The camera is inside the graphics card, or there was no flight. */ inside: boolean; /** On the way back to the computer. */ leaving: boolean;
  back: () => void; /** The showroom covers everything behind it. */ covered: () => void; /** It has folded up again. */ left: () => void;
};

/** The shop at /shop. Everything to read and press is ordinary HTML; the showroom behind it is only a picture. */
export default function ShopPage({ inside, leaving, back, covered, left }: Props) {
  const host = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null), room = useRef<Showroom>(null);
  const [list, setList] = useState<Product[]>(products);
  useEffect(() => {
    const count = import.meta.env.MODE !== "production" && new URLSearchParams(location.search).get("shop");
    if (count) void import("../lib/shop.fixtures").then((m) => setList(m.fixtures(+count)));
  }, []);
  const pieces = list.filter((p) => p.model), selling = list.some((p) => p.stock !== "soon"), goods = useRef<HTMLHeadingElement>(null);
  // What stands on the display. The arrows, the arrow keys and a swipe go through everything that has a model, round and round.
  const [at, setAt] = useState(0), piece = pieces[at] ?? pieces[0], swipe = useRef<{ x: number; y: number }>(null);
  const turn = (by: number) => {
    if (state !== "open" || pieces.length < 2) return;
    const next = (at + by + pieces.length) % pieces.length;
    setAt(next); void room.current?.show(pieces[next].model!).then((there) => { if (!there) setAt((now) => (now === next ? at : now)); }); // its file did not arrive: the name goes back too
  };
  /** Offsets, because the words arrive with a small shift that should not count. */
  const words = (): Words => {
    const h1 = title.current!, main = h1.parentElement!, line = document.createRange();
    return { top: h1.offsetTop, right: h1.offsetLeft + Math.max(...Array.from(main.children, (e) => { line.selectNodeContents(e); return line.getBoundingClientRect().width; })), seen: main.offsetHeight };
  };
  // The dark area behind the words, and the still picture without 3D, follow the heading.
  useLayoutEffect(() => {
    const page = host.current!.parentElement!, tell = () => page.style.setProperty("--words", `${title.current!.offsetTop}px`), ro = new ResizeObserver(tell);
    tell(); ro.observe(title.current!); ro.observe(title.current!.parentElement!);
    return () => ro.disconnect();
  }, []);
  const [state, setState] = useState<"loading" | "ready" | "open" | "off">("loading");

  useEffect(() => {
    const stop = new AbortController();
    const off = () => { if (stop.signal.aborted) return; stop.abort(); room.current?.dispose(); room.current = null; setState("off"); };
    const late = setTimeout(off, PATIENCE), still = matchMedia("(prefers-reduced-motion: reduce)").matches, small = innerWidth * devicePixelRatio < 900 || matchMedia("(pointer: coarse)").matches;
    import("../lib/showroom").then((m) => m.mountShowroom(host.current!, { small, still, words, pieces: products.flatMap((p) => p.model ?? []), signal: stop.signal, fail: off }))
      .then((s) => { clearTimeout(late); if (stop.signal.aborted) return s.dispose(); room.current = s; setState("ready"); })
      .catch((e) => { if (!stop.signal.aborted) { console.error(e); off(); } });
    return () => { clearTimeout(late); stop.abort(); room.current?.dispose(); room.current = null; };
  }, []);
  // The room opens when the camera has arrived in the circuit and everything is loaded, whichever comes last.
  useEffect(() => {
    if (!inside || leaving) return;
    if (state === "ready") room.current!.open(() => { setState("open"); covered(); });
    if (state === "off") covered();
  }, [state, inside, leaving, covered]);
  useEffect(() => { if (inside && !leaving) title.current?.focus({ preventScroll: true }); }, [inside, leaving]);
  useEffect(() => {
    if (!leaving) { if (state === "open") room.current?.open(() => {}); return; } // turned around on the way
    if (state === "open" && room.current && !matchMedia("(prefers-reduced-motion: reduce)").matches) room.current.close(left); else left();
  }, [leaving]);

  const home = <a className="return" href="/#shop" onClick={(e) => { if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); back(); }}><span aria-hidden="true">←</span> Back to the computer</a>;
  return (
    <div onKeyDown={(e) => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (by && !e.altKey && !e.ctrlKey && !e.metaKey && !(e.target as Element).closest(".collection")) { e.preventDefault(); turn(by); } }}
      onTouchStart={(e) => { swipe.current = e.touches.length === 1 && !(e.target as Element).closest(".collection") ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }}
      onTouchMove={(e) => { const from = swipe.current; if (!from) return; const x = e.touches[0].clientX - from.x, y = e.touches[0].clientY - from.y; if (Math.abs(x) > 40 && Math.abs(x) > Math.abs(y) * 1.5) { swipe.current = null; turn(x < 0 ? 1 : -1); } }}
      onScroll={(e) => room.current?.rest(e.currentTarget.scrollTop > e.currentTarget.clientHeight * 0.95)} className={`shop-page ${state}${inside && !leaving ? " in" : ""}`}>
      <div ref={host} className="showroom" aria-hidden="true" />
      <main inert={leaving || !inside}>
        <div className="hero">
          <h1 ref={title} tabIndex={-1}>ACEL Merch</h1>
          {!selling && <p className="soon">Coming Soon.</p>}
          {pieces.length > 1 && state === "off" && <p className="names">{pieces.map((p) => p.name).join(", ")}</p>}
          <p>Built by engineers. Worn by leaders.</p>
          {!selling && <p>Follow us for the first collection announcement.</p>}
          <ul className="links">
            {selling && <li><button type="button" onClick={() => { goods.current!.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); goods.current!.focus({ preventScroll: true }); }}>{list.length > 1 ? `See all ${list.length} items` : "See the item"} <span aria-hidden="true">↓</span></button></li>}
            {connect.facebook && <li><a href={connect.facebook} target="_blank" rel="noreferrer">Follow on Facebook</a></li>}
            {connect.discord && <li><a href={connect.discord} target="_blank" rel="noreferrer">Join Discord</a></li>}
          </ul>
          {home}
        </div>
        {piece && state !== "off" && <div className="turner" role="group" aria-label="On the display">
          {pieces.length > 1 && <button type="button" className="round" aria-label="Previous item" onClick={() => turn(-1)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4l-6 6 6 6" /></svg></button>}
          <p role="status"><b key={piece.id}>{piece.name}</b>{pieces.length > 1 && <span>{at + 1} / {pieces.length}</span>}</p>
          {pieces.length > 1 && <button type="button" className="round" aria-label="Next item" onClick={() => turn(1)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4l6 6-6 6" /></svg></button>}
        </div>}
        {selling && <section className="collection" aria-label="Collection">
          <h2 ref={goods} tabIndex={-1}>Collection</h2>
          <Goods products={list} />
          {home}
        </section>}
      </main>
      <p className="rendering" role="status">{leaving ? "" : state === "loading" || state === "ready" ? "Rendering showroom…" : ""}</p>
    </div>
  );
}
