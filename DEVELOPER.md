# Développer 42 Cursus

Svelte 5 (runes) + Vite, compilé en un seul fichier `dist/index.html` statique (JS, CSS et données embarqués, via `vite-plugin-singlefile`).

## Lancer

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/index.html, un seul fichier statique publiable tel quel
```

## Mettre à jour les données depuis l’intra

```bash
npm run sync -- --dry-run   # affiche ce qui changerait
npm run sync                # écrit src/data/catalog.json et ton profil dans src/data/me.local.json
npm run sync:bonus          # remesure quels projets ont des bonus (≈ 7 min)
npm run sync:evals          # remesure la tension des évaluations sur ton campus (≈ 12 min, -- --resume pour reprendre)
```

- Les scripts lisent `FT_UID` / `FT_SECRET` (et optionnellement `FT_LOGIN`) dans `.config/42api.env`, jamais commité. Crée une application sur l’intra (Settings → API) pour obtenir ces identifiants ; le secret expire et doit être renouvelé.
- Une copie de l’ancien catalogue part dans `data/backups/` (ignoré par git).
- `sync` rafraîchit ton niveau, tes notes, l’XP, la taille d’équipe et la durée des projets, et garde les descriptions et prérequis écrits à la main. Un projet qui disparaît du cursus ou passe en « [Deprecated] » n’est jamais supprimé : il est marqué obsolète (barré dans l’app, avec une alerte dans le parcours). Si les identifiants sont refusés, le script le dit et sort avec le code 2.
- `sync:bonus` : un projet a un bonus si au moins 2 % de ses validations dépassent 100.
- `sync:evals` : pour chaque projet, sur ton campus, le nombre d’étudiants qui l’ont validé (depuis 1 an, 2 ans, depuis toujours) et le nombre d’inscrits en ce moment. Sauvegarde tous les 20 projets ; `-- --resume` reprend après une coupure.
- L’API est limitée à 2 requêtes/seconde ; les scripts relancent les requêtes en cas d’erreur réseau et renouvellent le token s’il expire.

## Données personnelles

- `src/data/catalog.json` : projets, titres RNCP, mesures de bonus et d’évaluations. Anonyme, commité.
- `src/data/me.local.json` : ton profil intra (login, niveau, statut et note par projet). Ignoré par git. S’il existe, `npm run build` l’inclut (version perso) ; sinon l’app est anonyme, comme sur le site publié.
- Les parcours des utilisateurs restent dans leur navigateur (`localStorage`, clé `atelier-parcours-v2`).

## Organisation

```
src/
  data/catalog.json    projets intra, titres RNCP, mesures de bonus et d’évaluations (anonyme)
  data/me.local.json   ton profil intra (local, ignoré par git)
  lib/catalog.js       chargement du catalogue, projets masqués, bonus, tension des évaluations, table des niveaux
  lib/state.svelte.js  état ($state), sauvegarde locale et migrations, bibliothèque de parcours, import/export
  lib/rules.js         calculs : XP, chronologie, points de correction, prérequis, titres RNCP
  lib/alumnization.js  règles officielles d’alumnisation, sans dépendance à l’état
  lib/alumni.js        ces règles appliquées au parcours (échéances, alertes)
  lib/pace.js          optimisation de l’ordre des projets ; lib/history.svelte.js : annuler, rétablir, historique
  lib/tour.svelte.js   visites guidées ; lib/faq.js : questions de la page d’aide
  lib/calendar.js      événements du calendrier, grille du mois, export .ics
  lib/model.svelte.js  valeurs dérivées partagées + toasts
  lib/graph.js         projets et liens du graphe de dépendances (tronc commun exclu)
  lib/router.svelte.js pages : #parcours, #graphe et #calendrier
  lib/export.js        exports .txt / .csv et téléchargement
  components/          interface
  components/graph/    page graphe : vue 2D (d3-zoom) et 3D (3d-force-graph)
scripts/               synchronisation avec l’API 42
.config/42api.env      identifiants API 42 (ignorés par git, jamais embarqués dans l’app)
```

## Choix de modélisation

- **Catalogue** : les vrais projets du 42cursus, sans les étapes de projet, démarches pro, variantes de campus ni projets sans XP. Les projets obsolètes, fermés à l’inscription sur le campus ou en ancienne variante (`42next-`, `old-`) sont masqués au chargement, sauf ceux du tronc commun et ceux que l’utilisateur a commencés ; ils restent dans `catalog.json`. Seul le projet « Rushes » est gardé, pas les rushes un par un.
- **RNCP 6 Web et mobile** : catégories Web (2 projets / 15k XP) et Mobile (2 projets / 10k XP), d’après les règles officielles de novembre 2026.
- **Bonus** : note max 125 % si le projet a un bonus mesuré, 100 % sinon.
- **Rushes** (`S.rush = { now, goal }`, `rushGain()`) : retirés de `P`, réglés dans Titres et notes. Gain = écart entre les deux notes × 10 000 XP. Sans date, ils comptent dans `finalXp()` mais pas dans le niveau des phases ni l’alumnisation. `rushOf()` reprend les anciennes données, où c’était un projet.
- **Tension des évaluations** : évaluateurs possibles = étudiants du campus qui ont validé le prérequis ces 2 dernières années. Pour un choix « 1 parmi », les options s’additionnent ; pour plusieurs prérequis, le plus petit compte. Un projet post-CC sans prérequis post-CC peut être évalué par tous les post-CC (ft_transcendence rendu). « Tendu » si moins de 5 évaluateurs ou plus d’inscrits que d’évaluateurs. Sans chiffres : profondeur dans la branche (3ᵉ projet ou plus = tendu).
- **Points de correction** : 5 au maximum (réglable). En temps plein, une seule soutenance (5 ÷ 3 évals) est couverte d’avance.
- **Alumnisation** (`lib/alumnization.js`, règles pures reprises du simulateur officiel ; `lib/alumni.js` les applique au parcours) : tout part de `S.alumni.cc`, la validation du tronc commun. Sans cette date, elle est estimée si ft_transcendence est dans le parcours, sinon `alumni()` renvoie `{ missing: true }`. À partir du 1er octobre 2026 : pause de 3 mois, niveau 10 à 9 mois, puis un niveau tous les 6 mois jusqu’au 17. Avant : le niveau suivant celui du 1er janvier 2027 (`S.alumni.level`) est dû le 1er juillet 2027, ou plus tard si le calendrier normal est plus favorable. Fin fixe à 54 mois. Une échéance de niveau entre le début d’un contrat et 60 jours après sa fin est vérifiée ce dernier jour, les autres ne bougent pas ; le compteur des 8 mois est suspendu. `bonus` / `bonusDone` : +3 jours par éval bonus (5 par niveau, 30 au total). `lastXp` : dernier projet validé.
- **Aide** (`components/HelpPage.svelte`, `#aide`) : les visites (`TOURS`) pointent de vrais éléments par sélecteur CSS (`sel`, dont les attributs `data-tour`) ; si l’élément manque, la carte s’affiche au centre avec le texte `none`. En renommant une classe, vérifier `lib/tour.svelte.js`. Visites terminées : `S.help.done`.
- **Réglages** : `openSettings(onglet)` ouvre un onglet précis ; chaque ligne est un `components/Setting.svelte`.
- **Avancement** (`S.prog[slug]`, sauvegardé avec le parcours) : `st` = `todo` | `wip` (`pct` fait, 50 par défaut, de 0 à la note max − 5 : 95, ou 120 avec bonus ; heures restantes = 1 − `pct` / note visée, 5 % au moins) | `evals` (`left` évals restantes) et `coef` de difficulté. Heures de projet = estimation intra × `coef` × part restante (0 en `evals`) ; heures et points d’évals = évals restantes.
- **Points actuels** (`S.time.pts`, vide = portefeuille plein) : point de départ de la prévision de `timeline()` : dans l’ordre des rendus, chaque projet dépense un point par éval et laisse le reste au suivant. `e.pts = { need, before, earn, after }`, `earn` étant le minimum à gagner ; `toEarn` d’une phase en est la somme.
- **Objectif RNCP** (`lib/goal.js`, `S.goal = { title, end }`, `S.prog[slug].squeeze`) : `M.tl` vient de `planWithGoal()`, qui calcule la date où le titre est complet (dernier projet compté, expériences pro, niveau) et, si elle dépasse la date voulue, cherche par dichotomie la plus petite compression λ : chaque projet candidat a un facteur `max(0.5, 1 − λ·poids)` (poids 0 / 1 / 2) passé à `timeline(comp)`, qui multiplie ses heures. Les entrées de `M.sched` portent `comp`, et `issuesFor()` en tire l’alerte.
- **Emplois hors RNCP** (`P.job` et `registerJob()` dans `lib/catalog.js`, `addJob()` dans `lib/state.svelte.js`) : une entrée modèle du catalogue ; chaque ajout crée un item `job-xxxx` (nom et contrat dans `S.pro[slug]`, `months: 0` = sans fin), enregistré dans `P` au chargement par `cleanPhases()`. Pas de XP ni de note ; exclus des titres, du graphe et de l’alumnisation. Les anciens `S.jobs` sont migrés par `migrateJobs()`. Limites entre contrats : `contractIssues()` dans `lib/rules.js`.
- **Sauvegardes** : `snapshotPlan()` = le parcours seul (`PLAN_FIELDS` et la note visée aux Rushes) ; `snapshotFull()` y ajoute `profile` (`PROFILE_FIELDS`), utilisé par la sauvegarde complète et la « Sauvegarde auto ». `applyPlan()` lit les deux et travaille sur une copie. `tidyPlan()` retire des fichiers exportés les réglages de projets absents du parcours. Tout nouveau champ de `S` à conserver doit aller dans l’une des deux listes.
- **Brouillons** : `rules.js`, `goal.js` et `alumni.js` lisent le parcours par `V()`, qui renvoie `S` ou, pendant `withPlan(plan, fn)`, un objet simple aux mêmes champs. Ne pas y lire `S` directement.
- **Rythme** (`lib/pace.js`, `components/Pace.svelte`) : recherche locale sur l’ordre des projets libres (ni commencés, ni à date imposée), les phases gardant leur taille et les contrats leurs dates (fixées par `prog.from` si besoin). Score, dans l’ordre : alertes bloquantes (prérequis…), échéances manquées, jours de retard, projets de groupe pendant un temps plein, marge manquante, nombre de déplacements. Si l’ordre ne suffit pas, plus petit `hpw` qui convient, jusqu’à `MAX_HPW`.
- **Projets cadenassés** (`lib/links.js`, `S.links = [[a, b], …]`) : « b suit directement a ». Les projets liés forment un bloc que `moveItem()`, le calendrier (`leadOf()`, `sortPhase()`) et `optimize()` déplacent d’un seul tenant ; `freeSpot()` empêche d’insérer un projet dedans. Tout nouveau code qui change l’ordre doit garder les blocs entiers : `pruneLinks()` retire un lien dont les projets ne se suivent plus (projet retiré ou validé).
- **Historique** (`lib/history.svelte.js`, clé `atelier-parcours-hist-v1`) : copie de `HISTORY_FIELDS` après chaque modification (regroupées sur 700 ms), 60 au plus, libellé déduit de la différence ou donné par `say()`. Un nouveau champ de `S` à suivre s’ajoute à `HISTORY_FIELDS`.
- **Déblocage d’un titre** (`unlockOf()` dans `lib/goal.js`, `M.unlocks`) : fin du premier élément après lequel catégories, expériences pro et niveau sont réunis (recherche dichotomique, `evaluate()` et `proStatus()` limités à ce qui est fini). Sert au marqueur ★ du calendrier et à la date de l’objectif RNCP.
- **Contrats à part** (`contract()`, `capAt()`, `advance()` dans `lib/rules.js`) : les expériences pro restent rangées dans une phase (pour les sauvegardes et les titres RNCP) mais ont leurs propres dates ; la capacité horaire est une fonction du temps (`hpw` moins ce que retire chaque contrat en cours, cumulés), et la durée d’un projet s’obtient en consommant ses heures jour par jour. Une phase ne contenant que des contrats (`onlyPro`) n’avance pas le curseur des phases.
- **À faire** (`lib/todo.js`, `components/Todo.svelte`) : liste des prochaines étapes tirée de `M.sched` et `M.alumni`, retards d’abord puis par date.
- **Dates pilotées par le calendrier** (`lib/move.js`) : un projet déposé à une date passe dans la phase dont la période de travail (`workFrom` / `workTo`) la couvre, rangé par date (`placeByDate()`) ; les expériences pro échangent leurs places (`orderPro()`). Le glisser-déposer du calendrier (vue Mois : cases `data-day` ; frises : position sur la `.track`) modifie `S.prog` en direct, puis range le projet d’après la disposition d’avant le glisser. `issuesFor(…, sched)` compare les dates de rendu : un prérequis doit être rendu avant, mais n’empêche pas de commencer (une expérience pro, elle, attend leur validation). Les phases n’ont pas de dates à elles : les anciens champs `from` / `days` / `weeks` sont retirés au chargement par `cleanPhases()`.
- **Calendrier** (`placePhase()` / `schedule()` dans `lib/rules.js`, `lib/calendar.js`, éditeur `components/DatesEditor.svelte` partagé avec les cartes du parcours) : `timeline()` place les projets de chaque phase et termine la phase à la fin de son dernier projet ou contrat (à son début si elle est vide) ; `from` / `to` sont les dates affichées, du premier début à la dernière fin de tout ce que contient la phase (contrats compris, sauf la fin d’un emploi sans date de fin), `workFrom` / `workTo` celles de ses projets, qui servent à enchaîner les phases et à y ranger un projet déplacé ; la phase suivante part du dernier rendu, donc parcours et calendrier ont les mêmes dates. dans une phase, les projets s’enchaînent dans leur ordre, en deux parties : réalisation (`start` → `submit`), puis évals (`submit` → `end`, `evalSpan()` : `S.time.evalDays` jours, ou plus si les heures manquent). Le suivant démarre au `submit` ; les heures d’évals en cours (`pend`) s’ajoutent à son travail. `e.across` / `e.within` listent les projets à cheval. Une expérience pro RNCP commence au début de sa phase (ou à sa date choisie), et au plus tôt à la fin de la précédente dans l’ordre du parcours (`e.after` = celle qui la repousse) ; `timeline()` relance `layout()` tant qu’une date choisie est repoussée. `moveItem()` / `movePhase()` effacent la date choisie d’une expérience pro qui change de place, et `placeByDate()` les réordonne quand une date passe avant une autre (`orderPro()`). Les emplois hors RNCP ne sont pas concernés. Les dates choisies à la main (`S.prog[slug].from` / `.until`, au format `AAAA-MM-JJ`) remplacent l’estimation : début imposé, fin plus tôt (raccourci) ou plus tard (retard) que l’estimation, et la suite de la phase repart de la fin réelle. Retard automatique sans date choisie : si le projet a commencé et que la date du jour dépasse son rendu estimé, le rendu passe à aujourd’hui (en « plus que les évals » : la fin passe à demain si la date estimée est dépassée). Un projet `st: "done"` se termine le `doneAt` (aujourd’hui quand on le coche), sans heures restantes ; une expérience pro garde sa durée depuis son nouveau début. La règle des 8 mois et les pauses de contrat (alumnisation) utilisent ces dates. Export `.ics` en événements « journée entière », deux par projet (`icsEvents()` : réalisation, évals). Les réglages de la page (vue, filtres, fixe / relatif, nombre de mois, période affichée) sont dans `S.cal`, sauvegardés avec le reste ; en relatif, la période repart du mois en cours à chaque ouverture de l’app.
- **Work Experience II** : il suffit d’avoir placé la Work Experience I dans une phase précédente.

## Publication (GitHub Pages)

`.github/workflows/deploy.yml` construit le site à chaque push sur `main` (ou à la main depuis l’onglet Actions) et pousse le contenu de `dist/` sur la branche `dist`. Dans le dépôt : Settings → Pages → « Deploy from a branch » → `dist`, dossier `/ (root)`.

Le build de la CI est anonyme puisque `me.local.json` n’est pas dans le dépôt ; le workflow échoue si des données perso s’y retrouvent quand même.

### Domaine

Le site est servi sur **https://cursus.elouann.dev**. Le domaine est écrit dans `public/CNAME`, que Vite copie dans `dist/` : il doit faire partie du build, car la CI réécrit toute la branche `dist` à chaque push (un domaine saisi seulement dans les réglages GitHub disparaîtrait au build suivant). La CI échoue si `CNAME` manque.

DNS : un enregistrement `CNAME` `cursus` → `<compte>.github.io` dans la zone `elouann.dev`. HTTPS est obligatoire en `.dev` (domaine HSTS) : cocher « Enforce HTTPS » dans Settings → Pages une fois le certificat émis.
