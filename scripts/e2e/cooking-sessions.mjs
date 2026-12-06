// End-to-end check for the add-cooking-sessions change: recording the same cooking twice gives
// one cook with two sessions, a changed parameter makes the next cook (said before saving), a cook
// edited into another joins it, deleting a cook's only session deletes the cook, untouched values
// in US units still find the cook, and the three parameters share a row on the phone.
// Run it with: pnpm e2e:cooking-sessions
//
// Setup (each in its own shell, Postgres already up):
//   be:  uv run alembic upgrade head
//   be:  uv run oidc-provider-mock --port 9400
//   be:  uv run uvicorn low_and_slow_be.main:app --port 8000
//   fe:  pnpm build
//   fe:  pnpm exec vite preview --port 5173 --strictPort --host 127.0.0.1
//
// The be's PUBLIC_ORIGIN must be the base URL (default http://localhost:5173).
// It signs in with a fresh subject, so it never touches another user's cooks.
// Switching to US units uses the account menu's radio, as a user does.
//
// Env variables:
//   E2E_BASE_URL   app origin (default http://localhost:5173)
//   E2E_CHROMIUM   path to a Chromium or headless-shell binary (required)
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";

const base = process.env.E2E_BASE_URL ?? "http://localhost:5173";
const chromiumPath = process.env.E2E_CHROMIUM;
if (!chromiumPath) {
  console.error("E2E_CHROMIUM is required");
  process.exit(2);
}

const TIMEOUT = 15000;
const TOL = 4; // px
const HEIGHT = 800;

/** Raised after a FAIL line was printed: stops the run, nothing more to report. */
class Stop extends Error {}

const consoleErrors = [];
let expectedGone = null;
let browser = null;

async function run() {
  browser = await chromium.launch({
    executablePath: chromiumPath,
    args: ["--no-sandbox"],
  });
  const context = await browser.newContext({ locale: "en-US" });
  const page = await context.newPage();
  page.setDefaultTimeout(TIMEOUT);
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    // Before sign-in the app asks /api/me and gets its 401.
    if (text.includes("401") && msg.location().url.endsWith("/api/me")) return;
    // The check that asks the be for a deleted cook expects its 404.
    if (
      text.includes("404") &&
      expectedGone !== null &&
      msg.location().url.endsWith(expectedGone)
    ) {
      return;
    }
    consoleErrors.push(text);
  });

  async function check(name, fn) {
    try {
      await fn();
      if (consoleErrors.length > 0) {
        throw new Error(`console errors: ${JSON.stringify(consoleErrors)}`);
      }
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

  const fail = (message) => {
    throw new Error(message);
  };
  const cutUrl = (cutId, cook) =>
    `${base}/cuts/${cutId}${cook === undefined ? "" : `?cook=${cook}`}`;
  const cookingTemp = () =>
    page.getByRole("spinbutton", { name: /^Cooking temperature \(/ });
  const coreTemp = () =>
    page.getByRole("spinbutton", { name: /^Core temperature \(/ });
  const status = () => page.getByRole("status");
  /** The cooking form for a cut, its method and parameters in metric units. */
  async function fillParams({ method, cooking, core, hours, minutes }) {
    await page.getByLabel("Method", { exact: true }).fill(method);
    await cookingTemp().fill(String(cooking));
    await coreTemp().fill(String(core));
    await page.getByRole("spinbutton", { name: "Hours" }).fill(String(hours));
    await page
      .getByRole("spinbutton", { name: "Minutes" })
      .fill(String(minutes));
  }
  const costine = {
    method: "Sous vide",
    cooking: 68,
    core: 60,
    hours: 24,
    minutes: 0,
  };
  const cookRow = (number) =>
    page.locator(`li:has([aria-label="Cook ${number}"])`);
  const sessionLinks = (number) =>
    cookRow(number).locator('a[href*="/sessions/"]');
  const saved = async (cutId, number) => {
    await page.waitForURL(cutUrl(cutId, number));
    await cookRow(number).waitFor();
  };

  let cutId = null;

  await check("sign in", async () => {
    await page.goto(`${base}/`);
    await page.getByRole("link", { name: "Sign in / Sign up" }).click();
    await page.locator("#subject-input").fill(`e2e-sessions-${Date.now()}`);
    await page.locator("#subject-input ~ button").click();
    await page.waitForURL(`${base}/`);
    await page.getByLabel("Search", { exact: true }).waitFor();
    const found = await page.evaluate(async () => {
      const json = async (url) => (await fetch(url)).json();
      const animals = await json("/api/catalog/animals");
      const chart = await json(
        `/api/catalog/charts/${animals[0].charts[0].id}`,
      );
      return { id: chart.cuts[0].id };
    });
    cutId = found.id;
    if (!cutId) fail("no cut found in the catalog");
  });

  await check("record twice gives one cook with two sessions", async () => {
    await page.goto(`${base}/cooks/new?cut=${cutId}`);
    await fillParams(costine);
    await status().getByText("Creates cook 1").waitFor();
    await page.getByRole("button", { name: "Create cook 1" }).click();
    await saved(cutId, 1);
    await page.goto(`${base}/cooks/new?cut=${cutId}`);
    await fillParams(costine);
    await status().getByText("Adds a session to cook 1").waitFor();
    await page.getByRole("button", { name: "Add session to cook 1" }).click();
    await saved(cutId, 1);
    await sessionLinks(1).nth(1).waitFor();
    const count = await sessionLinks(1).count();
    if (count !== 2) fail(`cook 1 lists ${count} sessions, want 2`);
    if ((await page.locator('[aria-label^="Cook "]').count()) !== 1) {
      fail("the cut has more than one cook");
    }
    await page.getByText("×2").waitFor();
  });

  let cook2Edit = null;
  await check(
    "changed core makes cook 2 and the box says so before saving",
    async () => {
      await page.goto(`${base}/cooks/new?cut=${cutId}`);
      await coreTemp().fill("61");
      await status().getByText("Creates cook 2").waitFor();
      await status()
        .getByText("Differs from cook 1 in the core temperature")
        .waitFor();
      if ((await page.locator('[data-changed="true"]').count()) === 0) {
        fail("no field is marked as changed");
      }
      await page.getByRole("button", { name: "Create cook 2" }).click();
      await saved(cutId, 2);
      cook2Edit = await cookRow(2)
        .getByRole("link", { name: "Edit" })
        .getAttribute("href");
      if (!cook2Edit) fail("cook 2 has no Edit link");
    },
  );

  await check("edit cook 2 into cook 1 and join", async () => {
    await page.goto(`${base}${cook2Edit}`);
    await coreTemp().fill("60");
    await status().getByText("Joins cook 1").waitFor();
    await page.getByRole("button", { name: "Join cook 1" }).click();
    await saved(cutId, 1);
    await sessionLinks(1).nth(2).waitFor();
    const count = await sessionLinks(1).count();
    if (count !== 3) fail(`cook 1 lists ${count} sessions, want 3`);
    if ((await page.locator('[aria-label="Cook 2"]').count()) !== 0) {
      fail("cook 2 is still listed");
    }
  });

  await check("delete the only session deletes the cook", async () => {
    await page.goto(`${base}/cooks/new?cut=${cutId}`);
    await coreTemp().fill("55");
    await status()
      .getByText(/^Creates cook \d+$/)
      .waitFor();
    await page.getByRole("button", { name: /^Create cook \d+$/ }).click();
    await page.waitForURL(/\/cuts\/[^?]+\?cook=\d+$/);
    const number = Number(new URL(page.url()).searchParams.get("cook"));
    await cookRow(number).waitFor();
    await sessionLinks(number).first().click();
    await page.waitForURL(/\/cooks\/[^/]+\/sessions\/[^/]+$/);
    const sessionUrl = page.url();
    let message = null;
    page.once("dialog", (dialog) => {
      message = dialog.message();
      void dialog.accept();
    });
    await page.getByRole("button", { name: "Delete" }).click();
    await page.waitForURL(cutUrl(cutId));
    const want = `deleting it deletes cook ${number} too`;
    if (!message?.includes(want)) {
      fail(`confirmation said ${JSON.stringify(message)}, want "${want}"`);
    }
    await cookRow(1).waitFor();
    // The list may show the cook for a moment, until it is refetched.
    await page
      .locator(`[aria-label="Cook ${number}"]`)
      .waitFor({ state: "detached" })
      .catch(() => fail(`cook ${number} is still listed`));
    const cookId = sessionUrl.split("/")[4];
    expectedGone = `/api/cooks/${cookId}`;
    const gone = await page.evaluate(
      async (id) => (await fetch(`/api/cooks/${id}`)).status,
      cookId,
    );
    if (gone !== 404) fail(`the be answers ${gone} for the deleted cook`);
  });

  await check("US units: untouched Cooked again finds the cook", async () => {
    await page.goto(cutUrl(cutId, 1));
    await cookRow(1).waitFor();
    await page.getByRole("button", { name: "Menu" }).click();
    const radio = page.getByRole("radio", { name: "US (°F, lb)" });
    const patched = page.waitForResponse(
      (res) =>
        res.url().endsWith("/api/me") && res.request().method() === "PATCH",
    );
    await radio.click();
    if (!(await patched).ok()) fail("units were not saved");
    await page.goto(cutUrl(cutId, 1));
    await cookRow(1).waitFor();
    await cookRow(1).getByRole("link", { name: "Cooked again" }).click();
    await page.waitForURL(/\/cooks\/new\?cut=.*&from=/);
    await page
      .getByRole("spinbutton", { name: /^Cooking temperature \(°F\)/ })
      .waitFor();
    await status().getByText("Adds a session to cook 1").waitFor();
    await page.getByRole("button", { name: "Add session to cook 1" }).click();
    await saved(cutId, 1);
    await sessionLinks(1).nth(3).waitFor();
    const count = await sessionLinks(1).count();
    if (count !== 4) fail(`cook 1 lists ${count} sessions, want 4`);
    if ((await page.locator('[aria-label^="Cook "]').count()) !== 1) {
      fail("a second cook appeared");
    }
  });

  await check("parameters on one row at 375 px", async () => {
    await page.setViewportSize({ width: 375, height: HEIGHT });
    await page.goto(`${base}/cooks/new?cut=${cutId}`);
    await cookingTemp().waitFor();
    const cells = await page.locator("[data-params-row] > *").all();
    if (cells.length !== 3) fail(`${cells.length} parameter fields, want 3`);
    const tops = [];
    for (const cell of cells) {
      const b = await cell.boundingBox();
      if (!b) fail("a parameter field has no box (not rendered)");
      tops.push(b.y);
    }
    if (Math.max(...tops) - Math.min(...tops) > TOL) {
      fail(`field tops differ: ${tops.map((y) => Math.round(y)).join(", ")}`);
    }
  });
}

try {
  await run();
  console.log("all checks passed");
} catch (error) {
  if (!(error instanceof Stop)) console.error(error);
  process.exitCode = 1;
} finally {
  await browser?.close();
}
