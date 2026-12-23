import { useSyncExternalStore } from "react";

/**
 * The plain page: an ordinary document that scrolls, without camera travel.
 * It is used with reduced motion, and `flat` when there is no 3D at all.
 */
const root = document.documentElement, reduced = matchMedia("(prefers-reduced-motion: reduce)");
let flat = root.hasAttribute("data-flat"); // "Continue without 3D" may be pressed before this code runs
const listeners = new Set<() => void>();
const isPlain = () => flat || reduced.matches;

/** Where the visitor was just before the layout changed, so the page can return there. */
export let left: HTMLElement | null = null;

function apply() {
  const part = document.querySelector<HTMLElement>(`[data-part="${root.dataset.here}"]`);
  left = root.dataset.here === "top" ? null : (part?.dataset.part === "officers" && part.querySelector<HTMLElement>(".officer.now")) || part;
  root.classList.toggle("plain", isPlain()); root.classList.toggle("flat", flat);
  listeners.forEach((f) => f());
}
apply();
reduced.addEventListener("change", apply);

export function goFlat() { if (!flat) { flat = true; apply(); } }
export const usePlain = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, isPlain);
