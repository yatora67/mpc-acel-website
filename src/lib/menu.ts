import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

const root = document.documentElement;
/** Room for the whole computer with a label wired to each part. Anywhere smaller the menu is a solid panel, and the camera stays where it is. */
const roomy = matchMedia("(min-width: 900px) and (min-height: 480px) and (min-aspect-ratio: 6/5)");
export const useRoomy = () => useSyncExternalStore((f) => { roomy.addEventListener("change", f); return () => roomy.removeEventListener("change", f); }, () => roomy.matches);

/** A part, how far through it, and the place on the page. */
export type From = [part: string, through: number, y: number];
const from = (): From => {
  const el = [...document.querySelectorAll<HTMLElement>("[data-part]")].filter((e) => e.offsetHeight && e.getBoundingClientRect().top <= innerHeight * 0.5).at(-1), box = el?.getBoundingClientRect();
  return [el?.dataset.part ?? "top", box ? Math.min(1, Math.max(0, -box.top / Math.max(1, box.height - innerHeight))) : 0, scrollY];
};
const forget = () => { if (history.state?.from) { const { from: _, ...rest } = history.state; history.replaceState(Object.keys(rest).length ? rest : null, ""); } };

/**
 * The menu goes one way: opening, open, closing, closed. `data-menu` on <html> says where it is, and the dialog, the camera, the dark layers,
 * the page behind it and the scroll lock all follow that one word. It becomes "open" or disappears when the camera says it has arrived
 * (`settled`), never after a set time. "leaving" is closing towards a part that was chosen: what was behind the menu does not come back first.
 *
 * The phone's back button closes it instead of leaving the site, for which it has one step of its own in the history.
 * Going back takes the browser a moment. However quickly the menu is pressed, nothing else is added or taken until it has arrived,
 * or the site would go back to the parts visited before.
 */
export function useMenu() {
  const [open, show] = useState(false), wanted = useRef(false), leaving = useRef(false), opener = useRef<HTMLElement>(null);
  const settle = useCallback(() => {
    if (leaving.current) return;
    const there = !!history.state?.menu;
    // Closing it must not scroll the page: the camera may still be on its way. So the browser does not remember this place, and we do, for Back from a chosen part.
    if (wanted.current && !there) { history.scrollRestoration = "manual"; history.replaceState({ ...history.state, from: from() }, ""); history.pushState({ menu: true }, ""); }
    if (!wanted.current && there) { leaving.current = true; history.back(); setTimeout(() => { leaving.current = false; }, 1500); }
  }, []);
  /** The browser gives the focus back by itself, unless the button was still hidden with the page, and a step back in the history moves it to the part in the address. */
  const refocus = useCallback(() => { const on = document.activeElement; if (!wanted.current && (!on || on === document.body || on.matches("[data-part]"))) opener.current?.focus({ preventScroll: true }); }, []);
  /** From now on it is on its way in or out. Turning round half way is just another call. */
  const turn = useCallback((to: boolean, chosen = false) => {
    if (to === wanted.current) return;
    if (to && document.activeElement !== document.body) opener.current = document.activeElement as HTMLElement;
    if (chosen) opener.current = null; // the focus goes along to the part
    wanted.current = to; root.dataset.menu = to ? "opening" : chosen ? "leaving" : "closing"; show(to);
  }, []);
  const setOpen = useCallback((to: boolean) => { turn(to); settle(); }, [turn, settle]);
  /** Closes it for a visitor who goes somewhere else: its step in the history becomes theirs. */
  const leave = useCallback(() => { if (history.state?.menu && !leaving.current) history.replaceState(null, ""); turn(false); }, [turn]);
  /** A part was chosen. Its link takes over the step in the history (src/lib/navigate.ts). */
  const choose = useCallback(() => turn(false, true), [turn]);
  /** The camera has arrived, at the whole computer or back at its part. */
  const settled = useCallback(() => {
    const was = root.dataset.menu;
    if (wanted.current) { root.dataset.menu = "open"; return; }
    delete root.dataset.menu;
    if (was === "closing") refocus();
  }, [refocus]);
  useEffect(() => { if (!open) { const t = setTimeout(() => { if (!history.state?.menu) history.scrollRestoration = "auto"; }, 1600); return () => clearTimeout(t); } }, [open]);
  useEffect(() => {
    const back = (e: PopStateEvent) => {
      if (leaving.current) { leaving.current = false; e.stopImmediatePropagation(); forget(); settle(); setTimeout(refocus, 60); return; } // its own step: the page stays where it is
      if (history.state?.menu) return;
      if (wanted.current) { e.stopImmediatePropagation(); forget(); turn(false); }
      else if (history.state?.from && !root.classList.contains("travel")) { const y = history.state.from[2]; setTimeout(() => scrollTo(0, y)); } // with travel src/lib/navigate.ts does it
    };
    addEventListener("popstate", back, true); // before the page hears of it
    return () => removeEventListener("popstate", back, true);
  }, [turn, settle, refocus]);
  const solid = !useRoomy() || root.dataset.machine === "off";
  useLayoutEffect(() => { root.toggleAttribute("data-solid", solid); }, [solid]);
  return { open, solid, setOpen, leave, choose, settled };
}
