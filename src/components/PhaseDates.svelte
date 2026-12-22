<script>
  // Start and length of a phase, shared by the Parcours phase header and the calendar card. Moving the start moves the
  // phase with its fixed-date projects; the end sets the planned length (projects late past it still push it).
  import { S } from "../lib/state.svelte.js";
  import { M } from "../lib/model.svelte.js";
  import { nameOf } from "../lib/catalog.js";
  import { isoDay } from "../lib/rules.js";
  import { dayTxt } from "../lib/alumni.js";
  import { fromIso, patchPhase, movePhaseDates, phaseOrig, setPhaseDays } from "../lib/move.js";

  let { i, compact = false } = $props();
  const t = $derived(M.tl[i]);
  const ph = $derived(S.phases[i]);
  // the contract that ends the phase, after its projects
  const lastPro = $derived(t?.sched.find(e => e.kind === "pro" && !e.open && +e.end === +t.to));
  const DAY = 864e5;
  const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const lastIncl = d => day(new Date(+d - 1));
  const days = (a, b) => Math.round((day(b) - day(a)) / DAY);

  function setFrom(v) {
    if (!v || v === isoDay(t.estFrom)) { movePhaseDates(i, phaseOrig(i), days(t.workFrom, t.estFrom)); patchPhase(i, { from: null }); return; }
    movePhaseDates(i, phaseOrig(i), days(t.from, fromIso(v)));
  }
  function setEnd(v) {
    const d = fromIso(v);
    if (!d) return;
    setPhaseDays(i, Math.max(1, days(t.workFrom, d) + 1));
  }
</script>

{#if t}
  <div class="pdates" class:compact>
    <label><span>Début</span>
      <input type="date" value={isoDay(t.from)} onchange={e => setFrom(e.target.value)}></label>
    <p class="est">
      {#if t.clamped}<b class="bad">Ne peut pas commencer avant le dernier rendu de la phase précédente ({dayTxt(t.estFrom)}).</b>
      {:else if t.setFrom}sans date choisie : {dayTxt(t.estFrom)}, dès le dernier rendu de la phase précédente
      {:else}dès le dernier rendu de la phase précédente{/if}
      {#if t.setFrom}<button type="button" class="reset" onclick={() => setFrom("")}>remettre</button>{/if}</p>
    {#if !t.onlyPro}<label><span>{lastPro ? "Fin des projets" : "Fin prévue"}</span>
      <input type="date" min={isoDay(t.workFrom)} value={isoDay(lastIncl(t.plannedTo))} onchange={e => setEnd(e.target.value)}></label>
    <p class="est">
      {Math.round((t.plannedTo - t.workFrom) / (7 * DAY))} sem.{t.setLen ? "" : " (d’après tes heures)"}
      {#if +t.workTo > +t.plannedTo + DAY} · <b class="bad">retards : fin réelle le {dayTxt(lastIncl(t.workTo))}</b>{/if}
      {#if t.setLen}<button type="button" class="reset" onclick={() => patchPhase(i, { days: null, weeks: null })}>durée auto</button>{/if}</p>{/if}
    {#if lastPro}<p class="est">La phase va jusqu’au {dayTxt(lastIncl(t.to))}, fin de {nameOf(lastPro.slug)}.</p>{/if}
  </div>
{/if}

<style>
  .pdates { display: grid; gap: 2px; margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--line) }
  label { display: grid; grid-template-columns: 80px minmax(0, 1fr); align-items: center; gap: 8px; font-size: 12.5px; font-weight: 500 }
  input { font-size: 12.5px; padding: 3px 6px; min-width: 0 }
  .est { margin: 0 0 4px; font-size: 11.5px; color: var(--muted); padding-left: 88px }
  .est b.bad { color: var(--bad); font-weight: 600 }
  .reset { border: 0; background: none; padding: 0; margin-left: 4px; color: var(--accent); text-decoration: underline; font-size: 11.5px }
  .compact { margin: 0; padding: 8px 10px; border: 0; border-radius: var(--r-sm); background: color-mix(in srgb, var(--sunk) 70%, transparent); max-width: 420px }
</style>
