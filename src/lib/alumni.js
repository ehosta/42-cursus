// Alumnization rules (Advanced Core, from January 1st, 2027) applied to the planned timeline.
// - After the common core: a 3-month break, then one level to reach every 6 months, up to level 17.
//   Deadlines are fixed in advance, so reaching a level early carries the remaining days over.
// - XP rule: validate something (earn XP) at least every 8 months.
// - Each bonus evaluation adds 3 days to the level deadline (5 per level, 30 in total).
// - Work experiences pause both clocks; a deadline that would fall during a contract is checked 60 days after it ends.
// - Hard limit: 4.5 years of Advanced Core (date given by the student, see alumnization.42.fr).
import { P } from "./catalog.js";
import { S, ALUMNI_DEFAULT } from "./state.svelte.js";

const DAY = 864e5, MONTH = 365.25 / 12;
const LEVEL_DAYS = 6 * MONTH, BREAK_DAYS = 3 * MONTH, XP_DAYS = 8 * MONTH, AFTER_CONTRACT = 60;
const parse = s => (/^\d{4}-\d{2}-\d{2}$/.test(s || "") ? new Date(`${s}T12:00:00`) : null);
export const dayTxt = d => d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });

// Contracts pause the clocks: [start, end] of every work experience on the timeline.
function workWindows(tl, sched) {
  if (sched) return sched.filter(e => e.kind === "pro" && !e.job).map(e => [e.start, e.end]).sort((a, b) => a[0] - b[0]);
  return tl.filter(t => t.work).map(t => [t.from, new Date(+t.from + Math.round(t.work.weeks * 7) * DAY)]);
}

// Move forward `days` of active (non-contract) time from `date`. A deadline caught by a contract is pushed to at least
// 60 days after the contract's end.
function addActive(date, days, windows) {
  let cur = +date, left = days;
  for (const [a, b] of windows) {
    if (+b <= cur) continue;
    const start = Math.max(cur, +a);
    if (start - cur >= left * DAY) break; // reached before this contract
    left -= (start - cur) / DAY;
    cur = +b;
    left = Math.max(left, AFTER_CONTRACT);
  }
  return new Date(cur + left * DAY);
}

// Projected level at a date (linear inside each phase).
function levelAt(tl, d, base) {
  if (!tl.length || d < tl[0].from) return base;
  for (const t of tl) {
    if (d <= t.to) return t.lvStart + (t.lvEnd - t.lvStart) * Math.min(1, Math.max(0, (d - t.from) / (t.to - t.from || 1)));
  }
  return tl.at(-1).lvEnd;
}
function reachedAt(tl, lv) {
  for (const t of tl) if (t.lvEnd >= lv && t.lvEnd > t.lvStart) {
    const f = Math.max(0, (lv - t.lvStart) / (t.lvEnd - t.lvStart));
    if (t.lvStart >= lv) return t.from;
    return new Date(+t.from + f * (t.to - t.from));
  }
  return null;
}

export function alumni(tl, baseLevel, sched = null) {
  const A = { ...ALUMNI_DEFAULT, ...(S.alumni || {}) };
  if (!A.on || !tl.length) return null;
  const ref = parse(A.ref) || parse(ALUMNI_DEFAULT.ref);
  const windows = workWindows(tl, sched);
  const planEnd = tl.at(-1).to;

  // level deadlines
  const deadlines = [];
  const startLv = levelAt(tl, ref, baseLevel);
  if (startLv < 17) {
    const bonus = Math.min(5, Math.max(0, Number(A.bonus) || 0));
    for (let k = 1, target = Math.floor(startLv) + 1; target <= 17; k++, target++) {
      const extra = Math.min(30, bonus * k) * 3;
      const date = addActive(ref, (A.pause ? BREAK_DAYS : 0) + LEVEL_DAYS * k + extra, windows);
      const lv = levelAt(tl, date, baseLevel); // after the parcours: its final level
      const ok = lv >= target;
      // past the end of the parcours and not reached yet: depends on what comes next, stop there
      deadlines.push({ target, date, lv, ok, reached: reachedAt(tl, target), beyond: !ok && date > planEnd });
      if (!ok && date > planEnd) break;
    }
  }

  // 8-month XP rule: each project counts as validated at its estimated end (see schedule() in rules.js);
  // without a schedule, validations are spread evenly inside each phase
  const events = [];
  if (sched) for (const e of sched) { if (!P[e.slug].job && (P[e.slug].xp > 0 || P[e.slug].pro)) events.push({ s: e.slug, d: e.end }); }
  else for (const t of tl) {
    const items = S.phases[t.i].items.filter(s => P[s].xp > 0 || P[s].pro);
    items.forEach((s, j) => events.push({ s, d: new Date(+t.from + ((j + 1) / items.length) * (t.to - t.from)) }));
  }
  const gaps = [];
  let prev = parse(A.lastXp) || ref;
  for (const e of events.sort((a, b) => a.d - b.d)) {
    if (e.d < prev) continue;
    const limit = addActive(prev, XP_DAYS, windows);
    if (e.d > limit) gaps.push({ from: prev, to: e.d, limit, s: e.s });
    prev = e.d;
  }

  const end = parse(A.end);
  return { A, ref, deadlines, gaps, end, overEnd: end && planEnd > end, planEnd, startLv };
}

// Alumnization notes for one phase (deadlines and XP gaps that fall inside it).
export function alumniAdvice(al, t, nameOf) {
  if (!al) return [];
  const out = [];
  for (const d of al.deadlines) if (d.date >= t.from && d.date < t.to)
    out.push({ ok: d.ok, text: `Alumnisation : niveau ${d.target} avant le ${dayTxt(d.date)} (projeté ${d.lv.toFixed(2)})${d.ok ? "" : " : il faut avancer plus vite ou ajouter des évals bonus"}.` });
  for (const g of al.gaps) if (g.limit >= t.from && g.limit < t.to)
    out.push({ ok: false, text: `Règle des 8 mois : aucun projet validé entre le ${dayTxt(g.from)} et le ${dayTxt(g.limit)}. Valide un projet plus tôt (prochain : ${nameOf(g.s)}).` });
  return out;
}
