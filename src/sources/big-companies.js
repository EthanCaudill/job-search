// Big, well-known employers, straight from their own careers sites (no job-board middlemen).
// Only entry-level titles are kept (Software Engineer I, Junior, New Grad, Early Career...),
// and only remote jobs or jobs in your home state / a neighboring state (match.js applies that rule).
// Companies are listed in config.json -> bigCompanies; each entry names the careers system it runs on.
import { get, sleep } from '../http.js';
import { decode, htmlToText } from '../extract.js';
import { STATE_NAMES } from '../geo.js';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const iso = (t) => {
  if (t == null || t === '') return null;
  const ms = typeof t === 'number' ? (t < 1e12 ? t * 1000 : t) : Date.parse(t);
  return Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 10) : null;
};
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
async function postJSON(url, body, retries = 3) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'user-agent': UA, accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(25000),
      });
      if (res.status === 429 || res.status >= 500) { await sleep(5000 * (attempt + 1)); continue; }
      return res.ok ? await res.json() : null;
    } catch {
      await sleep(2000 * (attempt + 1));
    }
  }
  return null;
}
// Careers sites rate-limit hard (HTTP 429), so requests are spaced out and retried with longer waits.
const getJSON = (url) => get(url, { json: true, retries: 3 });

// ---- Entry-level title filter ------------------------------------------------------------
const ROLE = /software|developer|\bengineer\b|\bsde\b|\bswe\b/i;
const NOT_ENTRY = /\b(senior|sr\.?|staff|principal|lead|manager|management|director|architect|head of|vp|distinguished|fellow|expert|specialist|intern(ship)?|co-?op|iii|iv|l[4-9]|level [2-9]|(engineer|developer|sde|swe) (2|3|4|5|v))\b/i;
const ENTRY = /\b(junior|jr\.?|entry[- ]level|entry|new grad(uate)?s?|graduate|early[- ]career|university|campus|associate|apprentice(ship)?|residency|rotational|l3|level 1|(engineer|developer|sde|swe|programmer) (i|1)|202[6-8])\b/i;

/**
 * Is this title an entry-level software role?
 *  plainIsEntry: the company's unlevelled title is its entry level (Amazon "Software Development Engineer").
 *  allowII: the listing came from the company's own early-career filter, where "II" is still entry (Google).
 */
export function entryTitle(title = '', { plainIsEntry = false, allowII = false } = {}) {
  if (!ROLE.test(title)) return false;
  const t = allowII ? title.replace(/\bII\b/, '') : title;
  if (NOT_ENTRY.test(t) || (!allowII && /\bII\b/.test(title))) return false;
  if (ENTRY.test(t)) return true;
  if (allowII) return true;
  return plainIsEntry && !/\b(I{1,3}|[1-5])\s*$/.test(t);
}

// "United States, Washington, Redmond" / "US, CA, Sunnyvale" / "Redmond, WA, US" -> "Redmond, WA"
function cityState(s = '') {
  const p = s.split(',').map((x) => x.trim()).filter(Boolean);
  const isUS = (x) => /^(us|usa|united states( of america)?)$/i.test(x);
  const code = (x) => (/^[A-Z]{2}$/.test(x) ? x : STATE_NAMES[x.toLowerCase()] || null);
  if (p.length >= 3 && isUS(p[0]) && code(p[1])) return `${p.slice(2).join(', ')}, ${code(p[1])}`;
  if (p.length >= 2 && isUS(p[p.length - 1])) p.pop();
  if (p.length >= 2 && code(p[p.length - 1])) return `${p.slice(0, -1).join(', ')}, ${code(p[p.length - 1])}`;
  return p.join(', ');
}
const remoteLoc = (s = '') => /\bremote\b|\bvirtual\b|work from home|anywhere in the u/i.test(s);
const usLoc = (s = '') => /\b(us|usa|united states)\b|,\s*[A-Z]{2}\b/i.test(s) && !/canada|mexico|india|united kingdom|ireland|israel|germany/i.test(s);

function job(co, fields) {
  const locs = (fields.locations || []).map(cityState).filter(Boolean);
  const remote = fields.remote ?? locs.some(remoteLoc);
  return {
    source: 'Company site',
    bigCo: true,
    company: co.name,
    location: [...new Set(locs)].join('; ') || (remote ? 'Remote (US)' : ''),
    remote,
    workMode: remote && locs.every(remoteLoc) ? 'remote' : fields.workMode || (remote ? 'unknown' : 'onsite'),
    ...fields,
    locations: undefined,
    title: decode(fields.title || ''),
  };
}

// ---- Adapters -------------------------------------------------------------------------------

/** amazon.jobs public search JSON. */
async function amazon(co, { quick }) {
  const out = new Map();
  for (const q of co.queries || ['software development engineer I', 'early career software', 'software development engineer', 'software engineer']) {
    for (let offset = 0; offset < (quick ? 100 : 500); offset += 100) {
      const d = await getJSON(`https://www.amazon.jobs/en/search.json?base_query=${encodeURIComponent(q)}&normalized_country_code%5B%5D=USA&result_limit=100&offset=${offset}&sort=recent`);
      const list = d?.jobs || [];
      for (const j of list) {
        if (out.has(j.id) || !entryTitle(j.title, { plainIsEntry: /software dev(elopment)? engineer|^software engineer/i.test(j.title) })) continue;
        const locs = (j.locations || []).map((l) => { try { const o = JSON.parse(l); return o.normalizedLocation || o.location; } catch { return l; } });
        out.set(j.id, job(co, {
          id: `amazon-${j.id_icims || j.id}`,
          title: j.title,
          locations: locs.length ? locs : [j.normalized_location || j.location],
          url: `https://www.amazon.jobs${j.job_path}`,
          postedAt: iso(j.posted_date),
          description: htmlToText(`${j.description || ''}<br>Basic qualifications:<br>${j.basic_qualifications || ''}<br>Preferred qualifications:<br>${j.preferred_qualifications || ''}`),
        }));
      }
      if (list.length < 100) break;
      await sleep(400);
    }
  }
  return [...out.values()];
}

/** Eightfold "pcsx" careers sites (Microsoft and others). */
async function eightfold(co, { quick }) {
  const out = new Map();
  for (const q of co.queries || ['software engineer', 'software developer']) {
    const size = co.pageSize || 10;
    for (let start = 0; start < (quick ? 3 : co.maxPages || 15) * size; start += size) {
      const d = await getJSON(`https://${co.host}/api/pcsx/search?domain=${co.domain}&query=${encodeURIComponent(q)}&location=United%20States&start=${start}&num=${size}&sort_by=timestamp`);
      const list = d?.data?.positions || [];
      for (const p of list) {
        if (out.has(p.id) || !entryTitle(p.name, { plainIsEntry: !!co.plainIsEntry })) continue;
        const wl = (p.workLocationOption || '').toLowerCase();
        out.set(p.id, { p, j: job(co, {
          id: `${slug(co.name)}-${p.displayJobId || p.id}`,
          title: p.name,
          locations: p.standardizedLocations?.length ? p.standardizedLocations : p.locations,
          remote: wl === 'remote' || (p.locations || []).some(remoteLoc),
          workMode: wl === 'remote' ? 'remote' : wl === 'hybrid' ? 'hybrid' : wl === 'onsite' ? 'onsite' : 'unknown',
          url: `https://${co.host}${p.positionUrl || `/careers/job/${p.id}`}`,
          postedAt: iso(p.postedTs || p.creationTs),
        }) });
      }
      if (list.length < size) break;
      await sleep(1200);
    }
  }
  // Descriptions only for the entry-level ones we kept.
  for (const { p, j } of out.values()) {
    const d = await getJSON(`https://${co.host}/api/pcsx/position_details?position_id=${p.id}&domain=${co.domain}&hl=en`);
    j.description = htmlToText(d?.data?.jobDescription || d?.data?.job_description || '');
    await sleep(1000);
  }
  return [...out.values()].map((x) => x.j);
}

/** Older Eightfold API (Netflix). */
async function eightfoldV2(co) {
  const out = new Map();
  for (const q of co.queries || ['software engineer']) {
    const d = await get(`https://${co.host}/api/apply/v2/jobs?domain=${co.domain}&query=${encodeURIComponent(q)}&num=100`, { json: true });
    for (const p of d?.positions || []) {
      if (out.has(p.id) || !entryTitle(p.name, {})) continue;
      out.set(p.id, job(co, {
        id: `${slug(co.name)}-${p.display_job_id || p.id}`,
        title: p.name,
        locations: p.locations || [p.location],
        url: p.canonicalPositionUrl || `https://${co.host}/careers/job/${p.id}`,
        postedAt: iso(p.t_create),
        description: htmlToText(p.job_description || ''),
      }));
    }
  }
  return [...out.values()];
}

/** Google Careers: results page with embedded data, filtered to Google's own "Early" career level. */
async function google(co, { quick }) {
  const out = new Map();
  for (const q of co.queries || ['software engineer', 'software developer']) {
    for (let page = 1; page <= (quick ? 2 : 8); page++) {
      const html = await get(`https://www.google.com/about/careers/applications/jobs/results?q=${encodeURIComponent(q)}&target_level=EARLY&location=United%20States&page=${page}`);
      const i = html ? html.indexOf("AF_initDataCallback({key: 'ds:1'") : -1;
      if (i < 0) break;
      let list = [];
      try {
        const s = html.slice(i);
        list = JSON.parse(s.slice(s.indexOf('data:') + 5, s.indexOf(', sideChannel')))[0] || [];
      } catch { break; }
      for (const x of list) {
        const [id, title] = x;
        if (out.has(id) || !entryTitle(title, { allowII: true })) continue;
        const locs = (x[9] || []).map((l) => l[0]);
        out.set(id, job(co, {
          id: `google-${id}`,
          title,
          locations: locs,
          url: `https://www.google.com/about/careers/applications/jobs/results/${id}-${slug(title)}`,
          postedAt: iso(x[12]?.[0]),
          description: htmlToText(`${x[10]?.[1] || ''}<br>Responsibilities:<br>${x[3]?.[1] || ''}<br>${x[4]?.[1] || ''}`),
        }));
      }
      if (list.length < 20) break;
      await sleep(600);
    }
  }
  return [...out.values()];
}

/** Apple Jobs: search page with embedded data. */
async function apple(co, { quick }) {
  const out = new Map();
  for (const q of co.queries || ['software engineer']) {
    for (let page = 1; page <= (quick ? 2 : 10); page++) {
      const html = await get(`https://jobs.apple.com/en-us/search?search=${encodeURIComponent(q)}&location=united-states-USA&page=${page}`);
      const k = html ? html.indexOf('__staticRouterHydrationData = JSON.parse(') : -1;
      if (k < 0) break;
      let list = [];
      try {
        const st = k + '__staticRouterHydrationData = JSON.parse('.length;
        list = JSON.parse(JSON.parse(html.slice(st, html.indexOf('");', st) + 1))).loaderData?.search?.searchResults || [];
      } catch { break; }
      for (const r of list) {
        const title = r.postingTitle || '';
        if (out.has(r.id) || !entryTitle(title, {})) continue;
        const locs = (r.locations || []).map((l) => [l.city, l.stateProvince, l.countryName].filter(Boolean).join(', ') || l.name);
        out.set(r.id, job(co, {
          id: `apple-${r.positionId || r.id}`,
          title,
          locations: locs,
          remote: !!r.homeOffice,
          url: `https://jobs.apple.com/en-us/details/${r.positionId || r.id}/${r.transformedPostingTitle || slug(title)}`,
          postedAt: iso(r.postDateInGMT || r.postingDate),
          description: r.jobSummary || '',
        }));
      }
      if (list.length < 20) break;
      await sleep(600);
    }
  }
  return [...out.values()];
}

/** Workday career sites: https://{tenant}.{wd}.myworkdayjobs.com/{site} */
async function workday(co, { quick }) {
  const base = `https://${co.tenant}.${co.wd}.myworkdayjobs.com/wday/cxs/${co.tenant}/${co.site}`;
  const out = new Map();
  // Workday rate-limits shared IPs hard: search for entry-level wording directly and stop after a time budget.
  const deadline = Date.now() + (co.maxSeconds || (quick ? 45 : 90)) * 1000;
  for (const q of co.queries || ['new grad software engineer', 'associate software engineer', 'software engineer']) {
    for (let offset = 0; offset < (quick ? 40 : 100) && Date.now() < deadline; offset += 20) {
      const d = await postJSON(`${base}/jobs`, { limit: 20, offset, searchText: q, appliedFacets: {} }, 2);
      const list = d?.jobPostings || [];
      for (const p of list) if (p.externalPath && !out.has(p.externalPath) && entryTitle(p.title, { plainIsEntry: !!co.plainIsEntry })) out.set(p.externalPath, p);
      if (list.length < 20) break;
      await sleep(1000);
    }
  }
  const jobs = [];
  for (const [path, p] of out) {
    if (Date.now() > deadline + 60000) break;
    const d = (await getJSON(`${base}${path}`))?.jobPostingInfo;
    await sleep(800);
    if (!d) continue;
    const locs = [d.location, ...(d.additionalLocations || [])].filter(Boolean);
    if (!locs.some((l) => usLoc(l) || remoteLoc(l)) && !/united states|\bUSA?\b/i.test(d.country?.descriptor || '')) continue;
    const remote = /remote/i.test(d.remoteType || '') || locs.some(remoteLoc);
    jobs.push(job(co, {
      id: `${slug(co.name)}-${d.jobReqId || path}`,
      title: d.title || p.title,
      locations: locs,
      remote,
      workMode: /remote/i.test(d.remoteType || '') ? 'remote' : /hybrid|flex/i.test(d.remoteType || '') ? 'hybrid' : 'unknown',
      url: d.externalUrl || `https://${co.tenant}.${co.wd}.myworkdayjobs.com/${co.site}${path}`,
      postedAt: iso(d.startDate),
      description: htmlToText(d.jobDescription || ''),
    }));
  }
  return jobs;
}

/** Greenhouse job boards: boards-api.greenhouse.io/v1/boards/{board}/jobs */
async function greenhouse(co) {
  const d = await get(`https://boards-api.greenhouse.io/v1/boards/${co.board}/jobs?content=true`, { json: true });
  return (d?.jobs || [])
    .filter((j) => entryTitle(j.title, { plainIsEntry: !!co.plainIsEntry }))
    .map((j) => {
      const loc = j.location?.name || '';
      return job(co, {
        id: `gh-${co.board}-${j.id}`,
        title: j.title,
        locations: loc.split(/;|\s\|\s/).map((s) => s.trim()),
        url: j.absolute_url,
        postedAt: iso(j.first_published || j.updated_at),
        description: htmlToText(decode(j.content || '')),
      });
    })
    .filter((j) => j.remote ? !/canada|united kingdom|ireland|india|europe|emea|apac/i.test(j.location) : usLoc(j.location));
}

const ADAPTERS = { amazon, eightfold, eightfoldV2, google, apple, workday, greenhouse };

/** Search every company in cfg.bigCompanies. */
export async function bigCompanies(cfg, log, { quick = false } = {}) {
  const list = (cfg.bigCompanies || []).filter((c) => c.enabled !== false && ADAPTERS[c.type]);
  // One company at a time: several share the same careers platform (Workday, Eightfold), which rate-limits by IP.
  const results = [];
  for (const co of list) {
    const t0 = Date.now();
    try {
      results.push({ co, jobs: await ADAPTERS[co.type](co, { quick }) });
    } catch (e) {
      log(`${co.name} careers failed: ${e.message}`);
      results.push({ co, jobs: [] });
    }
    if (process.env.BIGCO_DEBUG) log(`  ${co.name}: ${results.at(-1).jobs.length} (${Math.round((Date.now() - t0) / 1000)}s)`);
    await sleep(co.type === 'workday' ? 2000 : 500);
  }
  const found = results.filter((r) => r.jobs.length).map((r) => `${r.co.name} ${r.jobs.length}`);
  log(`Big companies: ${results.reduce((n, r) => n + r.jobs.length, 0)} entry-level postings${found.length ? ` (${found.join(', ')})` : ''}`);
  return results.flatMap((r) => r.jobs);
}
