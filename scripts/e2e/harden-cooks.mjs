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
import { tmpdir } from "node:os";
import { join } from "node:path";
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
const searchField = (page) => page.getByLabel("Search", { exact: true });
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// A cut link reads "<number> · <name>".
const plainName = (text) => text.replace(/^\s*\d+\s*·\s*/, "").trim();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Raised after a FAIL line was printed: stops the run, nothing more to report. */
class Stop extends Error {}

const consoleErrors = [];
let stopped = false; // the be was stopped by this script and not yet restarted
let browser = null;

async function run() {
  browser = await chromium.launch({
    executablePath: chromiumPath,
    args: ["--no-sandbox"],
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(TIMEOUT);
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
        const shot = join(
          tmpdir(),
          `e2e-fail-${name.replace(/\W+/g, "-")}.png`,
        );
        await page.screenshot({ path: shot });
        console.log(`screenshot: ${shot}`);
      } catch {
        // the page may be gone
      }
      throw new Stop();
    }
  }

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
    await cuts.first().click();
    await page.getByLabel("Method").fill("Smoker");
    await page.getByLabel("Rating: 4 of 5").check({ force: true });
    await page.getByRole("button", { name: "Save" }).click();
    await page.waitForURL(/\/cooks\/[^/]+$/);
    await page.getByRole("img", { name: "Rating: 4 of 5" }).waitFor();
  });

  await check("cooked again without a rating", async () => {
    const flames = page.getByRole("img", { name: /Rating: \d of 5/ });
    await page.getByRole("button", { name: "Cooked again" }).click();
    await page.getByText("No rating").click();
    await page.getByRole("button", { name: "Confirm" }).click();
    await page
      .getByRole("heading", { name: "Cooked again" })
      .waitFor({ state: "detached" });
    // The cook page is shown again, with its facts and without flames.
    await page.getByRole("link", { name: cutName, exact: true }).waitFor();
    await page.getByText("Last cooked", { exact: true }).waitFor();
    if ((await flames.count()) !== 0) throw new Error("flames after confirm");
    // The stored value, not the optimistic one.
    await page.reload();
    await page.getByRole("link", { name: cutName, exact: true }).waitFor();
    if ((await flames.count()) !== 0) throw new Error("flames after reload");
  });

  await check("edit keeps the typed method through Change cut", async () => {
    await page.getByRole("link", { name: "Edit" }).click();
    await page.getByLabel("Method").fill("Kettle grill");
    await page.getByLabel("Notes").fill("kept");
    await page.getByRole("link", { name: "Change cut" }).click();
    await page.waitForURL(/\/animals/);
    await page.locator("ul li a").first().click(); // same animal
    const cuts = page.getByRole("list", { name: /./ }).locator("li a");
    await cuts.nth(1).waitFor();
    otherCutName = plainName(await cuts.nth(1).innerText());
    if (cutName === otherCutName) throw new Error("picked the same cut");
    await cuts.nth(1).click();
    await page.waitForURL(/\/cooks\/[^/]+\/edit/);
    await page.getByText(otherCutName, { exact: true }).first().waitFor();
    const method = await page.getByLabel("Method").inputValue();
    if (method !== "Kettle grill") {
      throw new Error(`method was not kept: "${method}"`);
    }
    if ((await page.getByLabel("Notes").inputValue()) !== "kept") {
      throw new Error("notes were not kept");
    }
    await page.getByRole("button", { name: "Save" }).click();
    await page.waitForURL(/\/cooks\/[^/]+$/);
    await page.getByRole("link", { name: otherCutName, exact: true }).waitFor();
    await page.getByText("Kettle grill", { exact: true }).first().waitFor();
    await page.getByText("kept", { exact: true }).waitFor();
  });

  await check("search kept on back", async () => {
    await page.goto(`${base}/`);
    await searchField(page).fill(otherCutName);
    const card = page.getByRole("link", {
      name: new RegExp(escapeRegExp(otherCutName)),
    });
    await card.first().waitFor();
    await card.first().click();
    await page.waitForURL(/\/cooks\/[^/]+$/);
    await page.goBack();
    await searchField(page).waitFor();
    const deadline = Date.now() + TIMEOUT;
    let kept = await searchField(page).inputValue();
    while (kept !== otherCutName && Date.now() < deadline) {
      await sleep(200);
      kept = await searchField(page).inputValue();
    }
    if (kept !== otherCutName) throw new Error(`search holds "${kept}"`);
  });

  await check("service unreachable and retry", async () => {
    stopped = true;
    execSync(beStop, { stdio: "inherit" });
    await page.goto(`${base}/`);
    await page
      .getByRole("heading", { name: "Service unreachable" })
      .waitFor({ timeout: 30000 });
    execSync(beStart, { stdio: "inherit" });
    stopped = false;
    await waitForHealth();
    await page.getByRole("button", { name: "Retry" }).click();
    await searchField(page).waitFor();
  });
}

async function waitForHealth() {
  const deadline = Date.now() + 60000;
  for (;;) {
    try {
      const res = await fetch(`${base}/api/health`, {
        signal: AbortSignal.timeout(5000),
      });
      if (res.status === 200) return;
    } catch {
      // not up yet
    }
    if (Date.now() > deadline) throw new Error("be did not come back");
    await sleep(500);
  }
}

try {
  await run();
} catch (error) {
  if (!(error instanceof Stop)) console.log(`FAIL run: ${String(error)}`);
  process.exitCode = 1;
} finally {
  if (stopped) {
    console.log("restarting the be");
    try {
      execSync(beStart, { stdio: "inherit" });
      await waitForHealth();
    } catch (error) {
      console.log(`FAIL restart: ${String(error)}`);
      process.exitCode = 1;
    }
  }
  if (browser) await browser.close();
}
