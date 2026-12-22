// Calendar of the planned parcours: events built from the schedule (projects, turn-ins, work experiences), the phases
// and the alumnization deadlines; month-grid layout and .ics export (Google Agenda, Apple Calendar, Outlook…).
import { P, LABEL, SHORT, EVENTS, nameOf } from "./catalog.js";
import { S } from "./state.svelte.js";
import { CONTRACTS, rhythmTxt, ptsTxt } from "./rules.js";
import { dayTxt } from "./alumni.js";

const DAY = 864e5;
export const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()); // local midnight
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const sameDay = (a, b) => +day(a) === +day(b);
// last day covered by a [start, end) span, at least its first day
const lastDay = (a, b) => { const e = day(new Date(+b - 1)); return e < day(a) ? day(a) : e; };

// kind: project (span) | pro (span) | submit | phase | level | gap | limit | title (RNCP title unlocked) (one day)
export const KINDS = { project: "Projets", submit: "Rendus", pro: "Expériences pro", job: "Emplois hors RNCP", phase: "Phases", alumni: "Alumnisation", title: "Titres RNCP" };
export const groupOf = k => (k === "level" || k === "gap" || k === "limit" ? "alumni" : k);

export function events(sched, tl, al, unlocks = []) {
  const out = [];
  for (const u of unlocks) if (u.at) { // the day the last thing it needed is validated
    const d = day(new Date(u.at - 1));
    out.push({ id: `title-${u.t.id}`, kind: "title", start: d, end: d, title: `${LABEL[u.t.id].join(" · ")} débloqué`, short: SHORT[u.t.id],
      detail: `dernière condition remplie avec ${nameOf(u.by)}${u.rush ? ", en comptant l’XP des Rushes" : ""} · il faut aussi ${EVENTS[u.t.id]} événements pédagogiques` });
  }
  for (const e of sched) {
    const p = P[e.slug];
    if (e.kind === "pro" && e.job) {
      // a job outside the RNCP, on its own track (without an end date it runs to the end of the parcours)
      out.push({ id: `job-${e.slug}`, kind: "job", slug: e.slug, phase: e.phase, open: e.open, start: day(e.start), end: lastDay(e.start, e.end),
        title: p.name, detail: `${CONTRACTS[e.cfg.contract] || "Emploi"} hors RNCP · ${rhythmTxt(e.cfg)} · ~${Math.round(e.cap)} h/sem pour l’école${e.open ? " · sans date de fin" : ` · ${e.cfg.months} mois`}` });
      continue;
    }
    if (e.kind === "pro") {
      out.push({ id: `pro-${e.slug}`, kind: "pro", slug: e.slug, phase: e.phase, start: day(e.start), end: lastDay(e.start, e.end),
        title: p.name, detail: `${CONTRACTS[e.cfg.contract]} · ${rhythmTxt(e.cfg)} · ${e.cfg.months} mois` });
      continue;
    }
    const evalTxt = `${e.evals} éval${e.evals > 1 ? "s" : ""}`;
    const lateTxt = e.late ? `en retard de ${e.late} j · ` : "";
    const compTxt = e.comp < 1 && !e.done ? ` · compressé à ${Math.round(e.comp * 100)} % (objectif RNCP)` : "";
    // contracts running meanwhile: the project goes at their pace (e.g. across the end of an internship)
    const short = d => d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
    const workTxt = e.done || !e.during?.length ? "" : ` · pendant ${e.during.map(c => `${c.name} (~${Math.round(c.cap)} h/sem${+c.from > +e.start ? ` dès le ${short(c.from)}` : ""}${+c.to < +e.end ? ` jusqu’au ${short(new Date(+c.to - 864e5))}` : ""})`).join(", ")}, soit ~${Math.round(e.rate)} h/sem en moyenne`;
    out.push({ id: `prj-${e.slug}`, kind: "project", slug: e.slug, phase: e.phase, alt: e.alt, late: e.late, done: e.done, start: day(e.start), end: lastDay(e.start, e.end),
      ...(e.done || !e.evals ? {} : { submit: day(e.submit), evals: e.evals }), // evaluations from `submit` to `end`
      title: p.name, detail: e.done ? `terminé le ${dayTxt(lastDay(e.start, e.end))}` : lateTxt + (e.stage === "evals" ? `plus que ${evalTxt}` : `rendu vers le ${dayTxt(e.submit)}, puis ${evalTxt}`) + compTxt + workTxt });
    if (!e.done && e.stage !== "evals") out.push({ id: `sub-${e.slug}`, kind: "submit", slug: e.slug, phase: e.phase, start: day(e.submit), end: day(e.submit),
      title: `Rendu · ${p.name}`, short: p.name, detail: `${evalTxt} à passer, validation estimée le ${dayTxt(lastDay(e.start, e.end))}${e.pts?.need ? ` · ${ptsTxt(e)}` : ""}` });
  }
  for (const t of tl) {
    if (t.onlyPro) continue; // a phase of contracts only: its contracts are shown on their own track
    const ph = S.phases[t.i];
    out.push({ id: `ph-${t.i}`, kind: "phase", phase: t.i, start: day(t.from), end: day(t.from),
      title: `Début · ${ph.name}`, short: ph.name, detail: `jusqu’au ${dayTxt(t.lastDay)}, d’après son contenu · ${Math.round(t.weeks)} sem., niv. ${t.lvStart.toFixed(2)} → ${t.lvEnd.toFixed(2)}` });
  }
  if (al && !al.missing) {
    for (const d of al.deadlines) out.push({ id: `lv-${d.target}`, kind: "level", start: day(d.date), end: day(d.date), bad: !d.ok && !d.beyond, later: d.beyond,
      title: `Niveau ${d.target} requis`, short: `Niv. ${d.target}`, detail: `alumnisation · projeté ${d.lv.toFixed(2)}${d.ok ? "" : d.beyond ? ", à atteindre après ce parcours" : " : en retard"}${d.byContract ? " · reportée à 60 jours après ton contrat" : ""}` });
    for (const g of al.gaps) out.push({ id: `gap-${+g.limit}`, kind: "gap", slug: g.s, start: day(g.limit), end: day(g.limit), bad: true,
      title: "Règle des 8 mois", short: "8 mois", detail: `aucun projet validé depuis le ${dayTxt(g.from)} (prochain : ${nameOf(g.s)})` });
    if (al.end) out.push({ id: "limit", kind: "limit", start: day(al.end), end: day(al.end), bad: al.overEnd,
      title: "Fin des 4,5 ans", detail: al.overEnd ? "le parcours la dépasse" : "fin de l’Advanced Core" });
  }
  // titles then phases first (top lanes), then by date, longest first
  return out.sort((a, b) => (b.kind === "title") - (a.kind === "title") || (b.kind === "phase") - (a.kind === "phase") || a.start - b.start || (b.end - b.start) - (a.end - a.start));
}

// Where the evaluations start inside the days a..b (dates, both included) of a project event, in % of their width
// (100: none of these days).
export function evalFrom(e, a, b) {
  if (!e.submit) return 100;
  const n = Math.round((b - a) / DAY) + 1;
  return Math.min(100, Math.max(0, (Math.round((e.submit - a) / DAY) / n) * 100));
}
export const inEvals = (e, d) => !!e.submit && d >= e.submit;

// Month grid starting on Monday: weeks of 7 days, each with its events laid out in lanes (like Google Agenda).
export function monthGrid(year, month, evs) {
  const first = new Date(year, month, 1);
  const start = addDays(first, -((first.getDay() + 6) % 7));
  const weeks = [];
  for (let w = start; w.getMonth() === month || w <= first; w = addDays(w, 7)) {
    const end = addDays(w, 6);
    const lanes = [];
    const placed = [];
    for (const e of evs) {
      if (e.end < w || e.start > end) continue;
      const a = Math.max(0, Math.round((e.start - w) / DAY)), b = Math.min(6, Math.round((e.end - w) / DAY));
      let lane = lanes.findIndex(l => l.every(([x, y]) => b < x || a > y));
      if (lane < 0) { lane = lanes.length; lanes.push([]); }
      lanes[lane].push([a, b]);
      placed.push({ e, a, b, lane, ev: evalFrom(e, addDays(w, a), addDays(w, b)), contL: e.start < w, contR: e.end > end });
    }
    weeks.push({ start: w, days: Array.from({ length: 7 }, (_, k) => addDays(w, k)), placed, lanes: lanes.length });
  }
  return weeks;
}

// Year view: for each day of the year, what's on it (the project being worked on, a work experience, one-day markers).
const keyOf = d => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
// 12 months from (year, month0): a calendar year (month0 = 0) or a rolling year.
export function yearDays(year, evs, month0 = 0) {
  const map = new Map();
  const get = d => { const k = keyOf(d); if (!map.has(k)) map.set(k, { spans: [], marks: [] }); return map.get(k); };
  const a = new Date(year, month0, 1), b = new Date(year, month0 + 12, 0);
  for (const e of evs) {
    if (e.end < a || e.start > b) continue;
    if (e.kind === "project" || e.kind === "pro") {
      for (let d = e.start < a ? a : e.start; d <= e.end && d <= b; d = addDays(d, 1)) get(d).spans.push(e);
    } else get(e.start).marks.push(e);
  }
  const months = Array.from({ length: 12 }, (_, k) => {
    const first = new Date(year, month0 + k, 1), y = first.getFullYear(), m = first.getMonth();
    const blanks = (first.getDay() + 6) % 7;
    const n = new Date(y, m + 1, 0).getDate();
    return { y, m, blanks, days: Array.from({ length: n }, (_, i) => { const d = new Date(y, m, i + 1); return { d, ...(map.get(keyOf(d)) || { spans: [], marks: [] }) }; }) };
  });
  return months;
}

// ---------- .ics export
const ymd = d => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
const esc = s => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
// lines longer than 75 octets are folded (RFC 5545)
function fold(line) {
  const out = [];
  let cur = "", n = 0;
  for (const ch of line) {
    const len = new TextEncoder().encode(ch).length;
    if (n + len > 74) { out.push(cur); cur = " "; n = 1; }
    cur += ch; n += len;
  }
  return [...out, cur].join("\r\n");
}
// In other calendars a project is two events: the work, then the evaluations (which replace the one-day turn-in).
export const icsEvents = evs => evs.filter(e => e.kind !== "submit").flatMap(e => !e.submit ? [e] : [
  ...(e.submit > e.start ? [{ ...e, title: `Projet · ${e.title}`, end: addDays(e.submit, -1) }] : []),
  { ...e, id: `sub-${e.slug}`, title: `Évals · ${e.title}`, start: e.submit,
    detail: evs.find(x => x.id === `sub-${e.slug}`)?.detail || e.detail },
]);
export function toIcs(evs, name) {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//42 Cursus//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:${esc(name)}`];
  for (const e of evs) {
    const open = e.open; // a job without an end date: only its start
    lines.push("BEGIN:VEVENT", `UID:${e.id}@atelier-parcours`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd(e.start)}`, `DTEND;VALUE=DATE:${ymd(addDays(open ? e.start : e.end, 1))}`,
      `SUMMARY:${esc(open ? `Début · ${e.title}` : e.title)}`, `DESCRIPTION:${esc(e.detail || "")}`, "TRANSP:TRANSPARENT", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
