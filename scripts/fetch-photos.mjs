// Dev-time script. Downloads freely licensed food photos from Wikimedia Commons into
// public/images/photos/ and records who made each one in docs/photo-credits.json.
// The running app never calls Commons: it only serves these local files.
// Usage: node scripts/fetch-photos.mjs   (resumes; skips keys that already have a file)
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';

const queries = JSON.parse(readFileSync('scripts/photo-queries.json', 'utf8'));
const OUT = 'public/images/photos';
const CREDITS = 'docs/photo-credits.json';
const UA = 'image-fetch-script/1.0';
mkdirSync(OUT, { recursive: true });
const credits = existsSync(CREDITS) ? JSON.parse(readFileSync(CREDITS, 'utf8')) : {};
const OK_LICENSE = /^(CC BY(-SA)? [0-9.]+|CC0|Public domain|PD)/i;
const BAD_TITLE = /logo|map|diagram|icon|flag|stamp|poster|menu|drawing|painting|advert|label|package|can\b|bottle/i;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (h = '') => h.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

async function get(url, binary = false) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    let res;
    try {
      res = await fetch(url, { headers: { 'User-Agent': UA } });
    } catch (e) {
      console.log('network error', e.cause?.code ?? e.cause?.message ?? e.message);
      if (attempt >= 1) throw e;
      await wait(5000);
      continue;
    }
    if (res.status === 429 || res.status === 503) { await wait(45000 * (attempt + 1)); continue; }
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    return binary ? Buffer.from(await res.arrayBuffer()) : res.json();
  }
  throw new Error('rate limited: ' + url);
}

for (const [key, term] of Object.entries(queries)) {
  const file = `${OUT}/${key}.jpg`;
  if (existsSync(file)) continue;
  try {
    const api = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=20'
      + `&gsrsearch=${encodeURIComponent(term + ' filetype:bitmap')}&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=800`;
    const data = await get(api);
    const pages = Object.values(data.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    const pick = pages.find((p) => {
      const i = p.imageinfo?.[0];
      if (!i || i.mime !== 'image/jpeg' || i.width < 800 || i.height < 500 || BAD_TITLE.test(p.title)) return false;
      return OK_LICENSE.test(i.extmetadata?.LicenseShortName?.value ?? '');
    });
    if (!pick) { console.log('NO MATCH', key, term); continue; }
    const i = pick.imageinfo[0];
    // The API links thumbnails on thumb.wikimedia.org; the same path is served from upload.wikimedia.org.
    const bytes = await get(i.thumburl.replace('://thumb.wikimedia.org/', '://upload.wikimedia.org/'), true);
    writeFileSync(file, bytes);
    credits[key] = {
      title: pick.title.replace(/^File:/, ''),
      author: strip(i.extmetadata?.Artist?.value) || 'Unknown',
      license: i.extmetadata?.LicenseShortName?.value,
      licenseUrl: i.extmetadata?.LicenseUrl?.value ?? '',
      source: i.descriptionurl,
    };
    writeFileSync(CREDITS, JSON.stringify(credits, null, 2));
    console.log('OK', key, '<-', credits[key].title, `(${credits[key].license})`, bytes.length);
  } catch (e) {
    console.log('ERR', key, e.message);
  }
  await wait(3000);
}
console.log('done', Object.keys(credits).length, 'of', Object.keys(queries).length);
