// What to do next, in order: built from the same schedule as the calendar (dates set by hand, delays, stages),
// plus the alumnization deadlines. Each step has a date; overdue steps come first.
import { nameOf } from "./catalog.js";
import { evalsLeft } from "./rules.js";
import { dayTxt } from "./alumni.js";

const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const lastDay = e => day(new Date(+e.end - 1));
const plural = (n, w) => `${n} ${w}${n > 1 ? "s" : ""}`;

export function todo(sched, al, today = day(new Date())) {
  const out = [];
  for (const e of sched) {
    if (e.done) continue;
    const name = nameOf(e.slug), end = lastDay(e);
    if (e.kind === "pro") {
      if (e.start > today) out.push({ slug: e.slug, date: day(e.start), kind: "pro", text: `Commencer ${name}` });
      else if (!e.open && !e.job && end >= today) out.push({ slug: e.slug, date: end, kind: "pro", text: `${name} en cours`, note: `jusqu’au ${dayTxt(end)}` });
      continue;
    }
    const n = evalsLeft(e.slug);
    if (e.stage === "evals") {
      out.push({ slug: e.slug, date: end, kind: "evals", late: !!e.late, text: `Passer ${plural(n, "évaluation")} de ${name}`, note: e.late ? `${plural(e.late, "jour")} de retard` : `d’ici le ${dayTxt(end)}` });
    } else if (e.start > today && e.stage !== "wip") {
      out.push({ slug: e.slug, date: day(e.start), kind: "start", text: `Commencer ${name}`, note: `rendu prévu le ${dayTxt(day(e.submit))}` });
    } else {
      out.push({ slug: e.slug, date: day(e.submit), kind: "work", late: !!e.late, text: `Rendre ${name}`,
        note: e.late ? `${plural(e.late, "jour")} de retard, puis ${plural(n, "évaluation")}` : `d’ici le ${dayTxt(day(e.submit))}, puis ${plural(n, "évaluation")}${e.pts?.earn ? ` · ${plural(e.pts.earn, "point")} à gagner d’ici là` : ""}` });
    }
  }
  if (al && !al.missing) {
    for (const g of al.gaps) out.push({ slug: g.s, date: day(g.limit), kind: "alert", late: true, text: "Valider un projet (règle des 8 mois)", note: `avant le ${dayTxt(day(g.limit))} · prochain prévu : ${nameOf(g.s)}` });
    for (const d of al.deadlines) if (!d.ok && !d.beyond) out.push({ date: day(d.date), kind: "alert", late: true, text: `Atteindre le niveau ${d.target}`, note: `avant le ${dayTxt(day(d.date))} (alumnisation), projeté ${d.lv.toFixed(2)}` });
  }
  // overdue first, then by date; steps already past are "now"
  return out.map(x => ({ ...x, now: x.date <= today })).sort((a, b) => (b.late - a.late) || (a.date - b.date));
}
