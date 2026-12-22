import { useEffect, useRef, useState } from "react";
import type { Sky } from "../lib/sky";
import type { Spots } from "./PartsMenu";
import type { Facts, mountMachine } from "../lib/machine";

type Mounted = Awaited<ReturnType<typeof mountMachine>>;

/** The computer behind the page. If 3D is unavailable the sections stay on a plain background. */
export default function Machine({ facts, sky, overview, place, shutDown }: { shutDown: React.RefObject<((done: () => void) => boolean) | null>; facts: Facts; sky: Sky; overview: boolean; place: React.RefObject<((spots: Spots) => void) | null> }) {
  const host = useRef<HTMLDivElement>(null);
  const machine = useRef<Mounted>(null);
  const [state, setState] = useState<"loading" | "ready" | "off">("loading");
  const latest = useRef(facts);
  latest.current = facts;
  const weather = useRef(sky);
  weather.current = sky;

  useEffect(() => {
    let gone = false;
    const fail = () => { if (!gone) setState("off"); };
    const small = matchMedia("(max-width: 899.98px), (pointer: coarse)").matches;
    import("../lib/machine")
      .then((m) => (gone ? undefined : m.mountMachine(host.current!, small, weather.current, fail)))
      .then((m) => {
        if (!m) return;
        if (gone) return m.dispose();
        machine.current = m; shutDown.current = m.shutDown; m.setFacts(latest.current); void m.setSky(weather.current).catch(console.error); setState("ready");
      })
      .catch((e) => { console.error(e); fail(); });
    return () => { gone = true; machine.current?.dispose(); machine.current = null; shutDown.current = null; };
  }, []);
  useEffect(() => { machine.current?.setFacts(facts); }, [facts.officers, facts.net]);
  useEffect(() => { void machine.current?.setSky(sky).catch(console.error); }, [sky]);
  useEffect(() => { machine.current?.setOverview(overview, (spots) => place.current?.(spots)); }, [overview, place]);
  useEffect(() => { document.documentElement.dataset.machine = state; }, [state]);

  return <div ref={host} className="machine" aria-hidden="true" />;
}
