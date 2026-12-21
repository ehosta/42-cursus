// Dependency graph data: which projects to show for a scope, the links between them, their depth and status.
// Common-core projects (and the intra's own work-experience entries) are left out.
import { P, MEMBER, THEMES, done, known } from "./catalog.js";

export const preds = s => {
  const p = P[s];
  return [...p.all.map(r => ({ r, any: false })), ...(p.any || []).flatMap(g => g.of.map(r => ({ r, any: true })))]
    .filter(e => known(e.r) && e.r !== s);
};
const hidden = s => P[s].core || P[s].job || /^(work-experience-|hive-internship)/.test(s);

export function selectNodes({ scope, focus, tracked, planned, showDone }) {
  const set = new Set();
  const inPlan = new Set(planned);
  // ancestors; for "1 parmi N" groups keep the options already done/planned, else up to 3 cheapest
  const addAncestors = s => {
    if (set.has(s)) return;
    set.add(s);
    const p = P[s];
    for (const r of p.all) if (known(r)) addAncestors(r);
    for (const g of p.any || []) {
      const opts = g.of.filter(known);
      const chosen = opts.filter(x => done(x) || inPlan.has(x));
      (chosen.length ? chosen : opts.sort((a, b) => (P[a].h || 999) - (P[b].h || 999)).slice(0, 3)).forEach(addAncestors);
    }
  };
  if (scope === "focus" && focus && P[focus]) {
    addAncestors(focus);
    const children = {};
    for (const s of Object.keys(P)) for (const e of preds(s)) (children[e.r] ||= []).push(s);
    const down = s => { for (const c of children[s] || []) if (!set.has(c)) { set.add(c); down(c); } };
    down(focus);
  } else if (scope === "tracked" && tracked.length) {
    for (const s of Object.keys(P)) if (P[s].pro || (MEMBER[s] || []).some(m => tracked.includes(m.t))) addAncestors(s);
  } else if (scope === "plan") {
    planned.forEach(addAncestors);
  } else {
    for (const s of Object.keys(P)) set.add(s);
  }
  for (const s of [...set]) if (hidden(s) && s !== focus) set.delete(s);
  if (!showDone) for (const s of [...set]) if (done(s) && s !== focus) set.delete(s);
  return [...set];
}

// { nodes: [{id, name, depth, status, phase, linked}], links: [{source, target, any}] }
export function buildGraph(ids, { where, statusOf, phaseName }) {
  const set = new Set(ids);
  const links = [];
  const used = r => done(r) || where[r] !== undefined;
  for (const s of ids) {
    const p = P[s];
    for (const r of p.all) if (r !== s && set.has(r)) links.push({ source: r, target: s, any: false });
    for (const g of p.any || []) {
      const opts = g.of.filter(r => r !== s && set.has(r));
      // "1 parmi N" with a long list (cloud-1 accepts ~15 projects) is not a real dependency on each of them:
      // only draw the option actually used (validated or planned). Short lists keep a dashed arrow per option.
      for (const r of g.of.length > 3 ? opts.filter(used) : opts) links.push({ source: r, target: s, any: true });
    }
  }
  const parents = {};
  for (const l of links) (parents[l.target] ||= []).push(l.source);
  const depth = {}, visiting = new Set();
  const d = s => {
    if (depth[s] !== undefined) return depth[s];
    if (visiting.has(s)) return 0; // cycle guard
    visiting.add(s);
    return (depth[s] = Math.max(-1, ...(parents[s] || []).map(d)) + 1);
  };
  const linked = new Set(links.flatMap(l => [l.source, l.target]));
  const nodes = ids.map(s => ({
    id: s, name: P[s].name, depth: d(s), status: statusOf(s), pro: !!P[s].pro, extra: !!P[s].extra, obsolete: !!P[s].obsolete,
    phase: where[s] !== undefined ? phaseName(where[s]) : null, xp: P[s].xp, linked: linked.has(s),
  }));
  return { nodes, links };
}

// direct + transitive neighbours of a node (for highlighting a whole chain)
export function chainOf(id, links) {
  const up = {}, down = {};
  for (const l of links) { (up[l.target] ||= []).push(l.source); (down[l.source] ||= []).push(l.target); }
  const out = new Set([id]);
  const walk = (s, map) => { for (const x of map[s] || []) if (!out.has(x)) { out.add(x); walk(x, map); } };
  walk(id, up); walk(id, down);
  return out;
}

// Category ("thème") used to group projects in both views: first matching theme, work experiences apart.
export const THEME_NAMES = [...THEMES.map(([n]) => n), "Expérience pro", "Autres"];
export const themeOf = id => (P[id]?.pro ? "Expérience pro" : P[id]?.themes?.[0] || "Autres");

// Fixed 3D layout: one "tower" per category, side by side; inside a tower, one floor per prerequisite depth
// (top = no prerequisite; projects without any link on a floor of their own at the bottom). On each floor, projects
// sit on a square lattice, each on the free spot closest to its prerequisites of the same category (or to the
// tower's axis): nothing overlaps, a project stays in its category and under its prerequisites.
export function layout3d(nodes, links, { gap = 80, floor = 140 } = {}) {
  const parents = {};
  for (const l of links) (parents[l.target] ||= []).push(l.source);
  const groups = THEME_NAMES.filter(t => nodes.some(n => themeOf(n.id) === t));
  const size = Object.fromEntries(groups.map(t => [t, nodes.filter(n => themeOf(n.id) === t).length]));
  // towers side by side along x (like the 2D columns), each as wide as it needs; depth (z) spreads inside a tower
  const foot = t => gap * Math.max(2, Math.ceil(Math.sqrt(size[t]) * 0.9));
  const anchor = {};
  let acc = 0;
  for (const t of groups) { acc += foot(t) / 2; anchor[t] = [acc, 0]; acc += foot(t) / 2 + gap * 1.5; }
  for (const t of groups) anchor[t][0] -= acc / 2;

  const maxD = Math.max(0, ...nodes.filter(n => n.linked).map(n => n.depth));
  const floors = new Map();
  for (const n of nodes) {
    const f = n.linked ? n.depth : maxD + 1;
    if (!floors.has(f)) floors.set(f, []);
    floors.get(f).push(n);
  }
  const pos = {};
  for (const f of [...floors.keys()].sort((a, b) => a - b)) {
    const taken = new Set();
    const items = floors.get(f).map(n => {
      const t = themeOf(n.id), [ax, az] = anchor[t];
      const ps = (parents[n.id] || []).filter(p => pos[p] && themeOf(p) === t);
      const tx = ps.length ? ps.reduce((a, p) => a + pos[p].x, 0) / ps.length : ax;
      const tz = ps.length ? ps.reduce((a, p) => a + pos[p].z, 0) / ps.length : az;
      return { n, t: [tx * 0.6 + ax * 0.4, tz * 0.6 + az * 0.4] }; // stay near the tower axis
    }).sort((a, b) => a.n.id.localeCompare(b.n.id));
    for (const { n, t } of items) {
      const ti = Math.round(t[0] / gap), tj = Math.round(t[1] / gap);
      let best = null;
      for (let r = 0; !best; r++) {
        for (let i = ti - r; i <= ti + r; i++) for (let j = tj - r; j <= tj + r; j++) {
          if (Math.max(Math.abs(i - ti), Math.abs(j - tj)) !== r || taken.has(`${i},${j}`)) continue;
          const d = Math.hypot(i * gap - t[0], j * gap - t[1]);
          if (!best || d < best.d) best = { i, j, d };
        }
      }
      taken.add(`${best.i},${best.j}`);
      pos[n.id] = { x: best.i * gap, y: -(f + (n.linked ? 0 : 0.6)) * floor, z: best.j * gap };
    }
  }
  // tower labels, above each category
  const labels = groups.map(t => ({ name: t, x: anchor[t][0], z: anchor[t][1], y: floor * 0.9 }));
  return { pos, labels };
}
