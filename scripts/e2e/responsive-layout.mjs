// End-to-end check for the add-responsive-layout change: the wide frame, the header and menu
// navigation, the home in two columns with a card grid, and the chart beside the cut list.
// Run it with: pnpm e2e:responsive-layout
//
// Setup (each in its own shell, Postgres already up):
//   be:  uv run alembic upgrade head
//   be:  uv run oidc-provider-mock --port 9400
//   be:  uv run uvicorn low_and_slow_be.main:app --port 8000
//   fe:  pnpm build
//   fe:  pnpm exec vite preview --port 5173 --strictPort --host 127.0.0.1
//
// The be's PUBLIC_ORIGIN must be the base URL (default http://localhost:5173).
// Sizes assume the default 16px root: 30rem = 480px, 64rem = 1024px, 75rem = 1200px.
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
const TOL = 1; // px
const REM = 16;
const HEIGHT = 800;

/** Raised after a FAIL line was printed: stops the run, nothing more to report. */
class Stop extends Error {}

const consoleErrors = [];
let browser = null;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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

  const fmt = (n) => Math.round(n * 10) / 10;
  const box = async (locator) => {
    const b = await locator.boundingBox();
    if (!b) throw new Error("element has no box (not rendered)");
    return b;
  };
  const view = (width) => page.setViewportSize({ width, height: HEIGHT });
  const headerNav = () =>
    page.locator("header").getByRole("link", {
      name: /^(My cooks|Browse cuts)$/,
    });
  const menuToggle = () => page.getByRole("button", { name: "Menu" });
  const cards = () => page.locator("main li:has(a[href^='/cuts/'])");
  const cardTops = async () => {
    const out = [];
    for (const card of await cards().all()) out.push((await box(card)).y);
    return out;
  };
  const near = (a, b) => Math.abs(a - b) <= TOL;
  // The frame is the header's parent; its computed max-width is verified,
  // so a layout that stops constraining it cannot pass by coincidence.
  const frameInfo = async () => {
    const info = await page.locator("header").evaluate((header) => {
      const frame = header.parentElement;
      const r = frame.getBoundingClientRect();
      return {
        x: r.x,
        width: r.width,
        maxWidth:
          header.ownerDocument.defaultView.getComputedStyle(frame).maxWidth,
      };
    });
    return { ...info, maxPx: parseFloat(info.maxWidth) };
  };
  const checkFrame = async (viewport, expectedMax) => {
    const f = await frameInfo();
    if (!near(f.maxPx, expectedMax)) {
      throw new Error(
        `frame max-width is ${f.maxWidth}, want ${expectedMax}px`,
      );
    }
    const want = Math.min(expectedMax, viewport);
    if (!near(f.width, want)) {
      throw new Error(`frame is ${fmt(f.width)}px wide, want ${want}px`);
    }
    const right = viewport - (f.x + f.width);
    if (!near(f.x, right)) {
      throw new Error(`not centred: ${fmt(f.x)}px left, ${fmt(right)}px right`);
    }
    return f;
  };
  // Every child of main: width and centring inside the frame.
  const checkContent = async (frame, wantWidth, mustBeNarrower) => {
    const children = await page.locator("main > *").all();
    if (children.length === 0) throw new Error("main is empty");
    const frameCentre = frame.x + frame.width / 2;
    for (const child of children) {
      const b = await box(child);
      if (!near(b.width, wantWidth)) {
        throw new Error(
          `main child is ${fmt(b.width)}px wide, want ${wantWidth}px`,
        );
      }
      if (!near(b.x + b.width / 2, frameCentre)) {
        throw new Error(
          `main child centre ${fmt(b.x + b.width / 2)}, frame ${fmt(frameCentre)}`,
        );
      }
      if (mustBeNarrower && frame.width <= b.width) {
        throw new Error(`frame ${fmt(frame.width)}px not wider than content`);
      }
    }
  };
  const scrollMetrics = () =>
    page.evaluate(
      "({ scrollY: window.scrollY, doc: document.documentElement.scrollHeight, vh: window.innerHeight })",
    );
  const scrollDown = async () => {
    const before = await scrollMetrics();
    if (before.doc <= before.vh + TOL) {
      throw new Error(
        `page does not scroll: ${before.doc}px in ${before.vh}px`,
      );
    }
    await page.mouse.move(10, 10);
    await page.mouse.wheel(0, 100000);
    await page.waitForFunction("window.scrollY > 0");
    // wait until the scroll position stops moving
    let last = -1;
    for (let i = 0; i < 50; i++) {
      const now = (await scrollMetrics()).scrollY;
      if (now === last) break;
      last = now;
      await sleep(100);
    }
    const after = await scrollMetrics();
    if (after.scrollY <= 0) throw new Error("page did not scroll");
    return after;
  };
  const sameRow = (a, b) => Math.abs(a - b) <= TOL;
  const waitCards = async (count) => {
    const deadline = Date.now() + TIMEOUT;
    while ((await cards().count()) !== count) {
      if (Date.now() > deadline) throw new Error(`not ${count} cards`);
      await sleep(100);
    }
  };
  const home = async (width, order) => {
    await view(width);
    await page.goto(`${base}/`);
    await page.getByLabel("Search", { exact: true }).waitFor();
    if (order) await page.getByLabel(order, { exact: true }).check();
    await waitCards(6);
    // Custom order swaps the card grid for the sortable list: wait for the swap.
    const moves = page.getByRole("button", { name: /^Move up:/ });
    const deadline = Date.now() + TIMEOUT;
    while (order && (await moves.count()) > 0 !== (order === "Custom")) {
      if (Date.now() > deadline) throw new Error("list did not settle");
      await sleep(100);
    }
    await waitCards(6);
  };

  let displayName = "";
  let cookId = "";
  let sessionId = "";
  let beefId = "";

  await check("sign in and seed six cooks over three animals", async () => {
    await page.goto(`${base}/`);
    await page.getByRole("link", { name: "Sign in / Sign up" }).click();
    await page.locator("#subject-input").fill(`e2e-resp-${Date.now()}`);
    await page.locator("#subject-input ~ button").click();
    await page.waitForURL(`${base}/`);
    await page.getByLabel("Search", { exact: true }).waitFor();
    const seeded = await page.evaluate(async () => {
      const json = async (url) => (await fetch(url)).json();
      const me = await json("/api/me");
      const animals = await json("/api/catalog/animals");
      const recorded = [];
      const chosen = animals.slice(0, 3);
      for (const animal of chosen) {
        const chart = await json(`/api/catalog/charts/${animal.charts[0].id}`);
        for (const cut of chart.cuts.slice(0, 2)) {
          // Distinct parameters per cooking, or they collapse into one cook's sessions.
          const res = await fetch("/api/cooks/cookings", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              cut_id: cut.id,
              method: "Smoker",
              cooking_temperature_c: 100 + recorded.length,
              core_temperature_c: 90,
              cooking_time_min: 300,
              day: "2026-11-20",
            }),
          });
          if (!res.ok) throw new Error(`seed cooking: ${res.status}`);
          const body = await res.json();
          recorded.push({ cook: body.cook.id, session: body.session.id });
        }
      }
      const beef = animals.find((a) => a.names.en === "Beef");
      return {
        name: me.display_name,
        cookId: recorded[0]?.cook,
        sessionId: recorded[0]?.session,
        beef: beef?.id ?? "",
        count: recorded.length,
      };
    });
    if (seeded.count !== 6) throw new Error(`seeded ${seeded.count} cooks`);
    if (!seeded.beef) throw new Error("no Beef animal in the catalog");
    displayName = seeded.name;
    cookId = seeded.cookId;
    sessionId = seeded.sessionId;
    beefId = seeded.beef;
  });

  await check("1280: header links, My cooks current", async () => {
    await home(1280);
    if ((await headerNav().count()) !== 2) throw new Error("no header links");
    for (const link of await headerNav().all()) {
      if (!(await link.isVisible())) throw new Error("header link hidden");
    }
    const current = page
      .locator("header")
      .getByRole("link", { name: "My cooks" });
    if ((await current.getAttribute("aria-current")) !== "page") {
      throw new Error("My cooks is not current on /");
    }
  });

  await check("1280: the menu has no My cooks", async () => {
    await menuToggle().click();
    await page.getByRole("button", { name: "Sign out" }).waitFor();
    const inMenu = page
      .locator("header")
      .getByRole("link", { name: "My cooks" });
    // Only the header's own link may exist; the menu must not add another.
    if ((await inMenu.count()) !== 1) {
      throw new Error(`${await inMenu.count()} My cooks links in the header`);
    }
    const popover = page.locator(
      "#" + (await menuToggle().getAttribute("aria-controls")),
    );
    if ((await popover.getByRole("link", { name: "My cooks" }).count()) > 0) {
      throw new Error("My cooks inside the open menu");
    }
    if (
      (await popover.getByRole("link", { name: "Browse cuts" }).count()) > 0
    ) {
      throw new Error("Browse cuts inside the open menu");
    }
    if ((await popover.getByText(displayName, { exact: true }).count()) !== 1) {
      throw new Error("display name missing from the open menu");
    }
    if (
      (await popover.getByRole("button", { name: "Sign out" }).count()) !== 1
    ) {
      throw new Error("Sign out missing from the open menu");
    }
    await menuToggle().click();
  });

  await check(
    "1280: a session page is at most 30rem under a wider header",
    async () => {
      await page.goto(`${base}/cooks/${cookId}/sessions/${sessionId}`);
      await page.locator("main > *").first().waitFor();
      const frame = await checkFrame(1280, 75 * REM);
      await checkContent(frame, 30 * REM, true);
    },
  );

  await check("1280: Browse cuts in the header opens /animals", async () => {
    await page
      .locator("header")
      .getByRole("link", { name: "Browse cuts" })
      .click();
    await page.waitForURL(`${base}/animals`);
  });

  await check("1920: the frame is 75rem wide and centred", async () => {
    await view(1920);
    await page.goto(`${base}/`);
    await page.getByLabel("Search", { exact: true }).waitFor();
    await checkFrame(1920, 75 * REM);
  });

  for (const width of [1000, 375]) {
    await check(
      `${width}: no header links, menu has nav above the name`,
      async () => {
        await view(width);
        await page.goto(`${base}/`);
        await page.getByLabel("Search", { exact: true }).waitFor();
        // getByRole skips hidden elements: count the links in the DOM instead.
        const present = page.locator("header nav a");
        if ((await present.count()) !== 2) {
          throw new Error("header links are not in the page");
        }
        for (const link of await present.all()) {
          if (await link.isVisible())
            throw new Error("a header link is visible");
        }
        await menuToggle().click();
        const popover = page.locator(
          "#" + (await menuToggle().getAttribute("aria-controls")),
        );
        const cooks = popover.getByRole("link", { name: "My cooks" });
        const browse = popover.getByRole("link", { name: "Browse cuts" });
        const name = popover.getByText(displayName, { exact: true });
        const [c, b, n] = [
          await box(cooks),
          await box(browse),
          await box(name),
        ];
        if (c.y + c.height > n.y + TOL || b.y + b.height > n.y + TOL) {
          throw new Error(
            `nav at ${fmt(c.y)}/${fmt(b.y)}, name at ${fmt(n.y)}`,
          );
        }
        await menuToggle().click();
        const frame = await checkFrame(width, 32 * REM);
        await checkContent(
          frame,
          Math.min(30 * REM, frame.width - 2 * REM),
          false,
        );
      },
    );
  }

  await check(
    "1280 Last cooked: search left of the first card, two per row",
    async () => {
      await home(1280, "Last cooked");
      const search = await box(page.getByLabel("Search", { exact: true }));
      const first = await box(cards().first());
      if (search.x + search.width > first.x + TOL) {
        throw new Error(
          `search ends at ${fmt(search.x + search.width)}, card starts at ${fmt(first.x)}`,
        );
      }
      const tops = await cardTops();
      if (!sameRow(tops[0], tops[1])) {
        throw new Error(`cards 1 and 2 at ${fmt(tops[0])} and ${fmt(tops[1])}`);
      }
    },
  );

  await check("1280 Custom: every card on its own row", async () => {
    await home(1280, "Custom");
    const tops = await cardTops();
    for (let i = 1; i < tops.length; i++) {
      if (sameRow(tops[i - 1], tops[i])) {
        throw new Error(
          `cards ${i} and ${i + 1} share a row at ${fmt(tops[i])}`,
        );
      }
    }
  });

  await check(
    "375 Last cooked: search above the first card, one per row",
    async () => {
      await home(375, "Last cooked");
      const search = await box(page.getByLabel("Search", { exact: true }));
      const first = await box(cards().first());
      if (search.y + search.height > first.y + TOL) {
        throw new Error(
          `search ends at ${fmt(search.y + search.height)}, card starts at ${fmt(first.y)}`,
        );
      }
      const tops = await cardTops();
      for (let i = 1; i < tops.length; i++) {
        if (sameRow(tops[i - 1], tops[i])) {
          throw new Error(`cards ${i} and ${i + 1} share a row`);
        }
      }
    },
  );

  const chart = () => page.locator("main svg:has([data-cut])").first();
  const cutRows = () =>
    page.getByRole("list", { name: "Cuts" }).locator("> li");

  await check(
    "1280 Beef: chart left of the list and kept in view",
    async () => {
      await view(1280);
      await page.goto(`${base}/animals/${beefId}`);
      await chart().waitFor();
      await cutRows().last().waitFor();
      const c = await box(chart());
      const l = await box(page.getByRole("list", { name: "Cuts" }));
      if (c.x + c.width > l.x + TOL) {
        throw new Error(
          `chart ends at ${fmt(c.x + c.width)}, list starts at ${fmt(l.x)}`,
        );
      }
      const after = await scrollDown();
      const last = await box(cutRows().last());
      if (last.y <= c.y + c.height) {
        throw new Error(
          `last row at ${fmt(last.y)} is not below the chart's start`,
        );
      }
      const now = await box(chart());
      if (now.y < -TOL || now.y + now.height > after.vh + TOL) {
        throw new Error(
          `chart at ${fmt(now.y)}..${fmt(now.y + now.height)} of ${after.vh} after scrolling ${after.scrollY}px`,
        );
      }
    },
  );

  await check(
    "1280 home: the start column stays in view while the cards scroll",
    async () => {
      // A short window so the six cards scroll for sure.
      await page.setViewportSize({ width: 1280, height: 300 });
      await page.goto(`${base}/`);
      await page.getByLabel("Search", { exact: true }).waitFor();
      await page.getByLabel("Last cooked", { exact: true }).check();
      await waitCards(6);
      const search = page.getByLabel("Search", { exact: true });
      const before = await box(search);
      if (before.y < 0 || before.y + before.height > 300) {
        throw new Error(`search starts outside the window at ${fmt(before.y)}`);
      }
      const after = await scrollDown();
      const lastCard = await box(cards().last());
      if (lastCard.y + lastCard.height > after.vh + TOL) {
        throw new Error("the last card is not in view after scrolling");
      }
      const now = await box(search);
      if (now.y < -TOL || now.y + now.height > after.vh + TOL) {
        throw new Error(
          `search at ${fmt(now.y)} of ${after.vh} after scrolling ${after.scrollY}px`,
        );
      }
    },
  );

  await check("375 Beef: chart above the list", async () => {
    await view(375);
    await page.goto(`${base}/animals/${beefId}`);
    await chart().waitFor();
    await cutRows().last().waitFor();
    const c = await box(chart());
    const l = await box(page.getByRole("list", { name: "Cuts" }));
    if (c.y + c.height > l.y + TOL) {
      throw new Error(
        `chart ends at ${fmt(c.y + c.height)}, list starts at ${fmt(l.y)}`,
      );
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
