// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";

interface Step {
  name?: string;
  uses?: string;
  run?: string;
  with?: Record<string, unknown>;
  env?: Record<string, string>;
  "working-directory"?: string;
  "continue-on-error"?: unknown;
  if?: unknown;
}

interface Workflow {
  name: string;
  on: Record<string, unknown>;
  concurrency: Record<string, unknown>;
  permissions: Record<string, unknown>;
  jobs: Record<
    string,
    {
      "runs-on": string;
      "timeout-minutes": number;
      "continue-on-error"?: unknown;
      if?: unknown;
      permissions?: unknown;
      defaults?: { run?: { "working-directory"?: string } };
      steps: Step[];
    }
  >;
}

const workflow = parse(
  readFileSync(join(import.meta.dirname, ".github/workflows/ci.yml"), "utf8"),
) as Workflow;
const job = workflow.jobs.checks;
const steps = job.steps;

function indexOfUses(prefix: string): number {
  return steps.findIndex((step) => step.uses?.startsWith(prefix));
}

describe("CI workflow", () => {
  it("runs on pull requests, develop, on demand and nightly", () => {
    const on = workflow.on as Record<string, { branches?: string[] }>;

    expect(Object.keys(on).sort()).toEqual(
      ["pull_request", "push", "schedule", "workflow_dispatch"].sort(),
    );
    expect(on.pull_request.branches).toEqual(["develop"]);
    expect(on.push).toEqual({ branches: ["develop"] });
    expect(on.schedule).toEqual([{ cron: "17 3 * * *" }]);
  });

  it("cancels superseded pull request runs only", () => {
    expect(workflow.concurrency).toEqual({
      group: "ci-${{ github.event.pull_request.number || github.sha }}",
      "cancel-in-progress": "${{ github.event_name == 'pull_request' }}",
    });
  });

  it("has one job with a fixed runner, a time limit and read-only access", () => {
    expect(workflow.name).toBe("CI");
    expect(Object.keys(workflow.jobs)).toEqual(["checks"]);
    expect(job["runs-on"]).toBe("ubuntu-24.04");
    expect(job["timeout-minutes"]).toBe(15);
    expect(workflow.permissions).toEqual({ contents: "read" });
    expect(steps.filter((step) => "continue-on-error" in step)).toEqual([]);
  });

  it("cannot skip a check quietly", () => {
    expect("continue-on-error" in job).toBe(false);
    expect("if" in job).toBe(false);
    expect("permissions" in job).toBe(false);
    expect(steps.filter((step) => "if" in step)).toEqual([]);
  });

  it("checks out fe and the be's develop side by side", () => {
    const checkouts = steps.filter(
      (step) => step.uses === "actions/checkout@v7",
    );

    expect(checkouts.map((step) => step.with)).toContainEqual({
      path: "fe",
      "persist-credentials": false,
    });
    expect(checkouts.map((step) => step.with)).toContainEqual({
      repository: "Ancora-Ancora/low-and-slow-cooking-lab-be",
      ref: "develop",
      path: "be",
      "persist-credentials": false,
      token: "${{ secrets.BE_READ_TOKEN }}",
    });
    expect(steps.filter((step) => step.with && "ssh-key" in step.with)).toEqual(
      [],
    );
    expect(checkouts).toHaveLength(2);
  });

  it("sets up pnpm from package.json before node", () => {
    const pnpm = indexOfUses("pnpm/action-setup@v6");
    const node = indexOfUses("actions/setup-node@v7");

    expect(pnpm).toBeGreaterThanOrEqual(0);
    expect(node).toBeGreaterThan(pnpm);
    expect(
      steps
        .map((step, index) =>
          step.uses === "actions/checkout@v7" ? index : -1,
        )
        .filter((index) => index >= 0)
        .every((index) => index < pnpm),
    ).toBe(true);
    expect(steps[pnpm].with).toEqual({ package_json_file: "fe/package.json" });
    expect(steps[node].with).toEqual({
      "node-version-file": "fe/.nvmrc",
      cache: "pnpm",
      "cache-dependency-path": "fe/pnpm-lock.yaml",
    });
  });

  it("runs every check in fe, in order", () => {
    const runs = steps.filter((step) => step.run !== undefined);
    expect(job.defaults?.run?.["working-directory"]).toBe("fe");
    expect(
      runs.filter(
        (step) =>
          "working-directory" in step && step["working-directory"] !== "fe",
      ),
    ).toEqual([]);
    expect(runs.map((step) => step.run)).toEqual([
      "pnpm install --frozen-lockfile",
      "pnpm format:check",
      "pnpm lint",
      "pnpm test",
      "pnpm build",
      "pnpm gen:api:check",
      "pnpm gen:catalog:check",
    ]);
    expect(runs[5].env).toEqual({ API_SCHEMA: "../be/openapi.json" });
    expect(runs[6].env).toEqual({ CATALOG_JSON: "../be/catalog.json" });
  });
});
