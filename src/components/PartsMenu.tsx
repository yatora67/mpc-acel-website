import { useEffect, useRef } from "react";
import { unit } from "../lib/opening";
import { sections, type SectionId } from "../lib/sections";

export type Spots = Record<string, [x: number, y: number]>;
/** From the top of the case to the bottom, so the wires do not cross. */
const parts = (["about", "connect", "join", "work", "officers", "announcements", "shop", "files"] satisfies SectionId[]).map((id) => sections.find((s) => s.id === id)!);

/**
 * The computer is the menu: opening it moves the camera back to the whole machine,
 * and every part gets a label. `place` receives where the parts are on screen.
 */
export default function PartsMenu({ here, open, setOpen, place, turnOff }: { turnOff: () => void; here: string; open: boolean; setOpen: (open: boolean) => void; place: React.RefObject<((spots: Spots) => void) | null> }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = box.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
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
  return (
    <dialog ref={box} className="parts" aria-label="Menu" onClose={() => setOpen(false)} onClick={(e) => { if ((e.target as HTMLElement).closest("a")) box.current!.close(); }}>
      <svg aria-hidden="true">
        {parts.slice(1).map(({ id }) => <g key={id}><path data-wire={id} pathLength={1} /><circle data-dot={id} r={5} /></g>)}
      </svg>
      <button type="button" className="round" aria-label="Close menu" onClick={() => setOpen(false)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 4.5l11 11M15.5 4.5l-11 11" /></svg></button>
      <nav aria-label="Main">
        {parts.map(({ id, name, part }) => (
          <a key={id} href={`#${id}`} data-part-link={id} aria-current={here === id ? "true" : undefined}><b>{name}</b><span>{part}</span></a>
        ))}
      </nav>
      <div className="ends">
        <button type="button" data-guide>Guide</button>
        <button type="button" data-off onClick={turnOff}>Turn off</button>
      </div>
    </dialog>
  );
}
