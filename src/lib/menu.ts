import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Whether the menu is open. The phone's back button closes it instead of leaving the site, for which it has one step of its own in the history.
 * Going back takes the browser a moment. However quickly the menu is pressed, nothing else is added or taken until it has arrived,
 * or the site would go back to the parts visited before.
 */
export function useMenu() {
  const [open, show] = useState(false), wanted = useRef(false), leaving = useRef(false);
  const settle = useCallback(() => {
    if (leaving.current) return;
    const there = !!history.state?.menu;
    if (wanted.current && !there) { history.scrollRestoration = "manual"; history.pushState({ menu: true }, ""); } // closing it must not scroll back: the camera may still be on its way
    if (!wanted.current && there) { leaving.current = true; history.back(); setTimeout(() => { leaving.current = false; }, 1500); }
  }, []);
  const setOpen = useCallback((to: boolean) => { wanted.current = to; show(to); settle(); }, [settle]);
  /** Closes it for a visitor who goes somewhere else: its step in the history becomes theirs. */
  const leave = useCallback(() => { if (history.state?.menu && !leaving.current) history.replaceState(null, ""); wanted.current = false; show(false); }, []);
  useEffect(() => { if (!open) { const t = setTimeout(() => { if (!history.state?.menu) history.scrollRestoration = "auto"; }, 1600); return () => clearTimeout(t); } }, [open]);
  useEffect(() => {
    const back = (e: PopStateEvent) => {
      if (leaving.current) { leaving.current = false; e.stopImmediatePropagation(); settle(); return; } // its own step: the page stays where it is
      if (!history.state?.menu) { if (wanted.current) e.stopImmediatePropagation(); wanted.current = false; show(false); }
    };
    addEventListener("popstate", back, true); // before the page hears of it
    return () => removeEventListener("popstate", back, true);
  }, [settle]);
  return [open, setOpen, leave] as const;
}
