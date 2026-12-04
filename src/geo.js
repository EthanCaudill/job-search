// Distance from home for on-site / hybrid jobs, anywhere in the US. Straight-line miles.
// City coordinates come from the US Census Gazetteer (src/data/us-places.json, built by tools/build-places.mjs).
// A city that can't be found comes back as unknown (null), never as "in range".
import { readFileSync } from 'node:fs';

const PLACES = JSON.parse(readFileSync(new URL('./data/us-places.json', import.meta.url), 'utf8'));

export const STATE_NAMES = {
  alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA', colorado: 'CO', connecticut: 'CT', delaware: 'DE',
  'district of columbia': 'DC', florida: 'FL', georgia: 'GA', hawaii: 'HI', idaho: 'ID', illinois: 'IL', indiana: 'IN', iowa: 'IA',
  kansas: 'KS', kentucky: 'KY', louisiana: 'LA', maine: 'ME', maryland: 'MD', massachusetts: 'MA', michigan: 'MI', minnesota: 'MN',
  mississippi: 'MS', missouri: 'MO', montana: 'MT', nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH', 'new jersey': 'NJ',
  'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC', 'north dakota': 'ND', ohio: 'OH', oklahoma: 'OK', oregon: 'OR',
  pennsylvania: 'PA', 'puerto rico': 'PR', 'rhode island': 'RI', 'south carolina': 'SC', 'south dakota': 'SD', tennessee: 'TN',
  texas: 'TX', utah: 'UT', vermont: 'VT', virginia: 'VA', washington: 'WA', 'west virginia': 'WV', wisconsin: 'WI', wyoming: 'WY',
};
export const STATE_FULL = Object.fromEntries(Object.entries(STATE_NAMES).map(([n, c]) => [c, n.replace(/\b\w/g, (x) => x.toUpperCase())]));
// Longest names first so "west virginia" wins over "virginia".
const NAMES_BY_LEN = Object.keys(STATE_NAMES).sort((a, b) => b.length - a.length);

/** "KY", "Kentucky", "Kentucky Metropolitan Area" -> "KY"; anything else -> null. */
export function stateCode(s = '') {
  const t = s.trim();
  if (/^[A-Za-z]{2}$/.test(t)) return PLACES[t.toUpperCase()] ? t.toUpperCase() : null;
  const l = t.toLowerCase();
  const n = NAMES_BY_LEN.find((name) => l === name || l.startsWith(name + ' '));
  return n ? STATE_NAMES[n] : null;
}

export function miles([a, b], [c, d]) {
  const r = Math.PI / 180, R = 3958.8;
  const x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

const cityKey = (s) => s.toLowerCase().trim().replace(/^(st\.?|saint)\s+/, 'st. ').replace(/^ft\.?\s+/, 'fort ').replace(/^mt\.?\s+/, 'mount ');
function lookup(st, city) {
  const m = PLACES[st];
  if (!m) return null;
  const k = cityKey(city);
  return m[k] || m[k.replace(/^st\. /, 'saint ')] || m[k.replace(/^st\. /, 'st ')] || null;
}

/**
 * Find {city, state, coords} for a location string, or null.
 * Handles "City, ST", "City, State", "Greater City Area", "City Metropolitan Area" (no state:
 * prefers homeState, then the largest place with that name).
 */
export function locate(loc = '', homeState = null) {
  let s = loc.replace(/\s*\(.*?\)/g, '').replace(/,?\s*(united states( of america)?|usa|us)$/i, '').trim();
  s = s.replace(/^greater\s+/i, '').replace(/\s+(metropolitan|metro)\s+area$/i, '').replace(/\s+(area|region|metroplex)$/i, '');
  const parts = s.split(',').map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return null;
  const city = parts[0];
  let st = null;
  for (const p of parts.slice(1)) {
    st = stateCode(p);
    if (st) break;
    if (/^\d{5}$/.test(p)) continue; // "City, ST, 40502" variants
    return null; // another country or something unrecognised
  }
  if (st) {
    const c = lookup(st, city);
    return c ? { city, state: st, coords: [c[0], c[1]] } : null;
  }
  if (stateCode(city)) return null; // just a state name, e.g. "Kentucky"
  if (homeState) {
    const c = lookup(homeState, city);
    if (c) return { city, state: homeState, coords: [c[0], c[1]] };
  }
  let best = null;
  for (const code of Object.keys(PLACES)) {
    const c = lookup(code, city);
    if (c && (!best || c[2] > best.c[2])) best = { code, c };
  }
  return best ? { city, state: best.code, coords: [best.c[0], best.c[1]] } : null;
}

/** Search box helper for the setup page: "lex" -> [{label:"Lexington, KY", lat, lon}, ...] (largest first). */
export function suggestCities(q = '', limit = 8) {
  const m = q.toLowerCase().match(/^\s*([^,]+?)\s*(?:,\s*([a-z ]*))?$/);
  if (!m || m[1].length < 2) return [];
  const [, name, stPart] = m;
  const want = stPart ? stateCode(stPart) : null;
  const hits = [];
  for (const [code, places] of Object.entries(PLACES)) {
    if (want && code !== want) continue;
    if (stPart && !want && !STATE_FULL[code]?.toLowerCase().startsWith(stPart.trim()) && !code.toLowerCase().startsWith(stPart.trim())) continue;
    for (const [k, c] of Object.entries(places)) if (k.startsWith(name)) hits.push({ k, code, c });
  }
  // Exact name first, then bigger places; "Lexington-Fayette" and its "Lexington" alias share coordinates, keep the short one.
  hits.sort((a, b) => (b.k === name) - (a.k === name) || b.c[2] - a.c[2] || a.k.length - b.k.length);
  const seen = new Set();
  const uniq = hits.filter((h) => { const id = h.code + h.c[0] + ',' + h.c[1]; return !seen.has(id) && seen.add(id); });
  return uniq.slice(0, limit).map(({ k, code, c }) => ({
    label: `${k.replace(/\b\w/g, (x) => x.toUpperCase())}, ${code}`, state: code, lat: c[0], lon: c[1],
  }));
}

/** Straight-line miles from home, or null when no listed city can be found. */
export function distanceFromHome(loc = '', cfg) {
  if (cfg.local?.homeLat == null) return null; // no home set: everything must be remote
  // Multi-location postings ("Paducah, KY; Valparaiso, IN") use the closest listed city.
  let best = null;
  for (const part of loc.split(/;|\s\/\s|\s+or\s+|\s+\|\s+/i)) {
    const hit = locate(part.trim(), cfg.local.homeState);
    if (!hit) continue;
    const mi = Math.round(miles([cfg.local.homeLat, cfg.local.homeLon], hit.coords));
    if (!best || mi < best.miles) best = { miles: mi, city: `${hit.city}, ${hit.state}` };
  }
  return best;
}

// States that share a border with each state (DC counts as touching MD and VA).
export const NEIGHBORS = {
  AL: ['FL', 'GA', 'MS', 'TN'], AK: [], AZ: ['CA', 'CO', 'NM', 'NV', 'UT'], AR: ['LA', 'MO', 'MS', 'OK', 'TN', 'TX'],
  CA: ['AZ', 'NV', 'OR'], CO: ['AZ', 'KS', 'NE', 'NM', 'OK', 'UT', 'WY'], CT: ['MA', 'NY', 'RI'], DE: ['MD', 'NJ', 'PA'],
  DC: ['MD', 'VA'], FL: ['AL', 'GA'], GA: ['AL', 'FL', 'NC', 'SC', 'TN'], HI: [], ID: ['MT', 'NV', 'OR', 'UT', 'WA', 'WY'],
  IL: ['IA', 'IN', 'KY', 'MO', 'WI'], IN: ['IL', 'KY', 'MI', 'OH'], IA: ['IL', 'MN', 'MO', 'NE', 'SD', 'WI'],
  KS: ['CO', 'MO', 'NE', 'OK'], KY: ['IL', 'IN', 'MO', 'OH', 'TN', 'VA', 'WV'], LA: ['AR', 'MS', 'TX'], ME: ['NH'],
  MD: ['DC', 'DE', 'PA', 'VA', 'WV'], MA: ['CT', 'NH', 'NY', 'RI', 'VT'], MI: ['IN', 'OH', 'WI'], MN: ['IA', 'ND', 'SD', 'WI'],
  MS: ['AL', 'AR', 'LA', 'TN'], MO: ['AR', 'IA', 'IL', 'KS', 'KY', 'NE', 'OK', 'TN'], MT: ['ID', 'ND', 'SD', 'WY'],
  NE: ['CO', 'IA', 'KS', 'MO', 'SD', 'WY'], NV: ['AZ', 'CA', 'ID', 'OR', 'UT'], NH: ['MA', 'ME', 'VT'], NJ: ['DE', 'NY', 'PA'],
  NM: ['AZ', 'CO', 'OK', 'TX', 'UT'], NY: ['CT', 'MA', 'NJ', 'PA', 'VT'], NC: ['GA', 'SC', 'TN', 'VA'], ND: ['MN', 'MT', 'SD'],
  OH: ['IN', 'KY', 'MI', 'PA', 'WV'], OK: ['AR', 'CO', 'KS', 'MO', 'NM', 'TX'], OR: ['CA', 'ID', 'NV', 'WA'],
  PA: ['DE', 'MD', 'NJ', 'NY', 'OH', 'WV'], PR: [], RI: ['CT', 'MA'], SC: ['GA', 'NC'], SD: ['IA', 'MN', 'MT', 'ND', 'NE', 'WY'],
  TN: ['AL', 'AR', 'GA', 'KY', 'MO', 'MS', 'NC', 'VA'], TX: ['AR', 'LA', 'NM', 'OK'], UT: ['AZ', 'CO', 'ID', 'NM', 'NV', 'WY'],
  VT: ['MA', 'NH', 'NY'], VA: ['DC', 'KY', 'MD', 'NC', 'TN', 'WV'], WA: ['ID', 'OR'], WV: ['KY', 'MD', 'OH', 'PA', 'VA'],
  WI: ['IA', 'IL', 'MI', 'MN'], WY: ['CO', 'ID', 'MT', 'NE', 'SD', 'UT'],
};

/**
 * For big-company jobs: the first listed location in your home state or a state next to it,
 * as {city, state, miles} (miles may be null), or null.
 */
export function inNeighborRegion(loc = '', cfg) {
  const home = cfg.local?.homeState;
  if (!home) return null;
  const ok = new Set([home, ...(NEIGHBORS[home] || [])]);
  let best = null;
  for (const part of loc.split(/;|\s\/\s|\s+or\s+|\s+\|\s+/i)) {
    const hit = locate(part.trim(), null);
    if (!hit || !ok.has(hit.state)) continue;
    const mi = cfg.local.homeLat == null ? null : Math.round(miles([cfg.local.homeLat, cfg.local.homeLon], hit.coords));
    if (!best || (mi ?? 1e9) < (best.miles ?? 1e9)) best = { city: `${hit.city}, ${hit.state}`, state: hit.state, miles: mi };
  }
  return best;
}
