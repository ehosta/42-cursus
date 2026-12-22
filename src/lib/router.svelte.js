// Tiny hash router: "#graphe" (or the old "#/graphe") shows the dependency graph, "#calendrier" the calendar, "#aide" the help page,
// anything else the workspace.
const HASH = { plan: "#parcours", graph: "#graphe", calendar: "#calendrier", help: "#aide" };
const pageOf = () => (/^#\/?graphe/.test(location.hash) ? "graph" : /^#\/?calendrier/.test(location.hash) ? "calendar" : /^#\/?aide/.test(location.hash) ? "help" : "plan");
export const route = $state({ page: pageOf() });
addEventListener("hashchange", () => (route.page = pageOf()));
export const go = page => { location.hash = HASH[page] || HASH.plan; route.page = page; };
