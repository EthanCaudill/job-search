// Builds src/data/us-places.json from the US Census Gazetteer places file (public domain).
//   Download: https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2024_Gazetteer/2024_Gaz_place_national.zip
//   node tools/build-places.mjs path/to/2024_Gaz_place_national.txt
import fs from 'node:fs';
const src = process.argv[2];
if (!src) throw new Error('usage: node tools/build-places.mjs <Gaz_place_national.txt>');
const out = {};
const add = (st, name, rec) => {
  const k = name.toLowerCase().trim();
  if (!k) return;
  const m = (out[st] ??= {});
  if (!m[k] || m[k][2] < rec[2]) m[k] = rec; // same name twice in a state: keep the larger place
};
const lines = fs.readFileSync(src, 'utf8').split(/\r?\n/).slice(1);
for (const line of lines) {
  const c = line.split('\t').map((s) => s.trim());
  if (c.length < 12) continue;
  const [st, , , rawName, , , aland] = c;
  const lat = +(+c[10]).toFixed(3), lon = +(+c[11]).toFixed(3);
  const name = rawName
    .replace(/\s*\(balance\)$/, '')
    .replace(/\s+(city and borough|consolidated government|unified government|metropolitan government|metro government|urban county|city|town|village|borough|CDP|municipality|comunidad|zona urbana|plantation|corporation)$/i, '')
    .replace(/\s+(city and borough|consolidated government|unified government|metropolitan government|metro government|urban county|city|town|village|borough|CDP|municipality)$/i, '');
  const rec = [lat, lon, Math.round(+aland / 1e6)];
  add(st, name, rec);
  // "Lexington-Fayette", "Louisville/Jefferson County", "Nashville-Davidson": also index the first part.
  const first = name.split(/[-/]/)[0];
  if (first !== name && !out[st]?.[first.toLowerCase()]) add(st, first, rec);
}
fs.writeFileSync(new URL('../src/data/us-places.json', import.meta.url), JSON.stringify(out));
console.log('states:', Object.keys(out).length, 'places:', Object.values(out).reduce((n, m) => n + Object.keys(m).length, 0));
