<script>
  // Alumnization panel of the Bilan: the 54 months at a glance, then what comes next. Without the common-core date it
  // asks for it right there, as nothing can be computed without it.
  import { S } from "../lib/state.svelte.js";
  import { M, ui, openSettings } from "../lib/model.svelte.js";
  import { dayTxt, alumniAlerts } from "../lib/alumni.js";
  import { go } from "../lib/router.svelte.js";
  import AlumniTrack from "./AlumniTrack.svelte";
  const al = $derived(M.alumni);
  const bad = $derived(alumniAlerts(al));
  const over = $derived(al && !al.missing ? al.deadlines.filter(d => d.beyond).length : 0);
</script>

{#if al}
  <details class="panel alumni" open={al.missing || bad > 0}>
    <summary>
      <span class="tn"><b>Alumnisation</b></span>
      {#if al.missing}<span class="pill warn">date à renseigner</span>
      {:else if bad}<span class="pill bad">{bad} alerte{bad > 1 ? "s" : ""}</span>
      {:else}<span class="pill good">dans les temps</span>{/if}
    </summary>
    <div class="in">
      {#if al.missing}
        <label class="ask"><b>Quand as-tu validé le tronc commun ?</b>
          <input type="date" onchange={e => (S.alumni.cc = e.target.value)}></label>
        <p class="note">Toutes tes échéances en découlent. Sur l’intra : la date de validation de la quête « Common Core ».</p>
      {:else}
        <AlumniTrack cc={al.cc} end={al.end} breakEnd={al.breakEnd} deadlines={al.deadlines} contracts={al.contracts} planEnd={al.planEnd} xp={al.xpFirst.limit} />
        {#if al.guessed}<p class="note">Tronc commun supposé validé le {dayTxt(al.cc)}, d’après ton parcours.</p>{/if}
        <ul>
          {#if al.breakEnd && al.breakEnd > new Date()}<li><span>Pause</span><small>rien à valider avant le {dayTxt(al.breakEnd)}</small></li>{/if}
          {#each al.deadlines.filter(d => !d.beyond) as d (d.target)}
            <li><span>Niveau {d.target}</span><small>avant le {dayTxt(d.date)}{d.byContract ? " (après ton contrat)" : ""}</small>
              <em class={d.ok ? "good" : "bad"}>{d.ok ? (d.reached ? `✓ ${d.reached.toLocaleDateString("fr-FR", { month: "short", year: "2-digit" })}` : "✓") : `projeté ${d.lv.toFixed(2)}`}</em></li>
          {/each}
          {#if over}<li><span>Niveau{over > 1 ? "x" : ""} {al.deadlines.filter(d => d.beyond).map(d => d.target).join(", ")}</span><small>après la fin de ce parcours : ajoute des projets pour y arriver</small></li>{/if}
          {#each al.gaps as g}<li><span>8 mois sans projet</span><small>limite le {dayTxt(g.limit)}</small><em class="bad">⚠</em></li>
          {:else}<li><span>Projet tous les 8 mois</span><small>le prochain avant le {dayTxt(al.xpFirst.limit)}</small><em class="good">✓</em></li>{/each}
          <li><span>Fin des 4,5 ans</span><small>{dayTxt(al.end)}</small><em class={al.overEnd ? "bad" : "good"}>{al.overEnd ? "dépassée" : "✓"}</em></li>
        </ul>
      {/if}
      {#if bad}<button type="button" class="btn primary small" onclick={() => (ui.dialog = "pace")}>Optimiser le rythme</button>{/if}
      <div class="acts">
        <button type="button" class="btn ghost small" onclick={() => openSettings("alumni")}>Régler</button>
        <button type="button" class="btn ghost small" onclick={() => { go("help"); setTimeout(() => document.getElementById("alumnisation")?.scrollIntoView({ behavior: "smooth" }), 80); }}>Comprendre les règles</button>
      </div>
    </div>
  </details>
{/if}

<style>
  .panel { padding: 0 }
  summary { list-style: none; cursor: pointer; display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 12px 16px; font-size: 13.5px }
  summary::-webkit-details-marker { display: none }
  .tn b { font-weight: 600 }
  .in { display: grid; gap: 10px; padding: 0 16px 12px }
  .ask { display: grid; gap: 6px; font-size: 13px }
  .ask b { font-weight: 500 }
  .ask input { border-color: var(--warn) }
  ul { list-style: none; margin: 0; padding: 0; font-size: 13px }
  li { display: grid; grid-template-columns: 1fr auto; gap: 0 8px; padding: 6px 0; border-top: 1px solid var(--line) }
  li span { font-weight: 500 }
  li small { grid-column: 1; color: var(--muted); font-size: 11.5px }
  li em { grid-column: 2; grid-row: 1 / span 2; align-self: center; font-style: normal; font-size: 12px }
  .good { color: var(--good) } .bad { color: var(--bad) }
  .acts { display: flex; flex-wrap: wrap; gap: 4px; margin-left: -8px }
</style>
