<script>
  // "Optimiser le rythme": another order for the projects so that the alumnization deadlines hold (pace.js). Shows the
  // deadlines before and after, and what would move; nothing changes until it's applied.
  import { S } from "../lib/state.svelte.js";
  import { ui, toast, openSettings } from "../lib/model.svelte.js";
  import { optimize, rowsOf, applyPace, MAX_HPW } from "../lib/pace.js";
  import { say } from "../lib/history.svelte.js";
  import { blocks } from "../lib/links.js";
  import { nameOf } from "../lib/catalog.js";
  import Lock from "./Lock.svelte";
  import { dayTxt } from "../lib/alumni.js";

  let margin = $state(30), r = $state.raw(null), more = $state(false);
  $effect(() => {
    const m = margin;
    r = null; more = false;
    const t = setTimeout(() => { r = optimize({ margin: m }); more = !!r.hours; }, 40); // lets "Calcul…" show first
    return () => clearTimeout(t);
  });
  const now = $derived(r && !r.missing ? rowsOf(r.base) : []);
  const then = $derived(r && !r.missing ? Object.fromEntries(rowsOf(more ? r.hours.view : r.after).map(c => [c.key, c])) : {});
  const changes = $derived(r && !r.missing && (r.moved.length > 0 || more));
  const never = $derived(now.filter(c => c.slack === null));
  const slackTxt = c => (!c ? "—" : c.slack === null ? "jamais atteint" : c.slack < 0 ? `${-c.slack} j de retard` : `${c.slack} j d’avance`);
  const cls = c => (!c || c.slack === null || c.slack < 0 ? "bad" : c.slack < margin ? "warn" : "good");
  function apply() {
    say(`Rythme optimisé : ${[r.moved.length ? `${r.moved.length} projet${r.moved.length > 1 ? "s" : ""} déplacé${r.moved.length > 1 ? "s" : ""}` : "", more ? `${r.hours.hpw} h/sem` : ""].filter(Boolean).join(", ")}`);
    applyPace(r, more);
    ui.dialog = null;
    toast("Rythme appliqué · Annuler pour revenir en arrière");
  }
</script>

<h3>Optimiser le rythme</h3>
<p class="muted">Cherche un ordre de projets qui tient tes échéances d’alumnisation, en respectant les prérequis. Seuls les projets pas encore commencés et sans date imposée bougent : tes expériences pro et tes emplois gardent leurs dates.</p>

<label class="opt">Avance voulue sur chaque échéance
  <select bind:value={margin}><option value={0}>Aucune, juste à temps</option><option value={14}>2 semaines</option><option value={30}>1 mois</option><option value={60}>2 mois</option><option value={90}>3 mois</option></select>
</label>

{#if S.links.length}
  <section class="tied">
    {#each blocks() as b (b[0])}<p><Lock /> {b.map(nameOf).join(" → ")}</p>{/each}
    <p class="note">Projets cadenassés : ils restent collés et bougent ensemble.</p>
  </section>
{/if}

{#if !r}
  <p class="note" role="status">Calcul…</p>
{:else if r.missing}
  <p>{S.alumni.on ? "Il manque la date de ton tronc commun : toutes les échéances en découlent." : "La vérification de l’alumnisation est désactivée."}</p>
  <div class="acts"><button type="button" class="btn primary" onclick={() => openSettings("alumni")}>Ouvrir les réglages</button></div>
{:else}
  <p class="verdict {r.left && !more ? 'bad' : 'good'}">
    {#if !r.moved.length && !r.late}Rien à changer : ton ordre actuel tient toutes les échéances qu’il peut atteindre.
    {:else if !r.left}{r.late ? "Toutes les échéances atteignables tiennent avec ce nouvel ordre." : r.after.bad < r.base.bad ? "Tes échéances tiennent déjà. Ce nouvel ordre corrige des prérequis mal placés." : "Tes échéances tiennent déjà. Ce nouvel ordre te donne plus d’avance."}
    {:else if r.hours}Changer l’ordre ne suffit pas. Il faut aussi passer de {r.hpw} à {r.hours.hpw} h/sem pour l’école.
    {:else}Aucun ordre ne tient tout, même à {MAX_HPW} h/sem.{r.moved.length ? " Celui-ci réduit le retard." : ""} Retire un projet ou allège un contrat.{/if}
  </p>

  <table>
    <thead><tr><th>Échéance</th><th>Limite</th><th>Ordre actuel</th>{#if changes}<th>Proposé</th>{/if}</tr></thead>
    <tbody>
      {#each now as c (c.key)}
        <tr><td>{c.label}</td><td class="mono">{dayTxt(changes && then[c.key] ? then[c.key].limit : c.limit)}</td><td class={cls(c)}>{slackTxt(c)}</td>{#if changes}<td class={cls(then[c.key])}>{slackTxt(then[c.key])}</td>{/if}</tr>
      {/each}
    </tbody>
  </table>
  {#if r.base.bad || r.after.bad}<p class="note">Blocages (prérequis, niveau requis, contrats incompatibles) : {r.base.bad}{r.after.bad !== r.base.bad ? ` → ${r.after.bad}` : ""}.{r.after.bad ? " Pour ceux qui restent, regarde les alertes rouges du parcours." : ""}</p>{/if}
  {#if r.gone}<p class="note">La limite des 8 mois tombe avant le début de ton parcours, l’ordre n’y peut rien. Si tu as validé un projet depuis ton tronc commun, <button type="button" class="lnk" onclick={() => openSettings("alumni")}>indique sa date</button>. Sinon, commence plus tôt.</p>{/if}
  {#if never.length}<p class="note">« Jamais atteint » : le parcours n’a pas assez d’XP pour ce niveau. L’ordre n’y change rien, il faut ajouter des projets.</p>{/if}

  {#if r.moved.length}
    <section>
      <h4>{r.moved.length} projet{r.moved.length > 1 ? "s" : ""} à déplacer</h4>
      <ul>
        {#each r.moved as m (m.s)}
          <li><b>{m.name}</b><span>{m.from === m.to ? `${m.to}, autre position` : `${m.from} → ${m.to}`}</span><span class="mono">fini le {dayTxt(m.was)} → {dayTxt(m.now)}</span></li>
        {/each}
      </ul>
      <p class="note">Dates à {r.hpw} h/sem. Les autres projets se décalent en conséquence.{r.pins.length && !more ? " Pour que tes contrats ne bougent pas, leur date de début actuelle sera fixée." : ""}</p>
    </section>
  {/if}
  {#if r.hours}
    <label class="chk"><input type="checkbox" bind:checked={more}> Passer aussi à {r.hours.hpw} h/sem pour l’école (réglage « en temps normal »). {r.hours.shifts ? "Les contrats sans date imposée avancent avec le parcours." : "Tes contrats gardent leurs dates."}</label>
  {/if}
  {#if r.fixed}<p class="note">{r.fixed} projet{r.fixed > 1 ? "s" : ""} laissé{r.fixed > 1 ? "s" : ""} en place : commencé{r.fixed > 1 ? "s" : ""}, terminé{r.fixed > 1 ? "s" : ""} ou à date imposée, ou cadenassé{r.fixed > 1 ? "s" : ""} à un projet qui l’est.</p>{/if}

  <div class="acts">
    {#if changes}<button type="button" class="btn primary" onclick={apply}>Appliquer</button>{/if}
    <button type="button" class="btn ghost" onclick={() => (ui.dialog = null)}>{changes ? "Garder mon ordre" : "Fermer"}</button>
  </div>
{/if}

<style>
  h3 { font-size: 22px }
  h4 { font: 600 14px var(--f-body); margin: 0 0 6px }
  p { margin: 0; font-size: 13.5px }
  .opt { display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; justify-content: space-between; font-size: 13.5px; font-weight: 500 }
  .verdict { padding: 10px 14px; border-radius: var(--r-sm); background: var(--sunk); border-left: 3px solid currentColor }
  table { width: 100%; border-collapse: collapse; font-size: 13px }
  th { text-align: left; font-weight: 500; color: var(--muted); font-size: 12px }
  th, td { padding: 6px 8px 6px 0; border-bottom: 1px solid var(--line) }
  .good { color: var(--good) } .warn { color: var(--warn) } .bad { color: var(--bad) }
  ul { list-style: none; margin: 0 0 6px; padding: 0 }
  li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 1px 12px; padding: 6px 0; border-top: 1px solid var(--line); font-size: 13px }
  li b { font-weight: 550 }
  li span { color: var(--muted); font-size: 12px }
  li span.mono { grid-column: 1 / -1 }
  .tied { display: grid; gap: 4px } .tied :global(svg) { color: var(--accent); vertical-align: -1px }
  .lnk { border: 0; background: none; padding: 0; font: inherit; color: var(--accent); text-decoration: underline }
  .chk { display: flex; gap: 10px; align-items: center; font-size: 13.5px }
  .acts { display: flex; gap: 8px }
</style>
