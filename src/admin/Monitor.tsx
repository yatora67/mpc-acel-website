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
        <svg className="bus" aria-hidden="true" viewBox="0 0 1200 800" preserveAspectRatio="none">
          {[0, 1].map(side => (
            <g key={side} transform={side ? "translate(1200 800) rotate(180)" : undefined}>
              {[0, 1, 2, 3].map(i => (
                <g key={i} transform={`translate(0 ${i*22})`}>
                  <path d="M0 290H130L225 385H600" />
                  <path d="M0 290H130L225 385H600" pathLength="1" className="pulse" />
                </g>
              ))}
            </g>
          ))}
        </svg>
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
