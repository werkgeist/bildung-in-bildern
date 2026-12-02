import assert from 'node:assert/strict';
import { stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const path = resolve('build/Waschmaschine-3D-offline.html');
assert((await stat(path)).size < 45_000_000, 'single Telegram-sized offline HTML');
const url = pathToFileURL(path).href;
const executablePath = '/usr/bin/google-chrome';
const getButton = (page, name) => page.getByRole('button', { name, exact: true });

async function check(args, verify) {
  const browser = await chromium.launch({ executablePath, args: ['--no-sandbox', ...args] });
  try {
    const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, offline: true, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const errors = [], external = [];
    await context.route(/^https?:/, (route) => { external.push(route.request().url()); return route.abort(); });
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(url);
    await verify(page);
    assert.deepEqual(errors, [], 'no exceptions opening the offline file');
    assert.deepEqual(external, [], 'the standalone page never reaches the network');
  } finally {
    await browser.close();
  }
}

await check(['--use-angle=swiftshader', '--enable-unsafe-swiftshader'], async (page) => {
  await getButton(page, 'Innen').click();
  const canvas = page.getByRole('img', { name: /3D-Modell.*Schnitt/ });
  await canvas.waitFor({ timeout: 20_000 });
  assert.equal(await canvas.getAttribute('data-physics-tick'), '0');
  const start = await canvas.screenshot();
  await getButton(page, 'Ein Schritt').focus();
  await page.keyboard.press('Space');
  assert.equal(await canvas.getAttribute('data-physics-tick'), '30');
  assert.notDeepEqual(await canvas.screenshot(), start);
  await getButton(page, 'Schleudern').click();
  assert.equal(await canvas.getAttribute('data-physics-tick'), '0');
  for (let i = 0; i < 6; i++) await getButton(page, 'Ein Schritt').click();
  assert.equal(await canvas.getAttribute('data-water'), 'drain');
  await page.getByText('Die Wäsche bleibt feucht.', { exact: false }).waitFor();
  await getButton(page, 'Zurücksetzen').click();
  assert.equal(await canvas.getAttribute('data-physics-tick'), '0');
  await page.screenshot({ path: 'qa/waschmaschine-live-stoff/offline-datei.png' });
});
await check(['--disable-webgl'], async (page) => {
  await getButton(page, 'Innen').click();
  await page.getByText(/Standbilder:/).waitFor();
  await page.getByRole('img', { name: /Schnitt.*Bottich/ }).evaluate((img) => img.decode());
  await getButton(page, 'Schleudern').click();
  await page.getByRole('img', { name: /Schema:.*Pumpe/ }).waitFor();
});
console.log('Offline-Datei: direkt per file:// in Chrome ohne Netz geprüft, mit WASM/Live-3D und ohne WebGL.');
