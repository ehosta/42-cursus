// RNCP goal: a title and the date you want it by. When the parcours ends that title later, the projects before it are
// compressed (done faster, at more hours a week) just as much as needed, down to half their duration at most. You choose
// per project how much it can be compressed (S.prog[slug].squeeze).
import { TITLES, xpOf } from "./catalog.js";
import { V, curXp, rushGain } from "./state.svelte.js";
import { timeline, evaluate, proStatus, gainOf, stageOf } from "./rules.js";

export const SQUEEZE = { none: "Pas compressible", normal: "Compressible", high: "À compresser en premier" };
const WEIGHT = { none: 0, normal: 1, high: 2 };
export const MIN_COMP = 0.5; // a project never takes less than half its estimated duration
const DAY = 864e5;
const fromIso = s => (/^\d{4}-\d{2}-\d{2}$/.test(s || "") ? new Date(`${s}T00:00:00`) : null);
export const squeezeOf = s => (V().prog?.[s]?.squeeze in WEIGHT ? V().prog[s].squeeze : "normal");

// When a title is unlocked: the end of the first item after which its categories, its work experiences and its level are all
// there. { at: ms, by: slug, rush } ; at 0: already unlocked today; null: not with this parcours, `missing` says why.
// rush: the level needs the Rushes, which have no date: counted with the last item. memo: evaluations already made.
export function unlockOf(t, sched, memo = new Map()) {
  const items = sched.filter(e => !e.job && !e.open).sort((a, b) => a.end - b.end), need = xpOf(t.level);
  const xp = [curXp()];
  for (const e of items) xp.push(xp.at(-1) + gainOf(e.slug));
  const cats = k => { // with the first k items
    const have = items.slice(0, k).map(e => e.slug), key = `${t.id}:${[...have].sort()}`;
    if (!memo.has(key)) memo.set(key, { bad: evaluate(t.id, have).cats.filter(c => !c.ok).map(c => c.label), pro: proStatus(have).ok });
    return memo.get(key);
  };
  const n = items.length, all = cats(n), level = xp[n] + rushGain() >= need;
  const missing = [...(level ? [] : [`niveau ${t.level}`]), ...(all.pro ? [] : ["expérience pro"]), ...all.bad];
  if (missing.length) return { at: null, missing };
  const rush = xp[n] < need;
  const ok = k => k === n || (xp[k] >= need && cats(k).pro && !cats(k).bad.length);
  let lo = 0, hi = n; // items only add up: the first k that works
  while (lo < hi) { const m = (lo + hi) >> 1; if (ok(m)) hi = m; else lo = m + 1; }
  return { at: lo ? +items[lo - 1].end : 0, by: items[lo - 1]?.slug, rush, missing };
}

// When the title is complete on this timeline (for a title that can't be yet: what counts for it so far). Its last counted project, the work experiences, and its level.
function titleEnd(tl, ev, t, memo) {
  const sched = tl.flatMap(x => x.sched);
  const u = unlockOf(t, sched, memo);
  if (u.at !== null) return u.at || Date.now();
  const endOf = s => sched.find(e => e.slug === s)?.end;
  let end = 0;
  for (const c of ev.cats) for (const s of c.used) { const d = endOf(s); if (d) end = Math.max(end, +d); }
  for (const e of sched) if (e.kind === "pro" && !e.job) end = Math.max(end, +e.end);
  let xp = curXp();
  const need = xpOf(t.level);
  if (xp < need) {
    let at = Infinity;
    for (const e of sched.filter(e => !e.job).sort((a, b) => a.end - b.end)) { xp += gainOf(e.slug); if (xp >= need) { at = +e.end; break; } }
    // the Rushes have no date: when they are needed for the level, count them at the very end
    if (at === Infinity && xp + rushGain() >= need) at = Math.max(Date.now(), ...sched.filter(e => !e.job).map(e => +e.end));
    end = Math.max(end, at);
  }
  return end;
}

export function planWithGoal() {
  const base = timeline();
  const g = V().goal, t = TITLES.find(x => x.id === g?.title), target0 = fromIso(g?.end);
  if (!t || !target0) return { tl: base, goal: null };
  const target = +target0 + DAY; // the chosen day included
  const ev = evaluate(t.id), memo = new Map();
  const e0 = titleEnd(base, ev, t, memo);
  const info = { title: t.id, target: target0 };
  // level never reached with this parcours: compressing can't help
  if (!Number.isFinite(e0)) return { tl: base, goal: { ...info, end: null, fits: false, squeezed: 0, level: t.level } };
  // a work experience ending after the date: projects can't shorten it
  const pros = base.flatMap(x => x.sched).filter(e => e.kind === "pro" && !e.job);
  const lastPro = pros.length ? pros.reduce((a, e) => (+e.end > +a.end ? e : a)) : null;
  if (e0 > target && lastPro && +lastPro.end > target)
    return { tl: base, goal: { ...info, end: new Date(e0 - DAY), fits: false, squeezed: 0, pro: lastPro.slug, proEnd: new Date(+lastPro.end - DAY) } };
    if (e0 <= target) return { tl: base, goal: { ...info, end: new Date(e0 - DAY), fits: true, squeezed: 0 } };
  // projects that can be compressed: unfinished, without a planned end set by hand, before the title is complete
  const cands = base.flatMap(x => x.sched).filter(e => e.kind === "project" && !e.done && !e.setEnd && stageOf(e.slug) !== "evals"
    && +e.end <= e0 && WEIGHT[squeezeOf(e.slug)] > 0);
  const compAt = l => Object.fromEntries(cands.map(e => [e.slug, Math.max(MIN_COMP, 1 - l * WEIGHT[squeezeOf(e.slug)])]));
  const LMAX = 1 - MIN_COMP; // every compressible project at its minimum
  const tlMax = timeline(compAt(LMAX));
  const eMax = titleEnd(tlMax, ev, t, memo);
  const count = comp => Object.values(comp).filter(c => c < 1).length;
  if (eMax > target) return { tl: tlMax, goal: { ...info, end: Number.isFinite(eMax) ? new Date(eMax - DAY) : null, fits: false, squeezed: count(compAt(LMAX)), uncompressed: new Date(e0 - DAY) } };
  // the least compression that fits (bisection)
  let lo = 0, hi = LMAX, best = tlMax;
  for (let k = 0; k < 12; k++) {
    const mid = (lo + hi) / 2, tl = timeline(compAt(mid));
    if (titleEnd(tl, ev, t, memo) <= target) { hi = mid; best = tl; } else lo = mid;
  }
  return { tl: best, goal: { ...info, end: new Date(titleEnd(best, ev, t, memo) - DAY), fits: true, squeezed: count(compAt(hi)), uncompressed: new Date(e0 - DAY) } };
}
