// Pure computations over the state: XP gains, timeline (time + evaluations + work rhythm), prerequisite issues, RNCP evaluation.
import { P, TITLES, CAT_LABEL, CAMPUS, lvOf, done, doneMark, known, nameOf, isGroup, dateFr, evalTension } from "./catalog.js";
import { S, markOf, proCfg, planned, phaseIndex, curXp } from "./state.svelte.js";

export const gainOf = s => (P[s].xp * markOf(s)) / 100;
const doneXp = s => (P[s].xp * doneMark(s)) / 100;

// Hours spent on evaluations for one project: the ones you receive, plus the ones you give to earn the points.
export const evalHours = s => (P[s].pro ? 0 : (S.time.evals * S.time.evalMin * (S.time.give ? 2 : 1)) / 60);
export const loadOf = s => (P[s].h || 0) + evalHours(s);

export const CONTRACTS = { stage: "Stage", cdd: "CDD", cdi: "CDI", alt: "Alternance" };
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
const addWeeks = (ym, w) => {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1, 1);
  d.setDate(d.getDate() + Math.round(w * 7));
  return d;
};
export const monthTxt = d => d.toLocaleDateString("fr-FR", { month: "short", year: "numeric" });

// Work situation of a phase: the most constraining work experience in it (least time left for school).
function workOf(items) {
  let work = null, weeks = 0;
  for (const s of items) {
    if (!P[s].pro) continue;
    const c = proCfg(s);
    const cap = proCapacity(c);
    if (!work || cap < work.cap) work = { slug: s, ...c, cap, full: c.rhythm === "full" };
    weeks = Math.max(weeks, c.months * WEEKS_PER_MONTH);
  }
  if (work) work.weeks = weeks;
  return work;
}

// One entry per phase with XP, levels, load, capacity, duration, dates and advice.
export function timeline() {
  let xp = curXp(), weeksSoFar = 0;
  const t = S.time;
  const start = /^\d{4}-\d{2}$/.test(t.start) ? t.start : "2027-01";
  return S.phases.map((ph, i) => {
    const projects = ph.items.filter(s => !P[s].pro);
    const work = workOf(ph.items);
    const capacity = work ? work.cap : t.hpw;
    const projH = projects.reduce((a, s) => a + (P[s].h || 0), 0);
    const evalH = projects.reduce((a, s) => a + evalHours(s), 0);
    const load = projH + evalH;
    const need = capacity > 0 ? load / capacity : load > 0 ? Infinity : 0;
    // a work phase lasts as long as the contract; otherwise as long as the work needs
    const auto = Math.ceil(work ? work.weeks : need);
    const weeks = ph.weeks || auto;
    const charge = load === 0 ? 0 : weeks * capacity > 0 ? load / (weeks * capacity) : Infinity;
    const lvStart = lvOf(xp);
    const gain = ph.items.reduce((a, s) => a + gainOf(s), 0);
    xp += gain;
    const from = addWeeks(start, weeksSoFar);
    weeksSoFar += weeks;
    const to = addWeeks(start, weeksSoFar);
    const groups = projects.filter(s => isGroup(P[s]));
    const points = projects.length * t.evals;
    // You can't hold more than maxPts correction points: only `stock` projects can be defended on saved points,
    // the others need points earned (by correcting) during the phase itself.
    const maxPts = t.maxPts ?? 5, stock = Math.floor(maxPts / t.evals);
    const toEarn = Math.max(0, projects.length - stock) * t.evals;

    const advice = [];
    if (work?.full) {
      advice.push(`Temps plein (${work.workH} h/sem en entreprise) : tu ne peux pas venir à l’école. Termine et fais corriger tes projets avant le début, ou garde des projets solo pour tes ~${work.schoolH} h/sem libres.`);
      if (projects.length) advice.push(toEarn
        ? `${projects.length} projet${projects.length > 1 ? "s" : ""} × ${t.evals} évals = ${points} points, mais tu ne peux en stocker que ${maxPts} : arrive avec ${Math.min(maxPts, points)} points (${stock} projet${stock > 1 ? "s" : ""} couvert${stock > 1 ? "s" : ""}) et prévois d’en gagner ${toEarn} en corrigeant pendant la phase (soirs, week-ends, congés).`
        : `${projects.length} projet × ${t.evals} évals : arrive avec ${points} points de correction (max ${maxPts} stockables) et cale la soutenance sur tes congés ou le week-end.`);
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
    if (work && Number(work.workH) + Number(work.schoolH) > 55) advice.push(`${Number(work.workH) + Number(work.schoolH)} h/sem au total (entreprise + école) pendant les semaines de travail : c’est beaucoup sur plusieurs mois, garde du temps de repos.`);
    if (charge > 1.05 && Number.isFinite(charge)) advice.push(`Surcharge : il faudrait ~${Math.ceil(need)} semaines pour tout finir. Allonge la phase ou retire un projet.`);
    if (!Number.isFinite(charge)) advice.push(`Aucune heure dispo dans cette phase : déplace les projets.`);

    return { i, work, capacity, projH, evalH, load, need, auto, weeks, charge, lvStart, lvEnd: lvOf(xp), gain, from, to, groups, points, toEarn, advice };
  });
}

// Prerequisite / level / scheduling issues for one planned item. kind: bad | warn
export function issuesFor(slug, idx, where, lvStart, phaseInfo) {
  const p = P[slug], out = [];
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
  if (phaseInfo?.work && isGroup(p)) {
    out.push({ kind: "warn", text: phaseInfo.work.full ? "Projet de groupe pendant un temps plein : à éviter."
      : phaseInfo.work.rhythm === "weeks" ? "Projet de groupe en alternance : avance-le pendant tes semaines d’école."
      : "Projet de groupe pendant un temps partiel : coordonne-toi bien." });
  }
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
