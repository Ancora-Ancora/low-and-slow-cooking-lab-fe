// End-to-end check for the harden-cooks change: cooks create, "Cooked again" without a rating,
// edit with "Change cut", search kept on back, and the "Service unreachable" retry page.
// Run it with: pnpm e2e:harden-cooks
//
// Setup (each in its own shell, Postgres already up):
//   be:  uv run alembic upgrade head
//   be:  uv run oidc-provider-mock --port 9400
//   be:  uv run uvicorn low_and_slow_be.main:app --port 8000
//   fe:  pnpm build
//   fe:  pnpm exec vite preview --port 5173 --strictPort --host 127.0.0.1
//
// The be's PUBLIC_ORIGIN must be the base URL (default http://localhost:5173).
//
// Env variables:
//   E2E_BASE_URL   app origin (default http://localhost:5173)
//   E2E_CHROMIUM   path to a Chromium or headless-shell binary (required)
//   E2E_BE_STOP    shell command that stops the be on port 8000 (required)
//   E2E_BE_START   shell command that starts it again, returning at once (required)
import { execSync } from "node:child_process";
import { chromium } from "playwright-core";

const base = process.env.E2E_BASE_URL ?? "http://localhost:5173";
const chromiumPath = process.env.E2E_CHROMIUM;
const beStop = process.env.E2E_BE_STOP;
const beStart = process.env.E2E_BE_START;
if (!chromiumPath || !beStop || !beStart) {
  console.error("E2E_CHROMIUM, E2E_BE_STOP and E2E_BE_START are required");
  process.exit(2);
}

const TIMEOUT = 15000;
const browser = await chromium.launch({
  executablePath: chromiumPath,
  args: ["--no-sandbox"],
});
const page = await browser.newPage();
page.setDefaultTimeout(TIMEOUT);

const consoleErrors = [];
page.on("console", (msg) => {
  if (msg.type() === "error") consoleErrors.push(msg.text());
});

async function check(name, fn) {
  try {
    await fn();
    console.log(`ok ${name}`);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.log(`FAIL ${name}: ${reason.split("\n")[0]}`);
    console.log(`console errors: ${JSON.stringify(consoleErrors)}`);
    try {
      const shot = `e2e-fail-${name.replace(/\W+/g, "-")}.png`;
      await page.screenshot({ path: shot });
      console.log(`screenshot: ${shot}`);
    } catch {
      // the page may be gone
    }
    await browser.close();
    process.exit(1);
  }
}

// A cut link reads "<number> · <name>".
const plainName = (text) => text.replace(/^\s*\d+\s*·\s*/, "").trim();

let cutName = "";
let otherCutName = "";

await check("sign in", async () => {
  await page.goto(`${base}/`);
  await page.getByRole("link", { name: "Sign in / Sign up" }).click();
  await page.locator("#subject-input").fill(`e2e-${Date.now()}`);
  await page.locator("#subject-input ~ button").click();
  await page.waitForURL(`${base}/`);
  await page.getByRole("link", { name: "New cook" }).first().waitFor();
});

await check("create a cook", async () => {
  await page.getByRole("link", { name: "New cook" }).first().click();
  await page.locator("ul li a").first().click(); // first animal
  const cuts = page.getByRole("list", { name: /./ }).locator("li a");
  await cuts.first().waitFor();
  cutName = plainName(await cuts.first().innerText());
  otherCutName = plainName(await cuts.nth(1).innerText());
  await cuts.first().click();
  await page.getByLabel("Method").fill("Smoker");
  await page.getByLabel("Rating: 4 of 5").check({ force: true });
  await page.getByRole("button", { name: "Save" }).click();
  await page.waitForURL(/\/cooks\/[^/]+$/);
  await page.getByRole("img", { name: "Rating: 4 of 5" }).waitFor();
});

await check("cooked again without a rating", async () => {
  await page.getByRole("button", { name: "Cooked again" }).click();
  await page.getByText("No rating").click();
  await page.getByRole("button", { name: "Confirm" }).click();
  await page.getByRole("button", { name: "Confirm" }).waitFor({
    state: "detached",
  });
  await page.getByRole("img", { name: /Rating: \d of 5/ }).waitFor({
    state: "detached",
  });
});

await check("edit keeps the notes through Change cut", async () => {
  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByLabel("Notes").fill("kept");
  await page.getByRole("link", { name: "Change cut" }).click();
  await page.waitForURL(/\/animals/);
  await page.locator("ul li a").first().click(); // same animal
  const cuts = page.getByRole("list", { name: /./ }).locator("li a");
  await cuts.nth(1).waitFor();
  otherCutName = plainName(await cuts.nth(1).innerText());
  await cuts.nth(1).click();
  await page.waitForURL(/\/cooks\/[^/]+\/edit/);
  await page.getByText(otherCutName).first().waitFor();
  if ((await page.getByLabel("Notes").inputValue()) !== "kept") {
    throw new Error("notes were not kept");
  }
  await page.getByRole("button", { name: "Save" }).click();
  await page.waitForURL(/\/cooks\/[^/]+$/);
  if (cutName === otherCutName) throw new Error("cut did not change");
});

await check("search kept on back", async () => {
  await page.goto(`${base}/`);
  const search = page.getByLabel("Search", { exact: true });
  await search.fill(otherCutName);
  const card = page.getByRole("link", { name: new RegExp(otherCutName) });
  await card.first().waitFor();
  await card.first().click();
  await page.waitForURL(/\/cooks\/[^/]+$/);
  await page.goBack();
  await page.getByLabel("Search", { exact: true }).waitFor();
  const kept = await page.getByLabel("Search", { exact: true }).inputValue();
  if (kept !== otherCutName) throw new Error(`search holds "${kept}"`);
});

await check("service unreachable and retry", async () => {
  execSync(beStop, { stdio: "inherit" });
  await page.goto(`${base}/`);
  await page
    .getByRole("heading", { name: "Service unreachable" })
    .waitFor({ timeout: 30000 });
  execSync(beStart, { stdio: "inherit" });
  const deadline = Date.now() + 60000;
  for (;;) {
    try {
      const res = await fetch(`${base}/api/health`);
      if (res.status === 200) break;
    } catch {
      // not up yet
    }
    if (Date.now() > deadline) throw new Error("be did not come back");
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  await page.getByRole("button", { name: "Retry" }).click();
  await page.getByLabel("Search", { exact: true }).waitFor();
});

await browser.close();
