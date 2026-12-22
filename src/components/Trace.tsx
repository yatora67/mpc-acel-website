import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

type Props = {
  /** Where the trace enters and leaves, as a fraction of the section width. */
  from: number;
  to: number;
  /** Height of the sideways run in px. Negative counts up from the bottom. */
  at: number;
};

/** Board trace with 45 degree corners that lights up as you scroll past it. */
export default function Trace({ from, to, at }: Props) {
  const svg = useRef<SVGSVGElement>(null);

  useGSAP(() => {
    const el = svg.current!;
    const [base, live] = Array.from(el.querySelectorAll("path"));
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let length = 0;

    const draw = () => {
      const w = el.clientWidth, h = el.clientHeight;
      const a = from * w, b = to * w, y = at < 0 ? h + at : at;
      const dir = Math.sign(b - a), c = 28;
      const d = dir
        ? `M${a} 0V${y - c}L${a + dir * c} ${y}H${b - dir * c}L${b} ${y + c}V${h}`
        : `M${a} 0V${h}`;
      base.setAttribute("d", d);
      live.setAttribute("d", d);
      length = live.getTotalLength();
      live.style.strokeDasharray = `${length}`;
    };
    const light = (p: number) => { live.style.strokeDashoffset = `${length * (1 - p)}`; };

    draw();
    if (reduced) {
      light(1);
      const ro = new ResizeObserver(() => { draw(); light(1); });
      ro.observe(el);
      return () => ro.disconnect();
    }
    light(0);
    ScrollTrigger.create({
      trigger: el,
      start: "top 65%",
      end: "bottom 65%",
      onRefresh: (s) => { draw(); light(s.progress); },
      onUpdate: (s) => light(s.progress),
    });
  }, { scope: svg });

  return (
    <svg ref={svg} className="trace" aria-hidden="true">
      <path className="trace-base" />
      <path className="trace-live" />
    </svg>
  );
}
