<script>
  import { flip } from "svelte/animate";
  import { fade } from "svelte/transition";
  import { S, newPhase, renamePhases, presets, fromPreset, backupCurrent } from "../lib/state.svelte.js";
  import { toast } from "../lib/model.svelte.js";
  import Phase from "./Phase.svelte";

  let preset = $state("");
  function loadPreset() {
    const pr = presets.find(p => p.id === preset);
    if (!pr) return;
    backupCurrent();
    Object.assign(S, fromPreset(pr));
    preset = "";
    toast(`Scénario chargé · l’ancien parcours est dans Sauvegardes`);
  }
  function clear() {
    backupCurrent();
    S.phases = [newPhase(), newPhase()];
    S.name = "Nouveau parcours";
    S.marks = {}; S.pro = {}; S.prog = {};
    renamePhases();
  }
</script>

<div class="head">
  <div class="title">
    <h2>{S.name}</h2>
    <p class="note">Glisse les projets du catalogue dans une phase · l’ordre des phases compte pour les prérequis</p>
  </div>
  <div class="tools">
    <select bind:value={preset} onchange={loadPreset} aria-label="Partir d’un scénario">
      <option value="">Partir d’un scénario…</option>
      {#each presets as p}<option value={p.id}>{p.name} · {p.variant}</option>{/each}
    </select>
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
  .tools { display: flex; gap: 6px; align-items: center }
  .tools select { font-size: 13px; max-width: 230px }
  .phases { display: grid; gap: 16px }
  .phases > div { min-width: 0 }
  .add-phase { border: 1.5px dashed var(--line); background: none; color: var(--muted); border-radius: var(--r); padding: 14px; font-size: 13.5px; font-weight: 500;
    transition: all .2s var(--ease) }
  .add-phase:hover { border-color: color-mix(in srgb, var(--accent) 50%, var(--line)); color: var(--accent); background: color-mix(in srgb, var(--accent-soft) 40%, transparent) }
</style>
