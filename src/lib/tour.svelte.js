// Guided tours: each step points at a real element of the app (`sel`, on `page`). `ask` is something to try, seen as done
// when `ok(before)` is true. The parcours is copied when a tour starts, so what was tried can be undone at the end.
import { S, planned } from "./state.svelte.js";
import { M, ui } from "./model.svelte.js";
import { go } from "./router.svelte.js";

export const TOURS = [
  { id: "discover", icon: "👋", title: "Faire le tour", time: "1 min", desc: "Les trois colonnes, le calendrier et où trouver quoi.", steps: [
    { page: "plan", sel: ".catalog", title: "Le catalogue", text: "Tous les projets du 42, avec leur XP et leur durée. C’est ici que tu pioches." },
    { page: "plan", sel: "article.phase", title: "Ton parcours", text: "Les projets se rangent dans des phases, du haut vers le bas : ce que tu fais d’abord est en premier.", none: "Tes projets se rangeront ici, dans des phases. La première se crée toute seule quand tu ajoutes un projet." },
    { page: "plan", sel: ".summary", title: "Le bilan", text: "Le résultat en direct : ton niveau à la fin, la date, tes titres RNCP et tes échéances d’alumnisation. Il change à chaque modification." },
    { page: "calendar", sel: ".cal-page .body > :first-child", title: "Le calendrier", text: "Le même parcours, dans le temps. Une date changée ici change aussi dans le parcours, et inversement." },
    { page: "plan", sel: "[data-tour=settings]", title: "Les réglages", text: "Commence par là : ton niveau, tes heures par semaine et la date de ton tronc commun rendent toutes les estimations justes.", ask: "Ouvre les réglages, puis referme-les.", ok: () => ui.dialog === "settings" },
  ] },
  { id: "build", icon: "🧱", title: "Construire son parcours", time: "2 min", desc: "Chercher, ajouter, déplacer et comprendre les alertes.", steps: [
    { page: "plan", sel: ".catalog input[type=search]", title: "Chercher un projet", text: "Par nom ou par techno : « docker », « web », « kfs »…", ask: "Tape quelques lettres.", ok: b => S.q && S.q !== b.q },
    { page: "plan", sel: ".catalog .list", title: "Ajouter un projet", text: "Glisse une carte dans une phase, ou clique sur + pour l’envoyer dans la dernière. Le ✓ sert aux projets que tu as déjà validés.", ask: "Ajoute un projet à ton parcours.", ok: b => planned().length > b.count },
    { page: "plan", sel: ".item", title: "Une ligne par projet", text: "À gauche le nom, les heures et la note visée. À droite l’avancement et les dates. Survole la ligne pour la changer de phase ou la retirer.", none: "Ton parcours est vide pour l’instant. Ajoute un projet depuis le catalogue, puis relance cette visite." },
    { page: "plan", sel: ".item .prog", title: "L’avancement", text: "« En cours », « plus que les évals », « terminé » : seules les heures restantes comptent. Le pourcentage va jusqu’à 120 sur les projets avec bonus. « diff. » ajuste la durée si le projet te paraît plus dur (×1,5) ou plus facile (×0,75).", none: "Ton parcours est vide pour l’instant. Ajoute un projet depuis le catalogue, puis relance cette visite." },
    { page: "plan", sel: ".issues", title: "Les alertes", text: "En rouge, ce qui bloque : un prérequis manquant ou un niveau trop bas. En orange, ce qui mérite un coup d’œil. « ajouter avant » place le prérequis pour toi.", none: "Aucune alerte sur ton parcours en ce moment : elles apparaîtraient sous la ligne du projet." },
  ] },
  { id: "dates", icon: "🗓️", title: "Dates et calendrier", time: "2 min", desc: "Changer une date, lire les barres, exporter.", steps: [
    { page: "plan", sel: ".item .when", title: "Changer une date", text: "Les dates sont estimées d’après tes heures. Clique dessus pour en imposer une ; « remettre » revient à l’estimation.", none: "Ton parcours est vide pour l’instant. Ajoute un projet depuis le catalogue, puis relance cette visite.", ask: "Ouvre l’éditeur de dates.", ok: () => !!document.querySelector(".item .dates") },
    { page: "calendar", sel: ".cal-page .body > :first-child", title: "Lire les barres", text: "Partie pleine : tu travailles sur le projet. Partie en pointillés : il est rendu et passe ses évals, pendant que le suivant commence." },
    { page: "calendar", sel: ".cal-page .body > :first-child", title: "Tout se déplace", text: "Glisse une barre pour changer le début, tire son bord droit pour changer la fin. La suite se recale toute seule." },
    { page: "calendar", sel: ".toolbar > .seg", title: "Six vues", text: "« Jusqu’à la fin » montre tout le parcours d’un coup, « Agenda » le liste jour par jour.", ask: "Change de vue.", ok: b => S.cal.view !== b.view },
    { page: "calendar", sel: "[data-tour=ics]", title: "Vers ton agenda", text: "Le fichier .ics s’importe dans Google Agenda, Apple Calendrier ou Outlook. C’est une copie : réexporte-le si ton parcours change." },
  ] },
  { id: "evals", icon: "🤝", title: "Évals et points", time: "1 min", desc: "Savoir combien de corrections faire, et quand.", steps: [
    { page: "calendar", sel: "[data-tour=points]", title: "La prévision", text: "À chaque rendu : les points que tu auras, ce qu’il en restera, et le minimum à gagner en corrigeant.", none: "La prévision apparaît ici dès qu’il y a des projets à rendre dans ton parcours." },
    { page: "plan", sel: ".earn", title: "Rappel sur la ligne", text: "« +3 pts à gagner » : le nombre de corrections à faire d’ici la fin des évals de ce projet.", none: "Aucun point à gagner pour l’instant : le rappel s’affiche à côté des heures du projet." },
    { page: "plan", sel: ".btn.todo", title: "À faire", text: "Tes prochaines étapes dans l’ordre : commencer, rendre, passer les évals. La pastille rouge compte ce qui est à faire maintenant ou en retard.", ask: "Ouvre la liste.", ok: () => ui.dialog === "todo" },
  ] },
  { id: "rncp", icon: "🎯", title: "Viser un titre RNCP", time: "1 min", desc: "Suivre ce qu’il manque et tenir une date.", steps: [
    { page: "plan", sel: ".summary details.title, .summary .pick", title: "Ce qu’il te manque", text: "Pour chaque titre visé : le niveau, les expériences pro et les projets par catégorie. Les titres se choisissent dans Réglages → Titres et notes." },
    { page: "plan", sel: ".catalog .frow", title: "Les projets utiles", text: "Le premier menu filtre par catégorie de titre, le second classe par utilité : en tête, ceux qui remplissent ce qu’il te manque." },
    { page: "plan", sel: ".goal", title: "Tenir une date", text: "Choisis un titre et une date : l’app raccourcit les projets juste assez pour y arriver, et signale ceux qui demandent trop d’heures par semaine." },
  ] },
  { id: "alumni", icon: "⏳", title: "Éviter l’alumnisation", time: "1 min", desc: "Une date à donner, toutes les échéances calculées.", steps: [
    { page: "plan", sel: ".summary .alumni", title: "Tes échéances", text: "La barre couvre les 4,5 ans après ton tronc commun. Chaque carré est un niveau à atteindre : vert si ton parcours y arrive à temps, rouge sinon.", none: "Le panneau est masqué : la vérification est désactivée dans Réglages → Alumnisation." },
    { page: "calendar", sel: ".cal-page .body > :first-child", title: "Dans le calendrier", text: "Les échéances y sont aussi, marquées ◆. Le ⚠ signale celles que ton parcours ne tient pas." },
    { page: "help", sel: "#alumnisation", title: "Essaie avec d’autres dates", text: "Cette démo applique les règles officielles à des valeurs que tu choisis, sans toucher à ton parcours." },
    { page: "plan", sel: "[data-tour=pace]", title: "Optimiser le rythme", text: "L’app cherche un ordre de projets qui tient les échéances, sans toucher à tes contrats ni aux ordres que tu as cadenassés. Rien ne change tant que tu n’as pas accepté.", none: "Le bouton « Optimiser » apparaît ici dès que ton parcours contient un projet." },
  ] },
  { id: "save", icon: "💾", title: "Sauvegarder et comparer", time: "30 s", desc: "Plusieurs versions, export et partage.", steps: [
    { page: "plan", sel: ".center .head .tools", title: "Repartir d’un parcours vide", text: "« Vider » retire tous les projets et toutes les phases. Ton parcours est d’abord copié dans Sauvegardes." },
    { page: "plan", sel: "[data-tour=library]", title: "Sauvegardes", text: "Tout s’enregistre tout seul dans ce navigateur. Ici, tu gardes plusieurs versions et tu exportes en .json pour changer d’ordinateur ou partager.", ask: "Ouvre les sauvegardes.", ok: () => ui.dialog === "library" },
    { page: "plan", sel: "[data-tour=history]", title: "Annuler et historique", text: "Les flèches annulent et rétablissent. « Historique » liste tes modifications et te ramène à celle que tu choisis." },
  ] },
];

const KEYS = ["phases", "validated", "marks", "pro", "prog", "goal"];
const copy = () => JSON.stringify(Object.fromEntries(KEYS.map(k => [k, $state.snapshot(S[k])])));
const before = () => ({ q: S.q, count: planned().length, view: S.cal.view });

export const tour = $state({ id: null, k: 0, ok: false, asking: false });
let saved = "", savedQ = "", base = {};
export const tourOf = () => TOURS.find(t => t.id === tour.id);

function enter(k) {
  tour.k = k; tour.ok = false; base = before();
  go(tourOf().steps[k].page);
}
export function startTour(id, k = 0) {
  saved = copy(); savedQ = S.q; tour.id = id; tour.asking = false; ui.dialog = null; ui.info = null;
  enter(k);
}
export function checkStep() {
  const s = tourOf()?.steps[tour.k];
  if (s?.ok && !tour.ok && s.ok(base)) tour.ok = true;
}
export const move = n => {
  const t = tourOf(), k = tour.k + n;
  if (k < 0) return;
  if (k < t.steps.length) return enter(k);
  if (!S.help.done.includes(t.id)) S.help.done = [...S.help.done, t.id];
  stopTour();
};
// Ends the tour; when the parcours was changed on the way, asks whether to keep the changes.
export function stopTour() {
  S.q = savedQ;
  if (!tour.asking && copy() !== saved) { tour.asking = true; return; }
  tour.id = null; tour.asking = false;
}
export function answer(keep) {
  if (!keep) Object.assign(S, JSON.parse(saved));
  tour.id = null; tour.asking = false;
}
export const nextTour = () => TOURS.find(t => !S.help.done.includes(t.id));
