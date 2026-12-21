<script>
  // One place for every setting: who you are, what you aim for, how marks count, how much time you have.
  import { TITLES, LABEL, LEVELS, lvOf, fmt } from "../lib/catalog.js";
  import { S, curXp, baseLevel, planned, setCoreDone, resetAll } from "../lib/state.svelte.js";
  import { toast, ui } from "../lib/model.svelte.js";
  import { gainOf } from "../lib/rules.js";
  import TimeSettings from "./TimeSettings.svelte";
  import JobsSettings from "./JobsSettings.svelte";

  // level as on the intra: whole level + completion % of the next one
  const lvInt = $derived(Math.floor(baseLevel()));
  const lvPct = $derived(Math.round((baseLevel() - Math.floor(baseLevel())) * 100));
  const setLevel = (i, p) => {
    const n = Math.min(29, Math.max(0, Math.floor(Number(i) || 0))), q = Math.min(99, Math.max(0, Math.round(Number(p) || 0)));
    S.level = +(n + q / 100).toFixed(2);
  };
  const finalLv = $derived(lvOf(curXp() + planned().reduce((a, s) => a + gainOf(s), 0)));
  const targets = $derived(new Set(S.tracked.map(id => TITLES.find(t => t.id === id).level)));
  const rows = LEVELS.slice(0, -1).map((xp, lv) => ({ lv, xp, next: LEVELS[lv + 1] - xp }));
  let confirmReset = $state(false);
  function reset() {
    resetAll();
    confirmReset = false;
    ui.dialog = null;
    toast("Tout est remis à zéro · l’ancien parcours et ton profil sont dans Sauvegardes");
  }
  const toggle = id => (S.tracked = S.tracked.includes(id) ? S.tracked.filter(x => x !== id) : [...S.tracked, id]);
</script>

<h3>Réglages</h3>

<section>
  <h4>Mon profil</h4>
  <div class="row">
    <div class="lv">
      <label>Niveau <input class="mono" type="number" min="0" max="29" step="1" value={lvInt} onchange={e => setLevel(e.target.value, lvPct)}></label>
      <label>et <input class="mono" type="number" min="0" max="99" step="1" value={lvPct} onchange={e => setLevel(lvInt, e.target.value)}> %</label>
      <span class="muted mono">= {baseLevel().toFixed(2)} · {fmt(curXp())} XP</span>
    </div>
    <button type="button" class="switch" class:on={S.coreDone} aria-pressed={S.coreDone}
      onclick={() => { setCoreDone(!S.coreDone); if (S.coreDone && S.catFilter === "core") S.catFilter = ""; }}>
      <span class="sw" aria-hidden="true"></span>Tronc commun validé
    </button>
  </div>
  <p class="note">Les projets déjà faits se cochent avec ✓ dans le catalogue{S.coreDone ? "" : " (ceux du tronc commun sont en tête de liste)"}.</p>
</section>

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

<section>
  <h4>Titres visés</h4>
  <div class="titles">
    {#each TITLES as t (t.id)}
      <button type="button" class="title" aria-pressed={S.tracked.includes(t.id)} onclick={() => toggle(t.id)}>
        <b>{LABEL[t.id][0]}</b> {LABEL[t.id][1]}
      </button>
    {/each}
  </div>
</section>

<section>
  <h4>Calcul</h4>
  <div class="row">
    <label title="Appliquée à chaque projet, sauf ceux sans bonus qui restent plafonnés à 100 %. Modifiable projet par projet.">Note par défaut
      <select bind:value={S.mark}>{#each [100, 105, 110, 115, 120, 125] as m}<option value={m}>{m} %</option>{/each}</select>
    </label>
    <label title="Un même projet peut-il compter dans deux catégories du même titre ?">Catégories
      <select bind:value={S.dbl}>
        <option value={0}>sans double comptage</option>
        <option value={1}>double comptage autorisé</option>
      </select>
    </label>
  </div>
</section>

<section>
  <TimeSettings embedded />
</section>

<section id="jobs">
  <JobsSettings />
</section>

<section>
  <h4>Alumnisation</h4>
  <p class="note">Depuis le 1er janvier 2027 : 3 mois de pause après le tronc commun, puis un niveau à valider tous les 6 mois jusqu’au 17,
    un projet validé au moins tous les 8 mois, et 4,5 ans maximum. Les expériences pro mettent les compteurs en pause.
    Tes vraies échéances sont sur <a href="https://alumnization.42.fr/" target="_blank" rel="noopener">alumnization.42.fr</a>.</p>
  <label class="check"><input type="checkbox" bind:checked={S.alumni.on}> Vérifier mon parcours avec ces règles</label>
  {#if S.alumni.on}
    <div class="grid2">
      <label>Début du décompte <span class="hint">1er janv. 2027 ou ta date de Transcender</span>
        <input type="date" bind:value={S.alumni.ref}></label>
      <label>Dernier projet validé <span class="hint">pour la règle des 8 mois</span>
        <input type="date" bind:value={S.alumni.lastXp}></label>
      <label>Évals bonus par niveau <span class="hint">+3 jours chacune (5 max)</span>
        <input type="number" min="0" max="5" value={S.alumni.bonus} onchange={e => (S.alumni.bonus = Math.min(5, Math.max(0, Math.round(Number(e.target.value) || 0))))}></label>
      <label>Limite des 4,5 ans <span class="hint">optionnel, voir le simulateur</span>
        <input type="date" bind:value={S.alumni.end}></label>
    </div>
    <label class="check"><input type="checkbox" bind:checked={S.alumni.pause}> Compter les 3 mois de pause au début</label>
  {/if}
</section>

<section class="danger">
  <h4>Repartir de zéro</h4>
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

<style>
  h3 { font-size: 22px }
  .grid2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 16px }
  @media (max-width: 560px) { .grid2 { grid-template-columns: 1fr } }
  .grid2 label { display: flex; flex-direction: column; align-items: stretch; gap: 4px; font-size: 13px; font-weight: 500; text-align: left }
  .grid2 input { margin-top: auto; width: 100%; box-sizing: border-box }
  .hint { font-weight: 400; font-size: 11.5px; color: var(--muted) }
  .check { display: inline-flex; gap: 8px; align-items: center; font-size: 13.5px }
  .note a { color: var(--accent) }
  .bad { background: var(--bad-bg); color: var(--bad); border-color: color-mix(in srgb, var(--bad) 40%, transparent) }
  section { display: grid; gap: 10px; padding-top: 16px; border-top: 1px solid var(--line) }
  h4 { margin: 0; font: 600 12px var(--f-body); text-transform: uppercase; letter-spacing: .06em; color: var(--muted) }
  .row { display: flex; flex-wrap: wrap; gap: 10px 22px; align-items: center }
  label { display: inline-flex; gap: 8px; align-items: center; font-size: 13.5px }
  .lv { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center }
  .lv input { width: 64px }
  .xp { margin-top: -4px }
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
