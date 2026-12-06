// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// jsdom applies no CSS Modules, so the look of a link styled as a button is
// pinned on the stylesheet: an anchor keeps the browser's underline unless the
// rule resets it, and it would then differ from the button beside it.
const rule = (relative: string, selector: string): string => {
  const css = readFileSync(
    fileURLToPath(new URL(relative, import.meta.url)),
    "utf8",
  );
  const match = new RegExp(`\\.${selector}\\s*\\{([^}]*)\\}`).exec(css);
  if (!match) throw new Error(`no .${selector} rule in ${relative}`);
  return match[1];
};

const COOKS = "./src/features/cooks/components";

describe("links styled as buttons", () => {
  it.each([
    [`${COOKS}/SessionPage.module.css`, "action"],
    [`${COOKS}/CookingFormPage.module.css`, "cancel"],
    [`${COOKS}/CookFormPage.module.css`, "cancel"],
  ])("%s .%s has no underline", (file, selector) => {
    expect(rule(file, selector)).toMatch(/text-decoration:\s*none/);
  });
});
