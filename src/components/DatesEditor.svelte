<script>
  // Dates of a planned project or work experience, shared by the calendar card and the Parcours cards: start date,
  // planned end (earlier = shortened, later = late) or "terminé le", and optionally the progress stage.
  import { S, patchProg } from "../lib/state.svelte.js";
  import { leadOf, blockOf } from "../lib/links.js";
  import { nameOf } from "../lib/catalog.js";
  import { M } from "../lib/model.svelte.js";
  import { isoDay, STAGES } from "../lib/rules.js";
  import { dayTxt } from "../lib/alumni.js";
  import { placeByDate } from "../lib/move.js";

  let { slug, stage = false, compact = false } = $props();
  const se = $derived(M.sched.find(x => x.slug === slug));
  // locked behind another project: starts when that one ends
  const tied = $derived(se?.kind === "project" && leadOf(slug) !== slug ? blockOf(slug)[blockOf(slug).indexOf(slug) - 1] : null);
  const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const lastIncl = d => day(new Date(+d - 1));
  const today = day(new Date());

  // a new start date also moves the project to the phase covering it, in date order (the calendar leads)
  const setStart = v => {
    if (!v || v === isoDay(se.estStart)) { patchProg(slug, { from: null }); return; }
    patchProg(slug, { from: v });
    placeByDate(slug, v);
  };
  const setEnd = v => patchProg(slug, { until: !v || v === isoDay(lastIncl(se.estEnd)) ? null : v });
  // marking a project finished records the day (today unless changed)
  const setStage = v => patchProg(slug, { st: v === "todo" ? null : v, ...(v === "done" && !S.prog[slug]?.doneAt ? { doneAt: isoDay(today) } : {}) });
</script>

{#if se}
  <div class="dates" class:compact>
    <label><span>Début</span>
      <input type="date" value={isoDay(se.start)} disabled={!!tied} onchange={e => setStart(e.target.value)}></label>
    <p class="est">{#if tied}suit directement {nameOf(tied)} (cadenas)
      {:else if se.setStart}estimé : {dayTxt(se.estStart)}
        <button type="button" class="reset" onclick={() => setStart("")}>remettre</button>
      {:else}date estimée{/if}</p>
    {#if se.kind === "project" && se.done}
      <label><span>Terminé le</span>
        <input type="date" value={isoDay(lastIncl(se.end))} onchange={e => e.target.value && patchProg(slug, { doneAt: e.target.value })}></label>
      <p class="est">compte comme validé ce jour-là · la suite repart du lendemain</p>
    {:else if se.kind === "project"}
      <label><span>Fin prévue</span>
        <input type="date" min={isoDay(se.start)} value={isoDay(lastIncl(se.end))} onchange={e => setEnd(e.target.value)}></label>
      <p class="est">
        {#if se.setEnd && se.early}estimée : {dayTxt(lastIncl(se.estEnd))} · <b>{se.early} j de moins</b>
        {:else if se.setEnd && se.late}estimée : {dayTxt(lastIncl(se.estEnd))} · <b class="bad">{se.late} j de retard</b>
        {:else if se.auto}<b class="bad">En retard de {se.late} j</b> : rendu estimé le {dayTxt(se.estSubmit)}, dépassé. Passe-le en « Plus que les évals » ou « Terminé » une fois rendu.
        {:else}rendu vers le {dayTxt(se.submit)}, puis évals · change-la pour raccourcir ou rallonger{/if}
        {#if se.setEnd}<button type="button" class="reset" onclick={() => setEnd("")}>remettre</button>{/if}</p>
    {:else}
      {#if se.after}<p class="est">{se.setStart ? "repoussé" : "commence"} après {nameOf(se.after)}, rangé avant dans le parcours</p>{/if}
      <p class="est">{se.open ? "sans date de fin" : `fin du contrat : ${dayTxt(lastIncl(se.end))}`}</p>
    {/if}
    {#if stage && se.kind === "project"}
      <label><span>Avancement</span>
        <select value={se.stage} onchange={e => setStage(e.target.value)}>
          {#each Object.entries(STAGES) as [k, l]}<option value={k}>{l}</option>{/each}
        </select></label>
    {/if}
  </div>
{/if}

<style>
  .dates { display: grid; gap: 2px; margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--line) }
  label { display: grid; grid-template-columns: 80px minmax(0, 1fr); align-items: center; gap: 8px; font-size: 12.5px; font-weight: 500 }
  input, select { font-size: 12.5px; padding: 3px 6px; min-width: 0 }
  .est { margin: 0 0 4px; font-size: 11.5px; color: var(--muted); padding-left: 88px }
  .est b { color: var(--accent); font-weight: 600 }
  .est b.bad { color: var(--bad) }
  .reset { border: 0; background: none; padding: 0; color: var(--accent); text-decoration: underline; font-size: 11.5px }
  /* inside a Parcours card: tighter, the hint goes under the field */
  .compact { margin-top: 2px; padding: 6px 8px; border: 0; border-radius: var(--r-sm); background: color-mix(in srgb, var(--sunk) 70%, transparent) }
  .compact label { grid-template-columns: 70px minmax(0, 1fr); font-size: 11.5px; color: var(--muted) }
  .compact input, .compact select { font-size: 11.5px; padding: 1px 4px }
  .compact .est { padding-left: 78px; font-size: 11px }
</style>
