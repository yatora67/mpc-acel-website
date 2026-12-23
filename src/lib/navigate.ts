import gsap from "gsap";
import { binary } from "./binary";

type Range = [from: number, to: number];
/** Where the camera may rest inside a section (0 to 1). One scroll step goes to the next one, and each shows something new. */
const RESTS: Record<string, number[]> = { top: [0, 0.64], inside: [1], work: [0, 0.5, 1], join: [0, 1] };
/** Officers sets its own rests, and a list longer than its panel may stop anywhere. */
const restsOf = (el: HTMLElement): Range[] => {
  const reel = el.querySelector<HTMLElement>(".reel");
  if (reel && reel.scrollHeight > reel.clientHeight + 24) return [[0, 1]];
  const own = el.dataset.rests?.split(" ").map(Number);
  return (own ?? RESTS[el.dataset.part!] ?? [0]).map((f) => [f, f]);
};
/** Where a section's content shows. Everywhere else it is the whole section. */
const SHOWS: Record<string, Range> = { top: [0, 0.16], inside: [2, 2] };

/**
 * Turns page scrolling into travel between computer parts. The sections are only
 * distance: their content stays fixed on screen and appears when the camera arrives.
 */
export function navigate(onMove: (part: string, step: number) => void) {
  const root = document.documentElement;
  let sections = Array.from(document.querySelectorAll<HTMLElement>("[data-part]"));
  root.classList.add("travel");
  let trip: gsap.core.Tween | undefined, heading: HTMLElement | undefined, idle = 0, landing = 0, target = 0, touching = false, before = scrollY, way = 1, set = scrollY;
  // Opened with an address such as /#files: start at that part, also when late fonts or lists change the distances.
  let start = sections.find((s) => s.id && `#${s.id}` === location.hash), startAt = 0;
  // After a reload or the back button: the same part again, at the same point.
  if (!start && (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type !== "navigate") {
    const [part, f] = (sessionStorage.getItem("part") ?? "").split(" "); start = sections.find((s) => s.dataset.part === part); startAt = +f || 0;
  }

  // Turning the phone or resizing the window changes every distance, so the visitor is put back at the same part.
  let wide = innerWidth, high = innerHeight, spot: { el: HTMLElement; f: number } | undefined, holding = 0;
  const hold = () => { if (holding && spot) { const r = place(spot.el); scrollTo(0, spot.el.dataset.part === "inside" ? r[1] : at(r, spot.f)); } };
  function resized() {
    if (innerWidth === wide && Math.abs(innerHeight - high) < 120) return; // a phone's address bar is not a resize
    wide = innerWidth; high = innerHeight; trip?.kill(); trip = undefined; heading = undefined; clearTimeout(holding);
    holding = window.setTimeout(() => { hold(); holding = 0; update(); later(); }, 700); // the officers measure themselves a little later
  }

  const place = (el: HTMLElement): Range => { const a = el.getBoundingClientRect().top + scrollY; return [a, Math.max(a + 1, a + el.offsetHeight - innerHeight)]; };
  const at = ([a, b]: Range, f: number) => a + (b - a) * f;

  /** Lists longer than their panel move inside it, so the section needs that much more distance. */
  function measure() {
    if (sections.some((s) => !s.isConnected)) { // the officers' section is built again when their list changes
      const old = sections; sections = Array.from(document.querySelectorAll<HTMLElement>("[data-part]"));
      const same = (el?: HTMLElement) => el && sections[old.indexOf(el)];
      start = same(start); heading = same(heading); if (spot) spot.el = same(spot.el) ?? spot.el;
    }
    for (const el of sections) {
      const reel = el.querySelector<HTMLElement>(".reel");
      if (reel) el.style.setProperty("--reel", `${Math.max(0, reel.scrollHeight - reel.clientHeight)}px`);
    }
    resized();
    if (start) scrollTo(0, at(place(start), startAt)); else hold();
    update();
  }

  function update() {
    resized();
    if (scrollY !== before) { way = Math.sign(scrollY - before); before = scrollY; }
    let here = sections[0];
    for (const el of sections) {
      const r = place(el), part = el.dataset.part!, [f, t] = SHOWS[part] ?? [0, 1], slack = part === "top" ? 0 : innerHeight * 0.14;
      if (scrollY >= r[0] - innerHeight * 0.5) here = el;
      el.classList.toggle("live", scrollY >= at(r, f) - slack && scrollY <= at(r, t) + slack && (!heading || heading === el));
      const reel = el.querySelector<HTMLElement>(".reel");
      if (reel) reel.scrollTop = (reel.scrollHeight - reel.clientHeight) * gsap.utils.clamp(0, 1, (scrollY - r[0]) / (r[1] - r[0]) * 1.2 - 0.1);
    }
    if (!holding) {
      const r = place(here); spot = { el: here, f: gsap.utils.clamp(0, 1, (scrollY - r[0]) / (r[1] - r[0])) };
      if (!start && location.hash && location.hash !== `#${here.id}`) history.replaceState(null, "", location.pathname + location.search); // the address no longer fits
    }
    const w = place(sections.find((s) => s.dataset.part === "work")!);
    onMove(here.dataset.part!, gsap.utils.clamp(0, 2, Math.floor(((scrollY - w[0]) / (w[1] - w[0])) * 3)));
  }

  function stop() { start = undefined; clearTimeout(holding); holding = 0; trip?.kill(); trip = undefined; heading = undefined; }
  function go(y: number, seconds: number, to?: HTMLElement) {
    stop(); heading = to; target = y;
    const s = { y: scrollY };
    trip = gsap.to(s, { y, duration: seconds, ease: "power2.inOut", onUpdate: () => { set = Math.round(s.y); scrollTo(0, s.y); }, onComplete: () => { trip = undefined; heading = undefined; update(); } });
  }

  const allRests = () => sections.filter((s) => s.offsetHeight).flatMap((s) => restsOf(s).map(([f, t]) => { const r = place(s); return [at(r, f), at(r, t)] as Range; }));

  /** Never leave the camera halfway between two parts. */
  function settle() {
    if (trip || touching || holding) return;
    const rests = allRests();
    if (rests.some(([a, b]) => scrollY >= a - 2 && scrollY <= b + 2)) return;
    const next = rests.find(([a]) => a > scrollY), last = rests.filter(([, b]) => b < scrollY).at(-1);
    if (!next || !last) return;
    // One notch of the wheel or one press of an arrow key is enough to travel on.
    travelTo((way > 0 ? scrollY - last[1] > 24 : next[0] - scrollY <= 24) ? next[0] : last[1], last, next);
  }
  function travelTo(y: number, last: Range, next: Range) {
    // Quick from one officer or memory stick to the next; plugging in the USB stick takes its time.
    const now = sections.find((s) => { const [a, b] = place(s); return last[1] >= a - 2 && next[0] <= b + 2; })?.dataset.part, [low, high] = now === "join" ? [2.6, 2.6] : now ? [0.55, 1] : [0.6, 2.2];
    go(y, gsap.utils.clamp(low, high, Math.abs(y - scrollY) / innerHeight * 2.1));
  }
  /** Where to continue after a reload. Kept when leaving, not on every step. */
  const keep = () => { if (spot && !start) sessionStorage.setItem("part", `${spot.el.dataset.part} ${spot.f.toFixed(3)}`); };
  const later = () => { clearTimeout(idle); idle = window.setTimeout(settle, 170); };

  const scroll = () => { if (trip && Math.abs(scrollY - set) > 3) stop(); update(); later(); };
  const wheel = () => { stop(); };
  // One swipe goes one stop further, however long or hard it is, so nobody is flung past an officer or the news.
  let grab: { x: number; y: number; top: number; rests: Range[]; from: number; pace: number; way: "" | "up" | "side" } | undefined;
  const down = (e: TouchEvent) => {
    const goal = trip ? target : scrollY;
    touching = true; stop(); grab = undefined;
    const on = e.target as HTMLElement;
    if (e.touches.length > 1 || on.closest("dialog, .details, .window > header, .shop-page")) return;
    const rests = allRests(), from = rests.findIndex(([a, b]) => goal >= a - 3 && goal <= b + 3);
    if (from < 0 || rests[from][1] - rests[from][0] > 2) return; // a long list scrolls freely
    grab = { x: e.touches[0].clientX, y: e.touches[0].clientY, top: scrollY, rests, from, pace: Number(spot?.el.dataset.pace ?? 0), way: "" };
  };
  const drag = (e: TouchEvent) => {
    if (!grab || e.touches.length > 1) return;
    const dx = grab.x - e.touches[0].clientX, dy = grab.y - e.touches[0].clientY;
    if (!grab.way) { if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return; grab.way = grab.pace && Math.abs(dx) > Math.abs(dy) ? "side" : "up"; } // the officers' row can also be pushed sideways
    if (e.cancelable) e.preventDefault();
    const { rests, from } = grab, low = rests[Math.max(0, from - 1)][1], high = rests[Math.min(rests.length - 1, from + 1)][0];
    scrollTo(0, gsap.utils.clamp(low, high, grab.top + (grab.way === "side" ? dx * grab.pace : dy)));
  };
  const up = () => {
    touching = false; const g = grab; grab = undefined;
    if (!g?.way) return later();
    const moved = scrollY - g.rests[g.from][0], to = g.rests[g.from + (Math.abs(moved) > 24 ? Math.sign(moved) : 0)] ?? g.rests[g.from];
    const y = moved < 0 ? to[1] : to[0], a = Math.min(g.from, g.rests.indexOf(to));
    travelTo(y, g.rests[a], g.rests[Math.min(a + 1, g.rests.length - 1)]);
  };
  // Keyboard and screen reader users continue from the part they chose, not from the link.
  const arrive = (el: HTMLElement) => window.setTimeout(() => { el.tabIndex = -1; el.focus({ preventScroll: true }); }, 80);
  const click = (e: MouseEvent) => {
    const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
    const to = link && document.getElementById(link.hash.slice(1));
    if (!to || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    if (history.state?.menu) history.replaceState(null, "", link.hash); // chosen in the menu: Back returns to before it
    else if (link.hash !== location.hash) history.pushState(null, "", link.hash);
    const y = place(to)[0];
    if (!link.dataset.slow) { // the camera flies straight there; the text waits until it lands
      stop(); clearTimeout(landing);
      if (Math.abs(y - scrollY) > innerHeight) { root.classList.add("flying"); binary(); landing = window.setTimeout(() => root.classList.remove("flying"), 950); }
      scrollTo(0, y); arrive(to); return;
    }
    go(y, 4, to); arrive(to);
  };
  // Back and forward: the browser returns to the old place on the page. An address with a part goes to that part.
  const back = () => {
    if (location.pathname !== "/") return; // into the showroom: the tour waits where it is
    stop(); clearTimeout(idle);
    setTimeout(() => {
      const to = sections.find((s) => s.id && `#${s.id}` === location.hash), now = sections.find((s) => { const [a, b] = place(s); return scrollY >= a - 2 && scrollY <= b + 2; });
      if (to && now !== to) scrollTo(0, place(to)[0]);
      update(); later();
    }, 60);
  };
  // Tabbing into a part that is not on screen brings the camera there.
  const focus = (e: FocusEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-part]");
    if (!el || el === e.target || trip || !(e.target as HTMLElement).matches(":focus-visible")) return;
    const r = place(el), reel = (e.target as HTMLElement).closest<HTMLElement>(".reel");
    if (reel) {
      const over = reel.scrollHeight - reel.clientHeight, top = (e.target as HTMLElement).getBoundingClientRect().top - reel.getBoundingClientRect().top + reel.scrollTop - 60;
      scrollTo(0, at(r, (gsap.utils.clamp(0, 1, over ? top / over : 0) + 0.1) / 1.2));
    } else if (el.dataset.part !== "officers" && !el.classList.contains("live")) scrollTo(0, r[0]);
  };

  addEventListener("scroll", scroll, { passive: true }); addEventListener("wheel", wheel, { passive: true });
  addEventListener("touchstart", down, { passive: true }); addEventListener("touchmove", drag, { passive: false }); addEventListener("touchend", up, { passive: true }); addEventListener("touchcancel", up, { passive: true });
  addEventListener("pagehide", keep); addEventListener("popstate", back); addEventListener("keydown", wheel); document.addEventListener("click", click); document.addEventListener("focusin", focus);
  const ro = new ResizeObserver(measure); ro.observe(document.body); document.querySelectorAll(".reel, .reel > *").forEach((el) => ro.observe(el));
  addEventListener("resize", measure); measure();
  return {
    measure,
    end() {
      stop(); clearTimeout(idle); ro.disconnect(); removeEventListener("resize", measure); root.classList.remove("travel", "flying"); clearTimeout(landing);
      removeEventListener("scroll", scroll); removeEventListener("wheel", wheel); removeEventListener("keydown", wheel); removeEventListener("popstate", back); removeEventListener("pagehide", keep); removeEventListener("touchstart", down); removeEventListener("touchmove", drag); removeEventListener("touchend", up); removeEventListener("touchcancel", up);
      document.removeEventListener("click", click); document.removeEventListener("focusin", focus);
      sections.forEach((el) => { el.classList.remove("live"); el.style.removeProperty("--reel"); });
    },
  };
}
