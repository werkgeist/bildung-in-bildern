import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const base = process.env.WASHER_QA_BASE || 'http://127.0.0.1:41873';
const path = '/ausprobieren/waschmaschine-3d/';
const evidence = 'qa/waschmaschine-3d';
const size = { width: 1366, height: 900 };
const errors = [];
const unexpected = [];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: [
  '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
] });

async function open(session, options = {}) {
  const page = await session.newPage({ viewport: size, ...options });
  page.setDefaultTimeout(8_000);
  page.on('pageerror', ({ name }) => errors.push(name));
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.origin !== base || url.pathname.startsWith('/api/')) unexpected.push(url.pathname);
  });
  page.on('response', (response) => {
    if (response.status() >= 400) unexpected.push(new URL(response.url()).pathname);
  });
  await page.goto(base + path + '?dryrun=true');
  await page.getByPlaceholder('Dein Name').fill('Vorschau QA');
  await page.getByRole('button', { name: 'Weiter' }).click();
  return page;
}

try {
  await mkdir(evidence, { recursive: true });
  const page = await open(browser);
  const canvas = page.getByRole('img', { name: /3D-Modell/ });
  await canvas.waitFor({ state: 'visible', timeout: 15_000 });
  await page.screenshot({ path: `${evidence}/01-aussen.png` });
  await page.getByRole('button', { name: 'Innen', exact: true }).click();
  assert.match(await canvas.getAttribute('aria-label'), /Schnitt/);
  await page.screenshot({ path: `${evidence}/02-schnitt.png` });

  const inside = page.getByRole('button', { name: 'Innen', exact: true });
  const step = page.getByRole('button', { name: 'Ein Schritt' });
  const play = page.getByRole('button', { name: 'Drehen' });
  const start = await canvas.screenshot();
  assert.deepEqual(await canvas.screenshot(), start, 'kein Autostart');
  await inside.focus();
  await page.keyboard.press('Tab');
  assert.equal(await play.evaluate((el) => el === document.activeElement), true);
  await page.keyboard.press('Tab');
  assert.equal(await step.evaluate((el) => el === document.activeElement), true);
  await page.keyboard.down('Enter');
  const first = await canvas.screenshot();
  assert.notDeepEqual(first, start, 'Ein Schritt zeigt Bewegung');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  assert.deepEqual(await canvas.screenshot(), first, 'kein Autorepeat');
  await page.screenshot({ path: `${evidence}/03-erster-schritt.png` });
  await step.click({ clickCount: 2 });
  const lifted = await canvas.screenshot();
  assert.notDeepEqual(lifted, first);
  await page.screenshot({ path: `${evidence}/04-vierteldrehung.png` });
  await page.getByRole('button', { name: 'Außen', exact: true }).click();
  await inside.click();
  assert.deepEqual(await canvas.screenshot(), lifted, 'Ansichtswechsel behält Winkel');

  await play.click();
  const pause = page.getByRole('button', { name: 'Pause' });
  await pause.waitFor();
  const frames = [];
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(180);
    const path = `${evidence}/motion-${i}.png`;
    frames.push(await canvas.screenshot({ path }));
  }
  assert.notDeepEqual(frames[0], frames.at(-1), 'Drehen zeichnet echte laufende Frames');
  await pause.click();
  const paused = await canvas.screenshot();
  await page.waitForTimeout(200);
  assert.deepEqual(await canvas.screenshot(), paused, 'Pause hält den Winkel');
  await play.click();
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
  await play.waitFor();
  const hidden = await canvas.screenshot();
  await page.waitForTimeout(200);
  assert.deepEqual(await canvas.screenshot(), hidden, 'kein Catch-up nach pagehide');
  await page.getByRole('button', { name: 'Zurücksetzen' }).click();
  assert.deepEqual(await canvas.screenshot(), start, 'Reset stellt den Startwinkel her');

  await page.getByRole('button', { name: 'Waschen', exact: true }).click();
  await page.getByRole('img', { name: /Schema:.*fällt/ }).waitFor();
  await page.screenshot({ path: `${evidence}/05-waschen.png`, fullPage: true });
  await page.getByRole('button', { name: 'Schleudern', exact: true }).click();
  await page.getByRole('img', { name: /Schema:.*Pumpe/ }).waitFor();
  await page.screenshot({ path: `${evidence}/06-schleudern.png`, fullPage: true });

  await play.click();
  await pause.waitFor();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await play.waitFor();
  assert.equal(await play.isDisabled(), true);
  await page.close();

  const reduced = await open(browser, { reducedMotion: 'reduce' });
  await reduced.getByRole('button', { name: 'Innen', exact: true }).click();
  const reducedCanvas = reduced.getByRole('img', { name: /3D-Modell/ });
  const reducedInitial = await reducedCanvas.screenshot();
  const disabledPlay = reduced.getByRole('button', { name: 'Drehen' });
  assert.equal(await disabledPlay.isDisabled(), true);
  await disabledPlay.focus();
  await reduced.keyboard.press('Enter');
  assert.deepEqual(await reducedCanvas.screenshot(), reducedInitial);
  const reducedStep = reduced.getByRole('button', { name: 'Ein Schritt' });
  await reducedStep.focus();
  await reduced.keyboard.press('Space');
  const reducedAfter = await reducedCanvas.screenshot();
  assert.notDeepEqual(reducedAfter, reducedInitial);
  await reduced.waitForTimeout(160);
  assert.deepEqual(await reducedCanvas.screenshot(), reducedAfter);
  await reduced.screenshot({ path: `${evidence}/07-reduced.png`, fullPage: true });
  await reduced.close();

  const noGl = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-webgl'] });
  try {
    const mobile = await open(noGl, { viewport: { width: 375, height: 800 } });
    assert.equal(await mobile.evaluate(() => document.createElement('canvas').getContext('webgl2') === null), true);
    await mobile.getByRole('button', { name: 'Innen', exact: true }).click();
    await mobile.getByText(/Standbilder:/).waitFor();
    assert.equal(await mobile.getByRole('button', { name: 'Drehen' }).count(), 0);
    assert.equal(await mobile.getByRole('img', { name: /Schnitt.*Bottich/ }).evaluate((el) => el.complete && el.naturalWidth > 0), true);
    await mobile.getByRole('button', { name: 'Schleudern', exact: true }).click();
    await mobile.getByRole('img', { name: /Schema:.*Pumpe/ }).waitFor();
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await mobile.evaluate(() => window.scrollTo(0, 0));
    await mobile.screenshot({ path: `${evidence}/08-ohne-webgl-mobil.png`, fullPage: true });
  } finally {
    await noGl.close();
  }

  assert.deepEqual(errors, [], 'keine Laufzeitausnahmen');
  assert.deepEqual(unexpected, [], 'kein Drittanbieter-/API-Abruf und keine fehlenden Dateien');
  console.log('Chrome: außen/innen, Maus und Tastatur, Autorepeat, Bewegung und Pause, Ansichtswechsel, Pagehide und Reset, Waschen/Schleudern, Reduced Motion (Start und live), 375 px ohne WebGL geprüft.');
} finally {
  await browser.close();
}
