// App state (Svelte 5 runes) + persistence in localStorage + saved parcours library.
import { blockOf, freeSpot } from "./links.js";
import { P, ME, FETCHED, TITLES, done, xpOf, useValidated, intraValidated, maxMark, isJobSlug, registerJob, RUSH, RUSH_SLUG } from "./catalog.js";

const KEY = "atelier-parcours-v2";
const OLD_KEY = "atelier-parcours-v1";
const LIB_KEY = "atelier-parcours-lib-v1";

const nextMonth = () => {
  const d = new Date(); d.setMonth(d.getMonth() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

export const DEFAULT_TIME = {
  start: nextMonth(), // first phase start (YYYY-MM)
  hpw: 35,            // hours per week at school when free
  freeH: 8,           // hours per week left (evenings / week-ends) during a full-time job
  evals: 3,           // evaluations needed per project
  maxPts: 5,          // correction points you can hold at most (42 caps the wallet)
  pts: null,          // correction points you have right now (null = unknown: assume a full wallet)
  evalMin: 45,        // minutes per evaluation (incl. setup)
  evalDays: 4,        // days from the turn-in to the last evaluation (finding the slots)
  give: true,         // count the evaluations you give to earn the points
};

// Alumnization settings (rules in alumnization.js): cc = day the common core was validated ("" = its estimated end when it's
// in the parcours), lastXp = last validated project, level = level held on January 1st, 2027 (null = projected),
// bonus = bonus evaluations planned per level, bonusDone = already done. on = false: not concerned (42Next).
export const ALUMNI_DEFAULT = { on: true, cc: "", lastXp: "", level: null, bonus: 0, bonusDone: 0 };
// Before dec. 22nd 2026: `ref` (start of the count) and `end` (4.5-year limit) were typed in, both now follow from `cc`.
function migrateAlumni(a = {}) {
  const { ref, end, pause, ...rest } = a || {};
  const out = { ...ALUMNI_DEFAULT, ...rest };
  if (!out.cc && ref && ref !== "2027-01-01") out.cc = ref;
  return out;
}

// Work-experience setup. rhythm: full (temps plein) | part (temps partiel) | weeks (alternance par semaines:
// companyWeeks en entreprise puis schoolWeeks à l'école). workH: hours a week at the company; schoolH: hours a week
// left for school projects (evenings / free days; for "weeks", during the company weeks — school weeks give S.time.hpw).
export const proDefaults = slug => P[slug]?.job
  // a job outside the RNCP: part time by default, no end date (months 0)
  ? { name: "Emploi", contract: "cdi", rhythm: "part", companyWeeks: 3, schoolWeeks: 1, workH: 21, schoolH: Math.round((V().time.hpw * 2) / 5), months: 0 }
  : P[slug]?.kind === "alt"
  ? { contract: "alt", rhythm: "weeks", companyWeeks: 3, schoolWeeks: 1, workH: 35, schoolH: V().time.freeH, months: slug === "pro-alt-2" ? 24 : 12 }
  : { contract: "stage", rhythm: "full", companyWeeks: 3, schoolWeeks: 1, workH: 35, schoolH: V().time.freeH, months: 6 };
// Sensible hours when switching rhythm: part time ≈ 3 days at work, the rest for school.
export const rhythmDefaults = rhythm =>
  rhythm === "part" ? { workH: 21, schoolH: Math.round((V().time.hpw * 2) / 5) } : { workH: 35, schoolH: V().time.freeH };

// Jobs used to be set in Réglages (S.jobs, Dec. 2026): they become job items, filed in the first phase at their dates.
function migrateJobs(d) {
  if (!Array.isArray(d.jobs)) return;
  const iso = x => /^\d{4}-\d{2}-\d{2}$/.test(x || "");
  d.pro ||= {}; d.prog ||= {};
  for (const j of d.jobs) {
    if (!j || !iso(j.from)) continue;
    const slug = `job-${String(j.id || uid()).toLowerCase().replace(/[^a-z0-9]/g, "") || uid()}`;
    const months = iso(j.until) ? Math.max(1, Math.round((new Date(j.until) - new Date(j.from)) / (30.44 * 864e5))) : 0;
    d.pro[slug] = { name: j.name || "Emploi", contract: ["cdi", "cdd", "interim", "freelance"].includes(j.type) ? j.type : "other",
      rhythm: j.rhythm || "part", workH: Number(j.workH) || 0, schoolH: Number(j.schoolH) || 0,
      companyWeeks: Number(j.companyWeeks) || 3, schoolWeeks: Number(j.schoolWeeks) || 1, months };
    d.prog[slug] = { from: j.from };
    if (Array.isArray(d.phases) && d.phases.length) (d.phases[0].items ||= []).push(slug);
  }
  delete d.jobs;
}

// Rushes: current mark and mark aimed at, in % (null: not set). They used to be a project: read what was entered then.
const pctOrNull = v => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Math.min(RUSH.max, Math.max(0, Math.round(Number(v)))));
const hadRush = d => (d.phases || []).some(ph => (ph.items || []).includes(RUSH_SLUG));
function rushOf(d) {
  if (d.rush) return { now: pctOrNull(d.rush.now), goal: pctOrNull(d.rush.goal) };
  return { now: pctOrNull(d.validated?.[RUSH_SLUG]), goal: hadRush(d) ? pctOrNull(d.marks?.[RUSH_SLUG] ?? d.mark ?? 100) : null };
}
// XP still to earn: only the gap between the two marks (the XP of the current one is already in your level)
export const rushGain = (r = V().rush) => (r?.goal == null ? 0 : Math.max(0, r.goal - (r.now ?? 0)) * RUSH.xp / 100);

// Fields that make up one "parcours" (what is saved, exported and imported), plus the mark aimed at in the Rushes.
// The profile (who you are: level, validated projects, alumnization dates…) only goes in a full backup.
const PROFILE_FIELDS = ["level", "validated", "coreDone", "alumni", "rush", "fav"];
const PLAN_FIELDS = ["name", "phases", "marks", "pro", "prog", "goal", "mark", "dbl", "tracked", "time", "links"];
// RNCP goal: title id and the date wanted (YYYY-MM-DD), see goal.js
const NO_GOAL = () => ({ title: "", end: "" });

// (phases used to have a start and a length of their own, `from` / `days` / `weeks`: dropped, their dates are computed)
function cleanPhases(phases) {
  const seen = new Set();
  return (phases || []).map((ph, i) => ({
    id: ph.id || uid(),
    name: String(ph.name || `Phase ${i + 1}`),
    items: (ph.items || []).filter(s => {
      if (isJobSlug(s)) registerJob(s); // a job item: its catalogue entry is made on the fly
      return P[s] && !P[s].template && !done(s) && !seen.has(s) && seen.add(s);
    }),
  }));
}

// Locks [a, b] (links.js): known projects only, each pair once.
function cleanLinks(links) {
  const seen = new Set(), ok = s => P[s] && !P[s].pro && !P[s].job;
  return (Array.isArray(links) ? links : []).filter(l => Array.isArray(l) && l.length === 2 && l[0] !== l[1] && l.every(ok) && !seen.has(l.join()) && seen.add(l.join()));
}

export const uid = () => Math.random().toString(36).slice(2, 9);

// A blank profile: no level, nothing validated, no title aimed at, an empty parcours.
const blank = () => ({
  name: "Mon parcours",
  level: 0, validated: {}, coreDone: false, tracked: [], mark: 100, dbl: 0,
  marks: {}, pro: {}, prog: {}, links: [], goal: NO_GOAL(), time: { ...DEFAULT_TIME }, alumni: { ...ALUMNI_DEFAULT },
  rush: { now: null, goal: null },
  help: { done: [] }, // guided tours finished
  fav: [], themes: [], hideDone: true, favOnly: false, openOnly: false, hideObsolete: false, catFilter: "", sort: "score", q: "",
  view: "plan", graph: { scope: "all", focus: null, showDone: true, highlight: true, mode: "3d", isolated: true, v: 3 },
  // calendar page: view, event types shown, fixe / relatif, custom number of months, period shown ({ y, m } or null)
  cal: { view: "month", show: {}, rel: false, months: 24, cur: null },
  phases: [{ id: uid(), name: "Phase 1", items: [] }, { id: uid(), name: "Phase 2", items: [] }],
});

function initial() {
  const base = blank();
  useValidated(() => base);
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem(OLD_KEY) || "null"); } catch { /* private mode */ }
  if (saved && Array.isArray(saved.phases)) {
    // Before validated projects became editable, they came from the intra export: keep them for existing users.
    if (!saved.validated) Object.assign(saved, { validated: intraValidated(), level: saved.level ?? ME.level ?? 0, intraFetched: FETCHED, coreDone: true });
    base.validated = saved.validated;
    // ft_transcendence is the last common-core project: if it's validated, the common core is done.
    base.coreDone = saved.coreDone ?? Object.keys(saved.validated).some(s => /ft_transcendence$/.test(s));
    // Following syncs add newly validated intra projects (never removes what was edited by hand).
    if (saved.intraFetched && saved.intraFetched !== FETCHED) {
      for (const [s, m] of Object.entries(intraValidated())) if (!(s in saved.validated)) saved.validated[s] = m;
      if (RUSH.me?.ok) saved.rush = { ...rushOf(saved), now: RUSH.me.mark || 100 };
      saved.intraFetched = FETCHED;
    }
    // a short-lived "bonus strategy" (dec. 2026) goes back to the default mark
    if (saved.bonus && saved.mark === undefined) saved.mark = saved.bonus === "all" ? 125 : 100;
    delete saved.bonus;
    migrateJobs(saved);
    Object.assign(base, saved, {
      coreDone: base.coreDone,
      time: { ...DEFAULT_TIME, ...(saved.time || {}) },
      alumni: migrateAlumni(saved.alumni),
      rush: rushOf(saved),
      // v3: 3D (free flight) becomes the default view once for everyone
      cal: { ...base.cal, ...(saved.cal || {}) },
      graph: saved.graph?.v === 3 ? { ...base.graph, ...saved.graph } : { ...base.graph, ...(saved.graph || {}), mode: "3d", v: 3 },
      marks: saved.marks || {}, pro: saved.pro || {}, prog: saved.prog || {}, goal: { ...NO_GOAL(), ...(saved.goal || {}) },
      phases: cleanPhases(saved.phases), links: cleanLinks(saved.links),
    });
    delete base.example;
  }
  return base;
}

export const S = $state(initial());
useValidated(() => S);
// The plan the computations (rules.js, goal.js, alumni.js) read: the state, or a draft while withPlan() runs. A draft is
// a plain object with the same fields: trying hundreds of them neither touches the state nor redraws anything.
let draft = null;
export const V = () => draft ?? S;
export function withPlan(plan, fn) {
  draft = plan;
  try { return fn(); } finally { draft = null; }
}

// ---------- history (history.svelte.js): the fields it follows, and going back to a copy of them
export const HISTORY_FIELDS = ["name", "phases", "marks", "pro", "prog", "goal", "mark", "dbl", "tracked", "time", "level", "validated", "coreDone", "alumni", "rush", "links"];
// (no locks: left out, so that copies made before they existed read the same)
export const historyCopy = () => JSON.stringify(Object.fromEntries(HISTORY_FIELDS.map(k => [k, k === "links" && !S.links.length ? undefined : S[k]])));
export function historyRestore(json) {
  const { phases, ...rest } = JSON.parse(json);
  Object.assign(S, { links: [] }, rest); // validated projects first: cleanPhases() leaves them out
  S.phases = cleanPhases(phases);
}

// Start over: everything back to blank (the saved parcours in Sauvegardes stay; the current one is backed up there).
export function resetAll() {
  backupCurrent();
  for (const k of Object.keys(S)) if (!(k in blank())) delete S[k];
  Object.assign(S, blank());
}

// Common core done at once (post-CC students) or project by project. Done projects leave the plan.
export function setCoreDone(on) {
  S.coreDone = on;
  if (on) for (const ph of S.phases) if (ph.items.some(s => P[s].core)) ph.items = ph.items.filter(s => !P[s].core);
}

// Mark a project as validated (with its mark) or not. A validated project leaves the plan.
export function setValidated(slug, on, mark = 100) {
  if (!on) { delete S.validated[slug]; return; }
  S.validated[slug] = Math.min(maxMark(slug), Math.max(50, Number(mark) || 100));
  for (const ph of S.phases) if (ph.items.includes(slug)) ph.items = ph.items.filter(s => s !== slug);
  delete S.marks[slug];
  delete S.prog[slug];
}

// Change some per-project settings (progress, difficulty, dates set on the calendar); empty values are removed.
export function patchProg(slug, patch) {
  const next = { ...(S.prog[slug] || {}), ...patch };
  for (const [k, v] of Object.entries(next)) if (v === null || v === undefined || v === "") delete next[k];
  if (Object.keys(next).length) S.prog[slug] = next; else delete S.prog[slug];
}

// Starting level typed by the user (0–29.99); everything projects from its XP.
export const baseLevel = () => { const v = Number(V().level); return Number.isFinite(v) ? Math.min(29.99, Math.max(0, v)) : 0; };
export const curXp = () => xpOf(baseLevel());

export function persist() {
  try { localStorage.setItem(KEY, JSON.stringify($state.snapshot(S))); } catch { /* ignore */ }
}

// ---------- plan helpers
// Mark aimed at: the one typed for the project, else the default mark (work experiences: 100), never above what
// the project allows (100 % for projects without bonus).
export const defaultMark = s => Math.min(maxMark(s), P[s]?.pro ? 100 : V().mark);
export const markOf = s => Math.min(maxMark(s), V().marks[s] ?? defaultMark(s));
export function proCfg(s) {
  const saved = V().pro[s] || {};
  const c = { ...proDefaults(s), ...saved };
  // settings saved before hours were configurable: "N days a week at work"
  if (saved.workDays && saved.workH === undefined && c.rhythm === "part") {
    const d = Math.min(4, Math.max(1, saved.workDays));
    if (c.contract === "alt") Object.assign(c, { rhythm: "weeks", companyWeeks: d, schoolWeeks: 5 - d });
    else Object.assign(c, { workH: d * 7, schoolH: Math.round((V().time.hpw * (5 - d)) / 5) });
  }
  return c;
}
export const planned = () => V().phases.flatMap(ph => ph.items);
export const phaseIndex = () => {
  const m = {};
  V().phases.forEach((ph, i) => ph.items.forEach(s => (m[s] = i)));
  return m;
};
export function renamePhases() {
  S.phases.forEach((ph, i) => { if (!ph.name || /^Phase \d+$/.test(ph.name)) ph.name = `Phase ${i + 1}`; });
}
// Move a whole phase (its projects go with it). Default names ("Phase 3") follow the new order.
export function movePhase(from, to) {
  if (from === to || to < 0 || to >= S.phases.length) return;
  const [ph] = S.phases.splice(from, 1);
  S.phases.splice(to, 0, ph);
  ph.items.forEach(freePro);
  S.phases.forEach(p => { if (/^Phase \d+$/.test(p.name)) p.name = ""; });
  renamePhases();
}
// A new job item (outside the RNCP) in phase `phaseIdx`, named "Emploi", "Emploi 2"…
export function addJob(phaseIdx, idx = Infinity) {
  const slug = `job-${uid()}`;
  registerJob(slug);
  const n = planned().filter(s => P[s]?.job).length;
  S.pro[slug] = { ...proDefaults(slug), name: n ? `Emploi ${n + 1}` : "Emploi" };
  moveItem(slug, phaseIdx, idx);
  return slug;
}
export function newPhase() { return { id: uid(), name: "", items: [] }; }
export function removeItem(slug) { for (const ph of S.phases) ph.items = ph.items.filter(s => s !== slug); }
// RNCP work experiences in parcours order: their dates follow this order (rules.js).
export const proOrder = () => planned().filter(s => P[s]?.pro && !P[s].job);
// Filing a work experience elsewhere in the parcours gives it back its automatic date, from its new place.
const proPlace = slug => `${phaseIndex()[slug]}:${proOrder().indexOf(slug)}`;
const freePro = slug => { if (P[slug]?.pro && !P[slug].job && S.prog[slug]?.from) patchProg(slug, { from: null }); };
export function moveItem(slug, toPhase, toIndex = Infinity) {
  const place = proPlace(slug);
  // locked projects move together, and nothing gets in between two of them
  const block = P[slug]?.pro ? [slug] : blockOf(slug);
  while (toPhase >= S.phases.length) S.phases.push(newPhase());
  const next = S.phases[toPhase].items.filter(s => s !== slug).slice(Math.min(toIndex, 1e6)).find(s => !block.includes(s));
  block.forEach(removeItem);
  const items = S.phases[toPhase].items;
  const at = next ? items.indexOf(next) : items.length;
  items.splice(P[slug]?.pro ? at : freeSpot(items, at), 0, ...block);
  if (proPlace(slug) !== place) freePro(slug);
  renamePhases();
}

// Add missing prerequisites (recursively) in the phases before `phaseIdx`.
export function addWithPrereqs(slug, phaseIdx) {
  const where = phaseIndex();
  const need = [];
  const cheapest = list => list.filter(s => P[s]).sort((a, b) => (P[a].h || 999) - (P[b].h || 999))[0];
  const visit = (s, depth) => {
    const p = P[s];
    const anyPicks = (p.any || []).map(g => g.of.some(x => done(x) || where[x] !== undefined || need.some(n => n.s === x)) ? null : cheapest(g.of));
    for (const r of [...p.all, ...anyPicks]) {
      if (!r || !P[r] || done(r) || need.some(n => n.s === r)) continue;
      if (where[r] !== undefined && where[r] < phaseIdx - depth + 1) continue;
      if (where[r] !== undefined) removeItem(r);
      need.push({ s: r, depth });
      visit(r, depth + 1);
    }
  };
  visit(slug, 1);
  const maxDepth = Math.max(0, ...need.map(n => n.depth));
  while (phaseIdx - maxDepth < 0) { S.phases.unshift(newPhase()); phaseIdx++; }
  for (const n of need) S.phases[phaseIdx - n.depth].items.push(n.s);
  renamePhases();
  return need.length;
}

// ---------- save / load / import / export
export function snapshotPlan() {
  const snap = $state.snapshot(S);
  const out = { app: "atelier-parcours", v: 2, saved: new Date().toISOString() };
  for (const k of PLAN_FIELDS) out[k] = snap[k];
  out.rush = { goal: snap.rush.goal };
  return out;
}
// The parcours and the profile: everything needed to carry on in another browser.
export function snapshotFull() {
  const snap = $state.snapshot(S);
  return { ...snapshotPlan(), profile: Object.fromEntries(PROFILE_FIELDS.map(k => [k, snap[k]])) };
}

// What goes in a .json file: no setting left over from projects taken out of the parcours, no internal id.
export function tidyPlan(data) {
  const kept = new Set(data.phases.flatMap(ph => ph.items));
  const only = o => Object.fromEntries(Object.entries(o || {}).filter(([s, v]) => kept.has(s) && !(v && typeof v === "object" && !Object.keys(v).length)));
  const out = { ...data, phases: data.phases.map(({ name, items }) => ({ name, items })), marks: only(data.marks), pro: only(data.pro), prog: only(data.prog) };
  out.links = (data.links || []).filter(l => l.every(s => kept.has(s)));
  if (!out.links.length) delete out.links;
  if (!out.goal?.title && !out.goal?.end) delete out.goal;
  return out;
}

export function applyPlan(data) {
  if (!data || !Array.isArray(data.phases)) throw new Error("Ce fichier ne contient pas de parcours (champ « phases » manquant).");
  data = $state.snapshot(data); // a copy: a parcours loaded from the library must not change with the current one
  // full and automatic backups also carry the profile, so that another browser or a reset gets everything back
  if (data.profile) Object.assign(S, { level: data.profile.level ?? 0, validated: data.profile.validated || {}, coreDone: !!data.profile.coreDone, ...(data.profile.alumni ? { alumni: migrateAlumni(data.profile.alumni) } : {}), ...(Array.isArray(data.profile.fav) ? { fav: data.profile.fav.filter(s => P[s]) } : {}) });
  if (data.profile) S.rush = rushOf({ ...data, ...data.profile });
  else if (data.rush) S.rush.goal = rushOf(data).goal;
  else if (S.rush.goal === null && hadRush(data)) S.rush.goal = rushOf({ phases: data.phases, marks: data.marks, mark: data.mark }).goal;
  migrateJobs(data);
  const before = data.phases.reduce((a, ph) => a + (ph.items || []).length, 0);
  const phases = cleanPhases(data.phases);
  const after = phases.reduce((a, ph) => a + ph.items.length, 0);
  S.name = data.name || "Parcours importé";
  S.phases = phases;
  S.marks = data.marks || {};
  S.pro = data.pro || {};
  S.prog = data.prog || {};
  S.links = cleanLinks(data.links);
  S.goal = { ...NO_GOAL(), ...(data.goal || {}) };
  if (data.mark) S.mark = Number(data.mark);
  else if (data.bonus) S.mark = data.bonus === "all" ? 125 : 100;
  if (data.dbl !== undefined) S.dbl = Number(data.dbl);
  if (Array.isArray(data.tracked)) S.tracked = data.tracked.filter(id => TITLES.some(t => t.id === id));
  if (data.time) S.time = { ...DEFAULT_TIME, ...data.time };
  renamePhases();
  return before - after - (hadRush(data) ? 1 : 0); // dropped items (unknown or already validated)
}

export function parsePlan(text) {
  return JSON.parse(String(text).replace(/^﻿/, ""));
}

export const library = $state({ items: readLib() });
function readLib() {
  try { return JSON.parse(localStorage.getItem(LIB_KEY) || "[]"); } catch { return []; }
}
function writeLib() {
  try { localStorage.setItem(LIB_KEY, JSON.stringify($state.snapshot(library.items))); } catch { /* ignore */ }
}
export function saveToLibrary(name) {
  const data = { ...snapshotPlan(), name };
  S.name = name;
  const i = library.items.findIndex(x => x.name === name);
  if (i >= 0) library.items[i] = data; else library.items.unshift(data);
  writeLib();
}
export function deleteFromLibrary(name) {
  library.items = library.items.filter(x => x.name !== name);
  writeLib();
}
// Keep a copy of the current parcours before replacing it.
export function backupCurrent() {
  const name = "Sauvegarde auto (avant remplacement)";
  const data = { ...snapshotFull(), name };
  library.items = [data, ...library.items.filter(x => x.name !== name)];
  writeLib();
}
