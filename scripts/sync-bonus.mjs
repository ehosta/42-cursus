#!/usr/bin/env node
// Which projects have a bonus part, measured on real marks (the API has no "has bonus" field).
// For each catalogue project: how many students passed it (mark ≥ 50), how many went above 100, how many reached 125.
//
//   npm run sync:bonus             fetch and write `bonus` into src/data/catalog.json (backup in data/backups/)
//   npm run sync:bonus -- --dry-run
//   npm run sync:bonus -- --missing   only projects without a measure yet
//
// Result per project: bonus = { max, rate, full, n }  (max: 125 if bonus exists, rate: share of passed students above 100,
// full: share at 125, n: passed students). Below 2 % above 100, the project is considered without bonus.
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
  console.log("Connexion à l’intra…");
  const env = readEnv();
  const api = client(await getToken(env), () => getToken(env));
  const ids = new Map((await api.all(`/v2/cursus/${CURSUS}/projects`)).map(p => [p.slug, p.id]));

  const only = process.argv.includes("--missing"); // only projects never measured (e.g. just added by npm run sync)
  const slugs = Object.keys(cat.projects).filter(s => !cat.projects[s].pro && ids.has(s) && !(only && cat.projects[s].bonus));
  const missing = Object.keys(cat.projects).filter(s => !cat.projects[s].pro && !ids.has(s));
  let k = 0;
  for (const s of slugs) {
    const base = `/v2/projects/${ids.get(s)}/projects_users?filter[marked]=true&page[size]=1`;
    const count = async range => { const r = await api.get(`${base}&range[final_mark]=${range}`); return r.total ?? r.data.length; };
    const n = await count("50,125"), nb = await count("101,125"), nf = await count("125,125");
    const rate = n ? nb / n : 0;
    // a handful of >100 marks on a project without bonus happens (old versions, manual fixes): ignore below 2 %
    cat.projects[s].bonus = { max: rate >= 0.02 ? 125 : 100, rate: +rate.toFixed(3), full: n ? +(nf / n).toFixed(3) : 0, n };
    process.stdout.write(`\r  ${++k}/${slugs.length} ${s.padEnd(50)}`);
  }
  process.stdout.write("\n");
  const rows = slugs.map(s => [s, cat.projects[s].bonus]);
  console.log(`\nAvec bonus (${rows.filter(([, b]) => b.max > 100).length}) / sans (${rows.filter(([, b]) => b.max <= 100).length})`);
  for (const [s, b] of rows) console.log(`  ${b.max > 100 ? "+" : " "} ${s.padEnd(50)} ${Math.round(b.rate * 100)} % au-dessus de 100 · ${Math.round(b.full * 100)} % à 125 · ${b.n} validés`);
  if (missing.length) console.log(`\nIntrouvables dans le cursus (pas de mesure) : ${missing.join(", ")}`);
  if (dry) { console.log("\n--dry-run : rien n’a été écrit."); return; }
  fs.mkdirSync(BACKUPS, { recursive: true });
  const backup = path.join(BACKUPS, `catalog-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}.json`);
  fs.copyFileSync(CATALOG, backup);
  saveCatalog(cat);
  console.log(`\nÉcrit : ${path.relative(ROOT, CATALOG)} (ancienne version : ${path.relative(ROOT, backup)})`);
}

main().catch(e => {
  console.error(`\n✖ ${e instanceof CredentialsError ? e.message : `Erreur : ${e.message}`}`);
  process.exit(e instanceof CredentialsError ? 2 : 1);
});
