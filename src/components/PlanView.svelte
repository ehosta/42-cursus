<script>
  import { flip } from "svelte/animate";
  import { fade } from "svelte/transition";
  import { S, newPhase, renamePhases, backupCurrent } from "../lib/state.svelte.js";
  import { toast, ui } from "../lib/model.svelte.js";
  import HistoryButtons from "./HistoryButtons.svelte";
  import Phase from "./Phase.svelte";

  function clear() {
    backupCurrent();
    S.phases = [];
    S.name = "Nouveau parcours";
    S.marks = {}; S.pro = {}; S.prog = {}; S.links = [];
    toast("Parcours vidé · l’ancien est dans Sauvegardes");
  }
</script>

<div class="head">
  <div class="title">
    <h2>{S.name}</h2>
    <p class="note">{S.phases.length ? "Glisse les projets du catalogue dans une phase · l’ordre des phases compte pour les prérequis" : "Clique sur + sur un projet du catalogue : sa phase se crée toute seule. Ou ajoute une phase vide ci-dessous."}</p>
  </div>
  <div class="tools">
    <HistoryButtons />
    {#if S.phases.some(ph => ph.items.length)}<button type="button" class="btn small" data-tour="pace" title="Trouver un ordre de projets qui évite l’alumnisation" onclick={() => (ui.dialog = "pace")}>Optimiser</button>{/if}
    <button type="button" class="btn ghost small" onclick={clear}>Vider</button>
  </div>
</div>

<div class="phases">
  {#each S.phases as ph, i (ph.id)}
    <div animate:flip={{ duration: 250 }} in:fade={{ duration: 200 }}><Phase {ph} {i} /></div>
  {/each}
  <button type="button" class="add-phase" onclick={() => { S.phases.push(newPhase()); renamePhases(); }}>+ Ajouter une phase</button>
</div>

<style>
  .head { display: flex; flex-wrap: wrap; gap: 10px 16px; align-items: end; justify-content: space-between }
  .title { display: grid; gap: 2px; min-width: 0 }
  h2 { font-size: 22px }
  .tools { display: flex; flex-wrap: wrap; gap: 6px; align-items: center }
  .phases { display: grid; gap: 16px }
  .phases > div { min-width: 0 }
  .add-phase { border: 1.5px dashed var(--line); background: none; color: var(--muted); border-radius: var(--r); padding: 14px; font-size: 13.5px; font-weight: 500;
    transition: all .2s var(--ease) }
  .add-phase:hover { border-color: color-mix(in srgb, var(--accent) 50%, var(--line)); color: var(--accent); background: color-mix(in srgb, var(--accent-soft) 40%, transparent) }
</style>
