// The invitation exchange is done in memory, outside Playwright logging/traces.
// The browser sees only a cookie and the clean route. Do not enable debug logs.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const evidence = 'qa/waschmaschine-3d';
const origin = 'https://waschmaschine-3d-vorschau.bildung-in-bildern.pages.dev';
const route = '/ausprobieren/waschmaschine-3d/';
const asset = '/waschmaschine-3d-assets/washer.glb';
const clean = origin + route;
const cookieName = 'bib-access-token';
const request = (url) => fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(18_000) });
let step = 'read-back';
let browser;

async function denied(host, pathname) {
  const response = await request(host + pathname);
  assert.equal(response.status, 403);
  await response.body?.cancel();
}

try {
  const { new_preview: preview } = JSON.parse(await readFile(`${evidence}/cf-verify.json`, 'utf8'));
  assert(preview.aliases.includes(origin));
  assert.match(preview.url, /^https:\/\/[a-z0-9]+\.bildung-in-bildern\.pages\.dev$/);
  step = 'anonymous preview and deployment';
  for (const host of [origin, preview.url]) {
    await denied(host, route);
    await denied(host, asset);
  }
  console.log('Anonym: Route und GLB jeweils 403 (Branch und exaktes Deployment).');

  step = 'invitation and secure redirect';
  const token = (await readFile(join(homedir(), '.config/cloudflare/bib-preview-access-token'), 'utf8')).trim();
  assert(token);
  const invitation = new URL(clean);
  invitation.searchParams.set('token', token);
  const redirect = await request(invitation);
  assert.equal(redirect.status, 302);
  assert.equal(new URL(redirect.headers.get('Location'), clean).href, clean);
  assert.equal(redirect.headers.get('Referrer-Policy'), 'no-referrer');
  const cookie = redirect.headers.get('Set-Cookie').split(';');
  assert.equal(cookie[0], `${cookieName}=${encodeURIComponent(token)}`);
  const attributes = cookie.slice(1).map((part) => part.trim().toLowerCase());
  for (const flag of ['secure', 'httponly', 'samesite=lax', 'path=/']) assert(attributes.includes(flag));
  assert(!attributes.some((part) => part.startsWith('domain=')));
  await redirect.body?.cancel();
  console.log('Einladung: 302 zur URL ohne Token; Secure/HttpOnly-Host-Cookie bestätigt.');

  step = 'real Chrome session on the deployed route';
  browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: [
    '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  ] });
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  await context.addCookies([{ name: cookieName, value: cookie[0].slice(cookieName.length + 1), url: origin, httpOnly: true, secure: true, sameSite: 'Lax' }]);
  const page = await context.newPage();
  const bad = [];
  page.on('pageerror', () => bad.push('runtime exception'));
  page.on('response', (response) => {
    const url = new URL(response.url());
    if (response.status() >= 400 || url.origin !== origin || url.pathname.startsWith('/api/')) bad.push('unexpected response');
  });
  page.setDefaultTimeout(18_000);
  assert.equal((await page.goto(clean)).status(), 200);
  await page.getByPlaceholder('Dein Name').fill('Vorschau QA');
  const glb = page.waitForResponse((response) => response.url() === origin + asset);
  await page.getByRole('button', { name: 'Weiter' }).click();
  const liveAsset = await glb;
  assert.equal(liveAsset.status(), 200);
  const hash = (data) => createHash('sha256').update(data).digest('hex');
  assert.equal(hash(await liveAsset.body()), hash(await readFile('public/waschmaschine-3d-assets/washer.glb')));
  const canvas = page.getByRole('img', { name: /3D-Modell/ });
  await canvas.waitFor();
  await page.getByRole('button', { name: 'Innen', exact: true }).click();
  const initial = await canvas.screenshot();
  const manual = page.getByRole('button', { name: 'Ein Schritt' });
  await manual.focus();
  await page.keyboard.press('Enter');
  assert.notDeepEqual(await canvas.screenshot(), initial);
  await page.getByRole('button', { name: 'Schleudern', exact: true }).click();
  await page.getByRole('img', { name: /Schema:.*Pumpe/ }).waitFor();
  await page.screenshot({ path: `${evidence}/09-online.png`, fullPage: true });

  step = 'reload and anonymous denial after authentication';
  assert.equal((await page.reload()).status(), 200);
  await canvas.waitFor();
  assert.equal(page.url(), clean);
  assert.equal(await page.getByPlaceholder('Dein Name').count(), 0);
  assert.deepEqual(bad, []);
  await browser.close();
  browser = undefined;
  await denied(origin, route);
  await denied(origin, asset);
  console.log('Chrome live: Name, 3D-Schnitt, Tastaturschritt, Wasserweg, GLB-Integrität, Reload ohne Token; anonym danach weiter 403.');
} catch (error) {
  // Errors must not print invitation URLs, raw headers, cookie values, or traces.
  console.error(`Live verification failed: ${step} (${error.name}).`);
  process.exitCode = 1;
} finally {
  await browser?.close();
}
