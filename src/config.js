// Loads config.json (shared tool settings) and layers the user's profile.json on top.
// profile.json is written by the setup page (`npm start`) and never committed:
//   { home: {label, state, lat, lon}, maxMiles, skills: {skill: weight}, gpa, extraQueries: [] }
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STATE_FULL } from './geo.js';
import { queriesFromSkills } from './skills.js';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const PROFILE_PATH = join(ROOT, 'profile.json');

export function loadProfile() {
  return existsSync(PROFILE_PATH) ? JSON.parse(readFileSync(PROFILE_PATH, 'utf8')) : null;
}

export function loadConfig() {
  const cfg = JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf8'));
  const p = loadProfile();
  cfg.profile = p;
  cfg.local = { ...(cfg.local || {}) };
  if (p?.home?.lat != null) {
    cfg.local.home = String(p.home.label).replace(/[<>"'&]/g, '');
    cfg.local.homeState = p.home.state;
    cfg.local.homeLat = p.home.lat;
    cfg.local.homeLon = p.home.lon;
    cfg.local.maxMiles = Number(p.maxMiles) || cfg.local.maxMiles || 50;
    // LinkedIn's radius search tops out at 100 miles.
    const city = p.home.label.replace(/,\s*([A-Z]{2})$/, (_, st) => `, ${STATE_FULL[st] || st}`);
    cfg.local.linkedinAnchors = [{ location: city, distance: Math.min(100, cfg.local.maxMiles) }];
  } else {
    cfg.local.maxMiles = 0; // no home set: remote jobs only
    cfg.local.linkedinAnchors = [];
  }
  if (p?.skills && Object.keys(p.skills).length) cfg.resumeSkills = p.skills;
  cfg.resumeSkills ||= {};
  if (p && 'gpa' in p) cfg.maxGpaRequired = p.gpa ?? null;
  // Searches: the shared CS queries plus a few built from the resume's strongest skills.
  const extra = [...queriesFromSkills(cfg.resumeSkills), ...(p?.extraQueries || [])];
  const uniq = (a) => [...new Set(a.map((q) => q.toLowerCase().trim()).filter(Boolean))];
  cfg.linkedin.queries = uniq([...cfg.linkedin.queries, ...extra]);
  cfg.remoteBoardQueries = uniq([...cfg.remoteBoardQueries, ...extra.map((q) => q.replace(/ (developer|engineer)$/, ''))]);
  return cfg;
}
