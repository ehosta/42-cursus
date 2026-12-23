// Date changes made on the calendar (drag and drop, editors), applied so that the parcours follows: a project goes to
// the phase that covers its new start date, phases keep their items in date order, and moving a phase moves the
// projects whose dates were set by hand with it.
import { P } from "./catalog.js";
import { S, patchProg, moveItem, renamePhases, proOrder } from "./state.svelte.js";
import { blockOf } from "./links.js";
import { M } from "./model.svelte.js";
import { isoDay } from "./rules.js";

const DAY = 864e5;
export const fromIso = s => (/^\d{4}-\d{2}-\d{2}$/.test(s || "") ? new Date(`${s}T00:00:00`) : null);
export const shiftIso = (iso, days) => { const d = fromIso(iso); return d ? isoDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days)) : iso; };
const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());

// Phase whose dates cover `d` (the first or last one outside the parcours), in `layout` ([{ from, to }], by default
// the current one; a drag passes the layout from before it started, as the phases stretch while dragging).
export const layoutNow = () => M.tl.map(t => ({ from: +day(t.workFrom), to: +t.workTo }));
export const startsNow = () => Object.fromEntries(M.sched.map(e => [e.slug, +e.start]));
function phaseAt(d, layout = layoutNow()) {
  const i = layout.findLastIndex(t => +d >= t.from && +d < t.to); // the last evaluations of a phase overlap the next one
  return i >= 0 ? i : +d < layout[0].from ? 0 : layout.length - 1;
}

// Put the items of a phase in date order (`starts`: start date of each item, ms). A block of locked projects goes by the
// date of the project being moved, or of its first one.
function sortPhase(i, starts, slug) {
  const at = s => { const b = blockOf(s); return starts[b.includes(slug) ? slug : b[0]] ?? 0; };
  const items = S.phases[i].items, key = Object.fromEntries(items.map(s => [s, at(s)])), pos = Object.fromEntries(items.map((s, k) => [s, items.indexOf(blockOf(s)[0]) * 1e3 + k]));
  S.phases[i].items = [...items].sort((a, b) => key[a] - key[b] || pos[a] - pos[b]);
}

// A work experience now starts on `d`: those filed in the parcours swap places to be in date order, as their dates
// follow that order. The projects and the number of work experiences in each phase don't change.
function orderPro(slug, d, starts) {
  const order = proOrder(), at = s => (s === slug ? d : starts[s] ?? 0);
  const next = [...order].sort((a, b) => at(a) - at(b) || order.indexOf(a) - order.indexOf(b));
  if (next.every((s, k) => s === order[k])) return;
  let k = 0;
  for (const ph of S.phases) ph.items = ph.items.map(s => (order.includes(s) ? next[k++] : s));
}

// A project / work experience now starts on `iso`: it moves to the phase covering that date, in date order.
// A drag passes the phase layout and start dates from before it began (they shift while dragging).
export function placeByDate(slug, iso, layout, starts0) {
  const d = fromIso(iso);
  if (!d || M.where[slug] === undefined || P[slug]?.job) return; // jobs live on their own track, at their own dates
  if (P[slug]?.pro) { orderPro(slug, +d, starts0 || startsNow()); return; }
  const starts = { ...(starts0 || startsNow()), [slug]: +d };
  const target = phaseAt(d, layout);
  if (target !== M.where[slug]) { moveItem(slug, target); renamePhases(); }
  sortPhase(target, starts, slug);
}

// Move a project (or work experience) by `days` from its original settings `orig` (S.prog entry and start date).
export function moveItemDates(slug, orig, days) {
  const st = orig.prog?.st;
  const patch = { from: shiftIso(orig.startIso, days) };
  if (orig.prog?.until) patch.until = shiftIso(orig.prog.until, days);
  if (st === "done") patch.doneAt = shiftIso(orig.endIso, days);
  patchProg(slug, patch);
}
// New end day for a project (planned end, or finished-on day for a finished one).
export function setItemEnd(slug, iso) {
  if (S.prog[slug]?.st === "done") patchProg(slug, { doneAt: iso });
  else patchProg(slug, { until: iso });
}

export const isPro = s => !!P[s]?.pro;
