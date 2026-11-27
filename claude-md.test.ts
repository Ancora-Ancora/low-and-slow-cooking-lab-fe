// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = import.meta.dirname;

/** The `## <title>` section of CLAUDE.md, up to the next `## ` heading. */
function section(title: string): string {
  const text = readFileSync(join(root, "CLAUDE.md"), "utf8");
  const start = text.indexOf(`## ${title}\n`);
  if (start === -1) return "";
  const end = text.indexOf("\n## ", start + 1);
  return end === -1 ? text.slice(start) : text.slice(start, end);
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
  const layout = section("Layout");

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

describe("CLAUDE.md CI", () => {
  it("documents the workflow, the read token and the merge gate", () => {
    const ci = section("CI");
    const missing = [
      ".github/workflows/ci.yml",
      "BE_READ_TOKEN",
      "https://github.com/settings/personal-access-tokens/new",
      "Contents: Read-only",
      "gh secret set BE_READ_TOKEN",
      "gh pr checks",
      "--watch",
      "nightly",
    ].filter((needed) => !ci.includes(needed));

    expect(ci).not.toBe("");
    expect(missing).toEqual([]);
  });

  it("names no deploy key", () => {
    const ci = section("CI");
    const found = ["BE_DEPLOY_KEY", "ssh-keygen", "deploy-key"].filter((word) =>
      ci.includes(word),
    );

    expect(found).toEqual([]);
  });

  it("runs only commands that ## Commands lists", () => {
    // "the same commands as `## Commands`: `a`, `b`, ..." must be true of each one.
    const ci = section("CI");
    const listed =
      ci.match(/same commands as `## Commands`: (.*?)\./)?.[1] ?? "";
    const quoted = [...listed.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
    const commands = section("Commands");

    expect(quoted.length).toBeGreaterThan(0);
    expect(
      quoted.filter((command) => !commands.includes(`\`${command}\``)),
    ).toEqual([]);
  });

  it("is named in the Layout bullet of claude-md.test.ts", () => {
    const bullet = section("Layout")
      .split("\n")
      .find((line) => line.startsWith("- `claude-md.test.ts`"));

    expect(bullet).toContain("`## CI`");
  });

  it("describes the per-commit concurrency group of non-PR runs", () => {
    // ci.yml keys non-PR runs on github.sha: one group per commit, not one per run.
    const ci = section("CI");

    expect(ci).not.toContain("their own group");
    expect(ci).toContain("one group per commit");
  });
});
