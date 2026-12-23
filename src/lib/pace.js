// Pace optimizer: another order for the projects so that the alumnization deadlines hold (levels, a project every 8
// months, 54 months), with some margin. Only projects move, from one project slot of the parcours to another: phases keep
// their size, work experiences and jobs keep their dates, and a project already started, finished or with a date set by
// hand stays where it is. Projects locked together (links.js) move as one block. Nothing is applied here: optimize() returns a proposal, applyPace() writes it.
import { P, nameOf, isGroup } from "./catalog.js";
import { S, V, withPlan, patchProg, baseLevel, phaseIndex, HISTORY_FIELDS } from "./state.svelte.js";
import { timeline, schedule, issuesFor, isoDay } from "./rules.js";
import { planWithGoal } from "./goal.js";
import { alumni } from "./alumni.js";
import { blocks, blockOf, follows } from "./links.js";

const DAY = 864e5;
export const MAX_HPW = 60; // no more hours a week than that are suggested
const days = (a, b) => Math.round((b - a) / DAY);
const planCopy = () => JSON.parse(JSON.stringify(Object.fromEntries(HISTORY_FIELDS.map(k => [k, S[k]]))));

// Everything the score needs about a plan: dates, deadlines with their slack (days to spare, negative: late), problems.
function look(plan) {
  return withPlan(plan, () => {
    const g = V().goal, { tl, goal } = g?.title && g?.end ? planWithGoal() : { tl: timeline(), goal: null };
    const sched = schedule(tl), al = alumni(tl, baseLevel(), sched), where = phaseIndex();
    const checks = [], first = Math.min(...sched.map(e => +e.start));
    if (al && !al.missing) {
      for (const d of al.deadlines) checks.push({ key: `lv${d.target}`, label: `Niveau ${d.target}`, limit: d.date, at: d.when, slack: d.when ? days(d.when, d.date) : null });
      for (const s of al.steps) checks.push({ key: `xp${s.s}`, step: true, limit: s.limit, at: s.to, slack: days(s.to, s.limit), gone: +s.limit < first }); // gone: over before the parcours starts, no order can help
      checks.push({ key: "end", label: "Fin des 4,5 ans", limit: al.end, at: al.planEnd, slack: days(al.planEnd, al.end) });
    }
    let bad = 0;
    for (const t of tl) for (const e of t.sched) bad += issuesFor(e.slug, t.i, where, t.lvStart, t, sched).filter(i => i.kind === "bad" && !i.squeeze).length;
    if (goal && !goal.fits) bad += 1;
    return { tl, sched, al, checks, bad, group: sched.filter(e => e.kind === "project" && e.work?.full && isGroup(P[e.slug])).length };
  });
}
// Projects out of the order they had: all but the longest run still in order.
function movedOf(before, after) {
  const at = Object.fromEntries(before.map((s, i) => [s, i])), seq = after.map(s => at[s]);
  const len = [], prev = [];
  let best = -1;
  seq.forEach((v, i) => {
    len[i] = 1; prev[i] = -1;
    for (let j = 0; j < i; j++) if (seq[j] < v && len[j] + 1 > len[i]) { len[i] = len[j] + 1; prev[i] = j; }
    if (best < 0 || len[i] > len[best]) best = i;
  });
  const keep = new Set();
  for (let i = best; i >= 0; i = prev[i]) keep.add(after[i]);
  return after.filter(s => !keep.has(s));
}
const lateOf = v => v.checks.reduce((a, c) => a + (c.slack === null || c.gone ? 0 : Math.max(0, -c.slack)), 0);

const missedOf = v => v.checks.filter(c => c.slack !== null && !c.gone && c.slack < 0).length;

// margin: days wanted between a validation and its deadline. Returns { base, best, moved, pins, hpw, … }, see the end.
export function optimize({ margin = 30, budget = 2000 } = {}) {
  const plan = planCopy(), base = look(plan);
  if (!base.al || base.al.missing) return { base, missing: true };
  const fixed = s => { const g = plan.prog[s] || {}; return P[s].pro || (g.st && g.st !== "todo") || g.from || g.until; };
  // locked projects: one block, that stays put when one of them does
  const tied = blocks(plan.links), stays = s => blockOf(s, plan.links).some(fixed);
  // project slots that can swap their content
  const slots = plan.phases.flatMap((ph, i) => ph.items.map((s, k) => ({ i, k, s }))).filter(x => !stays(x.s));
  const first = slots.map(x => x.s).filter(s => blockOf(s, plan.links)[0] === s).map(s => blockOf(s, plan.links)); // blocks, in order
  // contracts pinned at their current dates while trying
  const starts = Object.fromEntries(base.sched.filter(e => e.kind === "pro").map(e => [e.slug, isoDay(e.start)]));
  const build = (order, pins, hpw = plan.time.hpw) => {
    const phases = plan.phases.map(ph => ({ ...ph, items: [...ph.items] }));
    const flat = order.flat();
    slots.forEach((x, n) => (phases[x.i].items[x.k] = flat[n]));
    // a block cut by the end of a phase, or by a project that stays: the rest of it joins its first project
    for (const b of tied) if (b.some((s, n) => n && !follows(phases.map(ph => ph.items), b[n - 1], s))) {
      const rest = b.slice(1);
      for (const ph of phases) ph.items = ph.items.filter(s => !rest.includes(s));
      const ph = phases.find(p => p.items.includes(b[0]));
      ph.items.splice(ph.items.indexOf(b[0]) + 1, 0, ...rest);
    }
    const prog = { ...plan.prog };
    for (const s of pins) prog[s] = { ...prog[s], from: starts[s] };
    return { ...plan, phases, prog, time: { ...plan.time, hpw } };
  };
  const all = Object.keys(starts);
  const seen = new Map(); // orders already tried
  const score = order => {
    const key = order.join();
    if (!seen.has(key)) seen.set(key, scoreOf(order));
    return seen.get(key);
  };
  const scoreOf = order => {
    const v = look(build(order, all));
    const short = v.checks.reduce((a, c) => a + (c.slack === null || c.gone ? 0 : Math.max(0, margin - Math.max(0, c.slack))), 0);
    return [v.bad, missedOf(v), lateOf(v), Math.max(0, v.group - base.group), short, movedOf(first.flat(), order.flat()).length];
  };
  const less = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i]; return false; };
  const t0 = performance.now();
  const climb = (order, until) => {
    let cur = order, sc = score(cur);
    for (let better = true; better;) {
      better = false;
      if (!(sc[0] || sc[1] || sc[4] || sc[5])) break;
      let top = null, ts = sc;
      for (let a = 0; a < cur.length; a++) for (let b = 0; b < cur.length; b++) {
        if (a === b || performance.now() > until) continue;
        const next = [...cur]; next.splice(b, 0, next.splice(a, 1)[0]);
        const x = score(next);
        if (less(x, ts)) { top = next; ts = x; }
      }
      if (top) { cur = top; sc = ts; better = true; }
    }
    return { order: cur, sc };
  };
  let best = climb(first, t0 + budget * 0.6);
  // still short, or a prerequisite out of order: start again from the projects that bring the most XP an hour (prerequisites first)
  if (best.sc[0] || best.sc[1] || best.sc[4]) {
    const sum = (b, k) => b.reduce((a, s) => a + (P[s][k] || 0), 0), rate = b => sum(b, "xp") / Math.max(1, sum(b, "h"));
    const left = new Set(first), todo = r => [...left].some(b => b.includes(r)), order = [];
    const ready = b => b.flatMap(s => [...(P[s].all || []), ...(P[s].any || []).flatMap(g => g.of)]).every(r => b.includes(r) || !todo(r));
    while (left.size) {
      const free = [...left].filter(ready), s = (free.length ? free : [...left]).sort((a, b) => rate(b) - rate(a))[0];
      order.push(s); left.delete(s);
    }
    const other = climb(order, t0 + budget);
    if (less(other.sc, best.sc)) best = other;
  }
  // not worth moving projects for less than a week
  const s0 = score(first), s1 = best.sc;
  if (!less(s1, s0) || (s1[0] === s0[0] && s1[1] === s0[1] && s0[2] - s1[2] < 7 && s0[4] - s1[4] < 7)) best = { order: first, sc: score(first) };
  // keep only the pins that are needed: contracts whose dates would follow the new order
  const drift = pins => look(build(best.order, pins)).sched.filter(e => e.kind === "pro" && isoDay(e.start) !== starts[e.slug]).map(e => e.slug);
  let pins = [];
  for (let k = 0; k < 4; k++) { const d = drift(pins).filter(s => !pins.includes(s)); if (!d.length) break; pins = [...pins, ...d]; }
  const after = look(build(best.order, pins));
  // what the order can't fix, more hours a week may
  let hours = null;
  if (lateOf(after) > 0) for (let h = plan.time.hpw + 1; h <= MAX_HPW; h++) {
    // with the contracts at their dates; or, when that leaves too long without a project, following the parcours
    for (const keep of [all, []]) {
      const v = look(build(best.order, keep, h));
      if (!lateOf(v) && v.bad <= Math.max(base.bad, after.bad)) { hours = { hpw: h, view: v, pins: keep, shifts: !keep.length && all.length > 0 }; break; }
    }
    if (hours) break;
  }
  const place = pl => Object.fromEntries(pl.phases.flatMap((ph, i) => ph.items.map(s => [s, i])));
  const w0 = place(plan), w1 = place(build(best.order, pins)), end = (v, s) => v.sched.find(e => e.slug === s)?.end;
  const lastDay = d => new Date(+d - 1);
  const moved = movedOf(first.flat(), best.order.flat()).map(s => ({ s, name: nameOf(s), from: plan.phases[w0[s]].name, to: plan.phases[w1[s]].name,
    was: lastDay(end(base, s)), now: lastDay(end(after, s)) }));
  return { base, after, tried: seen.size, gone: base.checks.some(c => c.gone), moved, hours, late: lateOf(base), left: lateOf(after), pins, starts, hpw: plan.time.hpw, fixed: base.sched.filter(e => e.kind === "project").length - slots.length,
    phases: build(best.order, pins).phases.map(ph => ph.items) };
}
// Deadlines shown side by side: the levels, the tightest 8-month step, the 54 months.
export function rowsOf(v) {
  const steps = v.checks.filter(c => c.step && !c.gone).sort((a, b) => a.slack - b.slack);
  return [...v.checks.filter(c => c.key.startsWith("lv")), ...(steps[0] ? [{ ...steps[0], key: "xp", label: "Un projet tous les 8 mois" }] : []), ...v.checks.filter(c => c.key === "end")];
}
export function applyPace(r, moreHours) {
  r.phases.forEach((items, i) => (S.phases[i].items = [...items]));
  for (const s of moreHours ? r.hours.pins : r.pins) patchProg(s, { from: r.starts[s] });
  if (moreHours) S.time.hpw = r.hours.hpw;
}
