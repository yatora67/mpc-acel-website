import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef, useState } from "react";
import type { Officer } from "../lib/content";
import OfficerCard from "./OfficerCard";

gsap.registerPlugin(useGSAP, ScrollTrigger);
// Phone address bars resize the window while scrolling; that should not restart the section.
ScrollTrigger.config({ ignoreMobileResize: true });

/**
 * Scrolling moves the row sideways across the motherboard, and the signal
 * powers each officer as it arrives. Reduced motion: a plain grid.
 */
export default function Officers({ officers }: { officers: Officer[] }) {
  const root = useRef<HTMLElement>(null);
  const [openId, setOpenId] = useState<number | null>(null);

  useGSAP(() => {
    const section = root.current!;
    const track = section.querySelector<HTMLElement>(".track")!;
    const svg = section.querySelector<SVGSVGElement>(".track-trace")!;
    const [base, live] = Array.from(svg.querySelectorAll("path"));
    const cards = Array.from(section.querySelectorAll<HTMLElement>(".officer"));
    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      section.classList.add("sideways");
      let pace = 1, lead = 0, drop = 0, total = 0, travel = 0;
      let stops: number[] = [];

      const measure = () => {
        const W = track.scrollWidth, H = track.clientHeight, V = innerWidth;
        travel = W - V; pace = V < innerHeight ? 0.8 : 0.6; // page distance per screen distance
        const start = V * 0.05, end = W - V * 0.05, c = 28;
        const mids = cards.map((card) => {
          const p = card.querySelector<HTMLElement>(".package")!;
          return { left: card.offsetLeft + p.offsetLeft, right: card.offsetLeft + p.offsetLeft + p.offsetWidth, y: card.offsetTop + p.offsetTop + p.offsetHeight / 2 };
        });
        let y = mids[0].y;
        let d = `M${start} 0V${y - c}L${start + c} ${y}`;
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

        // How far along the trace each officer sits, found by bisection.
        stops = mids.map(({ left }) => {
          let lo = lead, hi = total - drop;
          for (let k = 0; k < 24; k++) {
            const half = (lo + hi) / 2;
            if (live.getPointAtLength(half).x < left) lo = half; else hi = half;
          }
          return lo;
        });
      };

      const show = (length: number) => {
        live.style.strokeDashoffset = `${total - length}`;
        const now = stops.filter((s) => length >= s).length - 1; // one at a time, in order, like the queue of a processor
        cards.forEach((card, i) => { card.classList.toggle("on", i <= now); card.classList.toggle("now", i === now); });
      };

      const size = () => { measure(); section.style.height = `${travel * pace + innerHeight}px`; };
      size();
      ScrollTrigger.addEventListener("refreshInit", size);
      const HOLD = 0.95; // the last 5% lets the signal turn back down
      const approach = ScrollTrigger.create({
        trigger: section, start: "top 65%", end: "top top",
        onUpdate: (s) => show(s.progress * lead),
      });
      const pin = ScrollTrigger.create({
        trigger: section, start: "top top", end: () => `+=${travel * pace}`,
        invalidateOnRefresh: true, onRefresh: (s) => update(s),
        onUpdate: (s) => update(s),
      });
      function update(s: ScrollTrigger) {
        const run = Math.min(1, s.progress / HOLD);
        const fall = Math.max(0, (s.progress - HOLD) / (1 - HOLD));
        gsap.set(track, { x: -travel * run });
        if (s.progress > 0) show(lead + (total - drop - lead) * run + drop * fall);
        else show(approach.progress * lead);
      }

      // Tabbing to an officer who is off screen scrolls the page until they are centered.
      const follow = (e: FocusEvent) => {
        const el = e.target as HTMLElement;
        const card = el.closest<HTMLElement>(".officer");
        if (!card || !el.matches(":focus-visible")) return;
        const x = card.offsetLeft + card.offsetWidth / 2 - innerWidth / 2;
        const run = gsap.utils.clamp(0, 1, x / travel);
        scrollTo({ top: pin.start + run * HOLD * (pin.end - pin.start), behavior: "instant" });
      };
      section.addEventListener("focusin", follow);

      return () => {
        section.removeEventListener("focusin", follow);
        approach.kill();
        pin.kill();
        ScrollTrigger.removeEventListener("refreshInit", size);
        section.classList.remove("sideways"); section.style.height = "";
        gsap.set(track, { clearProps: "transform" });
        cards.forEach((card) => card.classList.remove("on", "now"));
      };
    });

    mm.add("(prefers-reduced-motion: reduce)", () => {
      const io = new IntersectionObserver(
        (entries) => entries.forEach((e) => { if (e.isIntersecting) e.target.classList.add("on"); }),
        { threshold: 0.6 },
      );
      cards.forEach((card) => io.observe(card));
      return () => io.disconnect();
    });
  }, { scope: root });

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
              open={openId === o.id}
              onToggle={(open) => setOpenId(open ? o.id : null)}
            />
          ))}
        </ol>
      </div>
      </div>
    </section>
  );
}
