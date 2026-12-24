import gsap from "gsap";
import type { From } from "./menu";
import { unit } from "./opening";
import { onTurned, turned } from "./upright";
import { pushes } from "./push";

type Range = [from: number, to: number];
/** Where the camera may rest inside a section (0 to 1). One scroll step goes to the next one, and each shows something new. */
const RESTS: Record<string, number[]> = { top: [0, 0.64], inside: [1], work: [0, 0.5, 1], join: [0, 1] };
/** Officers sets its own rests, and a list longer than its panel may stop anywhere. */
const restsOf = (el: HTMLElement): Range[] => {
  const reel = el.querySelector<HTMLElement>(".reel");
  if (reel && reel.scrollHeight > reel.clientHeight + 24) return [[0, 1]];
  const own = el.dataset.rests?.split(" ").map(Number);
  // Once the computer is on there is nothing to do at its power button, so the camera goes straight on (src/lib/machine.ts).
  if (el.dataset.part === "top" && document.documentElement.classList.contains("direct")) return [[0, 0]];
  return (own ?? RESTS[el.dataset.part!] ?? [0]).map((f) => [f, f]);
};
/** Where a section's content shows. Everywhere else it is the whole section. */
const SHOWS: Record<string, Range> = { top: [0, 0.16], inside: [2, 2] };

/** From this part of a flight on, the next stop may be chosen. */
const NEAR = 0.6;

/**
 * Turns page scrolling into travel between computer parts. The sections are only
 * distance: their content stays fixed on screen and appears when the camera arrives.
 */
export function navigate(onMove: (part: string, step: number) => void) {
  const root = document.documentElement;
  let sections = Array.from(document.querySelectorAll<HTMLElement>("[data-part]"));
  root.classList.add("travel");
  let trip: gsap.core.Tween | undefined, heading: HTMLElement | undefined, idle = 0, landing = 0, target = 0, touching = false, before = scrollY, way = 1, set = scrollY;
  let pace = 0, waiting = 0, moved = 0, aim: { el: HTMLElement; off: number } | undefined; // how fast a flight is, what comes after it, and where it goes
  let sliding = false, list: Range | undefined, bound: Range | undefined; // inside a list longer than its panel: by wheel or key, and by finger
  // Opened with an address such as /#files: start at that part, also when late fonts or lists change the distances.
  let start = sections.find((s) => s.id && `#${s.id}` === location.hash), startAt = 0;
  // After a reload or the back button: the same part again, at the same point.
  if (!start && (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type !== "navigate") {
    const [part, f] = (sessionStorage.getItem("part") ?? "").split(" "); start = sections.find((s) => s.dataset.part === part); startAt = +f || 0;
  }

  // Turning the phone or resizing the window changes every distance, so the visitor is put back at the same part.
  let wide = innerWidth, high = innerHeight, spot: { el: HTMLElement; f: number; top: number } | undefined, holding = 0;
  const kept = () => { const r = place(spot!.el); return spot!.el.dataset.part === "inside" ? r[1] : at(r, spot!.f); };
  const hold = () => { if (holding && spot && !turned()) scrollTo(0, kept()); };
  function resized() {
    if (turned()) return;
    if (innerWidth === wide && Math.abs(innerHeight - high) < 120) return; // a phone's address bar is not a resize
    wide = innerWidth; high = innerHeight; halt(); clearTimeout(holding);
    holding = window.setTimeout(() => { hold(); holding = 0; update(); later(); }, 700); // the officers measure themselves a little later
  }

  const place = (el: HTMLElement): Range => { const a = el.getBoundingClientRect().top + scrollY; return [a, Math.max(a + 1, a + el.offsetHeight - innerHeight)]; };
  const at = ([a, b]: Range, f: number) => a + (b - a) * f;

  /** Lists longer than their panel move inside it, so the section needs that much more distance. */
  function measure() {
    if (turned()) return;
    if (sections.some((s) => !s.isConnected)) { // the officers' section is built again when their list changes
      const old = sections; sections = Array.from(document.querySelectorAll<HTMLElement>("[data-part]"));
      const same = (el?: HTMLElement) => el && sections[old.indexOf(el)];
      start = same(start); heading = same(heading); if (spot) spot.el = same(spot.el) ?? spot.el; if (aim) aim.el = same(aim.el) ?? aim.el;
    }
    for (const el of sections) {
      const reel = el.querySelector<HTMLElement>(".reel");
      if (reel) el.style.setProperty("--reel", `${Math.max(0, reel.scrollHeight - reel.clientHeight)}px`);
    }
    resized();
    if (start) scrollTo(0, at(place(start), startAt)); else if (holding) hold(); else stay();
    update();
  }

  /** The news, files or officers arrived and made a section above longer: the same place is now further down. */
  function stay() {
    if (!spot) return;
    const top = place(spot.el)[0], y = before + top - spot.top, to = trip && aim ? place(aim.el)[0] + aim.off : 0;
    if (Math.abs(top - spot.top) > 2 && Math.abs(y - scrollY) > 2) { set = Math.round(y); bound = undefined; scrollTo(0, y); } // some browsers do this themselves
    if (!trip) later();
    else if (Math.abs(to - target) > 2) go(to, Math.max(0.3, trip.duration() * (1 - trip.progress())), heading);
  }

  function update() {
    if (turned()) return;
    resized();
    if (scrollY !== before) { way = Math.sign(scrollY - before); before = scrollY; }
    const y = holding && spot ? kept() : scrollY; // until it is put back, the page counts as being where it was
    let here = sections[0];
    for (const el of sections) {
      const r = place(el), part = el.dataset.part!, [f, t] = SHOWS[part] ?? [0, 1], slack = part === "top" ? 0 : innerHeight * 0.14;
      if (y >= r[0] - innerHeight * 0.5) here = el;
      el.classList.toggle("live", y >= at(r, f) - slack && y <= at(r, t) + slack && (!heading || heading === el));
      const reel = el.querySelector<HTMLElement>(".reel");
      if (reel) reel.scrollTop = (reel.scrollHeight - reel.clientHeight) * gsap.utils.clamp(0, 1, (y - r[0]) / (r[1] - r[0]));
    }
    if (!holding) {
      const r = place(here); spot = { el: here, f: gsap.utils.clamp(0, 1, (scrollY - r[0]) / (r[1] - r[0])), top: r[0] };
      if (!start && location.hash && location.hash !== `#${here.id}`) history.replaceState(null, "", location.pathname + location.search); // the address no longer fits
    }
    const w = place(sections.find((s) => s.dataset.part === "work")!);
    onMove(here.dataset.part!, gsap.utils.clamp(0, 2, Math.floor(((y - w[0]) / (w[1] - w[0])) * 3)));
  }

  function stop() { start = undefined; clearTimeout(holding); holding = 0; halt(); }
  function halt() { trip?.kill(); trip = undefined; heading = undefined; waiting = 0; sliding = false; list = bound = undefined; }
  function go(y: number, seconds: number, to?: HTMLElement) {
    const from = scrollY, far = y - from, now = trip && far ? gsap.utils.clamp(-0.5, 3, (pace * seconds) / far) : 0;
    stop(); heading = to; target = y;
    const el = sections.filter((s) => s.offsetHeight && place(s)[0] <= y + 3).at(-1) ?? sections[0]; aim = { el, off: y - place(el)[0] };
    const s = { y: from }; let last = gsap.ticker.time;
    // Already moving: carry on from that speed, without a jolt.
    const ease = now ? (t: number) => now * t * (1 - t) ** 2 + t * t * (3 - 2 * t) : "power2.inOut";
    const flight = trip = gsap.to(s, { y, duration: seconds, ease, onUpdate: () => {
      const time = gsap.ticker.time; if (time > last) pace = (s.y - scrollY) / (time - last); last = time;
      set = Math.round(s.y); scrollTo(0, s.y);
      if (waiting && flight.progress() >= NEAR) step(waiting);
    }, onComplete: () => { if (trip !== flight) return; trip = undefined; heading = undefined; sliding = false; update(); } });
  }

  const allRests = () => sections.filter((s) => s.offsetHeight).flatMap((s) => restsOf(s).map(([f, t]) => { const r = place(s); return [at(r, f), at(r, t)] as Range; }));

  /** Never leave the camera halfway between two parts. */
  function settle() {
    if (trip || touching || holding || turned()) return;
    bound = undefined;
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
  /** One stop on or back from where the camera is heading. A list longer than its panel moves inside it first, `by` pixels, and is only left from its end. */
  function step(w: number, by = 120) {
    const ahead = trip && Math.sign(target - scrollY) === w, goal = ahead ? target : scrollY, slack = trip && !ahead ? 0.5 : 3; // turning back: from what is on screen
    const rests = allRests(), i = rests.findIndex(([a, b]) => goal >= a - slack && goal <= b + slack), on = rests[i];
    moved = performance.now();
    if (on && on[1] - on[0] > 2 && (w > 0 ? goal < on[1] - 2 : goal > on[0] + 2)) return slide(on, w * by);
    const next = i < 0 ? (w > 0 ? rests.find(([a]) => a > goal) : rests.filter(([, b]) => b < goal).at(-1)) : rests[i + w];
    if (!next) return;
    const k = rests.indexOf(next);
    if (w > 0) travelTo(next[0], rests[Math.max(0, k - 1)], next); else travelTo(next[1], next, rests[Math.min(rests.length - 1, k + 1)]);
  }
  function slide(range: Range, by: number) {
    const [a, b] = range, y = gsap.utils.clamp(a, b, (trip && Math.sign(target - scrollY) === Math.sign(by) ? target : scrollY) + by), left = trip ? trip.duration() * (1 - trip.progress()) : 0;
    go(y, sliding ? 0.25 : Math.max(0.25, left)); sliding = true; moved = performance.now();
    list = y > a && y < b ? range : undefined; // the rest of a push that reaches the end stays there
  }
  /** A push or a key press. During a flight it waits until the stop ahead is near, so every stop is seen and no push is lost. */
  function ask(w: number, by?: number) {
    if (trip && !sliding && Math.sign(target - scrollY) === w) {
      list = undefined;
      if (heading) { if (trip.duration() * (1 - trip.progress()) > 1.2) go(target, 1.2, heading); return; } // a slow link such as Power on: hurry there, but not past it
      if (trip.progress() < NEAR) { waiting = w; return; }
    }
    step(w, by);
  }
  /** Held or turned on and on: the next stop follows as soon as this one is near. */
  const again = (w: number, by?: number) => { if (performance.now() - moved > 500 && (!trip || (!heading && trip.progress() >= NEAR))) step(w, by); };

  /** Where to continue after a reload. Kept when leaving, not on every step. */
  const keep = () => { if (spot && !start) sessionStorage.setItem("part", `${spot.el.dataset.part} ${spot.f.toFixed(3)}`); };
  const later = () => { clearTimeout(idle); idle = window.setTimeout(settle, 170); };

  const scroll = () => { if (trip && Math.abs(scrollY - set) > 3) stop(); if (bound && !trip && (scrollY < bound[0] - 1 || scrollY > bound[1] + 1)) scrollTo(0, gsap.utils.clamp(bound[0], bound[1], scrollY)); update(); later(); };
  /** The menu is open or closing, or another page is: the tour behind it holds still. */
  const held = () => (!!root.dataset.menu && root.dataset.menu !== "leaving") || away();
  const away = () => !!root.dataset.page && root.dataset.page !== "home";
  const push = pushes();
  // One push of the wheel or touchpad goes one stop, like a swipe.
  const wheel = (e: WheelEvent) => {
    const on = e.target as HTMLElement;
    if (e.defaultPrevented || e.ctrlKey || away() || on.closest?.("dialog")) return; // ctrl: the browser's zoom
    if (held()) { if (e.cancelable) e.preventDefault(); return; }
    const { kind, side, way: w, by } = push(e), text = on.closest?.<HTMLElement>(".picked .details, .desktop .scroll");
    if (text && text.scrollHeight > text.clientHeight + 1) { // an officer's details longer than the card
      list = undefined;
      if (e.deltaY > 0 ? text.scrollTop + text.clientHeight >= text.scrollHeight - 1 : text.scrollTop <= 0) e.preventDefault();
      return;
    }
    if (e.cancelable) e.preventDefault();
    if (side && !spot?.el.dataset.pace) return; // only the officers' row lies sideways
    if (kind === "new") ask(w, by);
    else if (list) slide(list, w * by);
    else if (kind) again(w, by);
    else e.stopImmediatePropagation(); // the end of a flick must not put back an officer's card that was just pressed
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === "Tab") { stop(); later(); return; } // `focus` brings the camera
    const on = e.target as HTMLElement, w = { ArrowDown: 1, ArrowUp: -1, PageDown: 1, PageUp: -1, " ": e.shiftKey ? -1 : 1 }[e.key], end = e.key === "End";
    if ((!w && !end && e.key !== "Home") || held()) return;
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || away() || on.closest?.("dialog, input, textarea, select, [contenteditable]") || (e.key === " " && on.closest?.("button, summary"))) return;
    e.preventDefault();
    if (w) (e.repeat ? again : ask)(w, e.key.startsWith("Arrow") ? 120 * unit() : innerHeight * 0.4);
    else if (!e.repeat) { const rests = allRests(); fly(end ? rests.at(-1)![1] : 0); }
  };
  // One swipe goes one stop further, however long or hard it is, so nobody is flung past an officer or the news.
  let grab: { x: number; y: number; top: number; rests: Range[]; from: number; base: number; edge: number; pace: number; way: "" | "up" | "side" } | undefined;
  const down = (e: TouchEvent) => {
    const goal = trip ? target : scrollY;
    touching = true; stop(); grab = undefined;
    const on = e.target as HTMLElement;
    if (e.touches.length > 1 || held() || on.closest("dialog, .details, .desktop .scroll")) return;
    const rests = allRests(), from = rests.findIndex(([a, b]) => goal >= a - 3 && goal <= b + 3);
    if (from < 0) return;
    const [a, b] = rests[from], long = b - a > 2, edge = long ? (goal >= b - 3 ? 1 : goal <= a + 3 ? -1 : 0) : 0;
    if (long) bound = rests[from];
    if (long && !edge) return; // a long list scrolls freely, but a fling stops at its ends
    grab = { x: e.touches[0].clientX, y: e.touches[0].clientY, top: scrollY, rests, from, base: edge > 0 ? b : a, edge, pace: Number(spot?.el.dataset.pace ?? 0), way: "" };
  };
  const drag = (e: TouchEvent) => {
    if (!grab || e.touches.length > 1) return;
    const dx = grab.x - e.touches[0].clientX, dy = grab.y - e.touches[0].clientY;
    if (!grab.way) { if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return; grab.way = grab.pace && Math.abs(dx) > Math.abs(dy) ? "side" : "up"; // the officers' row can also be pushed sideways
      if (grab.edge) { if (Math.sign(dy) !== grab.edge || grab.way === "side") { grab = undefined; return; } bound = undefined; } // back into the list, or on from its end
    }
    if (e.cancelable) e.preventDefault();
    const { rests, from, edge, base } = grab, low = edge > 0 ? base : rests[Math.max(0, from - 1)][1], high = edge < 0 ? base : rests[Math.min(rests.length - 1, from + 1)][0];
    scrollTo(0, gsap.utils.clamp(low, high, grab.top + (grab.way === "side" ? dx * grab.pace : dy)));
  };
  const up = () => {
    touching = false; const g = grab; grab = undefined;
    if (!g?.way) return later();
    const by = scrollY - g.base, to = (Math.abs(by) > 24 && g.rests[g.from + Math.sign(by)]) || g.rests[g.from];
    const y = to === g.rests[g.from] ? g.base : by < 0 ? to[1] : to[0], a = Math.min(g.from, g.rests.indexOf(to));
    travelTo(y, g.rests[a], g.rests[Math.min(a + 1, g.rests.length - 1)]);
  };
  // Keyboard and screen reader users continue from the part they chose, not from the link.
  const arrive = (el: HTMLElement) => window.setTimeout(() => { el.tabIndex = -1; el.focus({ preventScroll: true }); }, 80);
  /** The camera flies straight there; the text waits until it lands. */
  const fly = (y: number) => {
    stop(); clearTimeout(landing);
    if (Math.abs(y - scrollY) > innerHeight) { root.classList.add("flying"); landing = window.setTimeout(() => root.classList.remove("flying"), 950); }
    scrollTo(0, y);
  };
  const click = (e: MouseEvent) => {
    const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
    const to = link && document.getElementById(link.hash.slice(1));
    if (!to || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    if (history.state?.menu) history.replaceState(null, "", link.hash); // chosen in the menu: Back returns to before it
    else if (link.hash !== location.hash) history.pushState(null, "", link.hash);
    const y = place(to)[0];
    fly(y); arrive(to);
  };
  // Back and forward: the browser returns to the old place on the page. An address with a part goes to that part.
  const back = () => {
    if (location.pathname !== "/") return; // into the showroom: the tour waits where it is
    stop(); clearTimeout(idle);
    setTimeout(() => {
      const to = sections.find((s) => s.id && `#${s.id}` === location.hash), now = sections.find((s) => { const [a, b] = place(s); return scrollY >= a - 2 && scrollY <= b + 2; });
      const from = history.state?.from as From | undefined, was = from && sections.find((s) => s.dataset.part === from[0]); // they left from here through the menu
      if (was) scrollTo(0, at(place(was), from[1])); else if (to && now !== to) scrollTo(0, place(to)[0]);
      update(); later();
      // The keyboard comes along, or the next Tab would lead back to the part that was left.
      const left = document.activeElement?.closest("[data-part]"), here = was ?? to ?? spot?.el; if (left && here && left !== here) arrive(here);
    }, 60);
  };
  // Tabbing into a part that is not on screen brings the camera there.
  const focus = (e: FocusEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-part]");
    if (!el || el === e.target || trip || !(e.target as HTMLElement).matches(":focus-visible")) return;
    const r = place(el), reel = (e.target as HTMLElement).closest<HTMLElement>(".reel");
    if (reel) {
      const over = reel.scrollHeight - reel.clientHeight, top = (e.target as HTMLElement).getBoundingClientRect().top - reel.getBoundingClientRect().top + reel.scrollTop - 60;
      scrollTo(0, at(r, gsap.utils.clamp(0, 1, over ? top / over : 0)));
    } else if (el.dataset.part !== "officers" && !el.classList.contains("live")) scrollTo(0, r[0]);
  };

  addEventListener("scroll", scroll, { passive: true }); addEventListener("wheel", wheel, { passive: false });
  addEventListener("touchstart", down, { passive: true }); addEventListener("touchmove", drag, { passive: false }); addEventListener("touchend", up, { passive: true }); addEventListener("touchcancel", up, { passive: true });
  addEventListener("pagehide", keep); addEventListener("popstate", back); addEventListener("keydown", key); document.addEventListener("click", click); document.addEventListener("focusin", focus);
  const ro = new ResizeObserver(measure); ro.observe(document.body); document.querySelectorAll(".reel, .reel > *").forEach((el) => ro.observe(el));
  addEventListener("resize", measure); const upright = onTurned(() => { if (!turned()) { measure(); later(); } }); measure();
  return {
    measure,
    end() {
      stop(); clearTimeout(idle); ro.disconnect(); upright(); removeEventListener("resize", measure); root.classList.remove("travel", "flying"); clearTimeout(landing);
      removeEventListener("scroll", scroll); removeEventListener("wheel", wheel); removeEventListener("keydown", key); removeEventListener("popstate", back); removeEventListener("pagehide", keep); removeEventListener("touchstart", down); removeEventListener("touchmove", drag); removeEventListener("touchend", up); removeEventListener("touchcancel", up);
      document.removeEventListener("click", click); document.removeEventListener("focusin", focus);
      sections.forEach((el) => { el.classList.remove("live"); el.style.removeProperty("--reel"); });
    },
  };
}
