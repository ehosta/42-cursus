// Order locks between projects: S.links = [[a, b], …], "a stays before b". Only the pace optimizer has to respect them; a
// project moved by hand can still break one, which is then shown on its card. A lock sleeps while one of its two
// projects is out of the parcours.
import { P } from "./catalog.js";
import { S } from "./state.svelte.js";

export const linkKey = ([a, b]) => `${a}>${b}`;
export const hasLink = (a, b) => S.links.some(l => l[0] === a && l[1] === b);

// Locks of a plan whose two projects are in it.
export function activeLinks(plan = S) {
  if (!plan.links?.length) return [];
  const here = new Set(plan.phases.flatMap(ph => ph.items));
  return plan.links.filter(([a, b]) => here.has(a) && here.has(b));
}
// Locks not respected by a schedule: b starts before a (same day: the order of the parcours decides).
export function brokenLinks(plan, sched) {
  const links = activeLinks(plan);
  if (!links.length) return links;
  const start = Object.fromEntries(sched.map(e => [e.slug, +e.start]));
  const at = Object.fromEntries(plan.phases.flatMap(ph => ph.items).map((s, i) => [s, i]));
  return links.filter(([a, b]) => start[a] > start[b] || (start[a] === start[b] && at[a] > at[b]));
}

// Why a can't be locked before b, or "" when it can: the other locks and the prerequisites already ask for the opposite.
export function linkError(a, b) {
  if (!a || !b || a === b) return "Choisis deux projets différents.";
  if (hasLink(a, b)) return "Ce lien existe déjà.";
  const seen = new Set(), todo = [a];
  while (todo.length) { // everything that has to come before a
    const s = todo.pop();
    if (s === b) return `Impossible : ${P[b].name} doit déjà passer avant ${P[a].name}.`;
    if (seen.has(s)) continue;
    seen.add(s);
    todo.push(...(P[s]?.all || []), ...S.links.filter(l => l[1] === s).map(l => l[0]));
  }
  return "";
}
export function addLink(a, b) {
  const err = linkError(a, b);
  if (!err) S.links.push([a, b]);
  return err;
}
export function removeLink(a, b) { S.links = S.links.filter(l => !(l[0] === a && l[1] === b)); }
