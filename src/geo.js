// Distance from home for on-site / hybrid jobs. Offline lookup table, straight-line miles.
// Covers Kentucky plus nearby Ohio, Indiana, West Virginia and Tennessee cities.
// A city that isn't listed comes back as unknown (null), never as "in range".

const C = {
  KY: {
    Lexington: [38.040, -84.503], Louisville: [38.253, -85.759], Richmond: [37.748, -84.295], Frankfort: [38.201, -84.873],
    'Bowling Green': [36.990, -86.444], Covington: [39.084, -84.509], Florence: [38.999, -84.627], Georgetown: [38.210, -84.559],
    Owensboro: [37.774, -87.113], Elizabethtown: [37.694, -85.859], Berea: [37.569, -84.296], Nicholasville: [37.881, -84.573],
    Winchester: [37.990, -84.180], Paducah: [37.083, -88.600], Hopkinsville: [36.866, -87.489], Erlanger: [39.017, -84.601],
    Newport: [39.091, -84.496], Hebron: [39.066, -84.701], Danville: [37.646, -84.772], Somerset: [37.092, -84.604],
    London: [37.129, -84.083], Pikeville: [37.479, -82.519], Ashland: [38.478, -82.638], Murray: [36.610, -88.315],
    Morehead: [38.184, -83.433], 'Mount Sterling': [38.056, -83.943], Paris: [38.210, -84.253], Versailles: [38.052, -84.730],
    Shelbyville: [38.212, -85.223], Bardstown: [37.809, -85.467], Lawrenceburg: [38.037, -84.896], Harrodsburg: [37.763, -84.843],
    Corbin: [36.949, -84.097], Middlesboro: [36.608, -83.716], Hazard: [37.249, -83.193], Maysville: [38.641, -83.744],
    Glasgow: [36.996, -85.912], Radcliff: [37.840, -85.949], 'Fort Knox': [37.891, -85.963], Henderson: [37.836, -87.590],
    Madisonville: [37.328, -87.499], Campbellsville: [37.343, -85.342], Burlington: [39.027, -84.724], Independence: [38.943, -84.544],
    'Fort Thomas': [39.075, -84.447], 'Fort Mitchell': [39.059, -84.548], 'Crestview Hills': [39.027, -84.585],
    'Highland Heights': [39.033, -84.452], Union: [38.946, -84.680], Walton: [38.876, -84.610], Simpsonville: [38.222, -85.355],
    'La Grange': [38.408, -85.379], Jeffersontown: [38.194, -85.564], 'St. Matthews': [38.253, -85.656], Prospect: [38.345, -85.616],
    Shepherdsville: [37.988, -85.716], 'Mount Washington': [38.050, -85.746], Cynthiana: [38.390, -84.294], Wilmore: [37.862, -84.661],
    Irvine: [37.700, -83.974], Stanton: [37.846, -83.858], Grayson: [38.333, -82.949], Prestonsburg: [37.666, -82.771],
    Paintsville: [37.815, -82.807],
  },
  OH: {
    Cincinnati: [39.103, -84.512], Mason: [39.360, -84.310], 'West Chester': [39.332, -84.408], 'Blue Ash': [39.232, -84.378],
    Fairfield: [39.346, -84.560], Hamilton: [39.399, -84.561], Dayton: [39.759, -84.192], Kettering: [39.690, -84.169],
    Beavercreek: [39.709, -84.063], Fairborn: [39.821, -84.019], Springfield: [39.924, -83.809], Columbus: [39.961, -82.999],
    Middletown: [39.515, -84.398], Lebanon: [39.435, -84.203], Loveland: [39.269, -84.264], Milford: [39.175, -84.294],
    Sharonville: [39.268, -84.413], Norwood: [39.156, -84.460], Batavia: [39.077, -84.177], Portsmouth: [38.732, -82.998],
    Chillicothe: [39.333, -82.982], Athens: [39.329, -82.101], Wilmington: [39.445, -83.829], Miamisburg: [39.643, -84.287],
    'Wright-Patterson AFB': [39.826, -84.048], 'Huber Heights': [39.844, -84.125], Xenia: [39.685, -83.930], Oxford: [39.507, -84.745],
    Ironton: [38.537, -82.683], Dublin: [40.099, -83.114], Westerville: [40.126, -82.929], Cleveland: [41.499, -81.694],
    Toledo: [41.654, -83.537], Akron: [41.081, -81.519],
  },
  IN: {
    Indianapolis: [39.768, -86.158], Jeffersonville: [38.278, -85.737], 'New Albany': [38.286, -85.824], Clarksville: [38.297, -85.760],
    Columbus: [39.201, -85.921], Bloomington: [39.165, -86.526], Lawrenceburg: [39.091, -84.850], Evansville: [37.972, -87.571],
    Madison: [38.736, -85.380], Carmel: [39.978, -86.118], Fishers: [39.956, -86.014],
  },
  WV: { Huntington: [38.419, -82.445], Charleston: [38.350, -81.633], Morgantown: [39.630, -79.956] },
  TN: { Knoxville: [35.961, -83.921], Nashville: [36.163, -86.781], Chattanooga: [35.046, -85.309], 'Oak Ridge': [36.010, -84.270] },
};

const STATE_CODE = { kentucky: 'KY', ohio: 'OH', indiana: 'IN', 'west virginia': 'WV', tennessee: 'TN' };
const PREFER = ['KY', 'OH', 'IN', 'WV', 'TN'];
const lc = Object.fromEntries(Object.entries(C).map(([st, m]) => [st, Object.fromEntries(Object.entries(m).map(([k, v]) => [k.toLowerCase(), v]))]));

function miles([a, b], [c, d]) {
  const r = Math.PI / 180, R = 3958.8;
  const x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/** Find {city, state, coords} for a location string, or null. */
export function locate(loc = '') {
  let s = loc.replace(/\s*\(.*?\)/g, '').replace(/,?\s*(united states|usa|us)$/i, '').trim();
  s = s.replace(/^greater\s+/i, '').replace(/\s+(metropolitan|metro)\s+area$/i, '').replace(/\s+area$/i, '');
  const parts = s.split(',').map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return null;
  const city = parts[0].toLowerCase().replace(/^st\.?\s/, 'st. ').replace(/^saint\s/, 'st. ');
  let st = null;
  for (const p of parts.slice(1)) {
    if (/^[A-Za-z]{2}$/.test(p)) { st = p.toUpperCase(); break; } // "OH"
    const name = Object.keys(STATE_CODE).find((n) => p.toLowerCase().startsWith(n)); // "Ohio", "Kentucky Metropolitan"
    if (name) { st = STATE_CODE[name]; break; }
    return null; // another state or country
  }
  if (st && !lc[st]) return null;
  if (st) return lc[st][city] ? { city: parts[0], state: st, coords: lc[st][city] } : null;
  for (const p of PREFER) if (lc[p][city]) return { city: parts[0], state: p, coords: lc[p][city] }; // metro name with no state
  return null;
}

/** Straight-line miles from home, or null when the city isn't in the table. */
export function distanceFromHome(loc = '', cfg) {
  // Multi-location postings ("Paducah, KY; Valparaiso, IN") use the closest listed city.
  let best = null;
  for (const part of loc.split(/;|\s\/\s|\s+or\s+/i)) {
    const hit = locate(part.trim());
    if (!hit) continue;
    const mi = Math.round(miles([cfg.local.homeLat, cfg.local.homeLon], hit.coords));
    if (!best || mi < best.miles) best = { miles: mi, city: `${hit.city}, ${hit.state}` };
  }
  return best;
}
