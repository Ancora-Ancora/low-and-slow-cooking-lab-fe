// @vitest-environment node
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const eslint = new ESLint({ cwd: import.meta.dirname });

async function ruleIds(code: string, filePath: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.map((message) => message.ruleId ?? "fatal");
}

describe("eslint config", () => {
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
});
