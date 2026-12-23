import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentType } from "react";
import type { Mounted } from "./components/Machine";
import ShopPage from "./components/ShopPage";

type Home = ComponentType<{ away: boolean; dived: boolean; portal: (m: Mounted | null) => void; enterShop: () => void }>;
const TITLES = { home: "MPC - ACEL | Alliance of Computer Engineering Leaders", shop: "ACEL Merch | MPC - ACEL" };
const pageNow = () => (/^\/shop\/?$/.test(location.pathname) ? "shop" as const : "home" as const);
const LazyHome = lazy(() => import("./App"));
const still = matchMedia("(prefers-reduced-motion: reduce)");

/**
 * The two pages, / and /shop. The home page brings its own `Home`; the shop page fetches it only when someone goes there.
 * With 3D the camera flies through the graphics card, and the lines of its circuit are handed from one scene to the other
 * (src/lib/circuit.ts). Without it the pages simply change.
 */
export default function Root({ Home = LazyHome }: { Home?: Home }) {
  const [page, setPage] = useState(pageNow);
  const [home, setHome] = useState(page === "home"); // once opened it stays, so the tour goes on where it was
  const [shop, setShop] = useState(page === "shop"); // stays until the camera has left
  const [inside, setInside] = useState(page === "shop"); // the text of the shop shows once the camera is in the card
  const direct = useRef(page === "shop"), at = useRef(page), machine = useRef<Mounted | null>(undefined), ready = useRef<(() => void)[]>([]);
  const portal = useCallback((m: Mounted | null) => { machine.current = m; if (m && at.current === "shop") m.sleep(); ready.current.splice(0).forEach((f) => f()); }, []);

  /** Shows the page the address names. `fly` is for a press on the page itself; Back and Forward go straight there. */
  const show = useCallback((fly: boolean) => {
    const next = pageNow();
    if (next === at.current) return;
    at.current = next; setPage(next);
    if (next === "home") { setHome(true); return; } // ShopPage folds up first, then calls `left`
    const m = machine.current; setShop(true); setInside(false);
    if (m && !still.matches) void m.enter(!fly || document.documentElement.dataset.here !== "shop").then(() => { if (at.current === "shop") setInside(true); });
    else setInside(true);
  }, []);
  useLayoutEffect(() => {
    document.title = TITLES[page]; document.documentElement.dataset.page = page;
  }, [page]);
  useEffect(() => { const moved = () => show(false); addEventListener("popstate", moved); return () => removeEventListener("popstate", moved); }, [show]);

  const enterShop = useCallback(() => {
    if (at.current === "shop") return; // pressed twice
    history.replaceState(null, "", "/#shop"); history.pushState({ fromHome: true }, "", "/shop"); show(true);
  }, [show]);
  const back = useCallback(() => {
    if (at.current === "home") return;
    if (history.state?.fromHome && home) history.back(); // the entry before this one is /#shop
    else { history.pushState(null, "", "/#shop"); show(true); }
  }, [show, home]);

  /** The showroom covers the screen: the computer can rest. */
  const covered = useCallback(() => { if (at.current === "shop") machine.current?.sleep(); }, []);
  /** The showroom is the bare circuit again, or there is none. Now the computer takes over and flies out. */
  const left = useCallback(async () => {
    if (at.current === "shop") return;
    if (machine.current === undefined && !still.matches) await new Promise<void>((done) => ready.current.push(done)); // still loading; the circuit goes on
    const m = machine.current; if (m) await m.surface();
    if (at.current !== "home") return;
    setShop(false); direct.current = false;
    if (m) await m.leave(still.matches || document.documentElement.dataset.here !== "shop");
  }, []);

  // Back at the graphics card the button they came from has the focus again, unless they already moved on.
  const been = useRef(shop);
  useEffect(() => {
    if (shop) { been.current = true; return; }
    if (!been.current) return;
    been.current = false; let tries = 0, timer = 0;
    const focus = () => {
      const button = document.querySelector<HTMLElement>(".shop-now");
      if (at.current !== "home" || document.activeElement?.matches(".home :is(a, button, input)")) return;
      button?.focus({ preventScroll: true });
      if (document.activeElement !== button && tries++ < 60) timer = window.setTimeout(focus, 50); // the page may still be arriving
    };
    focus();
    return () => clearTimeout(timer);
  }, [shop]);

  return (
    <>
      {home && <Suspense><Home away={page === "shop"} dived={direct.current && !still.matches} portal={portal} enterShop={enterShop} /></Suspense>}
      {shop && <ShopPage inside={inside} leaving={page === "home"} back={back} covered={covered} left={left} />}
    </>
  );
}
