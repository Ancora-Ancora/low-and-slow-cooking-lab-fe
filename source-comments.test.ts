// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = join(import.meta.dirname, "src");

describe("source comments", () => {
  it("never point at build notes that are not in the repo", () => {
    const pointers = readdirSync(src, { recursive: true, encoding: "utf8" })
      .filter((path) => /\.tsx?$/.test(path) && !path.endsWith(".d.ts"))
      .flatMap((path) =>
        readFileSync(join(src, path), "utf8")
          .split("\n")
          .flatMap((line, i) =>
            /Review Focus \d|ruling R\d/.test(line) ? [`${path}:${i + 1}`] : [],
          ),
      );

    expect(pointers).toEqual([]);
  });
});
