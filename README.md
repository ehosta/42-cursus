# 42 Cursus

**→ [cursus.elouann.dev](https://cursus.elouann.dev)**

Un simulateur de cursus pour les étudiants de 42 après le tronc commun. Tu places des projets dans des phases, et l’app te dit où ça te mène : niveau atteint, titres RNCP validés, temps nécessaire, et les pièges à éviter en chemin (prérequis, évaluations difficiles à trouver, échéances d’alumnisation).

Tout tourne dans ton navigateur : pas de compte, pas de serveur, tes parcours restent chez toi.

## À quoi ça sert

- **Choisir un titre RNCP** et voir ce qu’il te manque : projets par catégorie, XP, niveau requis.
- **Comparer plusieurs parcours** : ils sont sauvegardés côte à côte, avec export en .txt / .csv / .json (sauvegarde complète avec ton profil, ou parcours seul à partager).
- **Estimer le temps réel** d’un parcours, évaluations et expériences pro comprises.
- **Anticiper les blocages** avant qu’ils arrivent : prérequis manquants, projets où les évaluateurs sont rares, échéances d’alumnisation ratées.
- **Optimiser le rythme** : l’app propose un ordre de projets qui tient les échéances d’alumnisation, sans toucher aux contrats. Un cadenas entre deux projets les garde collés : ils bougent ensemble partout.
- **Revenir en arrière** : annuler, rétablir et historique des 60 dernières modifications.

## Comment ça marche

### Le parcours

Glisse les projets du catalogue (à gauche) dans des **phases** (au centre). Chaque phase montre sa durée, l’XP gagnée et le niveau atteint à la fin. Les phases se réordonnent avec la poignée ⠿ ou les flèches.

Le **bilan** (à droite) suit le niveau projeté, l’avancement de chaque titre RNCP que tu vises et liste tout ce qui coince.

Une page **Calendrier**, façon Google Agenda, place tout ça dans le temps : quand commencer chaque projet, quand le rendre (passage en évals) et quand il devrait être validé, tes expériences pro, le début de chaque phase et les échéances d’alumnisation. Chaque projet y a deux parties : la **réalisation** (barre pleine) puis les **évaluations** (en pointillés, 4 jours par défaut, réglable). Le projet suivant commence dès que le précédent est rendu, pendant ses évaluations, y compris d’une phase à l’autre. Le panneau **Points de correction** prévoit, à chaque rendu, les points qu’il te restera et ceux à gagner en corrigeant. Un **objectif RNCP** (dans le Bilan : un titre et la date à laquelle tu le veux) compresse les projets placés avant que le titre soit complet, juste assez pour tenir la date et jusqu’à la moitié de leur durée au plus. Sur chaque carte, tu choisis « pas compressible », « compressible » ou « à compresser en premier » (deux fois plus). Un projet compressé est signalé avec les heures par semaine qu’il demande, en rouge sous 60 % de sa durée. Si même la compression maximale ne suffit pas, le Bilan dit pourquoi (niveau jamais atteint, expérience pro qui finit trop tard) ou donne la meilleure date possible. L’entrée **Emploi hors RNCP** du catalogue (filtre « Expérience pro ») s’ajoute au parcours autant de fois que nécessaire : un CDI qui continue après les expériences pro, un job étudiant… Chaque copie a son nom, son contrat (CDI, CDD, intérim, freelance), son rythme et sa durée (vide = sans fin), mais pas de note ni d’XP : elle ne compte ni pour les titres ni pour l’alumnisation et réduit seulement tes heures d’école pendant qu’elle court. Plusieurs contrats en même temps se cumulent, et les combinaisons irréalistes sont signalées : alternance avec un CDI, CDD ou intérim, deux alternances ou deux temps pleins, plus de 48 h/sem de travail au total. Les expériences pro vivent sur leur propre piste, à côté des phases : elles s’enchaînent dans l’ordre où elles sont rangées dans le parcours (chacune commence avec sa phase, au plus tôt quand la précédente se termine) et leurs dates se recalculent dès que tu les déplaces ou changes une durée ; dans le calendrier, en glisser une avant une autre échange leurs places. Les emplois hors RNCP gardent leurs propres dates, et pendant qu’il court, tes heures pour l’école sont celles du contrat. Un projet peut donc se faire pendant un stage ou à cheval sur deux contrats : sa durée suit le rythme jour par jour (le détail dans le calendrier indique les contrats traversés et la moyenne d’heures). Une phase qui ne contient qu’un contrat ne repousse plus les phases suivantes. Les dates d’une phase vont du premier début à la dernière fin de ce qu’elle contient ; elles sont indicatives et ne se modifient pas directement ; pour laisser un trou (vacances), change le début du premier projet qui suit. Une phase avec une expérience pro s’affiche en deux colonnes : projets d’un côté, expériences pro de l’autre. Le bouton **À faire** de l’en-tête résume les prochaines étapes dans l’ordre (commencer, rendre, passer les évaluations, contrats, alertes d’alumnisation), avec un badge rouge quand quelque chose est à faire maintenant ou en retard. Le calendrier commande : tout s’y déplace à la souris (glisser une barre déplace un projet ou une expérience pro ; tirer son bord droit change la fin), et un projet déposé à une date passe dans la phase qui couvre cette date, rangé dans l’ordre chronologique. Un prérequis ne fixe que l’ordre des rendus : tu peux commencer un projet avant que le précédent soit validé, seul un rendu prévu avant celui d’un prérequis est signalé. Le calendrier et le parcours partagent les mêmes dates : la ligne de dates sous chaque projet du parcours ouvre le même éditeur que le calendrier ; un projet en retard décale les phases suivantes. Un clic sur un projet ou une expérience pro permet d’en changer la date de début, et pour un projet sa date de fin prévue, plus tôt ou plus tard que l’estimation (retard) ; les projets suivants de la phase s’enchaînent à partir de là. Un projet commencé qui n’est pas rendu à la date estimée passe automatiquement en retard, et un projet « Terminé » garde sa date de fin réelle. Six vues : mois, année (12 mini-calendriers), frise des 12 mois, frise sur un nombre de mois au choix, frise « jusqu’à la fin » (jusqu’au dernier projet ou contrat prévu), toutes en années civiles « fixe » ou à partir du mois en cours « relatif », et agenda ; export `.ics` pour l’importer dans Google Agenda, Apple Calendrier ou Outlook.

Une page **Graphe** montre les dépendances entre projets, en 2D ou en 3D, groupées par thème.

### Ton point de départ

La page **Aide** propose des visites guidées sur la vraie app (ce que tu y essaies peut être annulé à la fin), deux démos à manipuler et une FAQ avec recherche.

Les **Réglages** sont en six onglets : Mon profil (niveau actuel, projets déjà validés), Titres et notes, Mon temps, Évaluations, Alumnisation et Repartir de zéro. Aucun titre n’est sélectionné au départ. « Repartir de zéro » remet tout à blanc ; l’état précédent reste dans Sauvegardes.

### Les titres RNCP

- RNCP 6 · Développement applicatif
- RNCP 6 · Développement web et mobile
- RNCP 7 · Architecture des systèmes (Kernel)
- RNCP 7 · Architecture des bases de données et data (IA & Data)

Les projets qui ne comptent pour aucun titre apparaissent avec une teinte différente (filtre « Hors RNCP ») : ils rapportent quand même de l’XP.

### Les règles prises en compte

- **Notes et bonus** : tu choisis une note par défaut (100 à 125 %). Un projet sans partie bonus reste plafonné à 100 %, d’après les notes réellement obtenues sur l’intra.
- **Temps** : heures de projet + évaluations (3 par défaut, ×2 pour celles que tu fais pour gagner des points), réparties sur tes heures disponibles par semaine.
- **Avancement et difficulté** : chaque projet du parcours peut être « pas commencé », « en cours » (avec le % déjà fait), « plus que les évals » (avec le nombre restant) ou « terminé » (avec sa date) ; seules les heures restantes comptent. Un coefficient de difficulté (×1,5 pour un projet qui te fait peur, ×0,75 pour un projet facile) ajuste les heures à ton profil.
- **Points de correction** : 5 au maximum en réserve. Indique combien tu en as aujourd’hui : l’app te prévient s’il t’en manque pour tes prochaines soutenances, et dit combien il faudra en gagner pendant chaque phase.
- **Expériences pro** : stage, CDD, CDI ou alternance, à temps plein, partiel ou en semaines alternées. Les projets de groupe pendant un temps plein sont signalés.
- **Tension des évaluations** : pour évaluer un projet, il faut avoir validé celui d’avant. L’app compare le nombre d’évaluateurs possibles sur le campus au nombre d’étudiants inscrits dessus, et signale les projets où trouver des évaluations risque d’être long. Sans chiffres, il se base sur la profondeur du projet dans sa branche.
- **Alumnisation** (règles du 1er janvier 2027) : tout part de la date de validation du tronc commun. 3 mois de pause, niveau 10 à 9 mois, puis un niveau tous les 6 mois jusqu’au 17 ; un projet validé au moins tous les 8 mois ; fin 4,5 ans après le tronc commun, sans report possible. Tronc commun validé avant le 1er octobre 2026 : pas de pause, le niveau suivant est dû le 1er juillet 2027, puis un tous les 6 mois. Une expérience pro met en attente les échéances qui tombent pendant le contrat ou dans les 60 jours après ; chaque évaluation bonus ajoute 3 jours. Chaque phase signale les échéances ratées. À recouper avec [alumnization.42.fr](https://alumnization.42.fr).

## Limites

- Les données (projets, XP, durées, bonus, évaluateurs) viennent de l’API de l’intra à une date donnée : elles peuvent avoir bougé depuis.
- Les chiffres d’évaluateurs sont mesurés sur un seul campus (indiqué dans l’app). Sur un autre campus, prends-les comme un ordre de grandeur.
- Les durées sont des estimations : fais confiance à ton propre rythme.
- Ce n’est pas un outil officiel de 42. En cas de doute, l’intra et le bocal ont le dernier mot.

## Développement

Svelte 5 + Vite, compilé en un seul fichier `index.html` statique publié sur GitHub Pages ([cursus.elouann.dev](https://cursus.elouann.dev)). Pour lancer le projet, mettre à jour les données depuis l’API 42 ou comprendre les choix de modélisation : [DEVELOPER.md](DEVELOPER.md).
