<script>
  // One place for every setting: who you are, what you aim for, how marks count, how much time you have.
  import { TITLES, LABEL, LEVELS, RUSH, lvOf, fmt } from "../lib/catalog.js";
  import { S, DEFAULT_TIME, curXp, baseLevel, rushGain, setCoreDone, resetAll } from "../lib/state.svelte.js";
  import { toast, ui } from "../lib/model.svelte.js";
  import { finalXp } from "../lib/rules.js";
  import { M } from "../lib/model.svelte.js";
  import { RULES, regimeOf, parseDay } from "../lib/alumnization.js";
  import { dayTxt } from "../lib/alumni.js";
  import { say } from "../lib/history.svelte.js";
  import Setting from "./Setting.svelte";
  import AlumniTrack from "./AlumniTrack.svelte";

  // level as on the intra: whole level + completion % of the next one
  const lvInt = $derived(Math.floor(baseLevel()));
  const lvPct = $derived(Math.round((baseLevel() - Math.floor(baseLevel())) * 100));
  const setLevel = (i, p) => {
    const n = Math.min(29, Math.max(0, Math.floor(Number(i) || 0))), q = Math.min(99, Math.max(0, Math.round(Number(p) || 0)));
    S.level = +(n + q / 100).toFixed(2);
  };
  const finalLv = $derived(lvOf(finalXp()));
  const targets = $derived(new Set(S.tracked.map(id => TITLES.find(t => t.id === id).level)));
  const rows = LEVELS.slice(0, -1).map((xp, lv) => ({ lv, xp, next: LEVELS[lv + 1] - xp }));
  let confirmReset = $state(false);
  function reset() {
    say("Tout remis à zéro");
    resetAll();
    confirmReset = false;
    ui.dialog = null;
    toast("Tout est remis à zéro · l’ancien parcours et ton profil sont dans Sauvegardes");
  }
  const toggle = id => (S.tracked = S.tracked.includes(id) ? S.tracked.filter(x => x !== id) : [...S.tracked, id]);

  const TABS = [["profile", "Mon profil"], ["goals", "Titres et notes"], ["time", "Mon temps"], ["evals", "Évaluations"], ["alumni", "Alumnisation"], ["reset", "Repartir de zéro"]];
  const tab = $derived(TABS.some(t => t[0] === ui.settingsTab) ? ui.settingsTab : "profile");
  const T = S.time;
  // number fields: kept inside their bounds, back to the default when emptied
  const num = (obj, key, min, max, def) => e => {
    const n = Number(e.target.value);
    obj[key] = e.target.value === "" || !Number.isFinite(n) ? def : Math.min(max, Math.max(min, Math.round(n)));
    e.target.value = obj[key] ?? "";
  };
  const time = (key, min, max) => num(T, key, min, max, DEFAULT_TIME[key]);
  const evalH = $derived((T.evals * T.evalMin * (T.give ? 2 : 1)) / 60);
  const h1 = n => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  const al = $derived(M.alumni);
  const transition = $derived(al?.regime === "transition");
</script>

<h3>Réglages</h3>

<div class="lay">
  <nav aria-label="Rubriques des réglages">
    {#each TABS as [k, l]}
      <button type="button" aria-current={tab === k ? "true" : undefined} onclick={() => (ui.settingsTab = k)}>{l}{#if k === "alumni" && al?.missing}<i title="Date à renseigner"></i>{/if}</button>
    {/each}
  </nav>

  <div class="pane">
  {#if tab === "profile"}
    <p class="note">Ton point de départ : tout ce que l’app projette (niveau, titres, échéances) part de là.</p>
    <div class="line">
      <span class="t"><b>Niveau actuel</b><small>Comme sur ton profil intra : le niveau, puis le pourcentage vers le suivant. Soit {fmt(curXp())} XP.</small></span>
      <span class="lv"><input class="mono" type="number" min="0" max="29" step="1" aria-label="Niveau" value={lvInt} onchange={e => setLevel(e.target.value, lvPct)}>
        <input class="mono" type="number" min="0" max="99" step="1" aria-label="Pourcentage du niveau suivant" value={lvPct} onchange={e => setLevel(lvInt, e.target.value)}> %</span>
    </div>
    <div class="line">
      <span class="t"><b>Tronc commun</b><small>Validé : ses projets disparaissent du catalogue. Sinon, ils sont en tête de liste et tu peux les planifier.</small></span>
      <button type="button" class="switch" class:on={S.coreDone} aria-pressed={S.coreDone}
        onclick={() => { setCoreDone(!S.coreDone); if (S.coreDone && S.catFilter === "core") S.catFilter = ""; }}>
        <span class="sw" aria-hidden="true"></span>{S.coreDone ? "Validé" : "Pas encore validé"}
      </button>
    </div>
    {#if S.coreDone}
      <Setting name="Validé le" required={!S.alumni.cc && S.alumni.on}>
        {#snippet hint()}Date de la quête « Common Core » sur l’intra. Elle fixe toutes tes échéances d’alumnisation.{/snippet}
        <input type="date" bind:value={S.alumni.cc}>
      </Setting>
    {/if}
    <div class="line"><span class="t"><b>Projets déjà validés</b><small>Coche-les avec ✓ dans le catalogue : ils comptent alors pour tes titres RNCP et tes prérequis.</small></span></div>
    <details class="xp" ontoggle={e => e.currentTarget.open && e.currentTarget.querySelector("tr.start")?.scrollIntoView({ block: "center", behavior: "smooth" })}>
  <summary>Voir le tableau d’XP</summary>
  <div class="tbl">
    <table>
      <thead><tr><th>Niveau</th><th>XP totale</th><th>XP pour le suivant</th><th></th></tr></thead>
      <tbody>
        {#each rows as r (r.lv)}
          <tr class:start={r.lv === lvInt} class:end={r.lv === Math.floor(finalLv)} class:target={targets.has(r.lv)}>
            <td class="mono">{r.lv}</td><td class="mono">{fmt(r.xp)}</td><td class="mono">{fmt(r.next)}</td>
            <td class="tagc">{#if r.lv === lvInt}<span class="pill info">départ {lvPct} %</span>{/if}{#if r.lv === Math.floor(finalLv)} <span class="pill good">projeté</span>{/if}{#if targets.has(r.lv)} <span class="pill warn">titre RNCP</span>{/if}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</details>

  {:else if tab === "goals"}
    <p class="note">Ce que tu vises, et la note sur laquelle compter pour l’XP.</p>
    <div class="line col">
      <span class="t"><b>Titres RNCP visés</b><small>Le Bilan suit ce qu’il te manque pour chacun, et le catalogue met en avant les projets utiles. Tu peux en choisir plusieurs.</small></span>
      <div class="titles">
        {#each TITLES as t (t.id)}
          <button type="button" class="title" aria-pressed={S.tracked.includes(t.id)} onclick={() => toggle(t.id)}>
            <b>{LABEL[t.id][0]}</b> {LABEL[t.id][1]}
          </button>
        {/each}
      </div>
    </div>
    <Setting name="Note que tu vises d’habitude">
      {#snippet hint()}Plus la note est haute, plus le projet rapporte d’XP. Les projets sans bonus restent à 100 %. Tu peux changer la note projet par projet dans le parcours.{/snippet}
      <select bind:value={S.mark}>{#each [100, 105, 110, 115, 120, 125] as m}<option value={m}>{m} %</option>{/each}</select>
    </Setting>
    <div class="line">
      <span class="t"><b>Rushes</b><small>Ta note actuelle, puis celle que tu vises ({RUSH.max} % maximum). Seul l’écart rapporte de l’XP : {fmt(RUSH.xp)} XP pour 100 %.
        {#if S.rush.goal === null}Laisse la note visée vide si tu n’en prévois pas.{:else if rushGain() > 0}<b class="gain">{S.rush.now ?? 0} → {S.rush.goal} % : +{fmt(rushGain())} XP</b>, ajoutés au niveau projeté.{:else}Note visée déjà atteinte : rien à gagner.{/if}</small></span>
      <span class="lv"><input class="mono" type="number" min="0" max={RUSH.max} step="1" placeholder="0" aria-label="Note actuelle aux Rushes" value={S.rush.now ?? ""} onchange={num(S.rush, "now", 0, RUSH.max, null)}>
        → <input class="mono" type="number" min="0" max={RUSH.max} step="1" placeholder="—" aria-label="Note visée aux Rushes" value={S.rush.goal ?? ""} onchange={num(S.rush, "goal", 0, RUSH.max, null)}> %</span>
    </div>
    <Setting name="Un projet peut compter deux fois">
      {#snippet hint()}Certains projets sont dans deux catégories d’un même titre. Décoché (prudent) : chacun ne remplit qu’une catégorie. Coché : il remplit les deux.{/snippet}
      <input type="checkbox" checked={!!S.dbl} onchange={e => (S.dbl = e.target.checked ? 1 : 0)}>
    </Setting>

  {:else if tab === "time"}
    <p class="note">Ces heures donnent la durée de chaque projet, donc toutes les dates du parcours et du calendrier.</p>
    <Setting name="Début du parcours">
      {#snippet hint()}Le mois où commence ta première phase.{/snippet}
      <input type="month" bind:value={T.start}>
    </Setting>
    <Setting name="Temps pour l’école, en temps normal" unit="h/sem">
      {#snippet hint()}Quand tu n’as pas de contrat. À ce rythme, un projet de 100 h prend {h1(100 / T.hpw)} semaines.{/snippet}
      <input type="number" min="5" max="80" value={T.hpw} onchange={time("hpw", 5, 80)}>
    </Setting>
    <Setting name="Temps pour l’école, pendant un temps plein" unit="h/sem">
      {#snippet hint()}Ce qu’il te reste le soir et le week-end. Le même projet de 100 h prend alors {T.freeH ? `${h1(100 / T.freeH)} semaines` : "un temps infini"}. C’est la valeur de départ, modifiable sur chaque contrat.{/snippet}
      <input type="number" min="0" max="40" value={T.freeH} onchange={time("freeH", 0, 40)}>
    </Setting>

  {:else if tab === "evals"}
    <p class="note">Après chaque rendu, il faut passer des évaluations, et chacune coûte un point de correction.</p>
    <div class="recap">Avec ces réglages, chaque projet coûte <b>{T.evals} point{T.evals > 1 ? "s" : ""}</b>, <b>{h1(evalH)} h</b> d’évaluations, et reste <b>{T.evalDays} jour{T.evalDays > 1 ? "s" : ""}</b> en évals pendant que tu commences le suivant.</div>
    <Setting name="Points de correction aujourd’hui" unit="points">
      {#snippet hint()}Le nombre affiché sur ton profil intra. Vide : l’app suppose que tu en as {T.maxPts ?? 5}. Le calendrier prévoit ensuite combien en gagner avant chaque rendu.{/snippet}
      <input type="number" min="0" max={T.maxPts ?? 5} placeholder={T.maxPts ?? 5} value={T.pts ?? ""} onchange={num(T, "pts", 0, T.maxPts ?? 5, null)}>
    </Setting>
    <Setting name="Maximum de points en réserve" unit="points">
      {#snippet hint()}Au-delà, corriger ne rapporte plus rien. De quoi couvrir {Math.floor((T.maxPts ?? 5) / T.evals)} projet{Math.floor((T.maxPts ?? 5) / T.evals) > 1 ? "s" : ""} d’avance.{/snippet}
      <input type="number" min="1" max="20" value={T.maxPts ?? 5} onchange={time("maxPts", 1, 20)}>
    </Setting>
    <Setting name="Évaluations par projet" unit="évals">
      {#snippet hint()}Combien d’étudiants doivent te corriger pour valider.{/snippet}
      <input type="number" min="1" max="6" value={T.evals} onchange={time("evals", 1, 6)}>
    </Setting>
    <Setting name="Du rendu à la dernière évaluation" unit="jours">
      {#snippet hint()}Le temps de trouver des créneaux. C’est la partie en pointillés du calendrier.{/snippet}
      <input type="number" min="1" max="30" value={T.evalDays} onchange={time("evalDays", 1, 30)}>
    </Setting>
    <Setting name="Durée d’une évaluation" unit="min">
      {#snippet hint()}Attente et mise en place comprises.{/snippet}
      <input type="number" min="15" max="180" step="5" value={T.evalMin} onchange={time("evalMin", 15, 180)}>
    </Setting>
    <Setting name="Compter le temps passé à corriger les autres">
      {#snippet hint()}Pour gagner tes points, tu corriges autant que tu te fais corriger. Coché : ces heures s’ajoutent aux projets.{/snippet}
      <input type="checkbox" bind:checked={T.give}>
    </Setting>

  {:else if tab === "alumni"}
    <p class="note">Pour rester étudiant après le tronc commun, il faut avancer régulièrement. Donne tes dates : l’app calcule les échéances et vérifie ton parcours.</p>
    {#if S.alumni.on}
      {#if al && !al.missing}
        <div class="recap">
          <AlumniTrack cc={al.cc} end={al.end} breakEnd={al.breakEnd} deadlines={al.deadlines} contracts={al.contracts} planEnd={al.planEnd} xp={al.xpFirst.limit} />
          <ul class="sum">
            {#if al.deadlines[0]}<li><b>Niveau {al.deadlines[0].target}</b> avant le {dayTxt(al.deadlines[0].date)}, puis un niveau tous les 6 mois jusqu’au {M.alumni.deadlines.at(-1).target}</li>{:else}<li>Plus d’échéance de niveau</li>{/if}
            <li><b>Prochain projet</b> validé avant le {dayTxt(al.xpFirst.limit)} (8 mois maximum entre deux)</li>
            <li><b>Fin du cursus</b> le {dayTxt(al.end)}, 4,5 ans après ton tronc commun</li>
          </ul>
        </div>
      {/if}
      <Setting name="Tronc commun validé le" required={!S.alumni.cc && !al?.guessed}>
        {#snippet hint()}La date de la quête « Common Core » sur l’intra, pas celle de ft_transcendence. {#if !S.alumni.cc && al?.guessed}Vide : estimé au {dayTxt(al.cc)} d’après ton parcours.{:else if transition}Avant octobre 2026 : pas de pause, première échéance le 1er juillet 2027 au plus tôt.{/if}{/snippet}
        <input type="date" bind:value={S.alumni.cc}>
      </Setting>
      <Setting name="Dernier projet validé le">
        {#snippet hint()}Chaque projet validé relance les 8 mois. Vide : le compteur part du tronc commun.{/snippet}
        <input type="date" bind:value={S.alumni.lastXp}>
      </Setting>
      {#if transition}
        <Setting name="Niveau au 1er janvier 2027">
          {#snippet hint()}Ta première échéance est le niveau juste au-dessus. Vide : {al.levelRef.toFixed(2)}, d’après ton niveau actuel et ton parcours.{/snippet}
          <input type="number" min="0" max="25" step="0.01" placeholder={al.levelRef.toFixed(2)} value={S.alumni.level ?? ""}
            onchange={e => { const n = Number(e.target.value); S.alumni.level = e.target.value === "" || !Number.isFinite(n) ? null : Math.min(25, Math.max(0, n)); }}>
        </Setting>
      {/if}
      <Setting name="Évaluations bonus prévues" unit="par niveau">
        {#snippet hint()}Corriger sans gagner de point contre 3 jours de plus sur l’échéance. {S.alumni.bonus ? `Tu gagnes ${S.alumni.bonus * RULES.bonusDays} jours par niveau.` : ""} 5 par niveau et 30 au total maximum.{/snippet}
        <input type="number" min="0" max="5" value={S.alumni.bonus} onchange={num(S.alumni, "bonus", 0, 5, 0)}>
      </Setting>
      <Setting name="Évaluations bonus déjà faites" unit="sur 30">
        {#snippet hint()}Elles repoussent déjà tes échéances de 3 jours chacune.{/snippet}
        <input type="number" min="0" max="30" value={S.alumni.bonusDone} onchange={num(S.alumni, "bonusDone", 0, 30, 0)}>
      </Setting>
      <p class="note">Tes contrats viennent du parcours : ajoute-y tes expériences pro, elles mettent les échéances en attente. Pour vérifier, compare avec le <a href="https://alumnization.42.fr/" target="_blank" rel="noopener">simulateur officiel</a>. Un report accordé par ton campus (Pushback) n’est pas pris en compte.</p>
    {/if}
    <Setting name="Ne pas vérifier l’alumnisation">
      {#snippet hint()}Pour les étudiants de 42Next : leurs règles ne sont pas encore connues.{/snippet}
      <input type="checkbox" checked={!S.alumni.on} onchange={e => (S.alumni.on = !e.target.checked)}>
    </Setting>

  {:else}
    <section class="danger">
  
  {#if !confirmReset}
    <div class="row">
      <button type="button" class="btn small" onclick={() => (confirmReset = true)}>Tout réinitialiser</button>
      <span class="note">Niveau, projets validés, titres, parcours et réglages reviennent à zéro.</span>
    </div>
  {:else}
    <div class="row">
      <button type="button" class="btn small bad" onclick={reset}>Oui, tout effacer</button>
      <button type="button" class="btn ghost small" onclick={() => (confirmReset = false)}>Annuler</button>
      <span class="note">Une copie (parcours + profil) est gardée dans Sauvegardes pour revenir en arrière.</span>
    </div>
  {/if}
</section>
  {/if}
  </div>
</div>

<style>
  h3 { font-size: 22px }
  .lay { display: grid; grid-template-columns: 168px minmax(0, 1fr); gap: 24px; min-height: 430px; align-items: start }
  nav { display: grid; gap: 2px; position: sticky; top: 0 }
  nav button { display: flex; align-items: center; justify-content: space-between; border: 0; background: none; text-align: left; padding: 7px 12px; border-radius: var(--r-sm); font-size: 13.5px; color: var(--muted) }
  nav button:hover { background: var(--sunk); color: var(--fg) }
  nav button[aria-current] { background: var(--accent-soft); color: var(--accent); font-weight: 550 }
  nav i { width: 8px; height: 8px; border-radius: 50%; background: var(--warn) }
  @media (max-width: 640px) { .lay { grid-template-columns: minmax(0, 1fr); gap: 12px } nav { display: flex; flex-wrap: wrap } }
  .pane { display: grid; min-width: 0 }
  small .gain { font-size: inherit; color: var(--accent) }
  .pane > .note { padding-bottom: 12px }
  .line { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px 20px; align-items: center; padding: 11px 0; border-top: 1px solid var(--line) }
  .line.col { grid-template-columns: 1fr; gap: 10px }
  @media (max-width: 560px) { .line { grid-template-columns: 1fr } }
  .t { display: grid; gap: 1px }
  .t b { font-size: 13.5px; font-weight: 550 }
  .t small { font-size: 12.5px; line-height: 1.45; color: var(--muted) }
  .recap { background: var(--accent-soft); border-radius: var(--r-sm); padding: 10px 14px; font-size: 13px; margin-bottom: 12px }
  .sum { margin: 10px 0 0; padding-left: 18px; display: grid; gap: 2px }
  .note a { color: var(--accent) }
  .bad { background: var(--bad-bg); color: var(--bad); border-color: color-mix(in srgb, var(--bad) 40%, transparent) }
  .row { display: flex; flex-wrap: wrap; gap: 10px 22px; align-items: center }
  .lv { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center }
  .lv input { width: 64px }
  .xp { padding: 11px 0; border-top: 1px solid var(--line) }
  .xp summary { cursor: pointer; font-size: 13px; color: var(--accent); width: fit-content }
  .tbl { max-height: 300px; overflow: auto; margin-top: 8px; border: 1px solid var(--line); border-radius: var(--r-sm) }
  table { width: 100%; border-collapse: collapse; font-size: 12.5px }
  th { position: sticky; top: 0; background: var(--sunk); text-align: right; font-weight: 500; color: var(--muted); padding: 6px 10px }
  td { text-align: right; padding: 4px 10px; border-top: 1px solid var(--line) }
  th:first-child, td:first-child { text-align: left }
  .tagc { text-align: left; white-space: nowrap }
  tr.start td { background: var(--accent-soft) }
  tr.end td { background: var(--good-bg) }
  .titles { display: flex; flex-wrap: wrap; gap: 8px }
  .title { border: 1px solid var(--line); background: var(--surface); border-radius: 999px; padding: 6px 14px; font-size: 13px; color: var(--muted); transition: all .2s var(--ease) }
  .title b { font-weight: 600 }
  .title[aria-pressed="true"] { background: var(--accent-soft); border-color: transparent; color: var(--accent) }
  .switch { display: inline-flex; align-items: center; gap: 8px; border: 1px solid var(--line); background: var(--surface); color: var(--muted);
    border-radius: 999px; padding: 5px 14px 5px 6px; font-size: 13px; transition: all .2s var(--ease) }
  .sw { width: 30px; height: 17px; border-radius: 999px; background: var(--line); position: relative; transition: background .2s var(--ease) }
  .sw::after { content: ""; position: absolute; top: 2px; left: 2px; width: 13px; height: 13px; border-radius: 50%; background: var(--surface); transition: transform .2s var(--ease) }
  .switch.on { color: var(--good); border-color: color-mix(in srgb, var(--good) 35%, var(--line)); background: var(--good-bg) }
  .switch.on .sw { background: var(--good) }
  .switch.on .sw::after { transform: translateX(13px) }
</style>
