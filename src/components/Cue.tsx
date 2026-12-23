import { useEffect } from "react";

const touch = matchMedia("(pointer: coarse)").matches;

/** Shows the way on once the desktop has started: one time after each Power on, until the first move forward. */
export default function Cue({ show, dismiss, plain, to }: { /** What comes next. */ to: string; show: boolean; dismiss: () => void; plain: boolean }) {
  useEffect(() => {
    if (!show) return;
    let from = 0;
    const wheel = (e: WheelEvent) => { if (e.deltaY > 0 && !e.ctrlKey) dismiss(); };
    const key = (e: KeyboardEvent) => { if (["ArrowDown", "PageDown", "End"].includes(e.key) || (e.key === " " && !(e.target as HTMLElement).closest("a, button"))) dismiss(); };
    const start = (e: TouchEvent) => { from = e.touches[0].clientY; }, move = (e: TouchEvent) => { if (from - e.touches[0].clientY > 12) dismiss(); };
    addEventListener("wheel", wheel, { passive: true }); addEventListener("keydown", key);
    addEventListener("touchstart", start, { passive: true }); addEventListener("touchmove", move, { passive: true });
    return () => { removeEventListener("wheel", wheel); removeEventListener("keydown", key); removeEventListener("touchstart", start); removeEventListener("touchmove", move); };
  }, [show, dismiss]);
  if (plain) return <a className="cue" href="#officers">Explore officers</a>;
  if (!show) return null;
  return (
    <a className="cue" href={to} onClick={dismiss}>
      {touch ? "Swipe up to explore" : "Scroll to explore the computer"}
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d={touch ? "M10 16V4M5 9l5-5 5 5" : "M10 4v12M5 11l5 5 5-5"} /></svg>
    </a>
  );
}
