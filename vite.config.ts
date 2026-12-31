import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig(({ isSsrBuild }) => ({
  base: "./",
  plugins: [react(), tailwindcss()],
  worker: { format: "es" },
  // During development the page comes from Vite and the model from `npm start`
  server: { proxy: { "/api": "http://127.0.0.1:8787" } },
  build: { target: "es2022", chunkSizeWarningLimit: 900, copyPublicDir: !isSsrBuild },
  // Server and benchmark bundles carry their dependencies, so they run without node_modules
  ...(isSsrBuild ? { ssr: { noExternal: true } } : {}),
  test: { include: ["tests/**/*.test.ts"], testTimeout: 60000 },
}));
