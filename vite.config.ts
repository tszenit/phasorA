import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

/** Tells the service worker which files make up the app, so all of it opens without a connection. */
const offline = (): Plugin => ({
  name: "offline-files",
  writeBundle({ dir }, bundle) {
    const files = Object.keys(bundle).filter((f) => f.startsWith("assets/") && !/\.(ttf|woff|map)$|cyrillic|vietnamese|greek/.test(f)).sort();
    const at = join(dir ?? "dist", "sw.js");
    const id = createHash("sha256").update(files.join()).digest("hex").slice(0, 10);
    writeFileSync(at, readFileSync(at, "utf8").replace("const FILES = [];", `const FILES = ${JSON.stringify(files)};`).replace("phasora-dev", `phasora-${id}`));
  },
});

export default defineConfig(({ isSsrBuild }) => ({
  base: "./",
  plugins: [react(), tailwindcss(), ...(isSsrBuild ? [] : [offline()])],
  worker: { format: "es" },
  // During development the page comes from Vite and the model from `npm start`
  server: { proxy: { "/api": "http://127.0.0.1:8787" } },
  build: { target: "es2022", chunkSizeWarningLimit: 900, copyPublicDir: !isSsrBuild },
  // Server and benchmark bundles carry their dependencies, so they run without node_modules
  ...(isSsrBuild ? { ssr: { noExternal: true } } : {}),
  test: { include: ["tests/**/*.test.ts"], testTimeout: 60000 },
}));
