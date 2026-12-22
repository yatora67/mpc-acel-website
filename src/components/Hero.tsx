import { useEffect, useRef, useState } from "react";

import { about, type Announcement, type Officer } from "../lib/content";

const parts = [
  ["Monitor", "About ACEL", "about"],
  ["Speaker", "Officers", "officers"],
  ["Keyboard", "Announcements", "announcements"],
  ["Mouse", "Join ACEL", "join"],
];

type Props = { officers: Officer[]; announcements: Announcement[] | null; newsFailed: boolean };

export default function Hero({ officers, announcements, newsFailed }: Props) {
  const [stop, show] = useState(-1);
  const latest = announcements?.[0];
  const president = officers.find(o => o.position === "President");
  const summaries = [
    about,
    president?.name ? `President · ${president.name}` : "Meet the student leaders and year representatives behind ACEL.",
    latest?.title ?? (newsFailed ? "News could not load." : announcements ? "No announcements yet." : "Loading announcements…"),
    "Studying computer engineering at MPC? Talk to an officer to get started.",
  ];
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
        if (active) dispose = module.mountMonitor(host.current!, section.current!, fail, show).dispose;
      }).catch(fail);
    return () => { active = false; dispose?.(); };
  }, [fallback]);

  return (
    <section ref={section} className={fallback ? "hero fallback" : "hero"}>
      <div className="hero-stick">
        <div ref={host} className="machine" aria-hidden="true" />
        <h1>Alliance of Computer<br />Engineering Leaders</h1>
        {!fallback && <p>Scroll to explore ↓</p>}
        <nav aria-label="Explore ACEL">
          {parts.map(([part, label, id], i) => (
            <a href={"#" + id} key={id} data-part={i}
              onClick={event => {
                if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
                    !host.current?.classList.contains("ready") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
                event.preventDefault();
                const hero = section.current!;
                const top = scrollY + hero.getBoundingClientRect().top;
                window.scrollTo({ top: top + (hero.offsetHeight-innerHeight)*(i+0.74)/4, behavior: "smooth" });
              }}
              onFocus={() => select(i)} onBlur={() => select(undefined)}
              onPointerEnter={() => select(i)} onPointerLeave={() => select(undefined)}
              className={selected === i ? "selected" : undefined}>
              {!fallback && <span className="pin" aria-hidden="true">0{i+1}</span>}
              <span className="legend"><small>0{i+1} / {part}</small>{label} →</span>
            </a>
          ))}
        </nav>
        {stop >= 0 && !fallback && (
          <article className="feature" key={stop} aria-live="polite">
            <small>0{stop+1} / {parts[stop][0]}</small>
            <h2>{parts[stop][1]}</h2>
            <p>{summaries[stop]}</p>
            <a href={"#" + parts[stop][2]}>{["What we do","See officer cards","Read updates","Get involved"][stop]} →</a>
          </article>
        )}
        {!fallback && <a className="skip-tour" href="#about">Skip tour ↓</a>}
      </div>
    </section>
  );
}
