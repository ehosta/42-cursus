// Text / CSV summaries and file download (uses the artifact "downloads" capability when present).
import { P, LABEL, lvOf, fmt, nameOf, teamTxt } from "./catalog.js";
import { S, markOf, proCfg, planned, curXp, baseLevel } from "./state.svelte.js";
import { M } from "./model.svelte.js";
import { gainOf, issuesFor, monthTxt, CONTRACTS, rhythmTxt } from "./rules.js";

function rows() {
  const out = [];
  let xp = curXp();
  S.phases.forEach((ph, i) => ph.items.forEach(s => {
    const p = P[s];
    xp += gainOf(s);
    const cats = S.tracked.flatMap(id => M.evals[id].cats.filter(c => c.used.includes(s)).map(c => `${id} ${c.label}`));
    const c = p.pro ? proCfg(s) : null;
    out.push({
      phase: ph.name, i: i + 1, name: p.name, slug: s, xp: Math.round(gainOf(s)), h: p.h || "",
      mark: markOf(s), team: p.pro ? "" : teamTxt(p.team), cats: cats.join(" / "), lv: lvOf(xp).toFixed(2),
      contract: c ? `${CONTRACTS[c.contract]} · ${rhythmTxt(c)} · ${c.schoolH} h/sem école · ${c.months} mois` : "",
      issues: issuesFor(s, i, M.where, M.tl[i].lvStart, M.tl[i]).map(x => x.text).join(" / "),
    });
  }));
  return out;
}

export function toTxt() {
  const r = rows();
  const lines = [`${S.name} · exporté le ${new Date().toLocaleDateString("fr-FR")}`,
    `Niveau de départ ${baseLevel().toFixed(2)} · note par défaut ${S.mark} % (100 % max sur les projets sans bonus) · ${S.dbl ? "double comptage autorisé" : "sans double comptage"}`, ""];
  S.phases.forEach((ph, i) => {
    const t = M.tl[i];
    lines.push(`== ${ph.name} · ${monthTxt(t.from)} → ${monthTxt(t.to)} (${t.weeks} sem., charge ${Number.isFinite(t.charge) ? Math.round(t.charge * 100) : "∞"} %) ==`);
    r.filter(x => x.i === i + 1).forEach(x => lines.push(`- ${x.name} · +${fmt(x.xp)} XP${x.mark ? ` (${x.mark} %)` : ""}${x.h ? ` · ${x.h} h` : ""}${x.team ? ` · ${x.team}` : ""}${x.contract ? ` · ${x.contract}` : ""} · niv. ${x.lv}${x.cats ? `\n    compte en : ${x.cats}` : ""}${x.issues ? `\n    ⚠ ${x.issues}` : ""}`));
    t.advice.forEach(a => lines.push(`  → ${a}`));
    lines.push("");
  });
  const finalLv = lvOf(curXp() + planned().reduce((a, s) => a + gainOf(s), 0));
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
  const head = ["phase", "ordre", "projet", "slug", "xp", "note", "heures", "equipe", "contrat", "niveau_fin", "compte_en", "alertes"];
  return [head.join(";"), ...rows().map(x => [x.phase, x.i, x.name, x.slug, x.xp, x.mark, x.h, x.team, x.contract, x.lv, x.cats, x.issues].map(q).join(";"))].join("\n");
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
