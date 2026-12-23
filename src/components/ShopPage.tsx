import { useEffect, useRef, useState } from "react";
import { connect } from "../lib/content";
import type { mountShowroom } from "../lib/showroom";

type Showroom = Awaited<ReturnType<typeof mountShowroom>>;
/** After this long the page goes on without the showroom. */
const PATIENCE = 15000;

type Props = {
  /** The camera is inside the graphics card, or there was no flight. */ inside: boolean; /** On the way back to the computer. */ leaving: boolean;
  back: () => void; /** The showroom covers everything behind it. */ covered: () => void; /** It has folded up again. */ left: () => void;
};

/** The pre-launch shop at /shop. Everything to read and press is ordinary HTML; the showroom behind it is only a picture. */
export default function ShopPage({ inside, leaving, back, covered, left }: Props) {
  const host = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null), room = useRef<Showroom>(null);
  const [state, setState] = useState<"loading" | "ready" | "open" | "off">("loading");

  useEffect(() => {
    const stop = new AbortController();
    const off = () => { if (stop.signal.aborted) return; stop.abort(); room.current?.dispose(); room.current = null; setState("off"); };
    const late = setTimeout(off, PATIENCE), still = matchMedia("(prefers-reduced-motion: reduce)").matches, small = matchMedia("(max-width: 899.98px), (pointer: coarse)").matches;
    import("../lib/showroom").then((m) => m.mountShowroom(host.current!, { small, still, signal: stop.signal, fail: off }))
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

  return (
    <div className={`shop-page ${state}${inside && !leaving ? " in" : ""}`}>
      <div ref={host} className="showroom" aria-hidden="true" />
      <main inert={leaving || !inside}>
        <h1 ref={title} tabIndex={-1}>ACEL Merch</h1>
        <p className="soon">Coming Soon.</p>
        <p>Built by engineers. Worn by leaders.</p>
        <p>Follow us for the first collection announcement.</p>
        <ul>
          {connect.facebook && <li><a href={connect.facebook} target="_blank" rel="noreferrer">Follow on Facebook</a></li>}
          {connect.discord && <li><a href={connect.discord} target="_blank" rel="noreferrer">Join Discord</a></li>}
        </ul>
        <a className="return" href="/#shop" onClick={(e) => { if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); back(); }}><span aria-hidden="true">←</span> Back to the computer</a>
      </main>
      <p className="rendering" role="status">{leaving ? "" : state === "loading" || state === "ready" ? "Rendering showroom…" : ""}</p>
    </div>
  );
}
