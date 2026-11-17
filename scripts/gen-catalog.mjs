import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { format } from "prettier";

const source =
  process.env.CATALOG_JSON ?? "../low-and-slow-cooking-lab-be/catalog.json";
const target = new URL(
  "../src/features/catalog/drawings/catalog-areas.json",
  import.meta.url,
);
const check = process.argv.includes("--check");

let catalog;
try {
  catalog = JSON.parse(readFileSync(resolve(process.cwd(), source), "utf8"));
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(
    `cannot read catalog from ${source}: ${message.split("\n")[0]}`,
  );
  process.exit(2);
}

const areas = {};
for (const chart of catalog.charts) {
  areas[chart.id] = chart.cuts
    .filter((cut) => cut.has_area)
    .map((cut) => cut.number)
    .sort((a, b) => a - b);
}
const output = await format(JSON.stringify(areas), { parser: "json" });

if (check) {
  let current = "";
  try {
    current = readFileSync(target, "utf8");
  } catch {
    // a missing file counts as stale
  }
  if (current !== output) {
    console.error("catalog-areas.json is stale: run pnpm gen:catalog");
    process.exit(1);
  }
} else {
  mkdirSync(new URL(".", target), { recursive: true });
  writeFileSync(target, output);
}
