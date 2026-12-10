// Writes one SVG illustration per restaurant and per dish into public/images/.
// Deterministic: the same data always produces the same bytes. Run by `npm run images`.
// No network, no API key: the files are plain SVG committed to the repo.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DISHES, listRestaurants } from '../src/data/repository';

type Motif = 'plate' | 'bowl' | 'pizza' | 'burger' | 'dosa' | 'cup' | 'skewer';

const MOTIF_RULES: [RegExp, Motif][] = [
  [/pizza/i, 'pizza'],
  [/burger/i, 'burger'],
  [/dosa|south indian|idli/i, 'dosa'],
  [/kebab|bbq|tikka|grill/i, 'skewer'],
  [/chai|beverage|coffee|tea|juice|shake/i, 'cup'],
  [/biryani|noodle|chinese|asian|soup|rice|mughlai/i, 'bowl'],
];

const motifFor = (text: string): Motif => MOTIF_RULES.find(([re]) => re.test(text))?.[1] ?? 'plate';

// Simple shapes drawn in white or warm colours, centred on (400, 240).
const MOTIFS: Record<Motif, string> = {
  plate: '<circle cx="400" cy="240" r="130" fill="#fff"/><circle cx="400" cy="240" r="88" fill="#fff" fill-opacity=".55"/>',
  bowl:
    '<path d="M250 200 H550 Q550 360 400 360 Q250 360 250 200 Z" fill="#fff"/>' +
    '<path d="M330 170 q14 -26 0 -48 M400 170 q14 -26 0 -48 M470 170 q14 -26 0 -48" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-opacity=".85"/>',
  pizza:
    '<path d="M400 110 L590 390 Q400 430 210 390 Z" fill="#FFE08A" stroke="#fff" stroke-width="10" stroke-linejoin="round"/>' +
    '<circle cx="380" cy="250" r="20" fill="#C92A2A"/><circle cx="440" cy="310" r="20" fill="#C92A2A"/><circle cx="370" cy="335" r="15" fill="#C92A2A"/>',
  burger:
    '<path d="M250 190 Q400 100 550 190 Z" fill="#F59F00"/>' +
    '<rect x="246" y="200" width="308" height="28" rx="10" fill="#5D4037"/>' +
    '<rect x="246" y="232" width="308" height="16" rx="8" fill="#2B8A3E"/>' +
    '<path d="M250 252 H550 Q550 300 520 300 H280 Q250 300 250 252 Z" fill="#F59F00"/>',
  dosa:
    '<path d="M200 370 L600 370 L400 120 Z" fill="#FFF3BF" stroke="#fff" stroke-width="8" stroke-linejoin="round"/>' +
    '<path d="M300 330 Q400 260 500 330" fill="none" stroke="#A0522D" stroke-width="8" stroke-linecap="round" stroke-opacity=".5"/>',
  cup:
    '<path d="M290 180 H510 L470 360 H330 Z" fill="#fff"/>' +
    '<ellipse cx="400" cy="366" rx="130" ry="20" fill="#fff" fill-opacity=".8"/>' +
    '<path d="M510 220 q60 0 0 70" fill="none" stroke="#fff" stroke-width="14"/>',
  skewer:
    '<g transform="rotate(-18 400 240)"><rect x="200" y="232" width="400" height="12" rx="6" fill="#fff"/>' +
    [260, 330, 400, 470, 530].map((x) => `<rect x="${x - 26}" y="208" width="52" height="60" rx="16" fill="#8B3A1E"/>`).join('') +
    '</g>',
};

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function illustration(title: string, motif: Motif, colors: [string, string]): string {
  const label = escapeXml(title);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500" role="img" aria-label="${label}">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${colors[0]}"/><stop offset="1" stop-color="${colors[1]}"/></linearGradient></defs>
<rect width="800" height="500" fill="url(#bg)"/>
<circle cx="640" cy="90" r="150" fill="#fff" fill-opacity=".12"/>
${MOTIFS[motif]}
<rect y="400" width="800" height="100" fill="#000" fill-opacity=".3"/>
<text x="36" y="464" font-family="Nunito, Arial, sans-serif" font-size="40" font-weight="800" fill="#fff">${label}</text>
</svg>
`;
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public', 'images');

const restaurants = listRestaurants();
const byId = new Map(restaurants.map((r) => [r.id, r]));
const files: Record<string, string> = {};

for (const r of restaurants) {
  files[`restaurants/${r.id}.svg`] = illustration(r.name, motifFor(r.cuisine), r.colors);
}
for (const d of DISHES) {
  const r = byId.get(d.restaurantId);
  if (!r) throw new Error(`Dish ${d.id} points to unknown restaurant ${d.restaurantId}`);
  const byDish = motifFor(d.name);
  const motif = byDish === 'plate' ? motifFor(r.cuisine) : byDish;
  files[`dishes/${d.id}.svg`] = illustration(d.name, motif, r.colors);
}

// Regenerate from scratch so removed entries do not leave stale files behind.
rmSync(path.join(OUT, 'restaurants'), { recursive: true, force: true });
rmSync(path.join(OUT, 'dishes'), { recursive: true, force: true });
for (const [rel, body] of Object.entries(files)) {
  const file = path.join(OUT, rel);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, body);
}
console.log(`generate-illustrations: wrote ${Object.keys(files).length} SVG files to public/images`);
