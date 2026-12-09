# Atelier parcours RNCP (42)

Simulateur de cursus 42 : on place les projets dans des phases, l’app calcule le niveau projeté, les catégories RNCP validées, le temps nécessaire (projets + évaluations) et alerte sur les prérequis et les périodes de travail.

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

Les scripts lisent `FT_UID` / `FT_SECRET` dans `.config/42api.env` (optionnel : `FT_LOGIN`), jamais commité. Une copie de l’ancien catalogue part dans `data/backups/` (ignoré par git). Il rafraîchit ton niveau, tes notes, l’XP, la taille d’équipe et la durée des projets, et garde les descriptions et prérequis écrits à la main. Un projet qui disparaît du cursus ou passe en « [Deprecated] » n’est jamais supprimé : il est marqué obsolète (barré dans l’app, avec une alerte dans le parcours) pour que tu décides quoi en faire. Si les identifiants sont refusés, le script le dit et sort avec le code 2.

## Organisation

```
src/
  data/catalog.json    projets intra, titres RNCP, mesures de bonus et d’évaluations (anonyme, commité)
  data/me.local.json   ton profil intra : login, niveau, statut et note par projet (local, ignoré par git)
  data/presets.json    scénarios A/B/C (Kernel pur, Kernel + RNCP 6, Bas niveau) × 3 variantes pro
  lib/catalog.js       données statiques, expériences pro, table des niveaux
  lib/state.svelte.js  état ($state), sauvegarde locale, bibliothèque de parcours, import/export
  lib/rules.js         calculs : XP, chronologie et charge, prérequis, évaluation RNCP
  lib/model.svelte.js  valeurs dérivées partagées + toasts
  lib/graph.js         projets et liens du graphe de dépendances (tronc commun exclu)
  lib/router.svelte.js pages : #parcours et #graphe
  components/graph/    page graphe : vue 2D (colonnes par thème, d3-zoom) et 3D (tours par thème, 3d-force-graph)
  lib/export.js        exports .txt / .csv et téléchargement
  components/          interface Svelte 5
.config/42api.env      identifiants API 42 (ignorés par git, jamais embarqués dans l’app)
```

## Règles modélisées

- Niveau de départ (niveau + % comme sur l’intra, avec le tableau d’XP dans Réglages) et projets déjà validés (avec leur note) saisis dans l’app. Le bouton « Tronc commun validé » compte tout le tronc commun d’un coup ; sinon ses projets apparaissent en tête du catalogue pour les cocher ou les planifier. Un nouveau visiteur part de zéro ; si tu avais déjà un parcours sauvegardé, tes projets validés de l’export intra sont repris, et chaque synchro ajoute les nouveaux sans toucher à ce que tu as modifié.
- Titres : RNCP 6 Développement applicatif, RNCP 6 Web et mobile (Web 2 projets / 15k XP, Mobile 2 projets / 10k XP, d’après les règles officielles 42 de novembre 2026), RNCP 7 Kernel & systèmes, RNCP 7 IA & Data. Aucun n’est suivi par défaut : on les choisit dans Réglages.
- Réglages › Repartir de zéro remet tout à blanc (niveau, projets validés, titres, parcours, réglages) ; l’état d’avant reste dans Sauvegardes, profil compris, pour revenir en arrière.
- Bonus : note par défaut globale (100–125 %), mais un projet sans bonus reste plafonné à 100 % (mesuré sur les notes réelles de l’intra par `npm run sync:bonus` : bonus si au moins 2 % des validations dépassent 100). Les rushes comptent toujours pour 100 % (bonus sans XP). Note modifiable projet par projet dans la limite de son max.
- Évaluations sur ton campus (`npm run sync:evals`, ≈ 12 min, reprend avec `-- --resume` si le réseau coupe) : pour évaluer un projet il faut avoir validé le projet d’avant. Évaluateurs possibles = étudiants du campus qui ont validé ce prérequis ces 2 dernières années (« 1 parmi » : les options s’additionnent ; plusieurs prérequis : le plus petit compte) ; projet post-CC sans prérequis post-CC = tous les post-CC (ft_transcendence rendu). Comparé aux étudiants dessus en ce moment : « évals tendues » si moins de 5 évaluateurs ou plus d’étudiants dessus que d’évaluateurs, « aucun évaluateur » si personne. Sans chiffres pour un projet, l’app se rabat sur sa profondeur dans la branche (3ᵉ projet ou plus = à planifier tôt).
- Alumnisation (règles du 1er janvier 2027, réglages dans Réglages) : après le décompte (1er janv. 2027 ou date de Transcender) et 3 mois de pause, un niveau à atteindre tous les 6 mois jusqu’au 17 (échéances fixes, donc l’avance se reporte) ; +3 jours par éval bonus (5 par niveau, 30 au total) ; un projet validé au moins tous les 8 mois (validations supposées réparties dans chaque phase) ; expériences pro = compteurs en pause, une échéance tombant pendant un contrat est reportée à au moins 60 jours après sa fin ; limite des 4,5 ans optionnelle. Le panneau « Alumnisation » du bilan et chaque phase signalent les échéances ratées. À recouper avec alumnization.42.fr.
- Catalogue : tous les vrais projets du 42cursus (pas les étapes de projet, démarches pro, variantes de campus ni projets sans XP). Ceux qui ne comptent pour aucun titre RNCP (Rushes par exemple) ont une teinte à part et un filtre « Hors RNCP » ; ils rapportent quand même de l’XP. Les projets obsolètes, fermés à l’inscription sur ton campus ou en ancienne variante (42next-, old-) sont masqués, sauf ceux que tu as déjà faits ou commencés et ceux du tronc commun ; ils restent dans catalog.json et reviennent si la synchro les voit rouverts. Seul le projet « Rushes » est gardé, pas les rushes un par un.
- Points de correction : 5 au maximum dans le portefeuille (réglable). Pendant un temps plein, seule une soutenance (5 ÷ 3 évals) est couverte d’avance ; l’app dit combien de points il faudra gagner en corrigeant pendant la phase.
- Phases : réordonnables avec la poignée ⠿ (glisser) ou les flèches ↑ ↓ ; les projets suivent leur phase.
- Work Experience II : il suffit d’avoir placé la Work Experience I dans une phase précédente.
- Temps d’une phase = heures de projet + évaluations (par défaut 3 évals × 45 min, ×2 pour celles que tu fais pour gagner les points), divisé par tes heures dispo par semaine.
- Expérience pro : contrat (stage, CDD, CDI, alternance) et rythme : temps plein, temps partiel, ou semaines alternées (N sem. en entreprise / M sem. à l’école). Pour chacune, heures par semaine au travail et heures gardées pour l’école ; en semaines alternées, les semaines d’école comptent tes heures habituelles. Temps plein = pas d’accès à l’école ; les projets de groupe sont signalés.

## Publication (GitHub Pages)

`.github/workflows/deploy.yml` construit le site à chaque push sur `main` (ou à la main depuis l’onglet Actions) et pousse `index.html` sur la branche `dist`. Dans le dépôt : Settings → Pages → « Deploy from a branch » → `dist`, dossier `/ (root)`.

Le build de la CI est anonyme : `src/data/me.local.json` n’est pas dans le dépôt, donc ni login, ni niveau, ni notes. La CI échoue si des données perso se retrouvent dans le build. En local, `npm run build` inclut ton profil (version perso). Les parcours des visiteurs restent dans leur navigateur (localStorage).
