// Tiny hash router: "#graphe" (or the old "#/graphe") shows the dependency graph, "#calendrier" the calendar,
// anything else the workspace.
const HASH = { plan: "#parcours", graph: "#graphe", calendar: "#calendrier" };
const pageOf = () => (/^#\/?graphe/.test(location.hash) ? "graph" : /^#\/?calendrier/.test(location.hash) ? "calendar" : "plan");
export const route = $state({ page: pageOf() });
addEventListener("hashchange", () => (route.page = pageOf()));
export const go = page => { location.hash = HASH[page] || HASH.plan; route.page = page; };
