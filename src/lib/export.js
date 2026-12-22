// Text / CSV summaries and file download (uses the artifact "downloads" capability when present).
import { P, LABEL, lvOf, fmt, nameOf, teamTxt } from "./catalog.js";
import { S, markOf, proCfg, curXp, rushGain, baseLevel } from "./state.svelte.js";
import { M } from "./model.svelte.js";
import { gainOf, finalXp, issuesFor, monthTxt, CONTRACTS, rhythmTxt, stageOf, pctOf, evalsLeft, coefOf } from "./rules.js";

const dayFr = d => d.toLocaleDateString("fr-FR");
// dates of an item, as on the calendar (dates set by hand, delays, finished on…)
function datesOf(s) {
  const e = M.sched.find(x => x.slug === s);
  if (!e) return "";
  if (e.open) return `dès le ${dayFr(e.start)}, sans fin`;
  return `${dayFr(e.start)} → ${!e.done && e.evals && e.kind === "project" ? `rendu ${dayFr(e.submit)} → évals ` : ""}${dayFr(new Date(+e.end - 864e5))}${e.done ? " (terminé)" : e.late ? ` (retard ${e.late} j)` : ""}`;
}

// where the project stands, and its difficulty when it was changed
function progressOf(s) {
  if (P[s].pro) return "";
  const st = stageOf(s), left = evalsLeft(s);
  return [st === "wip" ? `en cours, ${pctOf(s)} % fait` : st === "evals" ? `reste ${left} éval${left > 1 ? "s" : ""}` : st === "done" ? "terminé" : "pas commencé",
    ...(coefOf(s) !== 1 ? [`difficulté ×${String(coefOf(s)).replace(".", ",")}`] : [])].join(" · ");
}

function rows() {
  const out = [];
  let xp = curXp();
  S.phases.forEach((ph, i) => ph.items.forEach((s, k) => {
    const p = P[s];
    xp += gainOf(s);
    const cats = S.tracked.flatMap(id => M.evals[id].cats.filter(c => c.used.includes(s)).map(c => `${id} ${c.label}`));
    const c = p.pro ? proCfg(s) : null;
    out.push({
      phase: ph.name, i: i + 1, k: k + 1, progress: progressOf(s), name: p.name, slug: s, job: !!p.job, xp: p.job ? "" : Math.round(gainOf(s)), h: p.h || "",
      mark: p.job ? "" : markOf(s), team: p.pro ? "" : teamTxt(p.team), cats: cats.join(" / "), lv: lvOf(xp).toFixed(2),
      dates: datesOf(s),
      contract: c ? `${CONTRACTS[c.contract]}${p.job ? " hors RNCP" : ""} · ${rhythmTxt(c)} · ${c.schoolH} h/sem école${Number(c.months) > 0 ? ` · ${c.months} mois` : ""}` : "",
      issues: issuesFor(s, i, M.where, M.tl[i].lvStart, M.tl[i], M.sched).map(x => x.text).join(" / "),
    });
  }));
  return out;
}

export function toTxt() {
  const r = rows();
  const lines = [`${S.name} · exporté le ${new Date().toLocaleDateString("fr-FR")}`,
    ...(M.goal ? [`Objectif : ${LABEL[M.goal.title].join(" · ")} avant le ${dayFr(M.goal.target)} · ${M.goal.fits ? `${M.goal.squeezed ? `${M.goal.squeezed} projets compressés, ` : ""}complet le ${dayFr(M.goal.end)}` : "impossible à tenir"}`] : []),
    `Niveau de départ ${baseLevel().toFixed(2)} · note par défaut ${S.mark} % (100 % max sur les projets sans bonus) · ${S.dbl ? "double comptage autorisé" : "sans double comptage"}`, ""];
  S.phases.forEach((ph, i) => {
    const t = M.tl[i];
    if (!ph.items.length) { lines.push(`== ${ph.name} · vide ==`, ""); return; }
    lines.push(`== ${ph.name} · ${monthTxt(t.from)} → ${monthTxt(t.lastDay)} (${Math.round(t.weeks)} sem.) ==`);
    r.filter(x => x.i === i + 1).forEach(x => lines.push(`- ${x.name}${x.job ? "" : ` · +${fmt(x.xp)} XP`}${x.mark ? ` (${x.mark} %)` : ""}${x.progress && x.progress !== "pas commencé" ? ` · ${x.progress}` : ""}${x.h ? ` · ${x.h} h` : ""}${x.team ? ` · ${x.team}` : ""}${x.contract ? ` · ${x.contract}` : ""}${x.dates ? ` · ${x.dates}` : ""}${x.job ? "" : ` · niv. ${x.lv}`}${x.cats ? `\n    compte en : ${x.cats}` : ""}${x.issues ? `\n    ⚠ ${x.issues}` : ""}`));
    t.advice.forEach(a => lines.push(`  → ${a}`));
    lines.push("");
  });
  const finalLv = lvOf(finalXp());
  if (rushGain() > 0) lines.push(`Rushes : ${S.rush.now ?? 0} → ${S.rush.goal} % · +${fmt(rushGain())} XP`);
  lines.push(`Niveau projeté : ${finalLv.toFixed(2)}`, "");
  for (const id of S.tracked) {
    const ev = M.evals[id];
    lines.push(`${LABEL[id].join(" · ")} (niveau ${ev.t.level} : ${finalLv >= ev.t.level ? "OK" : "manque"} · expérience pro : ${M.pro.ok ? "OK" : "manque"})`);
    ev.cats.forEach(c => lines.push(`  [${c.ok ? "x" : " "}] ${c.label} (${c.n} proj.${c.xp ? `, ${fmt(c.xp)} XP` : ""}) : ${c.used.map(nameOf).join(", ") || "rien"}`));
    lines.push("");
  }
  return lines.join("\n");
}

export function toCsv() {
  const q = v => `"${String(v).replace(/"/g, '""')}"`;
  const head = ["phase", "ordre", "projet", "slug", "xp", "note", "avancement", "heures", "equipe", "contrat", "dates", "niveau_fin", "compte_en", "alertes"];
  // the Rushes are in no phase: a line of their own, at the end
  const rush = rushGain() > 0 ? [{ phase: "", k: "", name: "Rushes", slug: "", xp: Math.round(rushGain()), mark: S.rush.goal, progress: `note actuelle ${S.rush.now ?? 0} %`,
    h: "", team: "", contract: "", dates: "", lv: lvOf(finalXp()).toFixed(2), cats: "", issues: "" }] : [];
  return [head.join(";"), ...[...rows(), ...rush].map(x => [x.phase, x.k, x.name, x.slug, x.xp, x.mark, x.progress, x.h, x.team, x.contract, x.dates, x.lv, x.cats, x.issues].map(q).join(";"))].join("\n");
}

let downloads = null;
if (typeof window !== "undefined" && window.claude?.use) window.claude.use("downloads").then(d => (downloads = d)).catch(() => {});

// returns true when the file was handed to the browser; false when the caller should show the text instead
export async function download(name, text, mime) {
  if (downloads) {
    try { await downloads.save({ filename: name, data: text }); return true; }
    catch (e) { if (e?.code === "declined") return true; }
  }
  if (window.claude) return false;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([/^text\/(csv|plain)/.test(mime) ? "﻿" + text : text], { type: mime }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  return true;
}

export const slugify = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "parcours";
