// FAQ of the help page. `tour`: [tour id, step] shown by « Montre-moi »; `tab`: settings tab to open.
export const FAQ = [
  ["Bien démarrer", [
    { q: "Par où commencer ?", a: ["Ouvre Réglages → Mon profil et indique ton niveau et la date de validation de ton tronc commun. Règle ensuite tes heures par semaine dans Mon temps.", "Ajoute ensuite des projets depuis le catalogue : le parcours est vide au départ."], tab: "profile" },
    { q: "Je n’ai pas fini le tronc commun, l’app me sert quand même ?", a: ["Oui. Laisse « Tronc commun » sur « Pas encore validé » : ses projets restent dans le catalogue et tu peux les planifier.", "Si ft_transcendence est dans ton parcours, l’app estime la date de fin du tronc commun, donc tes échéances d’alumnisation."], tab: "profile" },
    { q: "Comment indiquer ce que j’ai déjà validé ?", a: ["Clique sur ✓ sur la carte du projet, dans le catalogue. Il compte alors pour tes titres et tes prérequis. Il n’ajoute pas d’XP au niveau que tu as saisi, puisque ton niveau actuel le contient déjà."], tour: ["build", 1] },
    { q: "Est-ce un outil officiel du 42 ?", a: ["Non. Les projets, l’XP et les durées viennent de l’intra à une date donnée (affichée en bas du Bilan) et ont pu changer depuis. Pour une décision importante, vérifie sur l’intra ou avec ton campus."] },
  ]],
  ["Construire le parcours", [
    { q: "C’est quoi une phase ?", a: ["Un groupe de projets faits à la suite. La phase suivante commence dès le dernier rendu de la précédente. Tu peux la renommer et la déplacer.", "Ses dates sont indicatives : elles vont du premier début à la dernière fin de ce qu’elle contient. Pour les changer, change celles de ses projets ou de ses expériences pro."], tour: ["discover", 1] },
    { q: "Puis-je commencer un projet avant d’avoir validé son prérequis ?", a: ["Oui. Un prérequis fixe seulement l’ordre des rendus. L’app te prévient si un projet serait rendu avant son prérequis."], tour: ["build", 4] },
    { q: "Pourquoi une ligne est rouge ou orange ?", a: ["Rouge : quelque chose bloque (prérequis absent, niveau trop bas, contrats incompatibles). Orange : à surveiller (projet de groupe pendant un temps plein, évaluateurs rares…). Le motif est écrit sous la ligne."], tour: ["build", 4] },
    { q: "Le projet va me prendre plus de temps que prévu, comment faire ?", a: ["Monte le « diff. » de sa ligne : ×1,5 ajoute la moitié du temps en plus. Tu peux aussi choisir sa date de fin directement."], tour: ["build", 3] },
    { q: "« Vider » efface-t-il mon travail ?", a: ["Une copie part d’abord dans Sauvegardes, sous « Sauvegarde auto ». Il n’y en a qu’une à la fois : enregistre ton parcours sous un nom si tu y tiens."], tour: ["save", 0] },
  ]],
  ["Dates et calendrier", [
    { q: "D’où viennent les dates ?", a: ["Des heures du projet divisées par tes heures disponibles, jour par jour. Pendant un contrat, ce sont les heures que ce contrat te laisse."], tab: "time" },
    { q: "Pourquoi deux projets se chevauchent-ils ?", a: ["Le second commence dès que le premier est rendu, pendant ses évals. C’est la partie en pointillés de la barre."], tour: ["dates", 1] },
    { q: "Pourquoi un projet est-il « en retard » ?", a: ["Sa date de rendu estimée est passée. Mets son avancement à jour (« plus que les évals » ou « terminé ») ou change sa date : le reste se recale."], tour: ["dates", 0] },
    { q: "Mon agenda se met-il à jour tout seul après l’export ?", a: ["Non, le fichier .ics est une copie du parcours à un instant donné. Réexporte-le après un changement."], tour: ["dates", 4] },
  ]],
  ["Évaluations et points", [
    { q: "Comment sont prévus les points de correction ?", a: ["Chaque éval reçue coûte un point. L’app part de tes points actuels et suit chaque rendu dans l’ordre : ce qui reste sert au projet suivant, ce qui manque est à gagner en corrigeant."], tour: ["evals", 0] },
    { q: "C’est quoi des « évals tendues » ?", a: ["Peu de gens peuvent corriger ce projet, car il faut avoir validé celui d’avant. Prévois plus de temps pour trouver des créneaux. Les chiffres viennent d’un seul campus : prends-les comme un ordre de grandeur."] },
  ]],
  ["Titres RNCP", [
    { q: "Où sont les Rushes ?", a: ["Dans Réglages → Titres et notes. Donne ta note actuelle et celle que tu vises : l’écart s’ajoute à ton niveau projeté. Comme ils n’ont pas de date, ils ne comptent pas dans le niveau affiché phase par phase."], tab: "goals" },
    { q: "Comment savoir ce qu’il me manque pour un titre ?", a: ["Choisis-le dans Réglages → Titres et notes. Le Bilan affiche alors le niveau, les expériences pro et les projets manquants par catégorie."], tab: "goals" },
    { q: "Quand mon titre sera-t-il débloqué ?", a: ["Le jour marqué ★ dans le calendrier : niveau, expériences pro et projets par catégorie sont alors tous validés. La colonne de droite donne la date de chaque titre visé, ou ce qu’il manque. Les événements pédagogiques ne sont pas suivis par l’app."] },
    { q: "Que veut dire « compressé » ?", a: ["Tu as fixé une date pour un titre et le parcours finissait trop tard. L’app raccourcit les projets, jusqu’à la moitié de leur durée : il faut donc y passer plus d’heures par semaine. Sur chaque ligne, tu choisis ceux à compresser en premier ou pas du tout."], tour: ["rncp", 2] },
    { q: "Pourquoi un projet ne compte-t-il que dans une catégorie ?", a: ["C’est l’hypothèse prudente. L’app choisit la répartition qui remplit le plus de catégories. Tu peux autoriser le double comptage dans les réglages."], tab: "goals" },
  ]],
  ["Expériences pro", [
    { q: "Quel effet a un stage ou une alternance ?", a: ["Il réduit tes heures pour l’école, donc allonge les projets faits en même temps. Il compte pour les titres RNCP et met les échéances d’alumnisation en attente."] },
    { q: "Comment sont fixées les dates de mes stages ?", a: ["Elles suivent l’ordre du parcours : une expérience pro commence avec sa phase, ou à la fin de la précédente si elle n’est pas terminée. Déplace-la ou change sa durée, les dates suivantes se recalculent.", "Dans le calendrier, tu peux la glisser à une autre date. Si elle passe avant une autre, leur ordre change aussi dans le parcours."] },
    { q: "Et un job étudiant ou un CDI hors cursus ?", a: ["Ajoute « Emploi hors RNCP » depuis le catalogue, autant de fois que nécessaire. Il prend des heures, mais ne compte ni pour les titres ni pour l’alumnisation."] },
  ]],
  ["Alumnisation", [
    { q: "C’est quoi, l’alumnisation ?", a: ["Le passage du statut d’étudiant à celui d’alumni. À partir du 1er janvier 2027, tu y passes si tu manques une échéance de niveau, si tu ne valides aucun projet pendant 8 mois, ou 4,5 ans après ton tronc commun."], tour: ["alumni", 0] },
    { q: "Quelle date de tronc commun donner ?", a: ["Celle où la quête « Common Core » a été validée sur ton profil intra, pas celle de ft_transcendence. Les 3 mois de pause, les niveaux et la fin des 4,5 ans partent tous de cette date."], tab: "alumni" },
    { q: "J’ai validé mon tronc commun avant 2027, quelles règles s’appliquent ?", a: ["Jusqu’au 1er janvier 2027, seule la règle des 8 mois compte. Ensuite :", "• Validé avant le 1er octobre 2026 : le niveau juste au-dessus de celui que tu avais au 1er janvier est dû le 1er juillet 2027, puis un tous les 6 mois. Si le calendrier normal te laisse plus de temps, c’est lui qui s’applique.", "• Validé à partir du 1er octobre 2026 : le calendrier normal, avec 3 mois de pause, puis le niveau 10 à 9 mois."], tab: "alumni" },
    { q: "Et si j’atteins un niveau en avance ?", a: ["Tu gardes l’avance : les échéances sont fixées depuis le départ, le temps gagné s’ajoute donc au niveau suivant."] },
    { q: "Que se passe-t-il au niveau 17 ?", a: ["Plus aucune échéance de niveau. Il reste la règle des 8 mois et la fin des 4,5 ans."] },
    { q: "Que change un contrat (stage, alternance, CDI du RNCP) ?", a: ["Une échéance qui tombe pendant le contrat, ou dans les 60 jours après, est vérifiée à la fin de ces 60 jours. Le compteur des 8 mois s’arrête aussi. La fin des 4,5 ans, elle, ne bouge pas."] },
    { q: "L’app peut-elle trouver un ordre qui tient mes échéances ?", a: ["Oui : « Optimiser » au-dessus du parcours. Tu choisis l’avance que tu veux garder, l’app propose un ordre et tu l’acceptes ou non.", "Elle ne déplace que les projets pas encore commencés et sans date imposée. Tes contrats gardent leurs dates. Si l’ordre ne suffit pas, elle indique combien d’heures par semaine il faudrait."], tour: ["alumni", 3] },
    { q: "Comment garder deux projets dans un ordre précis ?", a: ["Clique sur le cadenas entre deux projets qui se suivent. Pour deux projets éloignés, utilise « Ordres cadenassés » dans « Optimiser ».", "L’optimiseur garde alors le premier avant le second ; d’autres projets peuvent se glisser entre les deux. Toi, tu peux toujours les déplacer à la main : la carte te prévient si l’ordre n’est plus respecté."], tour: ["alumni", 3] },
    { q: "À quoi servent les évaluations bonus ?", a: ["Tu corriges sans gagner de point, et ton échéance de niveau recule de 3 jours. Maximum 5 par niveau et 30 en tout, soit 3 mois. Elles ne repoussent ni la règle des 8 mois ni la fin des 4,5 ans."], tab: "alumni" },
  ]],
  ["Mes données", [
    { q: "Puis-je annuler une modification ?", a: ["Oui, avec les deux flèches au-dessus du parcours et dans le calendrier, ou Ctrl/⌘ + Z. « Historique » liste les 60 dernières modifications : clique sur une étape pour y revenir."], tour: ["save", 2] },
    { q: "Où sont enregistrées mes données ?", a: ["Dans ce navigateur, sur cet appareil. Rien n’est envoyé. Si tu effaces les données du site, elles disparaissent : exporte une sauvegarde complète pour les garder."], tour: ["save", 1] },
    { q: "Comment passer sur un autre ordinateur ?", a: ["Sauvegardes → Sauvegarde complète .json, puis Importer sur l’autre. Le fichier contient le parcours affiché et ton profil. Les autres parcours enregistrés s’exportent un par un, avec leur bouton .json.", "Pour envoyer ton parcours à quelqu’un, choisis plutôt « Parcours seul » : ton niveau et tes projets validés n’y sont pas."], tour: ["save", 1] },
  ]],
];
