import { useEffect, useLayoutEffect, useRef } from "react";
import { unit } from "../lib/opening";
import { sections, type SectionId } from "../lib/sections";

export type Spots = Record<string, [x: number, y: number]>;
/** From the top of the case to the bottom, so the wires do not cross. */
const parts = (["about", "connect", "join", "work", "officers", "announcements", "shop", "files"] satisfies SectionId[]).map((id) => sections.find((s) => s.id === id)!);

type Props = { here: string; open: boolean; /** No room for the whole computer beside the labels: a plain panel over a camera that stays where it is. */ solid: boolean; setOpen: (open: boolean) => void; choose: () => void; place: React.RefObject<((spots: Spots) => void) | null>; turnOff: () => void };

/**
 * The computer is the menu: opening it moves the camera back to the whole machine, and every part gets a label. `place` receives where the parts
 * are on screen. On a small screen it is a list in travel order instead. How it opens and closes is told in src/lib/menu.ts.
 */
export default function PartsMenu({ here, open, solid, setOpen, choose, place, turnOff }: Props) {
  const box = useRef<HTMLDialogElement>(null), last = useRef("");
  useLayoutEffect(() => { const d = box.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  // Turned while it is open, the same labels stand in another order: the keyboard stays with the one it was at.
  useLayoutEffect(() => { if (box.current!.open && document.activeElement === document.body) box.current!.querySelector<HTMLElement>(last.current)?.focus(); }, [solid]);
  useEffect(() => {
    place.current = (spots) => {
      const d = box.current;
      if (!d?.open) return;
      const u = unit();
      for (const [id, [x, y]] of Object.entries(spots)) {
        const label = d.querySelector<HTMLElement>(`[data-part-link="${id}"]`), wire = d.querySelector(`[data-wire="${id}"]`), dot = d.querySelector(`[data-dot="${id}"]`);
        if (id === "about") { label?.style.setProperty("--x", `${x}px`); label?.style.setProperty("--y", `${y}px`); }
        if (!label || !wire || !dot) continue;
        const r = label.getBoundingClientRect(), ly = r.top + r.height / 2, lx = r.left - 14 * u, bend = Math.max(x, lx - 40 * u - Math.abs(ly - y));
        wire.setAttribute("d", `M${x} ${y}H${bend}L${lx - 40 * u} ${ly}H${lx}`);
        dot.setAttribute("cx", `${x}`); dot.setAttribute("cy", `${y}`);
      }
    };
  }, [place]);
  /** Travels straight to the part. The ordinary page has no travel, so there it is done here. */
  const pick = (e: React.MouseEvent) => {
    const link = (e.target as HTMLElement).closest("a");
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (!document.documentElement.classList.contains("travel")) {
      const to = document.getElementById(link.hash.slice(1))!;
      e.preventDefault(); history.replaceState(null, "", link.hash); setTimeout(() => { to.scrollIntoView(); to.tabIndex = -1; to.focus({ preventScroll: true }); });
    }
    choose();
  };
  return (
    <dialog ref={box} className={`parts${solid ? " solid" : ""}`} aria-label="Menu" onClose={() => { if (open) setOpen(false); }} onClick={pick} onFocus={(e) => { const id = (e.target as HTMLElement).dataset.partLink; last.current = id ? `[data-part-link="${id}"]` : e.target.matches(".round") ? ".round" : "[data-guide]"; }}>
      {!solid && <svg aria-hidden="true">
        {parts.slice(1).map(({ id }) => <g key={id}><path data-wire={id} pathLength={1} /><circle data-dot={id} r={5} /></g>)}
      </svg>}
      <div className="leaf">
        {solid && <img className="emblem" src="/logo-small.webp" alt="" />}
        <button type="button" className="round" aria-label="Close menu" onClick={() => setOpen(false)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 4.5l11 11M15.5 4.5l-11 11" /></svg></button>
        <nav aria-label="Main">
          <div>
            {(solid ? sections : parts).map(({ id, name, part }) => (
              <a key={id} href={`#${id}`} data-part-link={id} aria-current={here === id ? "true" : undefined}><b>{name}</b><span>{part}</span></a>
            ))}
          </div>
        </nav>
        <div className="ends">
          <button type="button" data-guide>Guide</button>
          <button type="button" data-off onClick={turnOff}>Turn off</button>
        </div>
      </div>
    </dialog>
  );
}
