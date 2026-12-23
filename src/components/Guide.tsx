import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { opening, project, readRoom, unit, type Point } from "../lib/opening";

type Step = "move" | "parts" | "menu";
const touch = matchMedia("(pointer: coarse)").matches, root = document.documentElement, KEY = "guide";
/** The processor's display, the brightest thing to press on the first screen, in the scene's own units (src/lib/opening.ts). */
const PUMP: Point = [1.787, 3.62, -0.732];
const words = (step: Step, plain: boolean) => ({
  move: plain ? "Scroll to read every section." : touch ? "Swipe up to go from part to part." : "Scroll to go from part to part.",
  parts: touch ? "Tap a part to see what it opens." : "Press a part to see what it opens.",
  menu: "Every section is in the menu.",
})[step];
const seen = () => { try { return !!localStorage.getItem(KEY); } catch { return true; } }; // cannot be remembered, so it would come back every time
const remember = () => { try { localStorage.setItem(KEY, "1"); } catch { /* private window */ } };

/**
 * A few words beside the real things. Once, on the first screen of a first visit: the parts and the menu. How to move is told
 * where it is needed, on the monitor (Cue.tsx). "Guide" in the menu shows all of it again, wherever the visitor is.
 * It never blocks anything: scrolling, a press elsewhere or Escape goes on without it.
 */
export default function Guide({ here, plain, away, menuOpen, closeMenu, toldMove }: { here: string; plain: boolean; away: boolean; menuOpen: boolean; closeMenu: () => void; /** How to move has been told, so the monitor need not. */ toldMove: () => void }) {
  const [steps, setSteps] = useState<Step[]>([]), step = steps[0] as Step | undefined, asked = useRef(false);
  const box = useRef<HTMLElement>(null), next = useRef<HTMLButtonElement>(null), wire = useRef<SVGSVGElement>(null);
  const now = useRef({ here, away, menuOpen }); now.current = { here, away, menuOpen };
  /** Focus is only moved when it would be lost. */
  const close = useCallback(() => {
    if (box.current?.contains(document.activeElement)) document.querySelector<HTMLElement>(".bar > .round")?.focus({ preventScroll: true });
    setSteps([]);
  }, []);
  const go = () => { if (steps.length > 1) setSteps(steps.slice(1)); else close(); };

  // By itself: after the computer has appeared, for someone who came to the first screen and has not started yet.
  useEffect(() => {
    if (location.hash || seen()) return;
    let timer = 0;
    const ready = () => {
      if (root.dataset.machine === "loading") return;
      watch.disconnect();
      if (root.dataset.machine === "ready") timer = window.setTimeout(() => {
        const { here, away, menuOpen } = now.current;
        if (here !== "top" || away || menuOpen || scrollY > 40 || document.querySelector("#startup.slow")) return;
        remember(); asked.current = false; setSteps(["parts", "menu"]);
      }, 1800);
    };
    const watch = new MutationObserver(ready); watch.observe(root, { attributes: true, attributeFilter: ["data-machine"] }); ready();
    return () => { watch.disconnect(); clearTimeout(timer); };
  }, []);

  // On request: the button in the menu.
  useEffect(() => {
    const ask = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest("[data-guide]")) return;
      closeMenu(); remember(); asked.current = true;
      setSteps(root.dataset.machine === "ready" ? ["move", "parts", "menu"] : ["move", "menu"]);
    };
    document.addEventListener("click", ask);
    return () => document.removeEventListener("click", ask);
  }, [closeMenu]);
  useEffect(() => { if (step === "move") toldMove(); }, [step, toldMove]);
  const open = !!step;
  // Closing the menu is a step back in the browser's history, and that moves the focus to the part in the address. So once more after it.
  useEffect(() => {
    if (!open || !asked.current) return;
    let timer = 0;
    const focus = () => next.current?.focus({ preventScroll: true }), again = () => { timer = window.setTimeout(focus, 60); };
    focus(); addEventListener("popstate", again, { once: true });
    return () => { clearTimeout(timer); removeEventListener("popstate", again); };
  }, [open]);
  // They went on by themselves.
  useEffect(() => { if (away || menuOpen) setSteps([]); }, [away, menuOpen]);
  useEffect(() => {
    if (!step) return;
    let from = scrollY, until = 0;
    const timer = asked.current ? setTimeout(() => { from = scrollY; }, 300) : 0; // closing the menu may have put the page back
    const turned = () => { until = performance.now() + 1200; }; // resized or zoomed: the page is put back at its place
    const scroll = () => { if (performance.now() < until) from = scrollY; if (Math.abs(scrollY - from) > 40) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    const press = (e: MouseEvent) => {
      const on = e.target as HTMLElement;
      if (on.closest(".guide, [data-guide]")) return;
      if (step === "parts" && !on.closest("a, button")) go(); else close(); // pressing a part is what it asked for
    };
    addEventListener("scroll", scroll, { passive: true }); addEventListener("resize", turned); addEventListener("keydown", key); document.addEventListener("click", press);
    return () => { clearTimeout(timer); removeEventListener("scroll", scroll); removeEventListener("resize", turned); removeEventListener("keydown", key); document.removeEventListener("click", press); };
  }, [steps]);

  // A wire from the words to what they speak of, like those between the parts and their text.
  useLayoutEffect(() => {
    if (!step) return;
    const draw = () => {
      const path = wire.current!.querySelector("path")!, dot = wire.current!.querySelector("circle")!, u = unit(), b = box.current!.getBoundingClientRect(), button = document.querySelector(".bar > .round")!.getBoundingClientRect();
      let to: [number, number] | undefined, from = 0;
      if (step === "menu" && b.top - button.bottom < 80 * u) { to = [button.left + button.width / 2, button.bottom]; from = b.top; }
      const room = step === "parts" && here === "top" ? readRoom() : undefined;
      if (room) {
        const view = opening(room), [x, y] = project([PUMP], view, room.height)[0];
        to = [room.width / 2 + view.x + x, room.height / 2 + view.y + y]; from = to[1] > b.bottom ? b.bottom : b.top;
      }
      dot.style.display = step === "parts" ? "" : "none";
      if (!to) { path.setAttribute("d", ""); dot.style.display = "none"; return; }
      const [x, y] = to, end = Math.min(b.right - 20 * u, Math.max(b.left + 20 * u, x)), bend = from + Math.sign(y - from) * Math.abs(end - x);
      path.setAttribute("d", `M${x} ${y}V${bend}L${end} ${from}`); dot.setAttribute("cx", `${x}`); dot.setAttribute("cy", `${y}`);
    };
    draw(); addEventListener("resize", draw); document.fonts.addEventListener("loadingdone", draw);
    return () => { removeEventListener("resize", draw); document.fonts.removeEventListener("loadingdone", draw); };
  }, [step, here]);
  useEffect(() => { root.toggleAttribute("data-guide-menu", step === "menu"); }, [step]);

  const text = step && words(step, plain);
  return (
    <>
      <p className="unseen" role="status">{text}</p>
      {step && <>
        <svg key={step} ref={wire} className="guide-wire" aria-hidden="true"><path pathLength={1} /><circle r={6} /></svg>
        <aside ref={box} className="guide" aria-label="Guide">
          <p key={step} aria-hidden="true">{text}</p>
          <button ref={next} type="button" onClick={go}>{steps.length > 1 ? "Next" : "Done"}</button>
          {steps.length > 1 && <button type="button" onClick={close}>Skip</button>}
        </aside>
      </>}
    </>
  );
}
