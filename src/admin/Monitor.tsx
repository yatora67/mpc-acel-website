import { useEffect, useRef, useState } from "react";
import type { mountMonitor } from "./workstation";

export default function Monitor({ finish }: { finish: () => void }) {
  const host = useRef<HTMLSpanElement>(null);
  const scene = useRef<ReturnType<typeof mountMonitor> | null>(null);
  const station = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);


  useEffect(() => {
    let active = true;
    Promise.all([import("./workstation"), document.fonts.ready]).then(([module]) => {
      if (!active) return;
      scene.current = module.mountMonitor(host.current!, station.current!, finish);
      setReady(true);
    }).catch(() => { if (active) finish(); });
    return () => {
      active = false;
      scene.current?.dispose();
      scene.current = null;
    };
  }, [finish]);

  return (
    <div className="runway">
      <div ref={station} className="station">
        <button type="button" className="launch" onClick={() => {
          if (!scene.current) return finish();
          scene.current.enter();
        }}>
          <span ref={host} className="machine" aria-hidden="true" />
          <span className="enter">{ready ? "Enter dashboard" : "Open directly"} <span aria-hidden="true">→</span></span>
          <span className="scroll-cue">or scroll to enter ↓</span>
        </button>
        <div className="station-bar">
          <h1>Officer dashboard</h1>
          <button type="button" className="plain" onClick={finish}>Skip animation</button>
        </div>
      </div>
    </div>
  );
}
