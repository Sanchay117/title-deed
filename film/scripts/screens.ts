// Films the live site, title-deed.vercel.app, in the installed Chrome: real screenshots at 2x of
// the hero, the live check of the real sale and of the refused double sale, the attacks table,
// and a real forge attempt in "Try to take the plot", one screenshot each time its log grows.
// Writes public/screens/*.png and public/screens/boxes.json (element boxes in CSS pixels).
//
//   node scripts/screens.ts [shot,shot]

import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Page } from "playwright-core";

const BASE = process.env.SITE ?? "https://title-deed.vercel.app/";
const SALE = "0x6b69a340aaafa232e611d37dea7d60c9a76934eb757ae8209dba438b006bb379";
const DOUBLE = "0x647e5266c7c46606af8817d2e1d076008d55557bff69876415f044f839fa8b14";
const CHROME = process.env.REMOTION_CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "screens");
mkdirSync(out, { recursive: true });
const boxesPath = join(out, "boxes.json");
type Box = { x: number; y: number; w: number; h: number };
const boxes: Record<string, Record<string, Box | number | string>> = existsSync(boxesPath) ? JSON.parse(readFileSync(boxesPath, "utf8")) : {};
const only = process.argv[2]?.split(",");

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });

async function open(url: string): Promise<Page> {
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => (document.documentElement.style.scrollBehavior = "auto"));
  return page;
}

/** Boxes of every element matching `sel`, keyed by `key(el)`, in viewport CSS pixels. */
async function boxesOf(page: Page, sel: string, key: string): Promise<Record<string, Box>> {
  return page.evaluate(
    ([sel, key]) => {
      const o: Record<string, { x: number; y: number; w: number; h: number }> = {};
      document.querySelectorAll<HTMLElement>(sel).forEach((el, i) => {
        const r = el.getBoundingClientRect();
        const k = key === "index" ? String(i) : (el.textContent ?? "").trim().slice(0, 40);
        o[k] = { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
      });
      return o;
    },
    [sel, key] as const,
  );
}

const live = () => {
  const t = (id: string) => document.getElementById(id)?.textContent?.trim() ?? "…";
  return !["live-block", "live-owner", "live-receipt", "live-attacks"].some((id) => t(id) === "…" || t(id) === "");
};

const shots: Record<string, () => Promise<void>> = {
  async hero() {
    const page = await open(BASE);
    await page.waitForFunction(live, null, { timeout: 30000 });
    await page.waitForTimeout(3500);
    await page.screenshot({ path: join(out, "hero.png") });
    boxes.hero = { ...(await boxesOf(page, "h1, .live > div, .actions .btn", "text")) };
    console.log("hero.png");
    await page.close();
  },

  async sale() {
    for (const [name, hash, state] of [["sale", SALE, "ok"], ["double", DOUBLE, "refused"]] as const) {
      const page = await open(`${BASE}?tx=${hash}`);
      await page.waitForSelector(`#checker[data-state="${state}"]`, { timeout: 45000 });
      // The dialog focuses its close button; a viewer would not see that ring.
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await page.waitForTimeout(900);
      await page.screenshot({ path: join(out, `${name}.png`) });
      await page.locator("#checker").screenshot({ path: join(out, `${name}-dialog.png`) });
      const dlg = await boxesOf(page, "#checker", "index");
      boxes[name] = {
        dialog: dlg["0"],
        verdict: (await boxesOf(page, ".checker-verdict", "index"))["0"],
        ...Object.fromEntries(Object.entries(await boxesOf(page, ".checker-rows dt", "text")).map(([k, v]) => [`dt:${k}`, v])),
        ...Object.fromEntries(Object.entries(await boxesOf(page, ".checker-rows dd", "index")).map(([k, v]) => [`dd:${k}`, v])),
      };
      console.log(`${name}.png`);
      await page.close();
    }
  },

  async attacks() {
    const page = await open(BASE);
    await page.waitForFunction(live, null, { timeout: 30000 });
    const sec = page.locator("section.attacks").first();
    await sec.scrollIntoViewIfNeeded();
    await page.waitForTimeout(2500);
    await sec.screenshot({ path: join(out, "attacks.png") });
    console.log("attacks.png");
    await page.close();
  },

  async forge() {
    const page = await open(BASE);
    await page.waitForFunction(live, null, { timeout: 30000 });
    await page.evaluate(() => {
      const el = document.getElementById("try")!;
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY);
    });
    await page.waitForTimeout(2500);
    const card = page.locator(".try-card", { has: page.locator('[data-try="forge"]') });
    // Scroll so the forge card sits a little below the top of the frame, with room to grow.
    await page.evaluate(() => {
      const c = document.querySelector('[data-try="forge"]')!.closest(".try-card")!;
      window.scrollTo(0, c.getBoundingClientRect().top + window.scrollY - 90);
    });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: join(out, "forge-0.png") });
    const button = (await boxesOf(page, '[data-try="forge"]', "index"))["0"];
    const t0 = Date.now();
    await page.locator('[data-try="forge"]').click();
    const times: number[] = [0];
    let n = 0;
    for (;;) {
      await page.waitForFunction(
        (seen) => {
          const c = document.querySelector('[data-try="forge"]')!.closest(".try-card")!;
          return c.querySelectorAll(".try-log > li").length > seen || !!c.querySelector(".try-verdict");
        },
        n,
        { timeout: 60000 },
      );
      await page.waitForTimeout(250);
      n = await card.locator(".try-log > li").count();
      times.push(Date.now() - t0);
      await page.screenshot({ path: join(out, `forge-${times.length - 1}.png`) });
      const done = await card.locator(".try-verdict").count();
      console.log(`forge-${times.length - 1}.png  ${n} lines${done ? ", verdict" : ""}`);
      if (done) break;
    }
    await page.waitForTimeout(800);
    await page.screenshot({ path: join(out, "forge-done.png") });
    boxes.forge = {
      button,
      card: (await boxesOf(page, '.try-card:has([data-try="forge"])', "index"))["0"],
      ...Object.fromEntries(Object.entries(await boxesOf(page, '.try-card:has([data-try="forge"]) .try-log > li', "index")).map(([k, v]) => [`li:${k}`, v])),
      frames: times.length,
      times: times.join(","),
    };
    await page.close();
  },
};

for (const [name, run] of Object.entries(shots)) {
  if (only && !only.includes(name)) continue;
  await run();
  writeFileSync(boxesPath, JSON.stringify(boxes, null, 2) + "\n");
}
await browser.close();
