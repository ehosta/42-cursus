// History of the parcours: a copy after each change, with a label saying what changed, to go back and forth. Changes made in
// one go (typing, a drag on the calendar) make a single entry. Kept in this browser, next to the state.
import { TITLES, SHORT, isJobSlug, nameOf } from "./catalog.js";
import { historyCopy, historyRestore } from "./state.svelte.js";
import { STAGES } from "./rules.js";

const KEY = "atelier-parcours-hist-v1", MAX = 60, WAIT = 700;
const read = () => { try { const h = JSON.parse(localStorage.getItem(KEY) || "null"); return Array.isArray(h?.items) && h.items[h.at] ? h : null; } catch { return null; } };

// items: [{ t: date (ms), label, data }], oldest first; at: the one shown now
const saved = read(), start = historyCopy();
let h = $state.raw(saved ?? { items: [{ t: Date.now(), label: "Point de départ", data: start }], at: 0 });

export const hist = {
  get items() { return h.items; },
  get at() { return h.at; },
  get canUndo() { return h.at > 0; },
  get canRedo() { return h.at < h.items.length - 1; },
};
let timer, pending = false, down = false, said = "";
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(h)); } catch { /* full or private: the history stays in memory */ } };

// The next change gets this label instead of the one worked out from the difference: call it right before the change.
export function say(label) { if (pending) commit(); said = label; }

function commit() {
  clearTimeout(timer); pending = false;
  const data = historyCopy(), now = h.items[h.at];
  if (data === now.data) { said = ""; return; }
  const items = [...h.items.slice(0, h.at + 1), { t: Date.now(), label: said || describe(JSON.parse(now.data), JSON.parse(data)), data }].slice(-MAX);
  said = "";
  h = { items, at: items.length - 1 };
  save();
}
// Called on every change of the state (App.svelte).
export function track() {
  clearTimeout(timer); pending = true;
  timer = setTimeout(() => (down ? track() : commit()), WAIT);
}
export function goTo(k) {
  if (pending) { const last = h.at; commit(); if (h.at !== last && k > last) return; } // a change just made drops what followed
  if (!h.items[k] || k === h.at) return;
  historyRestore(h.items[k].data);
  // the copy as it reads back (a project gone from the catalogue is dropped), so that going back isn't a change
  h = { items: h.items.map((x, i) => (i === k ? { ...x, data: historyCopy() } : x)), at: k };
  save();
}
export const undo = () => { if (pending) commit(); goTo(h.at - 1); };
export const redo = () => goTo(h.at + 1);
export function clearHistory() {
  clearTimeout(timer); pending = false;
  h = { items: [{ t: Date.now(), label: "Point de départ", data: historyCopy() }], at: 0 };
  save();
}
if (typeof window !== "undefined") {
  addEventListener("pointerdown", () => (down = true), true);
  for (const e of ["pointerup", "pointercancel", "dragend", "blur"]) addEventListener(e, () => (down = false), true);
  addEventListener("pagehide", () => pending && commit());
}

// ---------- what changed between two copies, in a few words
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const changed = (a = {}, b = {}) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => !same(a[k], b[k]));
const list = (xs, one, many) => (xs.length === 1 ? one(xs[0]) : xs.length ? [many(xs.length)] : []);
function describe(a, b) {
  const nm = s => (isJobSlug(s) ? (b.pro[s] || a.pro[s])?.name || "Emploi" : nameOf(s));
  const place = d => Object.fromEntries(d.phases.flatMap((ph, i) => ph.items.map(s => [s, i])));
  const pa = place(a), pb = place(b), ids = d => d.phases.map(ph => ph.id), out = [];
  const gone = Object.keys(pa).filter(s => !(s in pb)), come = Object.keys(pb).filter(s => !(s in pa));
  if (!b.phases.length && a.phases.length) return "Parcours vidé";
  if (a.name !== b.name && ids(b).every(id => !ids(a).includes(id))) return `Parcours « ${b.name} » chargé`;
  const valid = changed(a.validated, b.validated);
  out.push(...list(valid, s => [`${nm(s)} ${s in b.validated ? "validé" : "plus validé"}`], n => `${n} validations changées`));
  out.push(...list(come, s => [`${nm(s)} ajouté à ${b.phases[pb[s]].name}`], n => `${n} projets ajoutés`));
  out.push(...list(gone.filter(s => !valid.includes(s)), s => [`${nm(s)} retiré`], n => `${n} projets retirés`));
  const kept = Object.keys(pb).filter(s => s in pa), idAt = (d, i) => d.phases[i].id;
  const moved = kept.filter(s => idAt(a, pa[s]) !== idAt(b, pb[s]));
  out.push(...list(moved, s => [`${nm(s)} déplacé vers ${b.phases[pb[s]].name}`], n => `${n} projets déplacés`));
  const newPh = ids(b).filter(id => !ids(a).includes(id)), oldPh = ids(a).filter(id => !ids(b).includes(id));
  if (newPh.length && !come.length && !moved.length) out.push(newPh.length > 1 ? `${newPh.length} phases ajoutées` : "Phase ajoutée");
  if (oldPh.length) out.push(oldPh.length > 1 ? `${oldPh.length} phases supprimées` : `${a.phases.find(ph => ph.id === oldPh[0]).name} supprimée`);
  if (!newPh.length && !oldPh.length) {
    if (!same(ids(a), ids(b))) out.push("Phases réordonnées");
    else {
      const names = b.phases.filter((ph, i) => ph.name !== a.phases[i].name && !(/^Phase \d+$/.test(ph.name) && /^Phase \d+$/.test(a.phases[i].name)));
      if (names.length) out.push(`Phase renommée en « ${names[0].name} »`);
      if (!moved.length && !come.length && !gone.length) for (const [i, ph] of b.phases.entries()) if (!same(ph.items, a.phases[i].items)) { out.push(`Ordre changé dans ${ph.name}`); break; }
    }
  }
  const here = s => s in pb && s in pa;
  out.push(...list(changed(a.prog, b.prog).filter(here), s => {
    const x = a.prog[s] || {}, y = b.prog[s] || {};
    return [`${nm(s)} : ${(x.st || "todo") !== (y.st || "todo") ? STAGES[y.st || "todo"].toLowerCase() : x.from !== y.from || x.until !== y.until || x.doneAt !== y.doneAt ? "dates changées"
      : x.coef !== y.coef ? `difficulté ×${String(y.coef ?? 1).replace(".", ",")}` : x.squeeze !== y.squeeze ? "compression changée" : "avancement changé"}`];
  }, n => `${n} avancements ou dates changés`));
  out.push(...list(changed(a.marks, b.marks).filter(here), s => [`${nm(s)} : note visée ${b.marks[s] !== undefined ? `${b.marks[s]} %` : "par défaut"}`], n => `${n} notes visées changées`));
  out.push(...list(changed(a.pro, b.pro).filter(here), s => [`${nm(s)} : contrat modifié`], n => `${n} contrats modifiés`));
  if (a.level !== b.level) out.push(`Niveau actuel : ${Number(b.level).toFixed(2).replace(".", ",")}`);
  if (a.coreDone !== b.coreDone) out.push(b.coreDone ? "Tronc commun validé" : "Tronc commun plus validé");
  if (!same(a.tracked, b.tracked)) out.push(`Titres visés : ${b.tracked.map(id => SHORT[id]).join(", ") || "aucun"}`);
  const la = a.links || [], lb = b.links || [], inn = (l, ls) => ls.some(x => same(x, l));
  out.push(...list(lb.filter(l => !inn(l, la)), l => [`Ordre cadenassé : ${nm(l[0])} → ${nm(l[1])}`], n => `${n} ordres cadenassés`));
  out.push(...list(la.filter(l => !inn(l, lb)), l => [`Cadenas retiré : ${nm(l[0])} → ${nm(l[1])}`], n => `${n} cadenas retirés`));
  if (!same(a.goal, b.goal)) out.push(b.goal.title ? `Objectif ${SHORT[TITLES.find(t => t.id === b.goal.title)?.id] ?? "RNCP"} changé` : "Objectif RNCP retiré");
  if (a.mark !== b.mark) out.push(`Note visée d’habitude : ${b.mark} %`);
  if (a.time.hpw !== b.time.hpw) out.push(`Temps pour l’école : ${b.time.hpw} h/sem`);
  else if (!same(a.time, b.time)) out.push("Réglages de temps ou d’évals changés");
  if (!same(a.alumni, b.alumni)) out.push("Réglages d’alumnisation changés");
  if (!same(a.rush, b.rush)) out.push("Rushes changés");
  if (a.dbl !== b.dbl) out.push("Double comptage changé");
  if (a.name !== b.name) out.push(`Renommé en « ${b.name} »`);
  return out.length ? out.slice(0, 2).join(" · ") + (out.length > 2 ? ` · et ${out.length - 2} autre${out.length > 3 ? "s" : ""}` : "") : "Modification";
}
