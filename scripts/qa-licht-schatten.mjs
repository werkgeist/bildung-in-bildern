// Run with node scripts/qa-licht-schatten.mjs after corepack pnpm build.
import assert from "node:assert/strict";
import { once } from "node:events";
import { access, mkdir, readFile, realpath, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, sep } from "node:path";
import { chromium } from "playwright-core";

const route = "/ausprobieren/licht-und-schatten/";
const evidence = "qa/licht-schatten/browser";
const root = await realpath("out");
await access(join(root, route, "index.html"));
await mkdir(evidence, { recursive: true });

const types = {
  ".html": "text/html; charset=utf-8", ".txt": "text/plain; charset=utf-8",
  ".css": "text/css", ".js": "text/javascript", ".json": "application/json",
  ".woff2": "font/woff2", ".svg": "image/svg+xml", ".png": "image/png",
  ".webp": "image/webp", ".jpg": "image/jpeg", ".ico": "image/x-icon",
};
const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
    const file = await realpath(join(root, path, path.endsWith("/") ? "index.html" : ""));
    if (!file.startsWith(root + sep)) return res.writeHead(403).end();
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": types[extname(file)] ?? "application/octet-stream" });
    res.end(body);
  } catch (error) {
    res.writeHead(error.code === "ENOENT" ? 404 : 400).end();
  }
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;
const errors = [];
const button = (page, name) => page.getByRole("button", { name, exact: true });
const scene = (page) => page.getByRole("img", { name: /Schatten/ });
// A click can finish before the next paint. Wait for the React commit, CSS
// transitions (including the controls) and two consecutive stable frames.
async function settled(page) {
  await page.waitForFunction(async () => {
    const svg = document.querySelector("main svg[role=img]");
    const main = svg?.closest("main");
    if (!main || svg.getAttribute("aria-label") !== main.querySelector("[role=status]")?.textContent) return false;
    const idle = () => document.fonts.status === "loaded" && !main.getAnimations({ subtree: true }).length;
    const frame = () => [svg.outerHTML, ...Object.values(svg.getBoundingClientRect().toJSON())].join("|");
    if (!idle()) return false;
    const before = frame();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    return svg.isConnected && idle() && frame() === before;
  });
}

async function capture(page, name) {
  await settled(page);
  await page.screenshot({ path: join(evidence, name + ".png"), fullPage: true });
}

async function open(browser, options = {}) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 }, ...options });
  page.setDefaultTimeout(10_000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(r.status() + " " + r.url()); });
  await page.route("**/*", (request) => {
    const url = new URL(request.request().url());
    if (url.origin === base && !url.pathname.startsWith("/api/")) return request.continue();
    errors.push("Unerwartete Anfrage " + url.href);
    return request.abort();
  });
  await page.goto(base + "/?dryrun=true");
  await page.getByPlaceholder("Dein Name").fill("Vorschau QA");
  await button(page, "Weiter").click();
  const card = page.getByRole("link", { name: "Licht und Schatten ausprobieren" });
  assert.equal(await card.getAttribute("href"), route);
  await card.click();
  await page.waitForURL((url) => url.pathname === route);
  await page.getByText(/Testmodus/).waitFor();
  await scene(page).waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  return page;
}

async function selected(page, ...names) {
  for (const name of names) {
    await page.getByRole("button", { name, exact: true, pressed: true }).waitFor();
  }
}

async function pngDiff(page, a, b) {
  const urls = [a, b].map((png) => "data:image/png;base64," + png.toString("base64"));
  return page.evaluate(async ([ua, ub]) => {
    const load = (u) => new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = u;
    });
    const read = (img) => {
      const canvas = new OffscreenCanvas(img.width, img.height);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      return ctx.getImageData(0, 0, img.width, img.height).data;
    };
    const [ia, ib] = await Promise.all([load(ua), load(ub)]);
    if (ia.width !== ib.width || ia.height !== ib.height) {
      return { differingPixels: Infinity, maxChannelDiff: 255, totalPixels: ia.width * ia.height };
    }
    const da = read(ia), db = read(ib);
    let differingPixels = 0, maxChannelDiff = 0;
    for (let i = 0; i < da.length; i += 4) {
      const d = Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2]));
      if (d > 0) differingPixels++;
      if (d > maxChannelDiff) maxChannelDiff = d;
    }
    return { differingPixels, maxChannelDiff, totalPixels: ia.width * ia.height };
  }, urls);
}

async function desktop(browser) {
  const page = await open(browser);
  async function snapshot(...names) {
    await selected(page, ...names);
    await settled(page);
    const image = scene(page);
    // The compositor can still be painting after the DOM has settled.
    // Require two identical paints without waiting for a particular reference.
    const deadline = Date.now() + 10_000;
    let previous = await image.screenshot();
    while (Date.now() < deadline) {
      const png = await image.screenshot();
      if (previous.equals(png)) {
        return {
          names,
          svg: await image.evaluate((el) => el.outerHTML),
          rect: await image.boundingBox(),
          png,
        };
      }
      previous = png;
    }
    throw new Error(names.join(" ") + ": Die Szene kommt nicht zur Ruhe.");
  }
  async function restored(reference) {
    const current = await snapshot(...reference.names);
    const label = reference.names.join("-");
    if (!current.png.equals(reference.png)) {
      await writeFile(join(evidence, label + "-vorher.png"), reference.png);
      await writeFile(join(evidence, label + "-danach.png"), current.png);
    }
    assert.equal(current.svg, reference.svg, label + ": SVG-Zustand verändert");
    assert.deepEqual(current.rect, reference.rect, label + ": Bildausschnitt verändert");
    // Gleiche SVG-Szene kann im Rasterizer minimal anders kantengeglättet werden.
    // Toleriert wird nur unsichtbares Rauschen, keine sichtbare Zustandsänderung.
    const diff = await pngDiff(page, reference.png, current.png);
    assert(
      diff.maxChannelDiff <= 8 && diff.differingPixels <= diff.totalPixels * 0.001,
      label + ": PNG weicht sichtbar ab " + JSON.stringify(diff),
    );
  }
  const press = (key) => page.keyboard.press(key);
  const click = (name) => button(page, name).click();
  const targets = page.locator("main button, main a");
  const rects = () => targets.evaluateAll((els) => els.map((el) => {
    const { x, y, width, height } = el.getBoundingClientRect();
    return [x, y, width, height];
  }));
  const start = await rects();
  assert(start.every(([x, y, w, h]) => x >= 0 && y >= 28 && x+w <= 1366 && y+h <= 900 && w >= 44 && h >= 44));
  const initial = await snapshot("Tisch", "Links", "Tief");
  await capture(page, "01-links-tief");
  await restored(initial);
  await click("Rechts");
  const rightLow = await snapshot("Tisch", "Rechts", "Tief");
  assert(!rightLow.png.equals(initial.png));
  await capture(page, "02-rechts-tief");
  await click("Hoch");
  const rightHigh = await snapshot("Tisch", "Rechts", "Hoch");
  assert(!rightHigh.png.equals(rightLow.png));
  await capture(page, "03-rechts-hoch");
  await click("Links");
  const leftHigh = await snapshot("Tisch", "Links", "Hoch");
  assert(!leftHigh.png.equals(initial.png));
  await capture(page, "04-links-hoch");
  await click("Tief");
  await restored(initial);
  assert.deepEqual(await rects(), start, "Ortsfeste Knöpfe");

  await page.getByRole("link", { name: "Zurück", exact: true }).focus();
  for (const name of ["Zurücksetzen", "Tisch", "Wand", "Links", "Rechts"]) {
    await press("Tab");
    assert(await button(page, name).evaluate((b) => b === document.activeElement && b.matches(":focus-visible")), name);
  }
  await press("Enter");
  await selected(page, "Rechts", "Tief");
  await press("Tab");
  await press("Tab");
  await press("Space");
  await restored(rightHigh);
  await page.keyboard.down("ArrowLeft");
  await page.keyboard.down("ArrowLeft");
  await page.keyboard.up("ArrowLeft");
  await restored(leftHigh);
  await press("ArrowDown");
  await restored(initial);
  await press("ArrowRight");
  await press("ArrowUp");
  await restored(rightHigh);
  await capture(page, "05-tastatur");
  await click("Wand");
  const far = await snapshot("Wand", "Weiter weg");
  await capture(page, "06-wand-fern");
  await click("Näher zur Lampe");
  const near = await snapshot("Wand", "Näher zur Lampe");
  assert(!near.png.equals(far.png));
  await capture(page, "07-wand-nah");
  await click("Weiter weg");
  await restored(far);
  await press("ArrowLeft");
  await selected(page, "Näher zur Lampe");
  await press("ArrowDown");
  await restored(near);
  await press("ArrowRight");
  await restored(far);
  await click("Tisch");
  await restored(rightHigh);
  await click("Wand");
  await click("Näher zur Lampe");
  await click("Zurücksetzen");
  await restored(initial);
  await click("Wand");
  await restored(far);
  await page.getByRole("link", { name: "Zurück", exact: true }).click();
  await page.waitForURL((url) => url.pathname === "/");
  await page.getByRole("link", { name: "Licht und Schatten ausprobieren" }).waitFor();
  await page.close();
}

async function reduced(browser) {
  const page = await open(browser, { viewport: { width: 375, height: 800 }, reducedMotion: "reduce", hasTouch: true });
  assert(await page.evaluate(() => document.createElement("canvas").getContext("webgl2") === null));
  await button(page, "Hoch").tap();
  await selected(page, "Links", "Hoch");
  await capture(page, "08-ohne-webgl-tisch");
  await button(page, "Wand").tap();
  await button(page, "Näher zur Lampe").tap();
  await selected(page, "Wand", "Näher zur Lampe");
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  await capture(page, "09-ohne-webgl-wand");
  await button(page, "Zurücksetzen").tap();
  await selected(page, "Tisch", "Links", "Tief");
  await page.close();
}

try {
  for (const check of [desktop, reduced]) {
    const browser = await chromium.launch({
      executablePath: "/usr/bin/google-chrome",
      args: check === reduced ? ["--disable-webgl"] : [],
    });
    try {
      await check(browser);
    } catch (error) {
      // Collect mobile evidence even if the desktop comparison failed.
      errors.push(check.name + ": " + error.stack);
    } finally {
      await browser.close();
    }
  }
  assert.deepEqual(errors, [], "Keine Laufzeitfehler, fehlenden Dateien, API- oder externen Anfragen");
  console.log("Licht und Schatten geprüft. Screenshots in " + evidence);
} finally {
  server.close();
}
