// Tiny hash router: "#graphe" (or the old "#/graphe") shows the dependency graph page, anything else the workspace.
const pageOf = () => (/^#\/?graphe/.test(location.hash) ? "graph" : "plan");
export const route = $state({ page: pageOf() });
addEventListener("hashchange", () => (route.page = pageOf()));
export const go = page => { location.hash = page === "graph" ? "#graphe" : "#parcours"; route.page = page; };
