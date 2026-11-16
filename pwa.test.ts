// @vitest-environment node
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "vite";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { pwaOptions } from "./pwa.config.ts";

interface Icon {
  sizes: string;
  purpose?: string;
}
interface Manifest {
  display: string;
  start_url: string;
  icons: Icon[];
}

describe("installable app", () => {
  let outDir = "";

  beforeAll(async () => {
    outDir = await mkdtemp(join(tmpdir(), "lsl-pwa-"));
    await build({ build: { outDir, emptyOutDir: true }, logLevel: "silent" });
  }, 60_000);

  afterAll(async () => {
    if (outDir) await rm(outDir, { recursive: true, force: true });
  });

  test("manifest is published", async () => {
    const manifest = JSON.parse(
      await readFile(join(outDir, "manifest.webmanifest"), "utf8"),
    ) as Manifest;
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    const sizes = manifest.icons.map((icon) => icon.sizes);
    expect(sizes).toContain("192x192");
    expect(sizes).toContain("512x512");
    expect(
      manifest.icons.some((icon) => icon.purpose?.includes("maskable")),
    ).toBe(true);
    const html = await readFile(join(outDir, "index.html"), "utf8");
    expect(html).toContain('rel="manifest"');
    expect(html).toContain("manifest.webmanifest");
  });

  test("no route serves /api from the cache", () => {
    const { workbox } = pwaOptions;
    const deny = workbox?.navigateFallbackDenylist ?? [];
    expect(deny.some((re) => re.test("/api/health"))).toBe(true);
    expect(deny.some((re) => re.test("/api/me"))).toBe(true);
    expect(workbox?.runtimeCaching).toBeUndefined();
  });
});
