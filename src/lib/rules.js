// Pure computations over the state: XP gains, timeline (time + evaluations + work rhythm), prerequisite issues, RNCP evaluation.
import { P, TITLES, CAT_LABEL, CAMPUS, lvOf, done, doneMark, known, nameOf, isGroup, dateFr, evalTension } from "./catalog.js";
import { S, markOf, proCfg, planned, phaseIndex, curXp } from "./state.svelte.js";

export const gainOf = s => (P[s].xp * markOf(s)) / 100;
const doneXp = s => (P[s].xp * doneMark(s)) / 100;

// Per-project progress and difficulty, set on each planned project (S.prog[slug]):
//   st: "todo" (not started) | "wip" (in progress, pct done) | "evals" (only evaluations left, `left` of them)
//   coef: your own difficulty multiplier on the project hours (1 = the intra estimate)
//   "done" (finished, on `doneAt`): no hours left, it stays in the plan and the calendar at its real end date
export const STAGES = { todo: "Pas commencé", wip: "En cours", evals: "Plus que les évals", done: "Terminé" };
const progOf = s => S.prog?.[s] || {};
export const stageOf = s => (P[s]?.pro ? "todo" : progOf(s).st || "todo");
export const coefOf = s => { const c = Number(progOf(s).coef); return Number.isFinite(c) && c > 0 ? c : 1; };
export const pctOf = s => Math.min(95, Math.max(0, Number(progOf(s).pct ?? 50) || 0));
export const evalsLeft = s => (P[s].pro || stageOf(s) === "done" ? 0 : stageOf(s) === "evals" ? Math.min(S.time.evals, Math.max(0, Math.round(Number(progOf(s).left ?? S.time.evals) || 0))) : S.time.evals);
// Project hours still to spend: estimate × difficulty, minus what's done.
export function projHours(s) {
  const h = (P[s].h || 0) * coefOf(s), st = stageOf(s);
  return st === "evals" || st === "done" ? 0 : st === "wip" ? h * (1 - pctOf(s) / 100) : h;
}
// Hours spent on evaluations still to come: the ones you receive, plus the ones you give to earn the points.
export const evalHours = s => (P[s].pro ? 0 : (evalsLeft(s) * S.time.evalMin * (S.time.give ? 2 : 1)) / 60);
export const loadOf = s => projHours(s) + evalHours(s);

export const CONTRACTS = { stage: "Stage", cdd: "CDD", cdi: "CDI", alt: "Alternance", interim: "Intérim / extra", freelance: "Freelance", other: "Autre" };
// contracts offered: RNCP work experiences vs jobs outside the RNCP
export const PRO_CONTRACTS = ["stage", "cdd", "cdi", "alt"], JOB_CONTRACTS = ["cdi", "cdd", "interim", "freelance", "other"];
export const MAX_WORK_H = 48; // legal weekly maximum in France, all employers together
export const RHYTHMS = { full: "Temps plein", part: "Temps partiel", weeks: "Semaines alternées" };

// Hours a week left for school projects during a work experience (on average over a work-study cycle).
export function proCapacity(c, t = S.time) {
  if (c.rhythm !== "weeks") return Math.max(0, Number(c.schoolH) || 0);
  const cw = Math.max(0, Number(c.companyWeeks) || 0), sw = Math.max(0, Number(c.schoolWeeks) || 0);
  return cw + sw ? (cw * (Number(c.schoolH) || 0) + sw * t.hpw) / (cw + sw) : t.hpw;
}
// Short description of a work rhythm, e.g. "3 sem. entreprise / 1 sem. école · 35 h".
export function rhythmTxt(c) {
  if (c.rhythm === "weeks") return `${c.companyWeeks} sem. entreprise / ${c.schoolWeeks} sem. école · ${c.workH} h`;
  return `${RHYTHMS[c.rhythm]} · ${c.workH} h/sem`;
}

const WEEKS_PER_MONTH = 52 / 12;
const DAY = 864e5;
const addWeeks = (ym, w) => {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1, 1);
  d.setDate(d.getDate() + Math.round(w * 7));
  return d;
};
export const monthTxt = d => d.toLocaleDateString("fr-FR", { month: "short", year: "numeric" });

// ---------- Work experiences: a track of their own, next to the phases.
// Each contract has its own dates (a start set by hand, or by default the start of the phase it is filed in) and sets
// the hours a week left for school while it runs. Phases don't follow contracts: a project can run during a contract
// or across two of them, and its length follows the hours available day by day. Jobs outside the RNCP (job items, no
// end date when months is 0) work the same way.
function contract(s, defStart) {
  const c = proCfg(s), set = fromIso(S.prog?.[s]?.from);
  const start = +(set ?? defStart);
  const end = Number(c.months) > 0 ? start + Math.round(c.months * WEEKS_PER_MONTH * 7) * DAY : Infinity;
  return { slug: s, name: P[s].name, job: !!P[s].job, start, end, cfg: c, cap: proCapacity(c), set: !!set, defStart };
}
// Hours a week for school at time `t`: each contract running takes away what it leaves less than your usual hours,
// so two contracts at once add up (never below 0).
const capAt = (t, contracts, hpw) => Math.max(0, contracts.reduce((cap, c) => (t >= c.start && t < c.end ? cap - Math.max(0, hpw - c.cap) : cap), hpw));
const endOf = c => (Number.isFinite(c.end) ? c.end : c.start + DAY);
// When `hours` of work started at `from` are done, day by day at the hours available then (10 years at most).
const MAX_DAYS = 3650;
function advance(from, hours, contracts, hpw) {
  let t = from, left = hours;
  for (let k = 0; left > 1e-9 && k < MAX_DAYS; k++) {
    const perDay = capAt(t, contracts, hpw) / 7;
    if (perDay >= left) return t + (left / perDay) * DAY;
    left -= perDay; t += DAY;
  }
  return t;
}
// Average hours a week available between a and b.
function avgCap(a, b, contracts, hpw) {
  if (b - a < DAY) return capAt(a, contracts, hpw);
  let sum = 0, n = 0;
  for (let t = a; t < b && n < MAX_DAYS; t += DAY, n++) sum += capAt(t, contracts, hpw);
  return sum / n;
}
const overlapping = (a, b, contracts) => contracts.filter(c => c.start < b && c.end > a).sort((x, y) => x.start - y.start);
// The most constraining contract of a list (least time left for school), for the advice and warnings.
function workOf(list) {
  let w = null;
  for (const c of list) if (!w || c.cap < w.cap) w = { slug: c.slug, ...c.cfg, cap: c.cap, full: c.cfg.rhythm === "full", weeks: (c.end - c.start) / (7 * DAY) };
  return w;
}

// One entry per phase with XP, levels, load, capacity, duration, dates and advice.
// comp: slug -> compression factor (< 1: the project is done faster, at more hours a week), from the RNCP goal (goal.js).
export function timeline(comp = {}) {
  let xp = curXp();
  const t = S.time;
  const start = /^\d{4}-\d{2}$/.test(t.start) ? t.start : "2027-01";
  let cursor = +addWeeks(start, 0);
  // contracts with a start set by hand are known from the start; the others begin with their phase
  const contracts = [];
  for (const ph of S.phases) for (const s of ph.items) if (P[s].pro && fromIso(S.prog?.[s]?.from)) contracts.push(contract(s, 0));
  const tl = S.phases.map((ph, i) => {
    const projects = ph.items.filter(s => !P[s].pro);
    // A start date set by hand (ph.from) may leave a gap after the previous phase, but never overlaps it.
    const fixed = fromIso(ph.from);
    const start0 = fixed ? Math.max(cursor, +fixed) : cursor;
    for (const s of ph.items) if (P[s].pro && !fromIso(S.prog?.[s]?.from)) contracts.push(contract(s, start0));
    const own = ph.items.filter(s => P[s].pro).map(s => contracts.find(c => c.slug === s));
    const projH = projects.reduce((a, s) => a + projHours(s), 0);
    const evalH = projects.reduce((a, s) => a + evalHours(s), 0);
    const load = projH + evalH;
    const squeezed = projects.filter(s => (comp[s] ?? 1) < 1);
    const compLoad = projects.reduce((a, s) => a + loadOf(s) * (comp[s] ?? 1), 0);
    // time the work needs at the hours available (contracts included); a phase holding only contracts is shown
    // alongside them and doesn't push the next phases
    const onlyPro = !projects.length && own.length > 0;
    const natural = (advance(start0, compLoad, contracts, t.hpw) - start0) / DAY;
    const need = natural / 7;
    const auto = Math.ceil(onlyPro ? Math.max(...own.map(c => endOf(c) - c.start)) / (7 * DAY) : need);
    // length: set as dates (ph.days, from the calendar or the phase editor), as weeks (ph.weeks), or automatic
    const weeks = ph.days ? ph.days / 7 : ph.weeks || auto;
    const span = ph.days ? ph.days * DAY : Math.round(weeks * 7) * DAY;
    const plannedTo = start0 + span;
    // projects are stretched (or squeezed) to the planned length
    const factor = natural > 0 && !onlyPro ? span / (natural * DAY) : 1;
    const charge = load === 0 ? 0 : span > 0 && natural < MAX_DAYS - 1 ? (natural * DAY) / span : Infinity;
    const lvStart = lvOf(xp);
    const gain = ph.items.reduce((a, s) => a + gainOf(s), 0);
    xp += gain;
    // The projects are placed inside (dates set by hand, delays and finished projects included) and the phase ends when
    // the last of them ends: the next phase starts from there.
    const sched = placePhase(i, start0, factor, contracts, own, comp);
    const ends = sched.filter(e => e.kind === "project").map(e => +e.end);
    const from = new Date(onlyPro ? Math.min(...own.map(c => c.start)) : start0);
    const to = new Date(onlyPro ? Math.max(...own.map(endOf)) : ends.length ? Math.max(start0, ...ends) : plannedTo);
    const estFrom = new Date(cursor), clamped = !!fixed && +fixed < cursor;
    if (!onlyPro) cursor = +to;
    const during = overlapping(+from, +to, contracts);
    const work = workOf(during);
    const capacity = avgCap(+from, +to, contracts, t.hpw);
    const groups = projects.filter(s => isGroup(P[s]));
    const points = projects.reduce((a, s) => a + evalsLeft(s), 0);
    // You can't hold more than maxPts correction points. The first phase starts with the points you have now (if set),
    // later ones are assumed to start with a full wallet; the rest must be earned (by correcting) during the phase.
    const maxPts = t.maxPts ?? 5, stock = Math.floor(maxPts / t.evals);
    const nowPts = t.pts === null || t.pts === undefined || t.pts === "" ? null : Math.min(maxPts, Math.max(0, Number(t.pts) || 0));
    const have = i === 0 && nowPts !== null ? nowPts : maxPts;
    const toEarn = Math.max(0, points - have);

    const advice = [];
    if (work?.full) {
      advice.push(`Temps plein (${work.workH} h/sem en entreprise) : tu ne peux pas venir à l’école. Termine et fais corriger tes projets avant le début, ou garde des projets solo pour tes ~${work.schoolH} h/sem libres.`);
      if (points) advice.push(toEarn
        ? `${points} évals à passer dans cette phase, mais tu ${have < maxPts ? `n’as que ${have} points` : `ne peux stocker que ${maxPts} points`} : prévois d’en gagner ${toEarn} en corrigeant pendant la phase (soirs, week-ends, congés).`
        : `${points} évals à passer : arrive avec ${points} points de correction (max ${maxPts} stockables) et cale la soutenance sur tes congés ou le week-end.`);
      if (groups.length) advice.push(`Évite les projets de groupe ici (${groups.map(nameOf).join(", ")}) : déplace-les avant ou après.`);
    } else if (work?.rhythm === "weeks") {
      advice.push(`Alternance ${work.companyWeeks} sem. en entreprise / ${work.schoolWeeks} sem. à l’école : ~${work.schoolH} h/sem de projets pendant les semaines en entreprise, ${t.hpw} h/sem à l’école, soit ~${Math.round(capacity)} h/sem en moyenne. Cale soutenances, évals et travail de groupe sur tes semaines d’école.`);
      if (projects.length > stock) advice.push(`Points de correction plafonnés à ${maxPts} : avant chaque période en entreprise, tu ne peux couvrir d’avance ${stock > 1 ? `que ${stock} soutenances` : stock ? "qu’une soutenance" : "aucune soutenance"}. Rends tes projets en fin de semaines d’école plutôt qu’en entreprise.`);
      if (groups.length) advice.push(`Projets de groupe (${groups.map(nameOf).join(", ")}) : vérifie que ton équipe est dispo pendant tes semaines d’école.`);
      if (projects.length) advice.push(`Garde ${t.evals} points d’avance pour la prochaine soutenance (${maxPts} max stockables) : corrige au fil de l’eau plutôt que tout à la fin.`);
    } else if (work) {
      advice.push(`Temps partiel : ${work.workH} h/sem au travail, ~${work.schoolH} h/sem pour l’école. Regroupe soutenances et sessions de groupe sur tes jours libres.`);
      if (groups.length) advice.push(`Projets de groupe (${groups.map(nameOf).join(", ")}) : vérifie que ton équipe est dispo sur tes jours d’école.`);
      if (projects.length) advice.push(`Garde ${t.evals} points d’avance pour la prochaine soutenance (${maxPts} max stockables) : corrige au fil de l’eau plutôt que tout à la fin.`);
    }
    // Points you have right now vs the next defenses (first phase only, when the current points are set).
    if (i === 0 && nowPts !== null && !work?.full) {
      const ready = projects.filter(s => stageOf(s) === "evals");
      const soon = ready.length ? ready.reduce((a, s) => a + evalsLeft(s), 0) : projects.length ? evalsLeft(projects[0]) : 0;
      if (soon > nowPts) advice.push(`Tu as ${nowPts} point${nowPts > 1 ? "s" : ""} de correction : ${ready.length ? `tes projets en attente d’évals en demandent ${soon}` : `ta prochaine soutenance en demande ${soon}`}. Corrige ${soon - nowPts} fois avant de les lancer.`);
    }
    if (!onlyPro && during.length && (during.length > 1 || during[0].start > +from || during[0].end < +to)) {
      const parts = during.map(c => `${c.name} du ${dateFr(new Date(Math.max(c.start, +from)))} au ${dateFr(new Date(Math.min(c.end, +to) - DAY))} (~${Math.round(c.cap)} h/sem)`);
      advice.push(`Le rythme change pendant la phase : ${parts.join(", ")} ; le reste du temps, ${t.hpw} h/sem (plusieurs contrats en même temps se cumulent). Les durées des projets en tiennent compte.`);
    }
    if (squeezed.length) advice.push(`${squeezed.length} projet${squeezed.length > 1 ? "s" : ""} compressé${squeezed.length > 1 ? "s" : ""} pour tenir ton objectif RNCP (${squeezed.map(nameOf).join(", ")}) : il faudra y passer plus d’heures par semaine que prévu.`);
    if (onlyPro) advice.push("Cette phase ne contient que des contrats : ils sont posés à côté des autres phases, qui continuent pendant ce temps au rythme du contrat.");
        if (work && Number(work.workH) + Number(work.schoolH) > 55) advice.push(`${Number(work.workH) + Number(work.schoolH)} h/sem au total (entreprise + école) pendant les semaines de travail : c’est beaucoup sur plusieurs mois, garde du temps de repos.`);
    if (charge > 1.05 && Number.isFinite(charge)) advice.push(`Surcharge : il faudrait ~${Math.ceil(need)} semaines pour tout finir. Allonge la phase ou retire un projet.`);
    if (!Number.isFinite(charge)) advice.push(`Aucune heure dispo dans cette phase : déplace les projets.`);

    return { i, work, during, onlyPro, capacity, projH, evalH, load, need, auto, weeks, charge, lvStart, lvEnd: lvOf(xp), gain, from, to, plannedTo: new Date(onlyPro ? +to : plannedTo), sched, estFrom, setFrom: !!fixed, clamped, setLen: !!(ph.days || ph.weeks), groups, points, have, toEarn, advice };
  });
  // Contracts without an end date (jobs) run to the end of the parcours, two years from now at least.
  const finite = tl.flatMap(t => t.sched.filter(e => !e.open).map(e => +e.end));
  const horizon = Math.max(Date.now() + 730 * DAY, ...finite);
  for (const t of tl) for (const e of t.sched) if (e.open) e.end = new Date(Math.max(horizon, +e.start + DAY));
  return tl;
}

// Estimated dates of every planned item, for the calendar and the alumnization rules. Inside a phase, projects follow
// each other in their order, each taking a share of the phase proportional to its remaining hours; the last part of a
// project (its evaluation hours) starts at `submit`, the turn-in date. A work experience spans its contract.
// Dates set by hand on the calendar (S.prog[slug].from / .until, "YYYY-MM-DD") override the estimate: a project starts on
// `from` and ends on `until` (earlier: shortened, later: late), and the next projects of the phase follow it.
// Delay: a project that has started and isn't turned in by its estimated turn-in date (today is past it) is late
// automatically: its turn-in moves to today and the rest follows. A finished project ends on its `doneAt` date.
const dayOf = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fromIso = s => (/^\d{4}-\d{2}-\d{2}$/.test(s || "") ? new Date(`${s}T00:00:00`) : null);
export const schedule = tl => tl.flatMap(t => t.sched);
// Items of phase i from `from` (ms): projects one after the other at the hours available, times `factor` (the phase's
// planned length over the time the work needs); contracts at their own dates.
function placePhase(i, from, factor, contracts, own, comp = {}) {
  const out = [], hpw = S.time.hpw;
  const projects = S.phases[i].items.filter(s => !P[s].pro);
  let cur = from, k = 0;
  for (const s of projects) {
    const load = loadOf(s);
    const pr = S.prog?.[s] || {};
    const st = stageOf(s), today = +dayOf(new Date());
    const estStart = cur;
    let start = +(fromIso(pr.from) ?? cur);
    const stretch = (a, b) => a + (b - a) * factor;
    const c = comp[s] ?? 1; // compression for the RNCP goal
    const estEnd = stretch(start, advance(start, load * c, contracts, hpw));
    const estSubmit = stretch(start, advance(start, projHours(s) * c, contracts, hpw));
    const until = fromIso(pr.until);
    let end, submit, auto = false;
    if (st === "done") {
      // finished on doneAt (today by default), that day included
      const at = +(fromIso(pr.doneAt) ?? today);
      start = Math.min(start, at);
      end = at + DAY; submit = end;
    } else {
      // planned end: the chosen day included, at least one day long
      end = until ? Math.max(start + DAY, +until + DAY) : estEnd;
      submit = until ? start + (estSubmit - start) / Math.max(1, estEnd - start) * (end - start) : estSubmit;
      if (!until && start <= today) {
        if (st !== "evals" && today > estSubmit) { const evals = Math.max(DAY, end - submit); submit = today; end = today + evals; auto = true; }
        else if (st === "evals" && today >= estEnd) { submit = start; end = today + DAY; auto = true; }
      }
    }
    const days = Math.round((dayOf(new Date(end - 1)) - dayOf(new Date(estEnd - 1))) / DAY);
    // contracts running during the project: its hours a week change with them
    const during = overlapping(start, end, contracts).filter(c => Math.min(c.end, end) - Math.max(c.start, start) >= DAY);
    out.push({ slug: s, phase: i, kind: "project", start: new Date(start), submit: new Date(submit), end: new Date(end), stage: st, evals: evalsLeft(s), alt: k++ % 2 === 1,
      estStart: new Date(estStart), estEnd: new Date(estEnd), estSubmit: new Date(estSubmit), setStart: !!fromIso(pr.from), setEnd: !!until && st !== "done",
      done: st === "done", late: st !== "done" && days > 0 ? days : 0, early: st !== "done" && days < 0 ? -days : 0, auto,
      during: during.map(c => ({ slug: c.slug, name: c.name, job: !!c.job, cap: c.cap, from: new Date(Math.max(c.start, start)), to: new Date(Math.min(c.end, end)) })),
      work: workOf(during), rate: avgCap(start, end, contracts, hpw), comp: st === "done" || until ? 1 : c });
    cur = Math.max(cur, end); // the next project starts when this one ends (never before the previous ones)
  }
  for (const c of own) out.push({ slug: c.slug, phase: i, kind: "pro", job: c.job, open: !Number.isFinite(c.end), start: new Date(c.start),
    end: new Date(endOf(c)), cfg: c.cfg, cap: c.cap, estStart: new Date(c.set ? from : c.defStart), setStart: c.set });
  return out;
}

// Prerequisite / level / scheduling issues for one planned item. kind: bad | warn
export function issuesFor(slug, idx, where, lvStart, phaseInfo, sched = null) {
  const p = P[slug], out = [];
  // dates: a project can't really start before its prerequisites are validated
  if (sched) {
    const me = sched.find(e => e.slug === slug);
    const endOf = r => sched.find(e => e.slug === r)?.end;
    const late = me && !me.done ? [...p.all, ...(p.any || []).filter(g => g.of.filter(done).length < g.min).flatMap(g => g.of)]
      .filter(r => !done(r) && endOf(r) && +endOf(r) > +me.start + 864e5) : [];
    const anyOk = g => g.of.filter(done).length + g.of.filter(r => endOf(r) && +endOf(r) <= +me.start + 864e5).length >= g.min;
    for (const r of late) {
      if (!p.all.includes(r) && (p.any || []).some(g => g.of.includes(r) && anyOk(g))) continue;
      out.push({ kind: "warn", text: `Commence le ${dateFr(me.start)} alors que ${nameOf(r)} se termine le ${dateFr(new Date(+endOf(r) - 1))} : décale-le après.` });
    }
  }
  if (sched && p.pro) out.push(...contractIssues(slug, sched));
  if (p.job) return out; // a job has no prerequisites, level or evaluations
  const sq = sched?.find(e => e.slug === slug && e.kind === "project");
  if (sq && sq.comp < 1) {
    const pct = Math.round(sq.comp * 100), need = Math.round(sq.rate / sq.comp);
    out.push({ kind: sq.comp <= 0.6 ? "bad" : "warn", squeeze: true,
      text: `Compressé à ${pct} % de sa durée pour ton objectif RNCP : ~${need} h/sem au lieu de ~${Math.round(sq.rate)}${sq.comp <= 0.6 ? ", difficile à tenir longtemps" : ""}.` });
  }
  const ok = s => done(s) || (where[s] !== undefined && where[s] < idx);
  for (const s of p.all.filter(s => !ok(s))) {
    if (where[s] === idx) out.push({ kind: "warn", text: `${nameOf(s)} est dans la même phase : il doit être validé avant.` });
    else if (where[s] !== undefined) out.push({ kind: "bad", text: `${nameOf(s)} est placé après.` });
    else out.push({ kind: known(s) ? "bad" : "warn", text: `Prérequis : ${nameOf(s)}${known(s) ? "" : " (hors catalogue)"}`, fix: known(s) });
  }
  for (const g of p.any || []) {
    if (g.of.filter(ok).length < g.min) {
      const opts = g.of.filter(known);
      out.push({ kind: opts.length ? "bad" : "warn", text: `${g.min} parmi : ${g.of.map(nameOf).join(", ")}`, fix: opts.length > 0 });
    }
  }
  if (p.lvl && lvStart < p.lvl) out.push({ kind: "bad", text: `Niveau ${p.lvl} requis (tu serais ${lvStart.toFixed(2)} au début de la phase).` });
  if (p.obsolete) out.push({ kind: "warn", text: `Obsolète sur l’intra (${p.obsoleteWhy || "plus proposé"}, depuis le ${dateFr(p.obsoleteSince)}) : remplace-le.` });
  if (p.closed) out.push({ kind: "warn", text: "Inscription fermée à Lyon d’après l’intra." });
  const t = evalTension(slug);
  if (t?.lvl === "none") out.push({ kind: "warn", text: `Aucun évaluateur à ${CAMPUS} : personne n’a validé ${t.from ? t.from.map(nameOf).join(" ou ") : "le projet d’avant"} récemment.` });
  else if (t?.lvl === "tight" && t.guess) out.push({ kind: "warn", text: `Projet loin dans sa branche (niveau ${t.depth + 1}) : les évaluateurs peuvent être rares, planifie-le tôt.` });
  else if (t?.lvl === "tight") out.push({ kind: "warn", text: `Évals tendues : ${t.E} évaluateur${t.E > 1 ? "s" : ""} possible${t.E > 1 ? "s" : ""} (${t.from ? `ont validé ${t.from.map(nameOf).join(" ou ")}` : "post-CC"}) pour ${t.D} étudiant${t.D > 1 ? "s" : ""} dessus.` });
  const w = sched ? sched.find(e => e.slug === slug)?.work : phaseInfo?.work;
  if (w && isGroup(p)) {
    out.push({ kind: "warn", text: w.full ? "Projet de groupe pendant un temps plein : à éviter."
      : w.rhythm === "weeks" ? "Projet de groupe en alternance : avance-le pendant tes semaines d’école."
      : "Projet de groupe pendant un temps partiel : coordonne-toi bien." });
  }
  return out;
}

// Realistic limits between contracts running at the same time (work experiences and jobs outside the RNCP).
function contractIssues(slug, sched) {
  const me = sched.find(e => e.slug === slug && e.kind === "pro");
  if (!me) return [];
  const out = [], kindOf = e => e.cfg.contract;
  const overlap = (a, b) => Math.min(+a.end, +b.end) - Math.max(+a.start, +b.start) >= DAY;
  const others = sched.filter(e => e.kind === "pro" && e.slug !== slug && overlap(e, me));
  const isAlt = e => kindOf(e) === "alt";
  const isEmployee = e => ["cdi", "cdd", "interim"].includes(kindOf(e));
  const when = o => `du ${dateFr(new Date(Math.max(+o.start, +me.start)))} au ${dateFr(new Date(Math.min(+o.end, +me.end) - DAY))}`;
  for (const o of others) {
    const n = nameOf(o.slug);
    if (isAlt(me) && isAlt(o)) out.push({ kind: "bad", text: `Deux alternances en même temps (${n}, ${when(o)}) : impossible.` });
    else if ((isAlt(me) && isEmployee(o)) || (isEmployee(me) && isAlt(o)))
      out.push({ kind: "bad", text: `Alternance et ${CONTRACTS[isAlt(me) ? kindOf(o) : kindOf(me)]} en même temps (${n}, ${when(o)}) : une alternance est déjà ton contrat de travail, pas de CDI, CDD ou intérim à côté.` });
    else if (me.cfg.rhythm === "full" && o.cfg.rhythm === "full") out.push({ kind: "bad", text: `Deux temps pleins en même temps (${n}, ${when(o)}) : impossible.` });
  }
  // weekly work hours of every contract running together, at the worst moment
  let peak = 0, peakAt = null;
  for (const t of [me, ...others].map(e => +e.start).filter(t => t >= +me.start && t < +me.end)) {
    const h = [me, ...others].filter(e => t >= +e.start && t < +e.end).reduce((a, e) => a + (Number(e.cfg.workH) || 0), 0);
    if (h > peak) { peak = h; peakAt = t; }
  }
  if (others.length && peak > MAX_WORK_H) out.push({ kind: "bad", text: `${peak} h/sem de travail cumulées à partir du ${dateFr(new Date(peakAt))} : la limite légale est de ${MAX_WORK_H} h, tous employeurs confondus.` });
  return out;
}

// RNCP title evaluation. Without double counting, a hill-climb assigns each project to at most one category.
export function evaluate(titleId) {
  const t = TITLES.find(x => x.id === titleId);
  const where = phaseIndex();
  const pool = new Set([...Object.keys(P).filter(done), ...planned()]);
  const val = s => (done(s) ? doneXp(s) : gainOf(s));
  const cands = t.cats.map(c => c.slugs.filter(s => pool.has(s)));
  let assign;
  if (S.dbl) assign = cands;
  else {
    const items = [...new Set(cands.flat())];
    const opt = Object.fromEntries(items.map(s => [s, t.cats.map((_, i) => i).filter(i => cands[i].includes(s))]));
    const at = {};
    const score = () => t.cats.reduce((acc, c, i) => {
      const ss = items.filter(s => at[s] === i);
      const n = ss.length, x = ss.reduce((a, s) => a + val(s), 0);
      const sat = n >= c.n && x >= c.xp;
      return acc + (sat ? 100 : 0) + Math.min(1, n / c.n) * 10 + (c.xp ? Math.min(1, x / c.xp) * 10 : 10) - n * 0.01;
    }, 0);
    items.sort((a, b) => opt[a].length - opt[b].length || val(b) - val(a));
    for (const s of items) {
      let best = -1, bs = -Infinity;
      for (const i of [-1, ...opt[s]]) { at[s] = i; const sc = score(); if (sc > bs) { bs = sc; best = i; } }
      at[s] = best;
    }
    for (let it = 0, improved = true; improved && it < 30; it++) {
      improved = false;
      let cur = score();
      for (const s of items) for (const i of [-1, ...opt[s]]) {
        const old = at[s]; if (i === old) continue;
        at[s] = i; const sc = score();
        if (sc > cur + 1e-9) { cur = sc; improved = true; } else at[s] = old;
      }
      for (const a of items) for (const b of items) {
        if (a >= b) continue;
        const oa = at[a], ob = at[b];
        if (oa === ob || (!opt[a].includes(ob) && ob !== -1) || (!opt[b].includes(oa) && oa !== -1)) continue;
        at[a] = ob; at[b] = oa;
        const sc = score();
        if (sc > cur + 1e-9) { cur = sc; improved = true; } else { at[a] = oa; at[b] = ob; }
      }
    }
    assign = t.cats.map((_, i) => items.filter(s => at[s] === i));
  }
  const cats = t.cats.map((c, i) => {
    const used = assign[i].slice().sort((a, b) => done(b) - done(a) || (where[a] ?? -1) - (where[b] ?? -1));
    const xpSum = used.reduce((a, s) => a + val(s), 0);
    return { ...c, label: CAT_LABEL[c.id] || c.name, used, xpSum, ok: used.length >= c.n && xpSum >= c.xp };
  });
  return { t, cats };
}

export function proStatus() {
  const all = planned();
  const has = k => all.includes(k);
  return {
    ok: has("pro-stage-1") && (has("pro-stage-2") || has("pro-alt-1") || has("pro-alt-2")),
    warn: has("pro-alt-1") && has("pro-alt-2") ? "Choisis une seule alternance." : null,
  };
}
