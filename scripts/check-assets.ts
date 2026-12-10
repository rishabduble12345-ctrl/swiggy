// Fails the build when an image the app needs is missing, empty, not valid SVG,
// or loaded from another site. Run as `tsx scripts/check-assets.ts` (checks public/)
// and `tsx scripts/check-assets.ts --dist` (checks the built dist/ that is deployed).
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { illustrationUrl, imageEntities, imageUrl } from '../src/data/images';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHECK_DIST = process.argv.includes('--dist');
const BASE = path.join(ROOT, CHECK_DIST ? 'dist' : 'public');
const errors: string[] = [];
let checked = 0;

function checkFile(urlPath: string, where: string) {
  checked++;
  const file = path.join(BASE, urlPath);
  if (!existsSync(file) || !statSync(file).isFile()) {
    errors.push(`${where}: missing ${urlPath}`);
    return;
  }
  if (statSync(file).size === 0) errors.push(`${where}: empty file ${urlPath}`);
  if (/\.jpe?g$/.test(urlPath)) {
    const head = readFileSync(file).subarray(0, 3);
    if (head[0] !== 0xff || head[1] !== 0xd8) errors.push(`${where}: not a JPEG ${urlPath}`);
  }
  if (urlPath.endsWith('.svg')) {
    const text = readFileSync(file, 'utf8');
    if (!text.includes('<svg') || !text.trimEnd().endsWith('</svg>')) errors.push(`${where}: not valid SVG ${urlPath}`);
  }
}

// 1. Every entity the app draws (restaurants, dishes, campuses, categories, banners, cafés, occasions) has its file.
// The drawn illustration is the fallback and must exist; the photo the app actually shows must exist too.
for (const e of imageEntities()) {
  checkFile(illustrationUrl(e.kind, e.id), `${e.kind} ${e.id}`);
  const shown = imageUrl(e.kind, e.id);
  if (shown !== illustrationUrl(e.kind, e.id)) checkFile(shown, `${e.kind} ${e.id}`);
}

// 2. Every literal image path in source exists, and no image is hotlinked.
function collect(p: string, out: string[]): string[] {
  if (!existsSync(p)) return out;
  if (statSync(p).isDirectory()) {
    for (const entry of readdirSync(p)) collect(path.join(p, entry), out);
  } else if (/\.(tsx?|jsx?|css|html)$/.test(p)) {
    out.push(p);
  }
  return out;
}

const sourceFiles = ['src', 'server', 'index.html'].flatMap((p) => collect(path.join(ROOT, p), []));
const LOCAL_PATH = /\/images\/[A-Za-z0-9/_.-]+\.(?:svg|png|jpe?g|webp|gif|avif)/g;
const REMOTE_IMAGE = /https?:\/\/[^\s'"`)]+\.(?:svg|png|jpe?g|webp|gif|avif)/gi;

for (const file of sourceFiles) {
  const text = readFileSync(file, 'utf8');
  const rel = path.relative(ROOT, file);
  for (const m of text.matchAll(LOCAL_PATH)) checkFile(m[0], rel);
  for (const m of text.matchAll(REMOTE_IMAGE)) errors.push(`${rel}: external image ${m[0]} (images must be local)`);
}

if (errors.length > 0) {
  console.error(errors.join('\n'));
  console.error(`check-assets: ${errors.length} problem(s) in ${path.relative(ROOT, BASE) || '.'}`);
  process.exit(1);
}
console.log(`check-assets: ${checked} image references OK in ${path.relative(ROOT, BASE)}/`);
