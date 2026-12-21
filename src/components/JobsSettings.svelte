<script>
  // Jobs outside the RNCP (a CDI kept alongside the work experiences, a student job…): they only take hours away from
  // school while they run, for the estimates. They don't count for the RNCP titles nor for the alumnization clocks.
  import { S, JOB_TYPES, newJob } from "../lib/state.svelte.js";
  import { RHYTHMS, proCapacity } from "../lib/rules.js";

  const add = () => { S.jobs = [...(S.jobs || []), newJob()]; };
  const remove = id => { S.jobs = S.jobs.filter(j => j.id !== id); };
  const num = (j, key, min, max) => e => { const n = Number(e.target.value); if (Number.isFinite(n)) j[key] = Math.min(max, Math.max(min, n)); };
  function setRhythm(j, r) {
    j.rhythm = r;
    if (r === "full") Object.assign(j, { workH: 35, schoolH: S.time.freeH });
    else if (r === "part") Object.assign(j, { workH: 21, schoolH: Math.round((S.time.hpw * 2) / 5) });
    else Object.assign(j, { workH: 35, schoolH: S.time.freeH });
  }
</script>

<h4>Emplois hors RNCP</h4>
<p class="note">Un travail à côté (« faut bien manger ») : un CDI qui continue après tes expériences pro, un job étudiant… Il ne compte ni pour les titres RNCP ni pour l’alumnisation, mais il prend des heures à l’école pendant qu’il court, donc les projets s’allongent. Si plusieurs contrats tournent en même temps, c’est le plus prenant qui compte.</p>

{#each S.jobs || [] as j (j.id)}
  <div class="job panel">
    <div class="row">
      <input class="name" aria-label="Nom de l’emploi" bind:value={j.name}>
      <select aria-label="Type de contrat" bind:value={j.type}>
        {#each Object.entries(JOB_TYPES) as [k, l]}<option value={k}>{l}</option>{/each}
      </select>
      <button type="button" class="icon-btn" aria-label="Supprimer {j.name}" title="Supprimer" onclick={() => remove(j.id)}>✕</button>
    </div>
    <div class="grid">
      <label>Début <input type="date" bind:value={j.from}></label>
      <label>Fin <span class="hint">vide = sans fin</span><input type="date" min={j.from} bind:value={j.until}></label>
      <label>Rythme
        <select value={j.rhythm} onchange={e => setRhythm(j, e.target.value)}>
          {#each Object.entries(RHYTHMS) as [k, l]}<option value={k}>{l}</option>{/each}
        </select></label>
      {#if j.rhythm === "weeks"}
        <label>Semaines au travail <input type="number" min="1" max="12" value={j.companyWeeks} onchange={num(j, "companyWeeks", 1, 12)}></label>
        <label>Semaines à l’école <input type="number" min="1" max="12" value={j.schoolWeeks} onchange={num(j, "schoolWeeks", 1, 12)}></label>
      {/if}
      <label>H/sem au travail <input type="number" min="0" max="60" value={j.workH} onchange={num(j, "workH", 0, 60)}></label>
      <label>{j.rhythm === "weeks" ? "H/sem d’école au travail" : "H/sem pour l’école"}
        <input type="number" min="0" max="80" value={j.schoolH} onchange={num(j, "schoolH", 0, 80)}></label>
    </div>
    <p class="cap">≈ {Math.round(proCapacity(j))} h/sem pour l’école tant qu’il court{j.until ? "" : " (sans date de fin)"}</p>
  </div>
{/each}
<button type="button" class="btn small" onclick={add}>+ Ajouter un emploi</button>

<style>
  h4 { margin: 0; font: 600 12px var(--f-body); text-transform: uppercase; letter-spacing: .06em; color: var(--muted) }
  .note { margin: 4px 0 10px; font-size: 13px; color: var(--muted) }
  .job { display: grid; gap: 8px; margin-bottom: 10px; padding: 12px; border-left: 3px solid var(--job, #d4a24c) }
  .row { display: flex; gap: 8px; align-items: center }
  .name { flex: 1; font-weight: 600 }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px 12px }
  label { display: grid; gap: 3px; font-size: 12.5px; font-weight: 500 }
  .hint { font-weight: 400; font-size: 11.5px; color: var(--muted); margin-top: -3px }
  .cap { margin: 0; font-size: 12px; color: var(--muted) }
</style>
