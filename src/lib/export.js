// Text / CSV summaries and file download (uses the artifact "downloads" capability when present).
import { P, LABEL, SHORT, lvOf, fmt, nameOf, teamTxt } from "./catalog.js";
import { S, markOf, proCfg, curXp, rushGain, baseLevel } from "./state.svelte.js";
import { M } from "./model.svelte.js";
import { activeLinks } from "./links.js";
import { gainOf, finalXp, issuesFor, planSpan, CONTRACTS, rhythmTxt, stageOf, pctOf, evalsLeft, coefOf } from "./rules.js";

const dayFr = d => d.toLocaleDateString("fr-FR");
const dec = n => n.toFixed(2).replace(".", ",");
const s1 = (n, w) => `${n} ${w}${n > 1 ? "s" : ""}`;
// where the project stands, and its difficulty when it was changed
function progressOf(s) {
  if (P[s].pro) return "";
  const st = stageOf(s);
  return [st === "wip" ? `en cours, ${pctOf(s)} % fait` : st === "evals" ? `reste ${s1(evalsLeft(s), "éval")}` : st === "done" ? "terminé" : "pas commencé",
    ...(coefOf(s) !== 1 ? [`difficulté ×${String(coefOf(s)).replace(".", ",")}`] : [])].join(" · ");
}

// One row per planned item, for both files. start / submit / end: the dates of the calendar, end included.
function rows() {
  const out = [];
  let xp = curXp();
  S.phases.forEach((ph, i) => ph.items.forEach((s, k) => {
    const p = P[s], c = p.pro ? proCfg(s) : null, e = M.sched.find(x => x.slug === s);
    xp += gainOf(s);
    out.push({
      phase: ph.name, i, k: k + 1, name: p.name, type: p.job ? "emploi hors RNCP" : p.pro ? "expérience pro" : "projet", job: !!p.job, progress: progressOf(s),
      start: dayFr(e.start), submit: e.kind === "project" && !e.done && e.evals ? dayFr(e.submit) : "", end: e.open ? "" : dayFr(new Date(+e.end - 1)), late: e.done ? 0 : e.late || 0,
      xp: p.job ? "" : Math.round(gainOf(s)), h: p.h || "", mark: p.job ? "" : markOf(s), team: p.pro ? "" : teamTxt(p.team), lv: lvOf(xp),
      cats: S.tracked.flatMap(id => M.evals[id].cats.filter(c => c.used.includes(s)).map(c => `${SHORT[id]} ${c.label}`)).join(", "),
      contract: c ? `${CONTRACTS[c.contract]} · ${rhythmTxt(c)} · ${c.schoolH} h/sem pour l’école${Number(c.months) > 0 ? ` · ${c.months} mois` : ""}` : "",
      issues: issuesFor(s, i, M.where, M.tl[i].lvStart, M.tl[i], M.sched).map(x => x.text),
    });
  }));
  return out;
}

export function toTxt() {
  const r = rows(), lines = [], last = lvOf(finalXp()), al = M.alumni;
  const title = t => lines.push("", t.toUpperCase(), "-".repeat(t.length));
  lines.push(S.name, "=".repeat(S.name.length), `Exporté le ${dayFr(new Date())}`, "", `Niveau : ${dec(baseLevel())} → ${dec(last)}`);
  if (r.length) { const w = planSpan(M.tl); lines.push(`Durée : ${dayFr(w.from)} → ${dayFr(new Date(+w.to - 1))}`); }
  if (rushGain() > 0) lines.push(`Rushes : ${S.rush.now ?? 0} → ${S.rush.goal} % (+${fmt(rushGain())} XP)`);
  if (activeLinks().length) lines.push(`Ordre cadenassé : ${activeLinks().map(([a, b]) => `${nameOf(a)} → ${nameOf(b)}`).join(", ")}`);
  if (M.goal) lines.push(`Objectif : ${LABEL[M.goal.title].join(" · ")} avant le ${dayFr(M.goal.target)}, ${M.goal.fits ? `tenu${M.goal.squeezed ? ` en compressant ${s1(M.goal.squeezed, "projet")}` : ""}` : "impossible à tenir"}`);
  S.phases.forEach((ph, i) => {
    const t = M.tl[i];
    title(ph.name);
    if (!ph.items.length) { lines.push("vide"); return; }
    lines.push(`${dayFr(t.from)} → ${dayFr(t.lastDay)} · niveau ${dec(t.lvStart)} → ${dec(t.lvEnd)}`);
    for (const x of r.filter(x => x.i === i)) {
      lines.push("", `${x.k}. ${x.name}${x.job ? " (hors RNCP)" : ""}`,
        `   ${x.start} → ${x.submit ? `rendu ${x.submit} → ` : ""}${x.end || "sans fin"}${x.late ? ` (retard ${x.late} j)` : ""}${x.progress && x.progress !== "pas commencé" ? ` · ${x.progress}` : ""}`,
        `   ${[x.contract, x.h && `${x.h} h`, x.team, !x.job && `+${fmt(x.xp)} XP à ${x.mark} %`, x.cats].filter(Boolean).join(" · ")}`, ...x.issues.map(a => `   ! ${a}`));
    }
  });
  if (al && !al.missing) {
    title("Alumnisation");
    for (const d of al.deadlines) lines.push(`[${d.ok ? "x" : " "}] Niveau ${d.target} avant le ${dayFr(d.date)}${d.ok ? "" : d.beyond ? " : après la fin de ce parcours" : ` : projeté ${dec(d.lv)}`}`);
    lines.push(`[${al.gaps.length ? " " : "x"}] Un projet tous les 8 mois${al.gaps.length ? ` : dépassé le ${al.gaps.map(g => dayFr(g.limit)).join(", ")}` : ""}`, `[${al.overEnd ? " " : "x"}] Fin des 4,5 ans le ${dayFr(al.end)}`);
  }
  for (const id of S.tracked) {
    const ev = M.evals[id];
    title(LABEL[id].join(" · "));
    lines.push(`[${last >= ev.t.level ? "x" : " "}] Niveau ${ev.t.level}`, `[${M.pro.ok ? "x" : " "}] Expérience pro`);
    ev.cats.forEach(c => lines.push(`[${c.ok ? "x" : " "}] ${c.label} (${c.used.length}/${c.n}${c.xp ? `, ${fmt(c.xpSum)}/${fmt(c.xp)} XP` : ""}) : ${c.used.map(nameOf).join(", ") || "aucun projet"}`));
  }
  return lines.join("\n") + "\n";
}

export function toCsv() {
  const q = v => (/[";\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const head = ["phase", "ordre", "nom", "type", "debut", "rendu", "fin", "avancement", "heures", "equipe", "xp", "note_visee", "niveau_apres", "contrat", "compte_pour", "alertes"];
  // the Rushes are in no phase: a line of their own, at the end
  const rush = rushGain() > 0 ? [["", "", "Rushes", "rushes", "", "", "", `note actuelle ${S.rush.now ?? 0} %`, "", "", Math.round(rushGain()), S.rush.goal, dec(lvOf(finalXp())), "", "", ""]] : [];
  return [head, ...rows().map(x => [x.phase, x.k, x.name, x.type, x.start, x.submit, x.end, x.progress, x.h, x.team, x.xp, x.mark, dec(x.lv), x.contract, x.cats, x.issues.join(" / ")]), ...rush]
    .map(l => l.map(q).join(";")).join("\r\n") + "\r\n";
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
