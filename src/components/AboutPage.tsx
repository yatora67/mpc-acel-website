import { useEffect, useRef, useState } from "react";
import { about, work } from "../lib/content";
import type { Hologram } from "../lib/hologram";

/** What stands on the page, drawn by model/campus.py. `sizes` says how wide it is, so the browser takes the right file. */
const pictures = {
  building: { width: 1129, height: 807, small: 720, sizes: "(orientation: portrait) 92vw, min(62vw, 90svh)", name: "the academic building", alt: "The academic building of Marikina Polytechnic College as a hologram: rows of windows over wide arches and a flight of steps." },
  statue: { width: 472, height: 731, small: 330, sizes: "min(62vw, 20rem)", name: "the statue", alt: "The statue as a hologram: an adult looks up and holds out a book, with three children close by and an obelisk behind them." },
};
type Name = keyof typeof pictures;
const files = (id: Name) => ({ sizes: pictures[id].sizes, srcSet: `/about/${id}-small.webp ${pictures[id].small}w, /about/${id}.webp ${pictures[id].width}w`, src: `/about/${id}.webp` });
/** Fetches the pictures early, for someone who stands at the monitor. */
export const fetchPictures = () => { for (const id of Object.keys(pictures) as Name[]) Object.assign(new Image(), files(id)); };
const still = matchMedia("(prefers-reduced-motion: reduce)");

/** A picture that comes apart under the pointer. The button over it has its size whatever is left of it, so it never flutters. */
function Figure({ id, live }: { id: Name; /** The page has arrived: now there is time to prepare the particles. */ live: boolean }) {
  const { width, height, name, alt } = pictures[id], canvas = useRef<HTMLCanvasElement>(null), image = useRef<HTMLImageElement>(null), light = useRef<Hologram>(null);
  const [ready, setReady] = useState(false), [apart, setApart] = useState(false), finger = useRef(false);
  useEffect(() => {
    if (!live || still.matches) return;
    let gone = false;
    const end = () => { light.current?.dispose(); light.current = null; if (!gone) { setReady(false); setApart(false); } };
    const quiet = () => { if (still.matches) end(); }; still.addEventListener("change", quiet);
    Promise.all([import("../lib/hologram"), image.current!.decode()]).then(([m]) => {
      if (gone || !canvas.current) return;
      light.current = m.hologram(canvas.current, image.current!, innerWidth * devicePixelRatio < 900 || matchMedia("(pointer: coarse)").matches, end); setReady(true);
    }).catch(() => {}); // the picture itself is there already
    return () => { gone = true; still.removeEventListener("change", quiet); end(); };
  }, [live]);
  const aim = (e: React.PointerEvent | React.MouseEvent) => { const r = e.currentTarget.getBoundingClientRect(); light.current?.aim((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
  const part = (to: boolean) => { setApart(to); light.current?.part(to); };
  return (
    <figure className={`${id}${ready ? " alive" : ""}`} style={{ aspectRatio: `${width} / ${height}` }}>
      <img ref={image} {...files(id)} width={width} height={height} alt={alt} />
      <canvas ref={canvas} aria-hidden="true" />
      {ready && <button type="button" aria-label={apart ? `Put ${name} back together` : `Dissolve ${name} into particles`}
        onPointerDown={(e) => { finger.current = e.pointerType !== "mouse"; }}
        onPointerEnter={(e) => { if (e.pointerType === "mouse") { aim(e); part(true); } }} onPointerMove={(e) => { if (e.pointerType === "mouse") aim(e); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") part(false); }}
        onClick={(e) => { // a mouse does it by pointing; a tap and the keyboard change it for good
          if (e.detail === 0) light.current?.aim(0.5, 0.5); else if (finger.current) aim(e); else return;
          part(!apart);
        }} />}
    </figure>
  );
}

type Props = { /** The line has gone down, or is on its way. */ shown: boolean; /** The computer behind it is still loading. */ waiting: boolean; back: () => void; /** The page covers everything behind it. */ covered: () => void; /** The line is half way up again: what comes next may begin. */ rising: () => void; /** Nothing of the page is left. */ gone: () => void };

/** The page at /about. The same words stand in about/index.html, so it also works when this code cannot load. */
export default function AboutPage({ shown, waiting, back, covered, rising, gone }: Props) {
  const page = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null), begun = useRef(false);
  const [arrived, setArrived] = useState(shown), [live, setLive] = useState(false); // the line is only there while it moves
  useEffect(() => {
    if (!shown && !begun.current) return; // waiting to be uncovered
    begun.current = true; let turned = false;
    if (shown) title.current!.focus({ preventScroll: true });
    // The line says itself when it is through. Turned round half way it does not, and goes back from where it is.
    const moves = page.current!.getAnimations(), look = () => { if (turned) return; if (moves.every((a) => (a.effect?.getComputedTiming().progress ?? 1) > 0.5)) rising(); else requestAnimationFrame(look); };
    if (!shown) look();
    void Promise.all(moves.map((a) => a.finished)).then(() => { if (turned) return; setArrived(shown); if (shown) setLive(true); (shown ? covered : gone)(); }, () => {});
    return () => { turned = true; };
  }, [shown, covered, rising, gone]);
  return (
    <div className="about-room">
      <div ref={page} className={`about-page${shown ? " in" : ""}`}>
        <main inert={!shown}>
          <a className="return" href="/#about" onClick={(e) => { if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); back(); }}><span aria-hidden="true">←</span> Back to the computer</a>
          <div className="head"><h1 ref={title} tabIndex={-1}>About ACEL</h1><p>{about}</p></div>
          <div className="gallery"><Figure id="building" live={live} /><Figure id="statue" live={live} /></div>
          <ul className="does">{work.map((w) => <li key={w.title}><h2>{w.title}</h2><p>{w.body}</p></li>)}</ul>
        </main>
      </div>
      <i className={`scan${arrived === shown ? "" : " on"}`} aria-hidden="true" />
      <p className="rendering" role="status">{waiting ? "Loading the computer…" : ""}</p>
    </div>
  );
}
