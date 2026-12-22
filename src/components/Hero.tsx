import { useEffect, useRef, useState } from "react";

const parts = [
  ["Monitor", "About ACEL", "about"],
  ["Speaker", "Officers", "officers"],
  ["Keyboard", "Announcements", "announcements"],
  ["Mouse", "Join ACEL", "join"],
];

export default function Hero() {
  const section = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);
  const [selected, select] = useState<number>();

  useEffect(() => {
    if (fallback) return;
    let active = true;
    let dispose: (() => void) | undefined;
    const fail = () => { if (active) setFallback(true); };
    Promise.all([import("../lib/workstation"), document.fonts.ready])
      .then(([module]) => {
        if (active) dispose = module.mountMonitor(host.current!, section.current!, fail).dispose;
      }).catch(fail);
    return () => { active = false; dispose?.(); };
  }, [fallback]);

  return (
    <section ref={section} className={fallback ? "hero fallback" : "hero"}>
      <div className="hero-stick">
        <div ref={host} className="machine" aria-hidden="true" />
        <h1>Alliance of Computer<br />Engineering Leaders</h1>
        {!fallback && <p>Choose a number or scroll ↓</p>}
        <nav aria-label="Explore ACEL">
          {parts.map(([part, label, id], i) => (
            <a href={"#" + id} key={id} data-part={i}
              onFocus={() => select(i)} onBlur={() => select(undefined)}
              onPointerEnter={() => select(i)} onPointerLeave={() => select(undefined)}
              className={selected === i ? "selected" : undefined}>
              {!fallback && <span className="pin" aria-hidden="true">0{i+1}</span>}
              <span className="legend"><small>0{i+1} / {part}</small>{label} →</span>
            </a>
          ))}
        </nav>
      </div>
    </section>
  );
}
