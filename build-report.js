#!/usr/bin/env node
// Rebuilds reports/latest.html from the last results (no searching).   node build-report.js [--open]
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { exec } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toHTML } from './src/report.js';
import { loadConfig } from './src/config.js';
import { vetAll } from './src/vet.js';

const ROOT = dirname(fileURLToPath(import.meta.url));
const read = async (p, fallback) => (existsSync(p) ? JSON.parse(await readFile(p, 'utf8')) : fallback);
const jobs = await read(join(ROOT, 'data', 'latest.json'), []);
const cfg = loadConfig();
// Re-run the scam / legitimacy checks so rule or watchlist changes apply without a new search.
vetAll(jobs, cfg);
await writeFile(join(ROOT, 'data', 'latest.json'), JSON.stringify(jobs, null, 1));
const meta = await read(join(ROOT, 'data', 'meta.json'), { newCount: 0, sourceCounts: {}, manualKeywords: cfg.manualSearchKeywords });
meta.mySkills = Object.keys(cfg.resumeSkills || {});
meta.defaultGpa = cfg.maxGpaRequired ?? null;
meta.home = cfg.local.home || null;
meta.maxMiles = cfg.local.maxMiles || 0;
meta.applied = await read(join(ROOT, 'data', 'applied.json'), []);
meta.generated ??= new Date().toLocaleString();

const out = join(ROOT, 'reports', 'latest.html');
await writeFile(out, toHTML(jobs, meta));
console.log(`Rebuilt ${out} (${jobs.length} jobs, ${meta.applied.length} pre-recorded applications)`);
if (process.argv.includes('--open')) exec(`start "" "${out}"`);
