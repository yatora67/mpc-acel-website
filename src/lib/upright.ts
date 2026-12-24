/** A phone lies on its side and a black screen covers the page (src/upright.html). Everything that draws or moves by itself waits until it stands upright again. */
export const turned = () => document.documentElement.hasAttribute("data-turned");
export const onTurned = (f: () => void) => { addEventListener("turned", f); return () => removeEventListener("turned", f); };
