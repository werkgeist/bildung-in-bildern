import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const bundler = spawnSync('corepack', ['pnpm', 'exec', 'vite', 'build', '-c', 'scripts/waschmaschine-3d/standalone.vite.mjs'], { stdio: 'inherit' });
if (bundler.error) throw bundler.error;
if (bundler.status !== 0) process.exit(bundler.status ?? 1);

const files = { 'washer.glb': 'model/gltf-binary', 'schnitt.png': 'image/png', 'aussen.png': 'image/png' };
const assets = Object.fromEntries(await Promise.all(Object.entries(files).map(async ([name, type]) => [
  name, `data:${type};base64,${(await readFile(`public/waschmaschine-3d-assets/${name}`)).toString('base64')}`,
])));
const packages = ['@dimforge/rapier3d-compat', 'three', 'react', 'react-dom'].map((name) => [name, `node_modules/${name}/LICENSE`]);
const reactDom = createRequire(import.meta.resolve('react-dom'));
packages.push(['scheduler', join(dirname(reactDom.resolve('scheduler/package.json')), 'LICENSE')]);
const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const licenses = (await Promise.all(packages.map(async ([name, path]) =>
  `<h3>${name}</h3><pre>${escape(await readFile(path, 'utf8'))}</pre>`,
))).join('\n');
const js = (await readFile('build/washer-offline-bundle/washer.js', 'utf8')).replace(/<\/script/gi, '<\\/script');
const css = await readFile('build/washer-offline-bundle/washer.css', 'utf8');
const output = 'build/Waschmaschine-3D-offline.html';
await mkdir('build', { recursive: true });
await writeFile(output, `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; connect-src data: blob:; base-uri 'none'; form-action 'none'">
<title>Die Waschmaschine von innen · Offline</title>
<style>
*{box-sizing:border-box}body{margin:0;font:1rem/1.5 Arial,Helvetica,sans-serif;background:#f6f4ed;color:#173135}
h1,h2,h3,p{margin:0}button{font:inherit}button[hidden]{display:none}
.licenses{max-width:74rem;margin:0 auto;padding:0 1.25rem 1.25rem;color:#455a59;font-size:.875rem}
.licenses pre{white-space:pre-wrap;overflow-wrap:anywhere;max-width:80ch}
${css}</style></head>
<body><div id="washer"></div><noscript>Diese Offline-Vorschau braucht JavaScript.</noscript>
<details class="licenses"><summary>Software und Lizenzen</summary>${licenses}</details>
<script type="application/json" id="washer-assets">${JSON.stringify(assets)}</script><script>${js}</script>
</body></html>`);
console.log(`Offline-Datei: ${output}`);
