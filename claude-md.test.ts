// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = import.meta.dirname;

function layoutSection(): string {
  const text = readFileSync(join(root, "CLAUDE.md"), "utf8");
  const start = text.indexOf("## Layout");
  const end = text.indexOf("\n## ", start + 1);
  return text.slice(start, end);
}

function modules(dir: string): string[] {
  return readdirSync(join(root, dir), { recursive: true, encoding: "utf8" })
    .filter((path) => /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path))
    .map((path) =>
      path
        .split("/")
        .pop()!
        .replace(/\.tsx?$/, ""),
    );
}

function entries(dir: string): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true })
    .filter((entry) => !/\.test\.tsx?$|\.module\.css$/.test(entry.name))
    .map((entry) => entry.name);
}

describe("CLAUDE.md Layout", () => {
  const layout = layoutSection();

  it("names every feature folder", () => {
    const missing = entries("src/features").filter(
      (name) => !layout.includes(`features/${name}/`),
    );

    expect(missing).toEqual([]);
  });

  it("names every module of the cooks feature", () => {
    const missing = modules("src/features/cooks").filter(
      (name) => !new RegExp(`\\b${name}\\b`).test(layout),
    );

    expect(missing).toEqual([]);
  });

  it("names every app module", () => {
    const missing = entries("src/app").filter((name) => !layout.includes(name));

    expect(missing).toEqual([]);
  });

  it("names every shared entry", () => {
    const missing = entries("src/shared").filter(
      (name) => !layout.includes(name),
    );

    expect(missing).toEqual([]);
  });
});
