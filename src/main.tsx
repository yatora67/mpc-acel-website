import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/sofia-sans/index.css";
import "@fontsource-variable/sofia-sans-semi-condensed/index.css";
import "./styles.css";
import App from "./App";
import Root from "./Root";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root Home={App} />
  </StrictMode>,
);
