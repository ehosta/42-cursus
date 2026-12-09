#!/usr/bin/env node
// Refresh src/data/catalog.json from the 42 intra API (client credentials in .config/42api.env).
//
//   npm run sync              fetch, merge, write (a backup of the old catalog goes to data/backups/)
//   npm run sync -- --dry-run fetch and show the report without writing
//
// Merge rules:
// - API fields are refreshed: name, XP, team size, registration closed, your level and project marks.
// - Hand-curated fields are kept: French descriptions, prerequisites, objectives (unless empty).
// - A project that disappeared from the cursus (or is "[Deprecated]") is never removed:
//   it gets `obsolete: true` + `obsoleteSince` so the app can flag it and you decide what to do.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ENV_FILE = path.join(ROOT, ".config/42api.env");
const CATALOG = path.join(ROOT, "src/data/catalog.json");
// Your profile (login, level, status and mark per project) is kept apart, in a git-ignored file, so catalog.json can be
// committed and published without personal data.
const LOCAL = path.join(ROOT, "src/data/me.local.json");

// Catalogue with your profile merged in (cat.me, project.me), as the merge logic expects it.
export function loadCatalog() {
  const cat = JSON.parse(fs.readFileSync(CATALOG, "utf8"));
  let me = {};
  try { me = JSON.parse(fs.readFileSync(LOCAL, "utf8")); } catch { /* no profile yet */ }
  cat.me = { login: me.login, level: me.level, campus: me.campus ?? cat.campus };
  for (const [s, p] of Object.entries(cat.projects)) p.me = me.projects?.[s] ?? null;
  return cat;
}
// Write the anonymous catalogue and your profile to their two files.
export function saveCatalog(full) {
  const cat = structuredClone(full);
  const me = { login: cat.me?.login, level: cat.me?.level, campus: cat.me?.campus, projects: {} };
  for (const [s, p] of Object.entries(cat.projects)) { if (p.me) me.projects[s] = p.me; delete p.me; }
  cat.campus = me.campus ?? cat.campus;
  delete cat.me;
  fs.writeFileSync(CATALOG, JSON.stringify(cat));
  fs.writeFileSync(LOCAL, JSON.stringify(me));
}
const BACKUPS = path.join(ROOT, "data/backups");
const API = "https://api.intra.42.fr";
export const CURSUS = 21; // 42cursus

export class CredentialsError extends Error {}

// ---------------------------------------------------------------- API
export function readEnv() {
  if (!fs.existsSync(ENV_FILE)) throw new CredentialsError(`Fichier introuvable : ${path.relative(ROOT, ENV_FILE)} (attendu : FT_UID=… et FT_SECRET=…)`);
  const env = {};
  for (const line of fs.readFileSync(ENV_FILE, "utf8").split("\n")) {
    const i = line.indexOf("=");
    if (i > 0 && !line.trimStart().startsWith("#")) env[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, "");
  }
  if (!env.FT_UID || !env.FT_SECRET) throw new CredentialsError("FT_UID ou FT_SECRET manquant dans .config/42api.env");
  return env;
}

export async function getToken(env) {
  const r = await fetch(`${API}/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: env.FT_UID, client_secret: env.FT_SECRET }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) {
    throw new CredentialsError(
      `Identifiants 42 refusés (${r.status} ${j.error || ""}).\n` +
      "Le secret a probablement expiré ou été régénéré. Va sur https://profile.intra.42.fr/oauth/applications,\n" +
      "ouvre ton application, génère un nouveau secret et mets à jour FT_UID / FT_SECRET dans .config/42api.env.");
  }
  if (j.secret_valid_until) {
    const days = Math.round((j.secret_valid_until * 1000 - Date.now()) / 864e5);
    if (days < 14) console.warn(`⚠ Ton secret 42 expire dans ${days} jour(s) : pense à le renouveler.`);
  }
  return j.access_token;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
export function client(token, refresh = null) {
  let last = 0;
  async function get(p, tries = 0) {
    const wait = 550 - (Date.now() - last); // default apps are limited to 2 requests / second
    if (wait > 0) await sleep(wait);
    last = Date.now();
    let r;
    try { r = await fetch(API + p, { headers: { authorization: `Bearer ${token}` } }); }
    catch (e) { if (tries < 5) { await sleep(2000 * (tries + 1)); return get(p, tries + 1); } throw e; } // network hiccup: retry
    if (r.status === 429 && tries < 5) { await sleep((Number(r.headers.get("retry-after")) || 2) * 1000); return get(p, tries + 1); }
    if (r.status === 401 && refresh && tries < 2) { token = await refresh(); return get(p, tries + 1); } // access token expired: renew
    if (r.status === 401) throw new CredentialsError("Le token a été refusé par l’API (401). Vérifie tes identifiants dans .config/42api.env.");
    if (!r.ok) throw new Error(`GET ${p} → ${r.status}`);
    return { data: await r.json(), total: Number(r.headers.get("x-total")) || null };
  }
  async function all(p) {
    const out = [];
    for (let page = 1; ; page++) {
      const { data } = await get(`${p}${p.includes("?") ? "&" : "?"}page[size]=100&page[number]=${page}`);
      out.push(...data);
      process.stdout.write(`\r  ${p.split("?")[0]} : ${out.length}`);
      if (data.length < 100) break;
    }
    process.stdout.write("\n");
    return out;
  }
  return { get, all };
}

// ---------------------------------------------------------------- merge (pure, testable)
// "49 hours", "7 days", "2 weeks"… → hours (the catalogue counts 7 h per day)
export function estimateHours(txt) {
  const m = /([\d.]+)\s*(hour|day|week|month)/i.exec(String(txt || ""));
  if (!m) return null;
  const n = Number(m[1]);
  return Math.round(n * { hour: 1, day: 7, week: 49, month: 196 }[m[2].toLowerCase()]);
}

function pickSession(project, campusId) {
  const ss = (project.project_sessions || []).filter(s => !s.cursus_id || s.cursus_id === CURSUS);
  return ss.find(s => s.campus_id === campusId) || ss.find(s => !s.campus_id) || ss[0] || null;
}

export function merge(old, { user, projects, campusId, today = new Date().toISOString().slice(0, 10) }) {
  const report = { updated: [], added: [], obsolete: [], revived: [], changes: [] };
  const cat = structuredClone(old);
  const P = cat.projects;
  const api = new Map(projects.map(p => [p.slug, p]));
  const titleSlugs = new Set(cat.titles.flatMap(t => t.cats.flatMap(c => c.slugs)));
  const mine = new Map((user.projects_users || []).filter(pu => !pu.cursus_ids || pu.cursus_ids.includes(CURSUS)).map(pu => [pu.project.slug, pu]));

  const fromApi = (slug, p, base) => {
    const s = pickSession(p, campusId);
    const next = { ...base };
    next.name = p.name.trim().replace(/\s+/g, " ");
    if (Number.isFinite(p.difficulty) && p.difficulty > 0) next.xp = p.difficulty;
    const h = estimateHours(s?.estimate_time);
    if (h) next.h = h;
    if (s) {
      const max = s.solo ? 1 : s.max_people || base.team?.[1] || 1;
      const min = s.solo ? 1 : Math.min(max, base.team?.[0] && base.team[0] > 1 ? base.team[0] : 2);
      next.team = [min, max];
      next.closed = s.is_subscriptable === false;
      if (!base.fr && s.description) next.desc = s.description;
      if ((!base.obj || !base.obj.length) && Array.isArray(s.objectives)) next.obj = s.objectives;
    }
    if (/^\[deprecated\]/i.test(p.name)) { next.obsolete = true; next.obsoleteSince ||= today; next.obsoleteWhy = "marqué [Deprecated] sur l’intra"; }
    else if (base.obsolete) { delete next.obsolete; delete next.obsoleteSince; delete next.obsoleteWhy; report.revived.push(slug); }
    return next;
  };

  // existing projects: refresh or flag as obsolete (never delete)
  for (const [slug, base] of Object.entries(P)) {
    const p = api.get(slug);
    if (!p) {
      if (!base.obsolete) report.obsolete.push(slug);
      P[slug] = { ...base, obsolete: true, obsoleteSince: base.obsoleteSince || today, obsoleteWhy: "absent du 42cursus sur l’intra" };
      continue;
    }
    const next = fromApi(slug, p, base);
    for (const k of ["name", "xp", "h", "team", "closed"]) {
      if (JSON.stringify(next[k]) !== JSON.stringify(base[k])) report.changes.push(`${slug} · ${k} : ${JSON.stringify(base[k])} → ${JSON.stringify(next[k])}`);
    }
    if (next.obsolete && !base.obsolete) report.obsolete.push(slug);
    P[slug] = next;
    report.updated.push(slug);
  }

  const names = new Set(Object.values(P).map(p => p.name.trim().toLowerCase()));
  // new projects: every real 42cursus project (the ones outside RNCP titles are shown apart in the app)
  for (const [slug, p] of api) {
    const wanted = titleSlugs.has(slug) || mine.has(slug) || (
      !/^\[deprecated\]/i.test(p.name) && !p.parent && p.difficulty > 0 && !p.exam // a real project: not a step of another, gives XP
      && !/contract|duration|evaluation|apprentice|apprentissage|alternance|internship|part_time|startup-experience|work-experience/i.test(slug)
      && !/^(42next-|42adv-|old-)|test|deprecated|i-accept|[0-9a-f]{8}-[0-9a-f]{4}-/i.test(slug) // campus variants, tests, old versions
      && !names.has(p.name.trim().toLowerCase())); // same project under another slug
    if (P[slug] || !wanted || /rushes-|-rushes-/.test(slug)) continue; // single rushes: only the "Rushes" project matters
    names.add(p.name.trim().toLowerCase());
    P[slug] = fromApi(slug, p, { name: p.name.trim(), xp: 0, h: null, team: [1, 1], all: [], any: [], lvl: null, obj: [], desc: "", fr: false, closed: false, me: null, isNew: today });
    report.added.push(slug);
  }

  // your progress
  for (const [slug, base] of Object.entries(P)) {
    const pu = mine.get(slug);
    const me = pu ? { status: pu.status, mark: pu.final_mark ?? null, ok: pu["validated?"] === true } : null;
    if (JSON.stringify(me) !== JSON.stringify(base.me)) report.changes.push(`${slug} · toi : ${base.me ? `${base.me.status} ${base.me.mark ?? ""}` : "—"} → ${me ? `${me.status} ${me.mark ?? ""}` : "—"}`);
    P[slug] = { ...P[slug], me };
  }

  const cu = (user.cursus_users || []).find(c => c.cursus_id === CURSUS);
  if (cu && cu.level !== cat.me.level) report.changes.push(`niveau : ${cat.me.level} → ${cu.level}`);
  if (cu) cat.me.level = cu.level;
  const campus = (user.campus || []).find(c => c.id === campusId);
  if (campus) cat.me.campus = campus.name;
  cat.fetched = new Date(today).toLocaleDateString("fr-FR");

  report.missingInTitles = [...titleSlugs].filter(s => !P[s]);
  report.otherNew = [...api.keys()].filter(s => !P[s]).length;
  return { catalog: cat, report };
}

// ---------------------------------------------------------------- main
async function main() {
  const dry = process.argv.includes("--dry-run");
  const old = loadCatalog();
  const env = readEnv();
  const login = env.FT_LOGIN || old.me.login;

  console.log("Connexion à l’intra…");
  const token = await getToken(env);
  const api = client(token);
  const { data: user } = await api.get(`/v2/users/${encodeURIComponent(login)}`);
  const campusId = (user.campus_users || []).find(c => c.is_primary)?.campus_id ?? user.campus?.[0]?.id;
  console.log(`  ${user.login} · campus ${campusId}`);
  const projects = await api.all(`/v2/cursus/${CURSUS}/projects`);

  const { catalog, report } = merge(old, { user, projects, campusId });

  const list = (label, arr) => arr.length && console.log(`\n${label} (${arr.length}) :\n  ${arr.join("\n  ")}`);
  console.log(`\n${report.updated.length} projets mis à jour · ${report.added.length} nouveaux · ${report.obsolete.length} devenus obsolètes`);
  list("Nouveaux projets", report.added);
  list("Devenus obsolètes (gardés dans le site, marqués « obsolète »)", report.obsolete);
  list("De retour sur l’intra", report.revived);
  list("Changements", report.changes);
  list("Slugs des titres RNCP sans fiche projet", report.missingInTitles);
  if (report.otherNew) console.log(`\n${report.otherNew} entrées du cursus laissées de côté (étapes de projets, démarches pro, sans XP, [Deprecated]).`);

  if (dry) { console.log("\n--dry-run : rien n’a été écrit."); return; }
  fs.mkdirSync(BACKUPS, { recursive: true });
  const backup = path.join(BACKUPS, `catalog-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}.json`);
  fs.copyFileSync(CATALOG, backup);
  saveCatalog(catalog);
  console.log(`\nÉcrit : ${path.relative(ROOT, CATALOG)} (ancienne version : ${path.relative(ROOT, backup)})`);
  console.log("Lance `npm run build` pour régénérer dist/index.html.");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch(e => {
    console.error(`\n✖ ${e instanceof CredentialsError ? e.message : `Erreur : ${e.message}`}`);
    process.exit(e instanceof CredentialsError ? 2 : 1);
  });
}
