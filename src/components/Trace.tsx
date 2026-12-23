import { useEffect, useLayoutEffect, useRef } from "react";
import { sections } from "../lib/sections";

const still = matchMedia("(prefers-reduced-motion: reduce)");

/** Where you are: a track along the right edge with one contact for each section. */
export default function Trace({ here, openMenu }: { here: string; openMenu: () => void }) {
  const box = useRef<HTMLElement>(null), pulse = useRef<HTMLElement>(null), last = useRef(0);
  // Between two sections the last one stays marked.
  const found = sections.findIndex((s) => s.id === here), at = found < 0 ? last.current : found;
  // On a phone it steps back once you have arrived, and shows again while you move.
  useEffect(() => {
    let timer = 0;
    const show = () => { box.current?.classList.add("moving"); clearTimeout(timer); timer = window.setTimeout(() => box.current?.classList.remove("moving"), 1800); };
    show(); addEventListener("scroll", show, { passive: true });
    return () => { clearTimeout(timer); removeEventListener("scroll", show); };
  }, []);
  useLayoutEffect(() => {
    const from = last.current; last.current = at;
    if (from === at || still.matches) return;
    const links = box.current!.querySelectorAll<HTMLElement>("li"), y = (i: number) => links[i].offsetTop + links[i].offsetHeight / 2;
    pulse.current!.animate([{ translate: `0 ${y(from)}px`, opacity: 1 }, { translate: `0 ${y(at)}px`, opacity: 1, offset: 0.85 }, { translate: `0 ${y(at)}px`, opacity: 0 }], { duration: 300 + 60 * Math.abs(at - from), easing: "cubic-bezier(0.4, 0, 0.2, 1)" });
  }, [at]);
  const name = (s: (typeof sections)[number]) => ("label" in s ? s.label : s.name);
  return (
    <>
      <nav ref={box} className="trace" aria-label="Page sections">
        <i ref={pulse} aria-hidden="true" />
        <ol>
          {sections.map((s, i) => (
            <li key={s.id}><a href={`#${s.id}`} aria-current={i === at ? "location" : undefined}><span>{name(s)}</span></a></li>
          ))}
        </ol>
      </nav>
      {/* A phone on its side has no room for nine */}
      <button type="button" className="trace-short" aria-label={`${name(sections[at])}. Open the menu`} onClick={openMenu}><span>{name(sections[at])}</span></button>
    </>
  );
}
