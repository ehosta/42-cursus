// Locks between projects: S.links = [[a, b], …], "b comes right after a", with no other project in between. Locked projects
// make a block that moves as one everywhere: by hand (moveItem), on the calendar (move.js) and in the pace optimizer.
// Only the padlock between two cards opens a lock; taking a project out of the parcours also drops its own.
import { P } from "./catalog.js";
import { S, patchProg } from "./state.svelte.js";

const isPrj = s => !!P[s] && !P[s].pro;
export const hasLink = (a, b) => S.links.some(l => l[0] === a && l[1] === b);

// The block a project belongs to, in order (itself alone when it isn't locked).
export function blockOf(slug, links = S.links) {
  const out = [slug];
  for (let l; (l = links.find(x => x[1] === out[0])) && !out.includes(l[0]);) out.unshift(l[0]);
  for (let l; (l = links.find(x => x[0] === out.at(-1))) && !out.includes(l[1]);) out.push(l[1]);
  return out;
}
// Blocks of two projects or more.
export const blocks = (links = S.links) => links.filter(([a]) => !links.some(l => l[1] === a)).map(([a]) => blockOf(a, links));

// Is b the project right after a in one of these lists? (contracts have their own column: they don't count)
export const follows = (lists, a, b) => lists.some(items => { const p = items.filter(isPrj), i = p.indexOf(a); return i >= 0 && p[i + 1] === b; });
// First place from `idx` on that doesn't split a block.
export function freeSpot(items, idx, links = S.links) {
  for (; idx < items.length; idx++) {
    const a = items.slice(0, idx).findLast(isPrj), b = items.slice(idx).find(isPrj);
    if (!a || !b || !links.some(l => l[0] === a && l[1] === b)) break;
  }
  return Math.min(idx, items.length);
}

// The project whose start date leads this one: the first of its block still to do. The others start when it ends.
export function leadOf(slug) {
  const todo = s => !S.prog[s]?.st, block = blockOf(slug);
  let i = block.indexOf(slug);
  if (todo(slug)) while (i > 0 && todo(block[i - 1])) i--;
  return block[i];
}

export function addLink(a, b) {
  if (hasLink(a, b) || !follows(S.phases.map(ph => ph.items), a, b)) return;
  if (!S.prog[b]?.st && S.prog[b]?.from) patchProg(b, { from: null }); // a start date of its own could leave a gap
  S.links.push([a, b]);
}
export function removeLink(a, b) { S.links = S.links.filter(l => !(l[0] === a && l[1] === b)); }
// Drops the locks of projects taken out of the parcours (App.svelte, on every change).
export function pruneLinks() {
  const lists = S.phases.map(ph => ph.items), ok = S.links.filter(([a, b]) => follows(lists, a, b));
  if (ok.length !== S.links.length) S.links = ok;
}
// Start date set by hand to give up (App.svelte) because it puts another project inside a block: that project's date, or
// the block's own when the other one just follows the parcours. Projects already started keep their dates.
export function clash(sched) {
  const by = Object.fromEntries(sched.map(e => [e.slug, e])), free = s => by[s]?.setStart && !S.prog[s]?.st;
  for (const b of blocks()) {
    const first = by[b[0]]?.start, last = by[b.at(-1)]?.start;
    const inside = sched.filter(e => e.kind === "project" && !b.includes(e.slug) && e.start > first && e.start < last).map(e => e.slug);
    const s = inside.find(free) ?? (inside.length ? b.find(free) : null);
    if (s) return s;
  }
  return null;
}
