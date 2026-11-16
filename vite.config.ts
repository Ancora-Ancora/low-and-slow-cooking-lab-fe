/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { pwaOptions } from "./pwa.config.ts";
import { answerBadGateway } from "./vite-proxy.ts";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), VitePWA(pwaOptions)],
  server: {
    port: 5173,
    proxy: {
      // A leading "^" makes Vite treat the key as a RegExp: match /api and
      // /api/..., but not /apifoo.
      "^/api(/|$)": {
        target: process.env.API_PROXY_TARGET ?? "http://localhost:8000",
        configure: (proxy) => proxy.on("error", answerBadGateway),
      },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    // Restore every vi.stubGlobal (e.g. fetch) after each test.
    unstubGlobals: true,
  },
});
