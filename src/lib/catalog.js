// Static catalogue: intra projects (src/data/catalog.json) + work experiences + RNCP titles.
import raw from "../data/catalog.json";

// Your intra profile (login, level, your status and mark on each project) lives in src/data/me.local.json, written by
// `npm run sync` and never committed. Without it (the CI build, someone else's clone) the app is fully anonymous.
const LOCAL = Object.values(import.meta.glob("../data/me.local.json", { eager: true, import: "default" }))[0] || {};
export const ME = { campus: raw.campus, login: LOCAL.login, level: LOCAL.level };
export const FETCHED = raw.fetched;
export const TITLES = raw.titles;

// Work experiences. XP from the official 42 sheet (Paris figures, to confirm in Lyon).
// Work Experience II only needs Work Experience I done before (no level requirement).
const PRO = {
  "pro-stage-1": {
    name: "Work Experience I", xp: 42000, lvl: null, all: [], kind: "stage",
    desc: "Première expérience pro (stage, CDD, CDI ou temps partiel). Obligatoire pour les deux RNCP.",
  },
  "pro-stage-2": {
    name: "Work Experience II", xp: 63000, lvl: null, all: ["pro-stage-1"], kind: "stage",
    desc: "Deuxième expérience pro. Il suffit d’avoir validé la Work Experience I avant.",
  },
  "pro-alt-1": {
    name: "Alternance 1 an", xp: 90000, lvl: 16, all: [], kind: "alt",
    desc: "Alternance d’un an, accessible à partir du niveau 16. Remplace la Work Experience II.",
  },
  "pro-alt-2": {
    name: "Alternance 2 ans", xp: 180000, lvl: 14, all: [], kind: "alt",
    desc: "Alternance de deux ans, accessible à partir du niveau 14. Remplace la Work Experience II et rapporte le plus d’XP.",
  },
};

// Common core (tronc commun): hidden from the dependency graph.
const CORE = /^(42cursus-)?(libft|ft_printf|get_next_line|push_swap|minishell|born2beroot|so_long|fdf|fract-?ol|pipex|minitalk|philosophers|cub3d|minirt|netpractice|cpp-module-\d+|inception|webserv|ft_irc|ft_transcendence|exam-rank-\d+|42next-exam-rank-\d+|42_collaborative_resume)$/;
export const P = Object.fromEntries(Object.entries(raw.projects).map(([s, p]) => [s, { ...p, me: LOCAL.projects?.[s] ?? null }]));
// The Rushes are not a project to plan: one mark that goes up over time, set in the settings (S.rush, state.svelte.js).
export const RUSH_SLUG = "42cursus-rushes";
export const RUSH = { xp: P[RUSH_SLUG]?.xp ?? 10000, max: P[RUSH_SLUG]?.bonus?.max ?? 125, me: P[RUSH_SLUG]?.me ?? null };
delete P[RUSH_SLUG];
// Only what can still be done on your campus: drop deprecated projects, projects closed to registration and old
// variants (42next-, old-), unless you already did / started them or they belong to the common core.
// The data stays in catalog.json, so a project that reopens comes back with the next sync.
export const HIDDEN = [];
for (const [slug, p] of Object.entries(P)) {
  if (p.me || CORE.test(slug) || !(p.closed || p.obsolete || /^(42next-|old-)/.test(slug))) continue;
  HIDDEN.push(slug);
  delete P[slug];
}
// a prerequisite that can't be done anymore can't block: drop it from the remaining projects
for (const p of Object.values(P)) {
  if (p.all?.some(r => !P[r] && raw.projects[r])) p.all = p.all.filter(r => P[r] || !raw.projects[r]);
  if (p.any?.length) p.any = p.any.map(g => ({ ...g, of: g.of.filter(r => P[r] || !raw.projects[r]) })).filter(g => g.of.length).map(g => ({ ...g, min: Math.min(g.min, g.of.length) }));
}
for (const [slug, v] of Object.entries(PRO)) {
  P[slug] = { h: null, team: [1, 1], any: [], obj: ["Expérience pro"], me: null, ...v, pro: true };
}

export const LABEL = { r6: ["RNCP 6", "Dév. applicatif"], r6w: ["RNCP 6", "Web & mobile"], r7k: ["RNCP 7", "Kernel & systèmes"], r7d: ["RNCP 7", "IA & Data"] };
export const SHORT = { r6: "R6", r6w: "R6W", r7k: "R7K", r7d: "R7D" };
export const CAT_LABEL = {
  suite: "Suite", group: "Groupe", "object-oriented-programming": "POO", "functional-programming": "Fonctionnel",
  "imperative-programming": "Impératif", "system-administration": "Sysadmin", "unix-kernel": "Unix/Kernel",
  security: "Sécurité", "web-database": "Web & BDD", "artificial-intelligence": "IA", web: "Web", mobile: "Mobile",
};
export const EVENTS = { r6: 10, r6w: 10, r7k: 15, r7d: 15 };

// slug -> [{t, c}]: which title categories a project counts in
export const MEMBER = {};
for (const t of TITLES) for (const c of t.cats) for (const s of c.slugs) (MEMBER[s] ||= []).push({ t: t.id, c: c.id });

export const THEMES = [
  ["Kernel", /kfs|little-penguin|ft_linux|process-and-memory|drivers-and-interrupts|filesystem|userspace/i],
  ["Sécurité", /snow-crash|rainfall|override|boot2root|darkly|famine|pestilence|\bwar\b|death|woody|shield|tinky|malcolm|ssl|active(connect|techtales)|unleash|forensx|vaccine|cow-neck/i],
  ["Système", /malloc|\bnm\b|strace|libasm|lem-ipc|ft_select|ft_script|taskmaster|matt-daemon|42sh|zappy|retroemu|gbmu|libftpp/i],
  ["Réseau & DevOps", /ping|traceroute|nmap|malcolm|bgp|inception|cloud-1|lgtm|directory|discovery|irc|roger/i],
  ["Graphisme & jeux", /\brt\b|doom|humangl|vox|minecraft|shaderpixel|guimp|mod1|bomberman|newton|nibbler|xv|swifty-proteins/i],
  ["IA & Data", /dslr|multilayer|leaffliction|perspective|linear|krpsim|expert|gomoku|slither|matrix|boole|data science|python|cow-neck|kalman|vic|rubik|n-puzzle/i],
  ["Web & mobile", /matcha|hypertube|camagru|tetris|music-room|h42n42|django|ror|symfony|swifty|hangouts|mobile|tokeni/i],
  ["Langages & POO", /libftpp|abstract|swingy|avaj|fix-me|piscine object|nibbler|turing|ality|ocaml|lex|yacc|\bcc1\b|\bb\b/i],
  ["Algo", /lem_in|corewar|n-puzzle|gomoku|rubik|krpsim|expert|turing/i],
];
for (const [slug, p] of Object.entries(P)) {
  p.slug = slug;
  p.core = CORE.test(slug);
  p.extra = !p.pro && !p.core && !MEMBER[slug]; // counts for no RNCP title: still XP, shown apart
  p.themes = p.pro ? ["Expérience pro"] : THEMES.filter(([, re]) => re.test(p.name) || re.test(slug)).map(([n]) => n);
}

// 42 level table (cumulative XP to reach each level)
export const LEVELS = [0, 462, 2688, 5885, 11777, 29217, 46255, 63559, 74340, 85483, 95000, 105630, 124446, 145782, 169932, 197316, 228354, 263508, 303366, 348516, 399672, 457632, 523320, 597786, 682164, 777756, 886074, 1008882, 1148178, 1306128, 1485204];
export const xpOf = lv => { const i = Math.floor(lv); return LEVELS[i] + (lv - i) * (LEVELS[i + 1] - LEVELS[i]); };
export const lvOf = xp => {
  let i = 0;
  while (i < LEVELS.length - 2 && xp >= LEVELS[i + 1]) i++;
  return i + Math.min(1, (xp - LEVELS[i]) / (LEVELS[i + 1] - LEVELS[i]));
};

export const known = s => !!P[s];
// Validated projects are editable app state: state.svelte.js plugs its store in with useValidated().
// "Tronc commun validé" counts every common-core project as done (at 100 % unless a mark was entered).
let store = () => ({ validated: {}, coreDone: false });
export const useValidated = fn => (store = fn);
export const done = s => !!P[s] && (store().validated[s] !== undefined || (P[s].core && store().coreDone));
export const doneMark = s => store().validated[s] ?? 100;
// Highest mark a project can count for: 125 if it has a bonus part (measured on real marks by scripts/sync-bonus.mjs),
// 100 otherwise. Work experiences go up to 125; a project never measured is assumed to allow bonus.
export const maxMark = s => (P[s]?.pro ? 125 : P[s]?.bonus?.max ?? 125);
export function bonusTxt(s) {
  return maxMark(s) > 100 ? "Note max : 125 %." : "Pas de bonus sur ce projet : note plafonnée à 100 %.";
}
export const CORE_IDS = () => Object.values(P).filter(p => p.core).map(p => p.slug);
// Projects validated in the intra export (only used to pre-fill the state of whoever ran the sync).
export const intraValidated = () => Object.fromEntries(Object.values(P).filter(p => p.me?.ok).map(p => [p.slug, p.me.mark || 100]));
export const nameOf = s => P[s] ? P[s].name : s.replace(/^42cursus-/, "");
export const isGroup = p => !p.pro && p.team[1] > 1;
export const teamTxt = t => t[0] === 1 && t[1] === 1 ? "solo" : t[0] === t[1] ? `${t[0]} pers.` : `${t[0]}–${t[1]} pers.`;
export const dateFr = iso => (iso ? new Date(iso).toLocaleDateString("fr-FR") : "");
export const fmt = n => Math.round(n).toLocaleString("fr-FR");
export const fmtK = n => n >= 10000 ? `${(n / 1000).toFixed(1).replace(".0", "")}k` : fmt(n);

// Evaluation tension on your campus (scripts/sync-evals.mjs). To evaluate a project you must have validated the project
// before it (its prerequisite). A post-common-core project whose prerequisites are only common-core projects (or none) can
// be evaluated by any post-CC student, i.e. anyone who turned in ft_transcendence.
// Evaluators = recent validators (last 2 years: likely still at school); demand = students on the project now.
export const CAMPUS = ME?.campus || "ton campus";
const POST_CC = "ft_transcendence";
const recent = s => P[s]?.pool ? (P[s].pool.done2y ?? P[s].pool.done1y) : null;
// Depth of a project in its branch (post-common-core prerequisites only): 0 = first project of the branch.
const depthMemo = {};
export function branchDepth(s, seen = new Set()) {
  if (depthMemo[s] !== undefined) return depthMemo[s];
  const p = P[s];
  if (!p || seen.has(s)) return 0;
  seen.add(s);
  const post = r => P[r] && !P[r].core && !P[r].pro;
  const ds = [...(p.all || []).filter(post).map(r => branchDepth(r, seen) + 1),
    ...(p.any || []).map(g => g.of.filter(post)).filter(g => g.length).map(g => Math.min(...g.map(r => branchDepth(r, seen) + 1)))];
  return (depthMemo[s] = ds.length ? Math.max(...ds) : 0);
}
export function evalTension(s) {
  const p = P[s], pool = p?.pool;
  if (!p || p.pro) return null;
  if (!pool) {
    // no campus data: fall back on the depth in the branch (the deeper, the fewer students got there)
    if (p.core) return null;
    const d = branchDepth(s);
    return { lvl: d >= 3 ? "tight" : d === 2 ? "mid" : "ok", depth: d, guess: true };
  }
  const has = r => P[r] && !P[r].core && recent(r) !== null;
  const all = (p.all || []).filter(has);
  const groups = (p.any || []).map(g => g.of.filter(has)).filter(g => g.length);
  let E, from;
  if (all.length || groups.length) {
    // all of `all` are needed: the smallest pool limits; an "any" group: its options add up
    const parts = [...all.map(r => ({ n: recent(r), names: [r] })), ...groups.map(g => ({ n: g.reduce((a, r) => a + recent(r), 0), names: g }))];
    const lim = parts.reduce((a, b) => (b.n < a.n ? b : a));
    E = lim.n; from = lim.names;
  } else if (p.core) {
    return null; // first common-core projects: everybody can evaluate them
  } else {
    if (recent(POST_CC) === null) return null;
    E = recent(POST_CC); from = null; // post-CC project without post-CC prerequisite: all post-CC students
  }
  const D = pool.now;
  const lvl = E === 0 ? "none" : E < 5 || D > E ? "tight" : D > E / 2 ? "mid" : "ok";
  return { lvl, E, D, from, done: pool.done2y ?? pool.done1y };
}
export const TENSION = { none: "aucun évaluateur", tight: "évals tendues", mid: "évals à surveiller", ok: "évals fluides" };
export function tensionTxt(t) {
  if (!t) return "";
  if (t.guess) return t.depth
    ? `Pas de chiffres pour ${CAMPUS} : projet au niveau ${t.depth + 1} de sa branche${t.depth >= 2 ? ", peu d’étudiants y arrivent, prévois du temps pour trouver des évaluateurs" : ""}.`
    : `Pas de chiffres pour ${CAMPUS} : premier projet de sa branche, tous les post-CC peuvent l’évaluer.`;
  const who = t.from ? `ont validé ${t.from.map(nameOf).join(" ou ")} (projet d’avant)` : `sont post-CC (ft_transcendence rendu)`;
  const head = t.E ? `${t.E} étudiant${t.E > 1 ? "s" : ""} de ${CAMPUS} ${who} ces 2 dernières années : ce sont tes évaluateurs possibles.`
    : `Personne à ${CAMPUS} n’a validé ${t.from ? t.from.map(nameOf).join(" ou ") : "le projet d’avant"} ces 2 dernières années : pas d’évaluateur sur place.`;
  return `${head} ${t.D} étudiant${t.D > 1 ? "s" : ""} dessus en ce moment.`;
}

// Jobs outside the RNCP: one catalogue entry ("job") that can be added to the parcours any number of times. Each copy is
// an item of its own (job-xxxx) with no mark and no XP: it counts for no title and not for the alumnization clocks, it
// only takes hours away from school while it runs. Its name and contract are set on its card (state: S.pro[slug]).
const JOB_BASE = { xp: 0, lvl: null, all: [], any: [], h: null, team: [1, 1], obj: ["Expérience pro"], me: null, pro: true, job: true, kind: "job",
  core: false, extra: false, themes: ["Expérience pro"],
  desc: "Un emploi à côté de l’école (CDI, CDD, intérim, freelance…) : ne compte pour aucun titre RNCP ni pour l’alumnisation, mais prend des heures à l’école tant qu’il court. Ajoute-en autant que nécessaire." };
P.job = { ...JOB_BASE, slug: "job", template: true, name: "Emploi hors RNCP" };
export const isJobSlug = s => /^job-[a-z0-9]+$/.test(s || "");
export function registerJob(slug) {
  if (P[slug] || !isJobSlug(slug)) return;
  P[slug] = { ...JOB_BASE, slug, get name() { return store().pro?.[slug]?.name || "Emploi"; } };
}
