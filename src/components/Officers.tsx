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
 * powers each officer as it arrives. On the plain page: a grid.
 */
export default function Officers({ officers, plain }: { officers: Officer[]; plain: boolean }) {
  const root = useRef<HTMLElement>(null);
  const [openId, setOpenId] = useState<number | null>(null);

  useGSAP(() => {
    const section = root.current!;
    const track = section.querySelector<HTMLElement>(".track")!;
    const svg = section.querySelector<SVGSVGElement>(".track-trace")!;
    const [base, live] = Array.from(svg.querySelectorAll("path"));
    const cards = Array.from(section.querySelectorAll<HTMLElement>(".officer"));
    if (!plain) {
      section.classList.add("sideways");
      const HOLD = 0.95; // the last 5% lets the signal turn back down
      let pace = 1, lead = 0, drop = 0, total = 0, travel = 0;
      let stops: number[] = [];

      const measure = () => {
        const W = track.scrollWidth, H = track.clientHeight, V = innerWidth;
        travel = W - V; pace = V < innerHeight ? 0.8 : 0.6; // page distance per screen distance
        const end = W - V * 0.05, c = 28;
        const mids = cards.map((card) => {
          const p = card.querySelector<HTMLElement>(".package")!;
          return { left: card.offsetLeft + p.offsetLeft, right: card.offsetLeft + p.offsetLeft + p.offsetWidth, y: card.offsetTop + p.offsetTop + p.offsetHeight / 2 };
        });
        let y = mids[0].y;
        let d = `M-40 ${y}H${mids[0].left + 1}`; // the signal comes in from the side and reaches the first officer on arrival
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
        const group = V < innerHeight ? 1 : Math.max(1, Math.floor(V / (mids[1].left - mids[0].left))), rests = [0];
        for (let i = 0; i < mids.length; i += group) {
          const last = mids[Math.min(i + group, mids.length) - 1], x = (mids[i].left + last.right) / 2 - V / 2;
          rests.push(HOLD * gsap.utils.clamp(0, 1, x / travel));
        }
        section.dataset.rests = [...new Set(rests.map((f) => f.toFixed(4)))].join(" ");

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
        gsap.set(track, { x: -travel * run }); track.style.setProperty("--held", `${travel * run}px`);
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

      // The row lies sideways, so a finger or a trackpad can also push it sideways.
      let from: [number, number] | undefined, sideways = false;
      const push = (dx: number) => scrollBy({ top: dx * pace / HOLD, behavior: "instant" });
      const down = (e: TouchEvent) => { from = [e.touches[0].clientX, e.touches[0].clientY]; sideways = false; };
      const drag = (e: TouchEvent) => {
        if (!from || e.touches.length > 1) return;
        const { clientX: x, clientY: y } = e.touches[0], dx = from[0] - x;
        if (!sideways && Math.abs(dx) < 8) return;
        if (!sideways && Math.abs(from[1] - y) > Math.abs(dx)) { from = undefined; return; }
        sideways = true; if (e.cancelable) e.preventDefault();
        push(dx * 1.3); from = [x, y];
      };
      const wheel = (e: WheelEvent) => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); push(e.deltaX); } };
      section.addEventListener("touchstart", down, { passive: true }); section.addEventListener("touchmove", drag, { passive: false }); section.addEventListener("wheel", wheel, { passive: false });

      return () => {
        section.removeEventListener("focusin", follow); delete section.dataset.rests;
        section.removeEventListener("touchstart", down); section.removeEventListener("touchmove", drag); section.removeEventListener("wheel", wheel);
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
