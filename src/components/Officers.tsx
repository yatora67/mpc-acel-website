import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Officer } from "../lib/content";
import { unit } from "../lib/opening";
import OfficerCard from "./OfficerCard";

gsap.registerPlugin(useGSAP, ScrollTrigger);
// Phone address bars resize the window while scrolling; that should not restart the section.
ScrollTrigger.config({ ignoreMobileResize: true });

/**
 * Scrolling moves the row sideways across the motherboard, and the signal
 * powers each officer as it arrives. On the plain page: a grid.
 */
export default function Officers({ officers, plain }: { officers: Officer[]; plain: boolean }) {
  const root = useRef<HTMLElement>(null);
  // One officer at a time: first selected and enlarged, then turned with the Details key.
  const [pick, setPick] = useState<{ id: number; open: boolean } | null>(null);
  const picked = pick?.id, turned = useRef(false);
  useLayoutEffect(() => {
    const card = root.current!.querySelector<HTMLElement>(`[data-id="${picked}"]`), box = card?.querySelector<HTMLElement>(".package");
    if (!card || !box) return;
    const quick = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 480, before = box.getBoundingClientRect();
    const place = () => { // in the middle of the screen, as large as fits, while its place in the row stays free
      const li = card.getBoundingClientRect(), tall = innerWidth < innerHeight, w = Math.min(innerWidth * (tall ? 0.88 : 0.6), innerHeight * (tall ? 0.7 : 0.86) * (832 / 960), Math.max(680 * unit(), li.width * 1.15)), h = w * (960 / 832);
      Object.assign(box.style, { position: "absolute", width: `${w}px`, left: `${(innerWidth - w) / 2 - li.left}px`, top: `${(innerHeight - h) / 2 + (tall ? innerHeight * 0.03 : 0) - li.top}px` });
    };
    /** Grows or shrinks from where the card just was. */
    const move = (from: DOMRect) => {
      const to = box.getBoundingClientRect();
      box.animate([{ transformOrigin: "0 0", transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})` }, { transformOrigin: "0 0", transform: "none" }], { duration: quick, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
    };
    card.style.height = `${card.offsetHeight}px`; place(); move(before);
    const drop = () => setPick(null);
    // Zoomed or resized: the row measures itself again and the page is put back at its place (src/lib/navigate.ts). The card stays on screen meanwhile.
    let wide = innerWidth, until = 0, frame = 0;
    const settle = () => { place(); if (performance.now() < until) frame = requestAnimationFrame(settle); };
    // The row may still be gliding to its place, so only the visitor's own move puts the card back.
    const scrolled = () => { if (performance.now() < until) return place(); const r = root.current!.getBoundingClientRect(); if (r.bottom < innerHeight * 0.5 || r.top > innerHeight * 0.5) drop(); else place(); };
    const travel = (e: Event) => { if (!(e as WheelEvent).ctrlKey && !(e.target as HTMLElement).closest?.(".picked .details")) drop(); };
    // A finger is never quite still, so a press that shivers a little is not a move.
    let finger = { x: 0, y: 0 };
    const touch = (e: TouchEvent) => { finger = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
    const swipe = (e: TouchEvent) => { if (Math.hypot(e.touches[0].clientX - finger.x, e.touches[0].clientY - finger.y) > 12) travel(e); };
    // The browser bar of a phone comes and goes: only the height changes, and the card stays.
    const resized = () => {
      if (innerWidth !== wide) { wide = innerWidth; until = performance.now() + 1300; card.style.height = `${card.offsetWidth * (960 / 832)}px`; cancelAnimationFrame(frame); }
      settle();
    };
    const key = (e: KeyboardEvent) => { if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End"].includes(e.key)) travel(e); };
    // A press beside the card only puts it back; it does not also press what lies behind it.
    const outside = (e: MouseEvent) => { const on = e.target as HTMLElement; if (card.contains(on)) return; if (!on.closest("a, button")) { e.stopPropagation(); e.preventDefault(); } drop(); };
    addEventListener("scroll", scrolled, { passive: true }); addEventListener("wheel", travel, { passive: true }); addEventListener("touchstart", touch, { passive: true }); addEventListener("touchmove", swipe, { passive: true }); addEventListener("keydown", key); addEventListener("resize", resized); document.addEventListener("click", outside, true);
    return () => {
      cancelAnimationFrame(frame); removeEventListener("scroll", scrolled); removeEventListener("wheel", travel); removeEventListener("touchstart", touch); removeEventListener("touchmove", swipe); removeEventListener("keydown", key); removeEventListener("resize", resized); document.removeEventListener("click", outside, true);
      const now = box.getBoundingClientRect();
      card.style.height = ""; box.removeAttribute("style"); move(now);
      if (turned.current && quick) { // put back while it showed its details: it turns over on the way
        card.dataset.turning = "";
        box.querySelector(".flip")!.animate([{ transform: "rotateY(180deg)" }, { transform: "none" }], { duration: quick, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }).finished.catch(() => {}).then(() => { delete card.dataset.turning; });
      }
      card.animate([{ zIndex: 3 }, { zIndex: 3 }], { duration: quick }); // stays on top until it is back in the row
    };
  }, [picked]);
  useLayoutEffect(() => { turned.current = !!pick?.open; }, [pick]); // after the one above, which still needs to know how the card was

  useGSAP(() => {
    const section = root.current!;
    const track = section.querySelector<HTMLElement>(".track")!;
    const svg = section.querySelector<SVGSVGElement>(".track-trace")!;
    const title = section.querySelector<HTMLElement>("h2")!;
    const [base, live] = Array.from(svg.querySelectorAll("path"));
    const cards = Array.from(section.querySelectorAll<HTMLElement>(".officer"));
    if (!cards.length) return;
    if (!plain) {
      section.classList.add("sideways");
      const HOLD = 0.95; // the last 5% lets the signal turn back down
      let group = 1, reach = 0, pace = 1, lead = 0, drop = 0, total = 0, travel = 0;
      let stops: number[] = [];

      const measure = () => {
        // As many officers as fit side by side; the first group stands in the middle on arrival.
        const wide = cards[0].offsetWidth, step = cards[1] ? cards[1].offsetLeft - cards[0].offsetLeft : wide; // there may be only one
        group = innerWidth < innerHeight ? 1 : Math.min(cards.length, Math.max(1, Math.floor((innerWidth * 0.94 - wide) / step) + 1));
        track.style.paddingInline = `${(innerWidth - wide - step * (group - 1)) / 2}px`;
        const W = track.offsetWidth, H = track.clientHeight, V = innerWidth;
        travel = Math.max(0, W - V); pace = V < innerHeight ? 0.8 : 0.6; // page distance per screen distance
        const end = W - V * 0.05, c = 28 * unit(), high = cards.find((card) => !card.matches(".picked"))!.querySelector<HTMLElement>(".package")!.offsetHeight; // the selected one lies elsewhere
        const mids = cards.map((card) => ({ left: card.offsetLeft, right: card.offsetLeft + card.offsetWidth, y: card.offsetTop + high / 2 }));
        let y = mids[0].y;
        let d = `M${-40 * unit()} ${y}H${mids[0].left + 1}`; // the signal comes in from the side and reaches the first officer on arrival
        const leadPath = d;
        mids.forEach((mid, i) => {
          d += `H${mid.right}`;
          const next = mids[i + 1];
          if (next && next.y !== y) {
            const run = Math.min(Math.abs(next.y - y), next.left - mid.right), from = (mid.right + next.left - run) / 2;
            d += `H${from}L${from + run} ${next.y}`;
            y = next.y;
          }
        });
        d += `H${end - c}L${end} ${y + c}`;
        live.setAttribute("d", leadPath);
        lead = live.getTotalLength();
        base.setAttribute("d", `${d}V${H}`);
        live.setAttribute("d", `${d}V${H}`);
        total = live.getTotalLength();
        drop = H - y - c;
        live.style.strokeDasharray = `${total}`;

        // Where scrolling rests: on a phone at every officer, on a wide screen at every group that fits.
        const rests = [0]; // the first group is in the middle from the start
        for (let i = group; i < mids.length; i += group) {
          const last = mids[Math.min(i + group, mids.length) - 1], x = (mids[i].left + last.right) / 2 - V / 2;
          rests.push(HOLD * gsap.utils.clamp(0, 1, x / Math.max(1, travel)));
        }
        section.dataset.pace = String((pace / HOLD) * 1.3); section.dataset.rests = rests.map((f) => f.toFixed(4)).join(" ");

        // How far along the trace each officer sits, found by bisection.
        stops = mids.map(({ left }) => {
          let lo = lead, hi = total - drop;
          for (let k = 0; k < 24; k++) {
            const half = (lo + hi) / 2;
            if (live.getPointAtLength(half).x < left) lo = half; else hi = half;
          }
          return lo;
        });
        reach = stops[group - 1] - stops[0] + 2; // the signal runs on through the whole group in view
      };

      const show = (length: number) => {
        live.style.strokeDashoffset = `${total - length}`;
        const now = stops.filter((s) => length >= s).length - 1; // one at a time, in order, like the queue of a processor
        cards.forEach((card, i) => { card.classList.toggle("on", i <= now); card.classList.toggle("now", i <= now && i > now - group); });
      };

      const far = () => Math.max(travel * pace, innerHeight * 0.3); // a few officers who all fit still get a part of the journey
      const size = () => { measure(); section.style.height = `${far() + innerHeight}px`; };
      size();
      ScrollTrigger.addEventListener("refreshInit", size);
      const approach = ScrollTrigger.create({
        trigger: section, start: "top 65%", end: "top top",
        onUpdate: (s) => show(s.progress * (lead + reach)),
      });
      const pin = ScrollTrigger.create({
        trigger: section, start: "top top", end: () => `+=${far()}`,
        invalidateOnRefresh: true, onRefresh: (s) => update(s),
        onUpdate: (s) => update(s),
      });
      function update(s: ScrollTrigger) {
        const run = Math.min(1, s.progress / HOLD);
        const fall = Math.max(0, (s.progress - HOLD) / (1 - HOLD));
        gsap.set(track, { x: -travel * run }); title.style.setProperty("--held", `${travel * run}px`);
        if (s.progress > 0) show(Math.min(total - drop, lead + reach + (total - drop - lead) * run) + drop * fall);
        else show(approach.progress * (lead + reach));
      }

      // Tabbing to an officer who is off screen scrolls the page until they are centered.
      const follow = (e: FocusEvent) => {
        const el = e.target as HTMLElement;
        const card = el.closest<HTMLElement>(".officer");
        if (!card || !el.matches(":focus-visible") || section.querySelector(".picked")) return;
        const x = card.offsetLeft + card.offsetWidth / 2 - innerWidth / 2;
        const run = gsap.utils.clamp(0, 1, x / Math.max(1, travel));
        scrollTo({ top: pin.start + run * HOLD * (pin.end - pin.start), behavior: "instant" });
      };
      section.addEventListener("focusin", follow);

      return () => {
        section.removeEventListener("focusin", follow); delete section.dataset.rests; delete section.dataset.pace; track.style.paddingInline = "";
        approach.kill();
        pin.kill();
        ScrollTrigger.removeEventListener("refreshInit", size);
        section.classList.remove("sideways"); section.style.height = "";
        gsap.set(track, { clearProps: "transform" });
        cards.forEach((card) => card.classList.remove("on", "now"));
      };
    }

      const io = new IntersectionObserver(
        (entries) => entries.forEach((e) => { if (e.isIntersecting) e.target.classList.add("on"); }),
        { threshold: 0.6 },
      );
      cards.forEach((card) => io.observe(card));
      return () => { io.disconnect(); cards.forEach((card) => card.classList.remove("on")); };
  }, { scope: root, dependencies: [plain], revertOnUpdate: true });

  // Names and photos arrive after the first paint and can change the height.
  useEffect(() => { ScrollTrigger.refresh(); }, [officers]);

  return (
    <section id="officers" data-part="officers" ref={root} className="officers" aria-label="Officers">
      <div className="hold">
      <div className="track">
        <svg className="track-trace" aria-hidden="true">
          <path className="trace-base" />
          <path className="trace-live" />
        </svg>
        <h2>Meet the officers</h2>
        <ol>
          {officers.map((o) => (
            <OfficerCard
              key={o.id}
              officer={o}
              picked={picked === o.id}
              open={picked === o.id && !!pick?.open}
              onPick={(on) => setPick(on ? { id: o.id, open: false } : null)}
              onToggle={(open) => setPick({ id: o.id, open })}
            />
          ))}
        </ol>
      </div>
      </div>
    </section>
  );
}
