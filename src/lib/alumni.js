// Alumnization rules (alumnization.js) applied to the planned timeline: is every level reached in time, is a project
// validated often enough, does the parcours fit in the 54 months.
import { P, lvOf } from "./catalog.js";
import { V, ALUMNI_DEFAULT, curXp } from "./state.svelte.js";
import { gainOf, planSpan } from "./rules.js";
import { RULES, parseDay, addDays, levelCalendar, xpDeadline } from "./alumnization.js";

export const dayTxt = d => d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const lastDay = e => day(new Date(+e.end - 1));

// null: rules switched off. { missing: true }: the common-core date is needed and can't be guessed.
export function alumni(tl, baseLevel, sched) {
  const A = { ...ALUMNI_DEFAULT, ...(V().alumni || {}) };
  if (!A.on) return null;
  // The common core still in the parcours: its estimated end, until the real date is known.
  const core = V().coreDone ? [] : sched.filter(e => P[e.slug].core);
  const guessed = core.some(e => /ft_transcendence$/.test(e.slug)) ? new Date(Math.max(...core.map(e => +lastDay(e)))) : null;
  const cc = parseDay(A.cc) || guessed;
  if (!cc) return { missing: true, deadlines: [], gaps: [] };

  // what each planned item brings, on the day it's validated
  const events = sched.filter(e => !e.open && !P[e.slug].job).map(e => ({ s: e.slug, d: lastDay(e), xp: gainOf(e.slug), pro: e.kind === "pro" })).sort((a, b) => a.d - b.d);
  const levelAt = d => lvOf(curXp() + events.reduce((a, e) => a + (e.d <= d ? e.xp : 0), 0));
  const contracts = sched.filter(e => e.kind === "pro" && !e.job).map(e => ({ start: day(e.start), end: lastDay(e) }));
  const planEnd = new Date(Math.max(+cc, +(planSpan(tl).to ?? 0) - 1));

  // the level held on January 1st, 2027: given by hand, or projected
  const levelRef = A.level === null || A.level === "" ? levelAt(parseDay(RULES.launch)) : Number(A.level) || 0;
  const cal = levelCalendar({ cc, levelRef, level: baseLevel, bonusDone: A.bonusDone, bonusPlan: A.bonus, contracts });
  const deadlines = cal.milestones.filter(m => m.level > baseLevel).map(m => {
    const lv = levelAt(m.date), ok = lv >= m.level;
    // not reached by the end of the parcours: depends on what comes next
    return { ...m, target: m.level, lv, ok, when: events.find(e => levelAt(e.d) >= m.level)?.d ?? null, reached: ok ? events.find(e => levelAt(e.d) >= m.level)?.d ?? null : null, beyond: !ok && m.date > planEnd };
  });

  // 8-month rule, from the last project validated or the common core, whichever is later
  const lastXp = parseDay(A.lastXp);
  const first = lastXp && lastXp > cc ? lastXp : cc;
  const gaps = [], steps = []; // steps: every validated project with its 8-month limit
  let prev = first;
  for (const e of events.filter(e => e.xp > 0 || e.pro)) {
    if (e.d <= prev) continue;
    const limit = xpDeadline(prev, contracts);
    steps.push({ to: e.d, limit, s: e.s });
    if (e.d > limit) gaps.push({ from: prev, to: e.d, limit, s: e.s });
    prev = e.d;
  }
  return { A, cc, guessed: !parseDay(A.cc), regime: cal.regime, breakEnd: cal.breakEnd, dropped: cal.dropped, levelRef, deadlines, gaps, steps, contracts,
    xpFirst: { from: first, limit: xpDeadline(first, contracts) }, xpAfter: { from: prev, limit: xpDeadline(prev, contracts) },
    end: cal.hard, overEnd: planEnd > addDays(cal.hard, 1), planEnd };
}
// How many things go wrong with this parcours.
export const alumniAlerts = al => (!al || al.missing ? 0 : al.deadlines.filter(d => !d.ok && !d.beyond).length + al.gaps.length + (al.overEnd ? 1 : 0));

// Alumnization notes for one phase (deadlines and XP gaps that fall inside it).
export function alumniAdvice(al, t, nameOf) {
  if (!al || al.missing) return [];
  const out = [];
  for (const d of al.deadlines) if (d.date >= t.workFrom && d.date < t.workTo)
    out.push({ ok: d.ok, text: `Alumnisation : niveau ${d.target} avant le ${dayTxt(d.date)} (projeté ${d.lv.toFixed(2)})${d.ok ? "" : " : valide des projets plus tôt ou prévois des évals bonus"}.` });
  for (const g of al.gaps) if (g.limit >= t.workFrom && g.limit < t.workTo)
    out.push({ ok: false, text: `Règle des 8 mois : aucun projet validé entre le ${dayTxt(g.from)} et le ${dayTxt(g.limit)}. Valide un projet plus tôt (prochain : ${nameOf(g.s)}).` });
  return out;
}
