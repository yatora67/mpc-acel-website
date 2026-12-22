import gsap from "gsap";

type Range = [from: number, to: number];
/** Where the camera may rest inside a section (0 to 1), and where its content shows. Everything else is one full rest. */
const RESTS: Record<string, Range[]> = { top: [[0, 0], [0.55, 0.72]], inside: [[1, 1]], join: [[0, 0.5], [1, 1]] };
const SHOWS: Record<string, Range> = { top: [0, 0.16], inside: [2, 2] };

/**
 * Turns page scrolling into travel between computer parts. The sections are only
 * distance: their content stays fixed on screen and appears when the camera arrives.
 */
export function navigate(onMove: (part: string, step: number) => void) {
  const root = document.documentElement;
  const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-part]"));
  root.classList.add("travel");
  let trip: gsap.core.Tween | undefined, heading: HTMLElement | undefined, idle = 0, landing = 0, touching = false, before = scrollY, way = 1, set = scrollY;
  // Opened with an address such as /#files: start at that part, also when late fonts or lists change the distances.
  let start = sections.find((s) => s.id && `#${s.id}` === location.hash);

  const place = (el: HTMLElement): Range => { const a = el.getBoundingClientRect().top + scrollY; return [a, Math.max(a + 1, a + el.offsetHeight - innerHeight)]; };
  const at = ([a, b]: Range, f: number) => a + (b - a) * f;

  /** Lists longer than their panel move inside it, so the section needs that much more distance. */
  function measure() {
    for (const el of sections) {
      const reel = el.querySelector<HTMLElement>(".reel");
      if (reel) el.style.setProperty("--reel", `${Math.max(0, reel.scrollHeight - reel.clientHeight)}px`);
    }
    if (start) scrollTo(0, place(start)[0]);
    update();
  }

  function update() {
    if (scrollY !== before) { way = Math.sign(scrollY - before); before = scrollY; }
    let here = sections[0];
    for (const el of sections) {
      const r = place(el), part = el.dataset.part!, [f, t] = SHOWS[part] ?? [0, 1], slack = part === "top" ? 0 : innerHeight * 0.14;
      if (scrollY >= r[0] - innerHeight * 0.5) here = el;
      el.classList.toggle("live", scrollY >= at(r, f) - slack && scrollY <= at(r, t) + slack && (!heading || heading === el));
      const reel = el.querySelector<HTMLElement>(".reel");
      if (reel) reel.scrollTop = (reel.scrollHeight - reel.clientHeight) * gsap.utils.clamp(0, 1, (scrollY - r[0]) / (r[1] - r[0]) * 1.2 - 0.1);
    }
    const w = place(sections.find((s) => s.dataset.part === "work")!);
    onMove(here.dataset.part!, gsap.utils.clamp(0, 2, Math.floor(((scrollY - w[0]) / (w[1] - w[0])) * 3)));
  }

  function stop() { start = undefined; trip?.kill(); trip = undefined; heading = undefined; }
  function go(y: number, seconds: number, to?: HTMLElement) {
    stop(); heading = to;
    const s = { y: scrollY };
    trip = gsap.to(s, { y, duration: seconds, ease: "power2.inOut", onUpdate: () => { set = Math.round(s.y); scrollTo(0, s.y); }, onComplete: () => { trip = undefined; heading = undefined; update(); } });
  }

  /** Never leave the camera halfway between two parts. */
  function settle() {
    if (trip || touching) return;
    const rests = sections.filter((s) => s.offsetHeight).flatMap((s) => (RESTS[s.dataset.part!] ?? [[0, 1]]).map(([f, t]) => { const r = place(s); return [at(r, f), at(r, t)] as Range; }));
    if (rests.some(([a, b]) => scrollY >= a - 2 && scrollY <= b + 2)) return;
    const next = rests.find(([a]) => a > scrollY), last = rests.filter(([, b]) => b < scrollY).at(-1);
    if (!next || !last) return;
    // One notch of the wheel or one press of an arrow key is enough to travel on.
    const y = (way > 0 ? scrollY - last[1] > 24 : next[0] - scrollY <= 24) ? next[0] : last[1];
    go(y, gsap.utils.clamp(0.6, 2.2, Math.abs(y - scrollY) / innerHeight * 2.1));
  }
  const later = () => { clearTimeout(idle); idle = window.setTimeout(settle, 170); };

  const scroll = () => { if (trip && Math.abs(scrollY - set) > 3) stop(); update(); later(); };
  const wheel = () => { stop(); };
  const down = () => { touching = true; stop(); }, up = () => { touching = false; later(); };
  const click = (e: MouseEvent) => {
    const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
    const to = link && document.getElementById(link.hash.slice(1));
    if (!to || e.metaKey || e.ctrlKey) return;
    e.preventDefault(); history.replaceState(null, "", link.hash);
    const y = place(to)[0];
    if (!link.dataset.slow) { // the camera flies straight there; the text waits until it lands
      stop(); clearTimeout(landing);
      if (Math.abs(y - scrollY) > innerHeight) { root.classList.add("flying"); landing = window.setTimeout(() => root.classList.remove("flying"), 950); }
      scrollTo(0, y); return;
    }
    go(y, 4, to);
  };
  // Tabbing into a part that is not on screen brings the camera there.
  const focus = (e: FocusEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-part]");
    if (!el || trip || !(e.target as HTMLElement).matches(":focus-visible")) return;
    const r = place(el), reel = (e.target as HTMLElement).closest<HTMLElement>(".reel");
    if (reel) {
      const over = reel.scrollHeight - reel.clientHeight, top = (e.target as HTMLElement).getBoundingClientRect().top - reel.getBoundingClientRect().top + reel.scrollTop - 60;
      scrollTo(0, at(r, (gsap.utils.clamp(0, 1, over ? top / over : 0) + 0.1) / 1.2));
    } else if (el.dataset.part !== "officers" && !el.classList.contains("live")) scrollTo(0, r[0]);
  };

  addEventListener("scroll", scroll, { passive: true }); addEventListener("wheel", wheel, { passive: true });
  addEventListener("touchstart", down, { passive: true }); addEventListener("touchend", up, { passive: true }); addEventListener("touchcancel", up, { passive: true });
  addEventListener("keydown", wheel); document.addEventListener("click", click); document.addEventListener("focusin", focus);
  const ro = new ResizeObserver(measure); ro.observe(document.body); document.querySelectorAll(".reel, .reel > *").forEach((el) => ro.observe(el));
  measure();
  return {
    measure,
    end() {
      stop(); clearTimeout(idle); ro.disconnect(); root.classList.remove("travel", "flying"); clearTimeout(landing);
      removeEventListener("scroll", scroll); removeEventListener("wheel", wheel); removeEventListener("keydown", wheel); removeEventListener("touchstart", down); removeEventListener("touchend", up); removeEventListener("touchcancel", up);
      document.removeEventListener("click", click); document.removeEventListener("focusin", focus);
      sections.forEach((el) => { el.classList.remove("live"); el.style.removeProperty("--reel"); });
    },
  };
}
