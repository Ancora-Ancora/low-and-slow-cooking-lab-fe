// @vitest-environment node
import { ESLint } from "eslint";
import { beforeAll, describe, expect, it } from "vitest";

const eslint = new ESLint({ cwd: import.meta.dirname });

// The first lint loads the config and plugins and has typescript-eslint's
// projectService build the TypeScript program: about 2 s idle, and more than
// the 5 s per-test default under load. Pay it once here, with its own budget.
const COLD_START_TIMEOUT_MS = 30_000;

async function ruleIds(code: string, filePath: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.map((message) => message.ruleId ?? "fatal");
}

describe("eslint config", () => {
  beforeAll(async () => {
    await ruleIds("export {};\n", "src/app/queryClient.ts");
  }, COLD_START_TIMEOUT_MS);

  it("reports a floating promise in app code", async () => {
    const code = "export function load(): void {\n  fetch('/api/health');\n}\n";

    expect(await ruleIds(code, "src/app/queryClient.ts")).toContain(
      "@typescript-eslint/no-floating-promises",
    );
  });

  it("lints node scripts with node globals", async () => {
    const code = "console.log(process.argv);\nconsole.log(undefinedName);\n";

    expect(await ruleIds(code, "scripts/gen-api.mjs")).toEqual(["no-undef"]);
  });

  it("gives root config files node globals, not browser ones", async () => {
    const code = "export const a = process.env.X;\nexport const b = window;\n";

    expect(await ruleIds(code, "eslint.config.js")).toEqual(["no-undef"]);
  });

  it("reports a hard-coded JSX string", async () => {
    const code = "export function Hi() {\n  return <p>Hello</p>;\n}\n";

    expect(await ruleIds(code, "src/app/NotFound.tsx")).toContain(
      "i18next/no-literal-string",
    );
  });

  it("reports a manual vi.unstubAllGlobals in a test", async () => {
    const code =
      'import { afterEach, vi } from "vitest";\nafterEach(() => {\n  vi.unstubAllGlobals();\n});\n';

    expect(await ruleIds(code, "src/app/router.test.tsx")).toContain(
      "no-restricted-properties",
    );
  });
});
