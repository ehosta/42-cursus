#!/usr/bin/env node
// How easy it is to find evaluators on your campus, project by project.
// To evaluate a project you must have validated the project before it (its prerequisite); a post-common-core project
// without prerequisite can be evaluated by any post-CC student. For each catalogue project, on your campus:
//   done1y / done2y: validated in the last 12 / 24 months (students likely still there: the evaluators of the next one)
//   ever:   validated at any time
//   now:    currently on it (in progress or waiting for correction)
// The app compares, for each project, the students on it now with the recent validators of its prerequisites.
//
//   npm run sync:evals             write `pool` into src/data/catalog.json (backup in data/backups/)
//   npm run sync:evals -- --dry-run
//   npm run sync:evals -- --resume    continue an interrupted run
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readEnv, getToken, client, CredentialsError, CURSUS, loadCatalog, saveCatalog } from "./sync-intra.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CATALOG = path.join(ROOT, "src/data/catalog.json");
const BACKUPS = path.join(ROOT, "data/backups");

async function main() {
  const dry = process.argv.includes("--dry-run");
  const cat = loadCatalog();
  const env = readEnv();
  console.log("Connexion à l’intra…");
  const api = client(await getToken(env), () => getToken(env));
  const { data: user } = await api.get(`/v2/users/${encodeURIComponent(env.FT_LOGIN || cat.me.login)}`);
  const campus = (user.campus_users || []).find(c => c.is_primary)?.campus_id ?? user.campus?.[0]?.id;
  const ids = new Map((await api.all(`/v2/cursus/${CURSUS}/projects`)).map(p => [p.slug, p.id]));
  const now = new Date(), since = new Date(now - 365 * 864e5), since2 = new Date(now - 730 * 864e5);
  // --resume: skip projects already measured with the 2-year window (after an interrupted run)
  const resume = process.argv.includes("--resume");
  const slugs = Object.keys(cat.projects).filter(s => !cat.projects[s].pro && ids.has(s));
  const todo = slugs.filter(s => !(resume && cat.projects[s].pool?.done2y !== undefined));
  // progress is saved every 20 projects, so a network failure loses little (relaunch with --resume)
  let backedUp = false;
  const save = () => {
    if (dry) return;
    if (!backedUp) {
      fs.mkdirSync(BACKUPS, { recursive: true });
      fs.copyFileSync(CATALOG, path.join(BACKUPS, `catalog-${now.toISOString().replace(/[:.]/g, "-").slice(0, 19)}.json`));
      backedUp = true;
    }
    saveCatalog(cat);
  };
  let k = 0;
  for (const s of todo) {
    const base = `/v2/projects/${ids.get(s)}/projects_users?page[size]=1&filter[campus]=${campus}`;
    const count = async q => { const r = await api.get(`${base}&${q}`); return r.total ?? r.data.length; };
    const ever = await count("filter[marked]=true&range[final_mark]=50,125");
    const done1y = ever ? await count(`filter[marked]=true&range[final_mark]=50,125&range[marked_at]=${since.toISOString()},${now.toISOString()}`) : 0;
    const done2y = ever ? await count(`filter[marked]=true&range[final_mark]=50,125&range[marked_at]=${since2.toISOString()},${now.toISOString()}`) : 0;
    const cur = await count("filter[status]=in_progress,waiting_for_correction");
    cat.projects[s].pool = { done1y, done2y, ever, now: cur };
    process.stdout.write(`\r  ${++k}/${todo.length} ${s.padEnd(50)}`);
    if (k % 20 === 0) save();
  }
  process.stdout.write("\n");
  cat.poolInfo = { campus, at: now.toISOString().slice(0, 10) };
  for (const s of slugs) { const p = cat.projects[s].pool; console.log(`  ${s.padEnd(50)} ${String(p.done2y).padStart(4)} validés/24 mois · ${String(p.done1y).padStart(4)} validés/12 mois · ${String(p.ever).padStart(5)} au total · ${p.now} dessus`); }
  if (dry) { console.log("\n--dry-run : rien n’a été écrit."); return; }
  save();
  console.log(`\nÉcrit : ${path.relative(ROOT, CATALOG)} (ancienne version dans ${path.relative(ROOT, BACKUPS)})`);
}

main().catch(e => {
  console.error(`\n✖ ${e instanceof CredentialsError ? e.message : `Erreur : ${e.message}`}`);
  process.exit(e instanceof CredentialsError ? 2 : 1);
});
