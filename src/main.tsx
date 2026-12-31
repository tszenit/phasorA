import "@fontsource-variable/archivo";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "katex/dist/katex.min.css";
import "./index.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { EMBEDDED } from "./services/download";

const root = document.getElementById("root");
if (root) createRoot(root).render(<StrictMode><App /></StrictMode>);

// Installable and usable offline once visited; previews and development stay uncached
if (import.meta.env.PROD && !EMBEDDED && "serviceWorker" in navigator) addEventListener("load", () => { navigator.serviceWorker.register("./sw.js").catch(() => undefined); });
