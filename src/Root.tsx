import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentType } from "react";
import AboutPage from "./components/AboutPage";
import type { Mounted } from "./components/Machine";
import ShopPage from "./components/ShopPage";
import type { Within } from "./lib/machine";

type Home = ComponentType<{ away: boolean; within: Within; portal: (m: Mounted | null) => void; enterShop: () => void; enterAbout: () => void }>;
type Page = "home" | "shop" | "about";
const TITLES: Record<Page, string> = { home: "MPC - ACEL | Alliance of Computer Engineering Leaders", shop: "ACEL Merch | MPC - ACEL", about: "About ACEL | MPC - ACEL" };
const pageNow = () => (/^\/(shop|about)\/?$/.exec(location.pathname)?.[1] ?? "home") as Page;
const LazyHome = lazy(() => import("./App"));
const still = matchMedia("(prefers-reduced-motion: reduce)"), root = document.documentElement;

/**
 * The three pages, /, /shop and /about. The home page brings its own `Home`; the others fetch it only when someone goes there.
 * With 3D the camera flies through the graphics card to the shop, and the lines of its circuit are handed from one scene to the other
 * (src/lib/circuit.ts). To the About page it goes through the monitor: the About window fills the glass, the glass fills the window, and a line
 * of light uncovers the page on the same dark ground. Without 3D the pages simply change. Only one page draws at a time.
 */
export default function Root({ Home = LazyHome }: { Home?: Home }) {
  const [page, setPage] = useState(pageNow);
  const [home, setHome] = useState(page === "home"); // once opened it stays, so the tour goes on where it was
  const [shop, setShop] = useState(page === "shop"); // stays until the camera has left
  const [inside, setInside] = useState(page === "shop"); // the text of the shop shows once the camera is in the card
  const [about, setAbout] = useState<"" | "behind" | "shown">(page === "about" ? "shown" : ""), [waiting, setWaiting] = useState(false);
  const state = useRef(about), resting = useRef(page !== "home"); state.current = about; // `resting`: the other page covers the computer
  const direct = useRef<Within>(page === "home" ? "" : page), at = useRef(page), run = useRef(0), machine = useRef<Mounted | null>(undefined), ready = useRef<(() => void)[]>([]);
  const portal = useCallback((m: Mounted | null) => { machine.current = m; if (m && at.current !== "home") m.sleep(); ready.current.splice(0).forEach((f) => f()); }, []);
  const loaded = useCallback(() => new Promise<void>((done) => { if (machine.current === undefined) ready.current.push(done); else done(); }), []);

  /** Shows the page the address names. `fly` is for a press on the page itself; Back and Forward go straight there. */
  const show = useCallback((fly: boolean) => {
    const next = pageNow(), was = at.current, m = machine.current;
    if (next === was) return;
    const mine = ++run.current; // whatever was on its way for another page stops when it sees this
    at.current = next; setPage(next);
    if (next !== "home" && was !== "home") { // from one to the other, with the browser's own list
      delete root.dataset.pass; setAbout(next === "about" ? "shown" : ""); setShop(next === "shop"); if (m) { void m.through(false, true); if (next === "about") void m.leave(true); }
    }
    if (next === "about") {
      const seen = was === "home" && m && !still.matches && root.dataset.here === "about"; // else there is no monitor to go through
      if (was === "home") setAbout(still.matches ? "shown" : "behind");
      if (seen) { root.dataset.pass = "in"; void m.through(true, false, () => { if (mine === run.current) setAbout("shown"); }); }
      else if (was === "home") requestAnimationFrame(() => requestAnimationFrame(() => { if (mine === run.current) setAbout("shown"); })); // it has to be there before it can be uncovered
      return;
    }
    if (next === "home") {
      if (was === "about") void (async () => {
        if (!home_.current && !still.matches) root.dataset.pass = "in"; // the computer begins behind the glass
        setHome(true);
        if (machine.current === undefined && !still.matches) { setWaiting(true); await loaded(); setWaiting(false); }
        const m = machine.current;
        if (mine !== run.current) return;
        if (!m || still.matches) { delete root.dataset.pass; if (m) await m.through(false, true); return setAbout(still.matches ? "" : "behind"); }
        const seen = root.dataset.here === "about"; if (seen) root.dataset.pass = "in"; else delete root.dataset.pass;
        if (state.current === "shown") await m.through(seen, resting.current); // behind the page everything is as it was
        if (mine !== run.current) return;
        resting.current = false;
        if (state.current === "shown") setAbout("behind"); else { void rising_.current(); setAbout(""); } // they changed their mind before the line came: turn round where the camera is
      })();
      setHome(true); return; // ShopPage folds up first, then calls `left`
    }
    setShop(true); setInside(false);
    if (m && !still.matches) void m.enter(!fly || root.dataset.here !== "shop").then(() => { if (at.current === "shop") setInside(true); });
    else setInside(true);
  }, []);
  const home_ = useRef(home), rising_ = useRef(async () => {}); home_.current = home;
  useLayoutEffect(() => {
    document.title = TITLES[page]; root.dataset.page = page;
  }, [page]);
  useEffect(() => { const moved = () => show(false); addEventListener("popstate", moved); return () => removeEventListener("popstate", moved); }, [show]);

  const enter = useCallback((to: "shop" | "about") => {
    if (at.current === to) return; // pressed twice
    history.replaceState(null, "", `/#${to}`); history.pushState({ fromHome: true }, "", `/${to}`); show(true);
  }, [show]);
  const enterShop = useCallback(() => enter("shop"), [enter]), enterAbout = useCallback(() => enter("about"), [enter]);
  const back = useCallback(() => {
    if (at.current === "home") return;
    if (history.state?.fromHome && home) history.back(); // the entry before this one is /#shop or /#about
    else { history.pushState(null, "", `/#${at.current}`); show(true); }
  }, [show, home]);

  /** The other page covers the screen: the computer can rest. */
  const covered = useCallback(() => { if (at.current !== "home") { resting.current = true; machine.current?.sleep(); } }, []);
  /** The showroom is the bare circuit again, or there is none. Now the computer takes over and flies out. */
  const left = useCallback(async () => {
    if (at.current === "shop") return;
    if (!still.matches) await loaded(); // still loading; the circuit goes on
    const m = machine.current; if (m) await m.surface();
    if (at.current !== "home") return;
    setShop(false); direct.current = ""; resting.current = false;
    if (m) await m.leave(still.matches || root.dataset.here !== "shop");
  }, [loaded]);
  /** The line goes up: only the glass of the monitor is behind it, and the camera steps back from it. */
  const rising = useCallback(async () => {
    if (at.current !== "home") return;
    const mine = run.current, m = machine.current; direct.current = "";
    if (m && root.dataset.pass) await m.through(false, false, () => { if (mine === run.current) root.dataset.pass = "out"; });
    if (mine !== run.current) return;
    await Promise.all((document.querySelector(".window.info")?.getAnimations() ?? []).map((a) => a.finished)).catch(() => {}); // the window goes back to its place
    if (mine === run.current) delete root.dataset.pass;
  }, []);

  rising_.current = rising;
  const gone = useCallback(() => { if (at.current === "home") setAbout(""); }, []);

  // Back at the graphics card or the monitor, whatever led away from it has the focus again, unless they already moved on.
  const been = useRef<Page>(page);
  useEffect(() => {
    if (shop || about) { been.current = shop ? "shop" : "about"; return; }
    if (been.current === "home") return;
    const from = been.current === "shop" ? ".shop-now" : ".to-more"; been.current = "home"; let tries = 0, timer = 0, held = false;
    const focus = () => {
      const button = document.querySelector<HTMLElement>(from);
      if (at.current !== "home" || (document.activeElement !== button && document.activeElement?.matches(".home :is(a, button, input)"))) return;
      if (held && document.activeElement === button) return;
      button?.focus({ preventScroll: true }); held = document.activeElement === button;
      if (tries++ < 60) timer = window.setTimeout(focus, held ? 90 : 50); // the page may still be arriving, and a step back in the browser takes the focus away once more
    };
    focus();
    return () => clearTimeout(timer);
  }, [shop, about]);

  return (
    <>
      {home && <Suspense><Home away={page !== "home"} within={still.matches ? "" : direct.current} portal={portal} enterShop={enterShop} enterAbout={enterAbout} /></Suspense>}
      {shop && <ShopPage inside={inside} leaving={page === "home"} back={back} covered={covered} left={left} />}
      {about && <AboutPage shown={about === "shown"} waiting={waiting} back={back} covered={covered} rising={rising} gone={gone} />}
    </>
  );
}
