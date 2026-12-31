import "@fontsource-variable/archivo";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "katex/dist/katex.min.css";
import "./index.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { EMBEDDED } from "./services/download";
import { startNavigation } from "./store/nav";

startNavigation();

// After an update the old pieces are gone from the server: load the new version, once
addEventListener("vite:preloadError", (e) => {
  try {
    if (!navigator.onLine || Date.now() - Number(sessionStorage.getItem("phasora.reloaded")) < 20_000) return;
    sessionStorage.setItem("phasora.reloaded", String(Date.now()));
    e.preventDefault();
    location.reload();
  } catch { /* storage blocked: the view shows its error and a way out */ }
});

const root = document.getElementById("root");
if (root) createRoot(root).render(<StrictMode><App /></StrictMode>);

// Installable and usable offline once visited; previews and development stay uncached
if (import.meta.env.PROD && !EMBEDDED && "serviceWorker" in navigator) addEventListener("load", () => { navigator.serviceWorker.register("./sw.js").catch(() => undefined); });
