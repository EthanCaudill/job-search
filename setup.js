#!/usr/bin/env node
// Local setup page:  npm start  ->  http://localhost:3977
// Set your home city and commute radius, upload a resume (PDF, Word or text), then run the search and open the report.
// Everything stays on this computer: the resume is read here and only the extracted skills are saved (profile.json).
import http from 'node:http';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawn, exec } from 'node:child_process';
import pdf from 'pdf-parse/lib/pdf-parse.js';
import mammoth from 'mammoth';
import { ROOT, PROFILE_PATH, loadProfile } from './src/config.js';
import { suggestCities } from './src/geo.js';
import { SKILLS, skillsFromText, gpaFromText } from './src/skills.js';

const PORT = Number(process.env.PORT) || 3977;
const MAX_UPLOAD = 10 * 1024 * 1024;
const run = { running: false, log: [], code: null, startedAt: null };

const send = (res, status, body, type = 'application/json') => {
  res.writeHead(status, { 'content-type': type + (type.startsWith('text/') || type.endsWith('json') ? '; charset=utf-8' : ''), 'cache-control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const readBody = (req, limit = MAX_UPLOAD) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('File is too large (10 MB max).')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });

async function resumeText(buf, name = '') {
  const ext = name.toLowerCase().split('.').pop();
  if (ext === 'pdf' || buf.subarray(0, 4).toString() === '%PDF') return (await pdf(buf)).text;
  if (ext === 'docx') return (await mammoth.extractRawText({ buffer: buf })).value;
  if (['txt', 'md', 'rtf', 'text'].includes(ext)) return buf.toString('utf8');
  throw new Error('Upload a PDF, Word (.docx) or plain-text resume.');
}

function cleanProfile(p) {
  const num = (v, lo, hi) => (v === '' || v == null || !isFinite(+v) ? null : Math.min(hi, Math.max(lo, +v)));
  const home = p.home && isFinite(+p.home.lat) && isFinite(+p.home.lon)
    ? { label: String(p.home.label || '').slice(0, 80), state: String(p.home.state || '').toUpperCase().slice(0, 2), lat: +p.home.lat, lon: +p.home.lon }
    : null;
  const skills = {};
  for (const [k, v] of Object.entries(p.skills || {}).slice(0, 80)) {
    const name = String(k).toLowerCase().trim().slice(0, 40);
    if (name) skills[name] = num(v, 1, 10) ?? 5;
  }
  return {
    home,
    maxMiles: home ? num(p.maxMiles, 5, 500) ?? 50 : 0,
    gpa: num(p.gpa, 0, 4),
    skills,
    extraQueries: (Array.isArray(p.extraQueries) ? p.extraQueries : String(p.extraQueries || '').split(','))
      .map((q) => String(q).trim().slice(0, 60)).filter(Boolean).slice(0, 10),
    resumeFile: p.resumeFile ? String(p.resumeFile).slice(0, 120) : null,
    updated: new Date().toISOString(),
  };
}

function startSearch(quick) {
  if (run.running) return false;
  Object.assign(run, { running: true, log: [], code: null, startedAt: Date.now() });
  const child = spawn(process.execPath, ['search.js', ...(quick ? ['--quick'] : [])], { cwd: ROOT });
  const onData = (d) => {
    for (const line of d.toString().split(/\r?\n/)) if (line.trim()) run.log.push(line);
    if (run.log.length > 400) run.log.splice(0, run.log.length - 400);
  };
  child.stdout.on('data', onData);
  child.stderr.on('data', onData);
  child.on('close', (code) => Object.assign(run, { running: false, code }));
  return true;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  // Only answer this computer, and refuse cross-site form posts from other pages.
  const origin = req.headers.origin;
  if (req.method !== 'GET' && origin && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return send(res, 403, { error: 'Forbidden' });
  try {
    if (req.method === 'GET' && url.pathname === '/') return send(res, 200, readFileSync(join(ROOT, 'setup', 'index.html')), 'text/html');
    if (req.method === 'GET' && url.pathname === '/api/profile') return send(res, 200, loadProfile() || {});
    if (req.method === 'GET' && url.pathname === '/api/cities') return send(res, 200, suggestCities(url.searchParams.get('q') || ''));
    if (req.method === 'GET' && url.pathname === '/api/skills') return send(res, 200, Object.keys(SKILLS).sort());
    if (req.method === 'POST' && url.pathname === '/api/resume') {
      const name = decodeURIComponent(req.headers['x-filename'] || 'resume');
      const text = await resumeText(await readBody(req), name);
      if (text.trim().length < 50) throw new Error("Couldn't read text from that file. If it's a scanned image, try a Word or text version.");
      return send(res, 200, { file: name, chars: text.length, skills: skillsFromText(text), gpa: gpaFromText(text) });
    }
    if (req.method === 'POST' && url.pathname === '/api/profile') {
      const p = cleanProfile(JSON.parse((await readBody(req, 200000)).toString('utf8') || '{}'));
      writeFileSync(PROFILE_PATH, JSON.stringify(p, null, 2) + '\n');
      return send(res, 200, p);
    }
    if (req.method === 'POST' && url.pathname === '/api/search') {
      const started = startSearch(url.searchParams.get('quick') === '1');
      return send(res, started ? 200 : 409, started ? { ok: true } : { error: 'A search is already running.' });
    }
    if (req.method === 'GET' && url.pathname === '/api/search') {
      return send(res, 200, { running: run.running, code: run.code, log: run.log.slice(-60), startedAt: run.startedAt, hasReport: existsSync(join(ROOT, 'reports', 'latest.html')) });
    }
    if (req.method === 'GET' && url.pathname === '/report') {
      const f = join(ROOT, 'reports', 'latest.html');
      return existsSync(f) ? send(res, 200, readFileSync(f), 'text/html') : send(res, 404, 'No report yet. Run a search first.', 'text/plain');
    }
    send(res, 404, { error: 'Not found' });
  } catch (e) {
    send(res, 400, { error: e.message });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  const link = `http://localhost:${PORT}`;
  console.log(`Job search setup is running at ${link}  (Ctrl+C to stop)`);
  if (!process.argv.includes('--no-open')) {
    const cmd = process.platform === 'win32' ? `start "" "${link}"` : process.platform === 'darwin' ? `open "${link}"` : `xdg-open "${link}"`;
    exec(cmd);
  }
});
