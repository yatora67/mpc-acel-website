import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/sofia-sans/index.css";
import "@fontsource-variable/sofia-sans-semi-condensed/index.css";
import App from "./App";
import Root from "./Root";

const page = document.getElementById("root")!;
// Marked as travelling from its first moment (src/lib/navigate.ts), or the words of the first screen flash up on the way to another part
document.documentElement.classList.toggle("travel", !document.documentElement.classList.contains("plain"));
// index.html already shows the first words, and the page takes their place. Whoever had reached Power on with the keyboard is still there.
if (!location.hash && document.activeElement?.matches("#top .on-button")) {
  new MutationObserver((_, seen) => { seen.disconnect(); page.querySelector<HTMLElement>("#top .on-button")?.focus({ preventScroll: true }); }).observe(page, { childList: true });
}
createRoot(page).render(
  <StrictMode>
    <Root Home={App} />
  </StrictMode>,
);
