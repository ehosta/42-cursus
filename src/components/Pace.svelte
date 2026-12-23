<script>
  // "Optimiser le rythme": another order for the projects so that the alumnization deadlines hold (pace.js). Shows the
  // deadlines before and after, and what would move; nothing changes until it's applied.
  import { S } from "../lib/state.svelte.js";
  import { M, ui, toast, openSettings } from "../lib/model.svelte.js";
  import { optimize, rowsOf, applyPace, MAX_HPW } from "../lib/pace.js";
  import { say } from "../lib/history.svelte.js";
  import { activeLinks, brokenLinks, addLink, removeLink } from "../lib/links.js";
  import { P, nameOf } from "../lib/catalog.js";
  import Lock from "./Lock.svelte";
  import { dayTxt } from "../lib/alumni.js";

  let margin = $state(30), r = $state.raw(null), more = $state(false);
  $effect(() => {
    const m = margin;
    JSON.stringify(S.links); // a lock added or removed: search again
    r = null; more = false;
    const t = setTimeout(() => { r = optimize({ margin: m }); more = !!r.hours; }, 40); // lets "Calcul…" show first
    return () => clearTimeout(t);
  });
  // order locks
  const projects = $derived(S.phases.map(ph => ({ name: ph.name, items: ph.items.filter(s => !P[s].pro) })).filter(g => g.items.length));
  const links = $derived(activeLinks()), broken = $derived(brokenLinks(S, M.sched));
  let a = $state(""), b = $state(""), err = $state("");
  function lock() { err = addLink(a, b); if (!err) a = b = ""; }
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

<section class="locks" data-tour="locks">
  <h4>Ordres cadenassés</h4>
  {#if links.length}
    <ul>
      {#each links as l (l.join())}
        <li><span class="pair"><Lock /> <b>{nameOf(l[0])}</b> avant <b>{nameOf(l[1])}</b>{#if broken.includes(l)}<em>&nbsp;pas respecté aujourd’hui</em>{/if}</span>
          <button type="button" class="icon-btn" aria-label="Retirer le cadenas {nameOf(l[0])} avant {nameOf(l[1])}" title="Retirer le cadenas" onclick={() => removeLink(...l)}>✕</button></li>
      {/each}
    </ul>
  {/if}
  <div class="add">
    {#snippet options()}<option value="">Choisir…</option>{#each projects as g}<optgroup label={g.name}>{#each g.items as s}<option value={s}>{nameOf(s)}</option>{/each}</optgroup>{/each}{/snippet}
    <select bind:value={a} aria-label="Projet qui passe en premier">{@render options()}</select> avant
    <select bind:value={b} aria-label="Projet qui passe ensuite">{@render options()}</select>
    <button type="button" class="btn small" disabled={!a || !b} onclick={lock}>Cadenasser</button>
  </div>
  {#if err}<p class="bad" role="alert">{err}</p>{/if}
  <p class="note">L’optimiseur garde cet ordre ; d’autres projets peuvent se glisser entre les deux. Tu peux aussi cliquer sur le cadenas entre deux projets du parcours.</p>
</section>

{#if !r}
  <p class="note" role="status">Calcul…</p>
{:else if r.missing}
  <p>{S.alumni.on ? "Il manque la date de ton tronc commun : toutes les échéances en découlent." : "La vérification de l’alumnisation est désactivée."}</p>
  <div class="acts"><button type="button" class="btn primary" onclick={() => openSettings("alumni")}>Ouvrir les réglages</button></div>
{:else}
  <p class="verdict {r.left && !more ? 'bad' : 'good'}">
    {#if !r.moved.length && !r.late}Rien à changer : ton ordre actuel tient toutes les échéances qu’il peut atteindre.
    {:else if !r.left}{r.late ? "Toutes les échéances atteignables tiennent avec ce nouvel ordre." : r.after.bad < r.base.bad ? "Tes échéances tiennent déjà. Ce nouvel ordre corrige des prérequis mal placés." : r.after.broken.length < r.base.broken.length ? "Tes échéances tiennent déjà. Ce nouvel ordre remet tes projets cadenassés dans le bon sens." : "Tes échéances tiennent déjà. Ce nouvel ordre te donne plus d’avance."}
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
  {#if r.after.broken.length}<p class="note">{r.after.broken.length > 1 ? `${r.after.broken.length} ordres cadenassés restent` : "Un ordre cadenassé reste"} à l’envers : l’optimiseur ne peut pas les remettre sans déplacer un projet fixe ou bloquer un prérequis.</p>{/if}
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
  {#if r.fixed}<p class="note">{r.fixed} projet{r.fixed > 1 ? "s" : ""} laissé{r.fixed > 1 ? "s" : ""} en place : commencé{r.fixed > 1 ? "s" : ""}, terminé{r.fixed > 1 ? "s" : ""} ou à date imposée.</p>{/if}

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
  .locks li { grid-template-columns: minmax(0, 1fr) auto; align-items: center; padding: 3px 0 }
  .locks .pair { font-size: 13px; color: var(--fg) } .locks .pair :global(svg) { color: var(--accent); vertical-align: -1px }
  .locks em { color: var(--warn); font-style: normal }
  .add { display: flex; flex-wrap: wrap; gap: 6px 8px; align-items: center; font-size: 13px; margin-bottom: 6px }
  .add select { flex: 1 1 130px; min-width: 0 }
  .lnk { border: 0; background: none; padding: 0; font: inherit; color: var(--accent); text-decoration: underline }
  .chk { display: flex; gap: 10px; align-items: center; font-size: 13.5px }
  .acts { display: flex; gap: 8px }
</style>
