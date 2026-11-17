import type { VitePWAOptions } from "vite-plugin-pwa";

// No runtimeCaching: only the app shell is precached, so no /api response is
// ever kept for offline use. Navigations to /api/ are never answered with the
// cached index.html.
export const pwaOptions: Partial<VitePWAOptions> = {
  registerType: "autoUpdate",
  strategies: "generateSW",
  includeAssets: ["favicon.svg", "apple-touch-icon-180x180.png"],
  workbox: {
    navigateFallback: "/index.html",
    navigateFallbackDenylist: [/^\/api\//],
  },
  manifest: {
    name: "Low & Slow Cooking Lab",
    short_name: "Low & Slow",
    display: "standalone",
    start_url: "/",
    // Same values as the dark and light backgrounds in src/app/theme.css.
    theme_color: "#1c1917",
    background_color: "#fdf8f0",
    icons: [
      { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
      { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
      {
        src: "maskable-icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  },
};
