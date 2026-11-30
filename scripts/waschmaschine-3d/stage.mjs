// Build a preview-only Pages tree. Run from the repository root after the static export.
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, posix, resolve } from 'node:path';

const target = process.argv[2];
if (!target) throw new Error('Usage: node scripts/waschmaschine-3d/stage.mjs NEW_DIRECTORY');
const root = resolve(target);
const stage = join(root, 'out');
const route = 'ausprobieren/waschmaschine-3d/index.html';
const html = await readFile(join('out', route), 'utf8');
const chunks = new Set([...html.matchAll(/\/_next\/static\/[\w.~/-]+\.(?:js|css|woff2)\b/g)].map(([path]) => path.slice(1)));
if (![...chunks].some((path) => path.endsWith('.js')) || ![...chunks].some((path) => path.endsWith('.css'))) throw new Error('Missing Next route dependencies');
for (const css of [...chunks].filter((path) => path.endsWith('.css'))) {
  const text = await readFile(join('out', css), 'utf8');
  for (const [, path] of text.matchAll(/url\(["']?(\.\.\/media\/[\w.~/-]+\.woff2)["']?\)/g)) {
    chunks.add(posix.normalize(posix.join(posix.dirname(css), path)));
  }
}
const assets = [
  route, 'favicon.ico', ...chunks,
  ...['aussen.png', 'schnitt.png', 'washer.glb'].map((file) => `waschmaschine-3d-assets/${file}`),
];
await mkdir(root); // Never merge into a previous deployment tree.
for (const path of assets) {
  if (path.split('/').includes('..')) throw new Error('Unexpected asset path');
  const to = join(stage, path);
  await mkdir(dirname(to), { recursive: true });
  await copyFile(join('out', path), to);
}
await writeFile(join(stage, '_routes.json'), JSON.stringify({ version: 1, include: ['/*'], exclude: [] }) + '\n');
await mkdir(join(root, 'functions'));
await copyFile(new URL('./functions/_middleware.ts', import.meta.url), join(root, 'functions/_middleware.ts'));
console.log(`Staged ${assets.length} static files plus protected middleware and routes (no APIs or bindings).`);
