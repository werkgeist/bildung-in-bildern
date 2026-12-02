import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const base = new URL(process.env.WASHER_QA_BASE || 'http://127.0.0.1:41873').origin;
const route = '/ausprobieren/waschmaschine-3d/';
const evidence = process.env.WASHER_QA_EVIDENCE || 'qa/waschmaschine-live-stoff';
const errors = [], unexpected = [];
const executablePath = '/usr/bin/google-chrome';
const args = ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ executablePath, args });

async function open(session, options = {}) {
  const page = await session.newPage({ viewport: { width: 1366, height: 900 }, ...options });
  page.setDefaultTimeout(10_000);
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' || message.text().includes('Waschmaschine 3D:')) errors.push(message.text());
  });
  await page.route('**/*', (request) => {
    const url = new URL(request.request().url());
    if (url.origin === base && !url.pathname.startsWith('/api/')) return request.continue();
    unexpected.push(url.href);
    return request.abort();
  });
  page.on('response', (response) => {
    if (response.status() >= 400) unexpected.push(`${response.status()} ${response.url()}`);
  });
  await page.goto(base + '/?dryrun=true');
  await page.getByPlaceholder('Dein Name').fill('Vorschau QA');
  await page.getByRole('button', { name: 'Weiter' }).click();
  const card = page.getByRole('link', { name: 'Waschmaschine ausprobieren' });
  assert.equal(await card.getAttribute('href'), route);
  await card.click();
  await page.waitForURL((url) => url.pathname === route);
  return page;
}

const button = (page, name) => page.getByRole('button', { name, exact: true });
const canvasOf = (page) => page.getByRole('img', { name: /3D-Modell/ });
async function tick(canvas) {
  const value = await canvas.getAttribute('data-physics-tick');
  assert.match(value ?? '', /^\d+$/, 'canvas shows an actual fixed-step physics state');
  return Number(value);
}
async function capture(page, name) {
  await page.screenshot({ path: `${evidence}/${name}.png`, fullPage: true });
}

try {
  await mkdir(evidence, { recursive: true });
  const page = await open(browser);
  const canvas = canvasOf(page);
  await canvas.waitFor({ timeout: 20_000 });
  await capture(page, '01-aussen');
  const inside = button(page, 'Innen');
  const play = button(page, 'Drehen');
  const pause = button(page, 'Pause');
  const step = button(page, 'Ein Schritt');
  const reset = button(page, 'Zurücksetzen');
  const wash = button(page, 'Waschen');
  const spin = button(page, 'Schleudern');
  await inside.click();
  assert.match(await canvas.getAttribute('aria-label'), /Schnitt/);
  assert.equal(await tick(canvas), 0);
  await capture(page, '02-waschen-start');
  const initial = await canvas.screenshot();
  await page.waitForTimeout(140);
  assert.deepEqual(await canvas.screenshot(), initial, 'no autoplay');
  await inside.focus();
  await page.keyboard.press('Tab');
  assert.equal(await play.evaluate((el) => el === document.activeElement), true);
  await page.keyboard.press('Tab');
  assert.equal(await step.evaluate((el) => el === document.activeElement), true);
  await page.keyboard.down('Enter');
  const first = await canvas.screenshot();
  assert.notDeepEqual(first, initial);
  const stepSize = await tick(canvas);
  assert(stepSize > 0);
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  assert.equal(await tick(canvas), stepSize, 'no repeat steps');
  await capture(page, '03-waschen-schritt');
  await button(page, 'Außen').click();
  await inside.click();
  assert.deepEqual(await canvas.screenshot(), first, 'outside/inside retains the exact scene');

  // Deliberate user steps are repeatable. Extra stills at 250 ms intervals help inspect occlusion.
  let recordedImpact = false;
  for (let i = 2; i <= 20; i++) {
    await step.click();
    assert.equal(await tick(canvas), i * stepSize);
    if (!recordedImpact && await canvas.getAttribute('data-water') === 'impact') {
      await capture(page, 'waschen-wasserkontakt');
      recordedImpact = true;
    }
    if (process.env.WASHER_QA_STILLS || [3, 5, 8, 10, 12, 14, 17, 20].includes(i)) {
      await capture(page, `waschen-${String(i).padStart(2, '0')}`);
    }
  }
  assert(recordedImpact, 'a visible ripple follows cloth contact');
  await reset.click();
  assert.equal(await tick(canvas), 0);
  assert.deepEqual(await canvas.screenshot(), initial, 'reset reconstructs the original live world');

  const client = await page.context().newCDPSession(page);
  const frames = [];
  if (process.env.WASHER_QA_MOTION) {
    client.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
      frames.push({ timestamp: metadata.timestamp, data });
      void client.send('Page.screencastFrameAck', { sessionId });
    });
    await client.send('Page.startScreencast', { format: 'jpeg', quality: 84, maxWidth: 1200, everyNthFrame: 1 });
  }
  await play.click();
  await pause.waitFor();
  await page.waitForFunction(() => Number(document.querySelector('canvas[data-physics-tick]')?.getAttribute('data-physics-tick')) >= 565, undefined, { timeout: 90_000, polling: 130 });
  await pause.click();
  const pausedTick = await tick(canvas), paused = await canvas.screenshot();
  await page.waitForTimeout(240);
  assert.equal(await tick(canvas), pausedTick);
  assert.deepEqual(await canvas.screenshot(), paused, 'pause freezes cloth, water and drum');
  await capture(page, '04-waschen-pause');
  await play.click();
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
  await play.waitFor();
  const hidden = await tick(canvas);
  await page.waitForTimeout(200);
  assert.equal(await tick(canvas), hidden, 'no catch-up after pagehide');

  // Selection replaces the scene and never starts it; the cutaway camera doesn't change.
  await spin.click();
  assert.equal(await spin.getAttribute('aria-pressed'), 'true');
  assert.equal(await tick(canvas), 0);
  await page.getByText('Die Wäsche bleibt feucht.', { exact: false }).waitFor();
  await capture(page, '05-schleudern-start');
  const spinStart = await canvas.screenshot();
  for (let i = 0; i < 6; i++) await step.click();
  assert.equal(await tick(canvas), 6 * stepSize);
  assert.equal(await canvas.getAttribute('data-water'), 'drain');
  assert.notDeepEqual(await canvas.screenshot(), spinStart);
  await capture(page, '06-schleudern-wasserweg');
  await reset.click();
  assert.deepEqual(await canvas.screenshot(), spinStart);
  await play.click();
  await pause.waitFor();
  await page.waitForFunction(() => Number(document.querySelector('canvas[data-physics-tick]')?.getAttribute('data-physics-tick')) >= 270, undefined, { timeout: 65_000, polling: 130 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await play.waitFor();
  assert.equal(await play.isDisabled(), true);
  const spinStop = await tick(canvas);
  await page.waitForTimeout(240);
  assert.equal(await tick(canvas), spinStop);
  await capture(page, '07-schleudern-stillstand');
  if (process.env.WASHER_QA_MOTION) {
    await client.send('Page.stopScreencast');
    assert(frames.length >= 50, 'motion capture must contain enough real browser frames');
    const destination = `${evidence}/frames`;
    await mkdir(destination, { recursive: true });
    await Promise.all(frames.map(({ data }, i) => writeFile(`${destination}/${String(i).padStart(5, '0')}.jpg`, Buffer.from(data, 'base64'))));
    await writeFile(`${destination}/timestamps.json`, JSON.stringify(frames.map(({ timestamp }) => timestamp)));
    console.log(`Captured ${frames.length} actual motion frames.`);
  }
  await wash.click();
  assert.equal(await tick(canvas), 0);
  assert.deepEqual(await canvas.screenshot(), initial);
  await page.close();

  const reduced = await open(browser, { reducedMotion: 'reduce' });
  await button(reduced, 'Innen').click();
  const reducedCanvas = canvasOf(reduced);
  await reducedCanvas.waitFor({ timeout: 20_000 });
  const reducedPlay = button(reduced, 'Drehen');
  assert.equal(await reducedPlay.isDisabled(), true);
  await reducedPlay.focus();
  await reduced.keyboard.press('Enter');
  assert.equal(await tick(reducedCanvas), 0);
  await button(reduced, 'Ein Schritt').focus();
  await reduced.keyboard.press('Space');
  assert.equal(await tick(reducedCanvas), stepSize);
  await reduced.waitForTimeout(160);
  assert.equal(await tick(reducedCanvas), stepSize);
  await capture(reduced, '08-reduced');
  await reduced.close();

  const noGl = await chromium.launch({ executablePath, args: ['--no-sandbox', '--disable-webgl'] });
  try {
    const mobile = await open(noGl, { viewport: { width: 375, height: 800 } });
    assert.equal(await mobile.evaluate(() => document.createElement('canvas').getContext('webgl2') === null), true);
    await button(mobile, 'Innen').click();
    await mobile.getByText(/Standbilder:/).waitFor();
    assert.equal(await button(mobile, 'Drehen').count(), 0);
    const still = mobile.getByRole('img', { name: /Schnitt.*Bottich/ });
    await still.evaluate((img) => img.decode());
    await button(mobile, 'Waschen').click();
    await mobile.getByRole('img', { name: /Schema:.*fällt/ }).waitFor();
    await button(mobile, 'Schleudern').click();
    await mobile.getByRole('img', { name: /Schema:.*Pumpe/ }).waitFor();
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await mobile.evaluate(() => window.scrollTo(0, 0));
    await capture(mobile, '09-ohne-webgl');
  } finally {
    await noGl.close();
  }
  assert.deepEqual(errors, [], 'no app or console errors');
  assert.deepEqual(unexpected, [], 'no third-party requests, analytics API, or broken assets');
  console.log('Chrome: live fixed-step wash and spin, pause, reset, mouse, keyboard, autorepeat, view switch, pagehide, Reduced Motion and 375 px WebGL fallback. No external/API requests or runtime errors.');
} finally {
  await browser.close();
}
