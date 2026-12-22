import { useEffect, useRef } from "react";

export default function Hero() {
  const section = useRef<HTMLElement>(null);
  const holder = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    // Three.js is loaded on its own so the text never waits for it.
    import("../lib/chip")
      .then(({ mountChip }) => {
        if (!gone) stop = mountChip(holder.current!, section.current!);
      })
      .catch(() => holder.current?.classList.add("no-3d"));
    return () => { gone = true; stop?.(); };
  }, []);

  return (
    <section ref={section} className="hero">
      <div className="hero-stick">
        <div ref={holder} className="chip" aria-hidden="true" />
        <h1>
          <span className="big">ACEL</span>
          <span className="full">Alliance of Computer Engineering Leaders</span>
        </h1>
      </div>
    </section>
  );
}
