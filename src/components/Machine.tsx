import { useEffect, useRef } from "react";
import { goFlat } from "../lib/plain";
import type { Sky } from "../lib/sky";
import type { Spots } from "./PartsMenu";
import type { Facts, mountMachine } from "../lib/machine";

export type Mounted = Awaited<ReturnType<typeof mountMachine>>;

/** The computer behind the page. If 3D is unavailable the page becomes an ordinary one (src/lib/plain.ts). */
export default function Machine({ facts, sky, overview, place, shutDown, power, started, dived, portal }: { power: React.RefObject<(() => void) | null>; /** Begin inside the graphics card, coming from the showroom. */ dived: boolean; /** Told when the computer can be flown through, or null when there is none. */ portal: (m: Mounted | null) => void; started: () => void; shutDown: React.RefObject<((done: () => void) => boolean) | null>; facts: Facts; sky: Sky; overview: boolean; place: React.RefObject<((spots: Spots) => void) | null> }) {
  const host = useRef<HTMLDivElement>(null);
  const machine = useRef<Mounted>(null);
  const latest = useRef({ facts, sky, overview });
  latest.current = { facts, sky, overview };

  useEffect(() => {
    const root = document.documentElement, stop = new AbortController();
    const end = () => { stop.abort(); machine.current?.dispose(); machine.current = null; shutDown.current = power.current = null; };
    if (!root.dataset.machine) root.dataset.machine = "loading";
    // No 3D: the visitor chose so, it could not start, or the graphics were lost. The page goes on without it.
    const off = () => { if (stop.signal.aborted) return; end(); root.dataset.machine = "off"; goFlat(); portal(null); };
    const box = document.getElementById("startup"), load = (part: number) => { for (const el of [box, document.getElementById("emblem")]) el?.style.setProperty("--p", part.toFixed(3)); }; // the shop page has no loading screen of its own
    // Some devices cannot keep up even with the least detail. Say so once, with a way out, and step aside again.
    const slow = () => {
      if (!box) return;
      box.querySelector("p")!.textContent = "This device is drawing slowly"; box.querySelector("button")!.hidden = false; box.classList.add("slow");
      setTimeout(() => box.classList.remove("slow"), 12000);
    };
    load(0.04);
    addEventListener("flat", off, { signal: stop.signal });
    if (root.hasAttribute("data-flat")) off();
    else {
      const small = innerWidth * devicePixelRatio < 900 || matchMedia("(pointer: coarse)").matches;
      import("../lib/machine")
        .then((m) => { load(0.12); return m; })
        .then((m) => m.mountMachine(host.current!, { small, dived, sky: latest.current.sky, signal: stop.signal, fail: off, started, progress: (part) => load(0.12 + 0.88 * part), slow, drawn: () => { load(1); root.dataset.machine = "ready"; } }))
        .then((m) => {
          if (stop.signal.aborted) return m.dispose();
          // Anything may have changed while it was loading: the weather, the news, an open menu.
          const now = latest.current;
          machine.current = m; shutDown.current = m.shutDown; power.current = m.power; m.setFacts(now.facts); void m.setSky(now.sky).catch(console.error);
          m.setOverview(now.overview, (spots) => place.current?.(spots)); portal(m);
          if (root.hasAttribute("data-wanted")) { root.removeAttribute("data-wanted"); m.power(); }
        })
        .catch((e) => { if (!stop.signal.aborted) { console.error(e); off(); } });
    }
    return end;
  }, []);
  useEffect(() => { machine.current?.setFacts(facts); }, [facts.officers, facts.net]);
  useEffect(() => { void machine.current?.setSky(sky).catch(console.error); }, [sky]);
  useEffect(() => { machine.current?.setOverview(overview, (spots) => place.current?.(spots)); }, [overview, place]);

  return <div ref={host} className="machine" aria-hidden="true"><i className="shade left" /><i className="shade right" /><i className="shade half" /><i className="shade low" /></div>;
}
