<script>
  import { S, DEFAULT_TIME } from "../lib/state.svelte.js";
  let { embedded = false } = $props();
  const T = S.time;
  const num = (key, min, max) => e => { const n = Number(e.target.value); T[key] = Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : DEFAULT_TIME[key]; };
  const perProject = $derived((T.evals * T.evalMin * (T.give ? 2 : 1)) / 60);
</script>

{#if embedded}<h4>Temps &amp; évaluations</h4>{:else}<h3>Temps &amp; évaluations</h3>{/if}
<p class="note">Sert à estimer la durée de chaque phase et à repérer les surcharges, surtout pendant une expérience pro.</p>

<div class="grid">
  <label>Début du parcours <input type="month" bind:value={T.start}></label>
  <label>Heures par semaine à l’école <input type="number" min="5" max="80" value={T.hpw} onchange={num("hpw", 5, 80)}></label>
  <label>Heures d’école pendant un temps plein <span class="hint">valeur par défaut des expériences pro (soirs, week-ends)</span>
    <input type="number" min="0" max="40" value={T.freeH} onchange={num("freeH", 0, 40)}></label>
  <label>Évaluations par projet <input type="number" min="1" max="6" value={T.evals} onchange={num("evals", 1, 6)}></label>
  <label>Points de correction stockables <span class="hint">plafond de ton portefeuille de points</span>
    <input type="number" min="1" max="20" value={T.maxPts ?? 5} onchange={num("maxPts", 1, 20)}></label>
  <label>Points de correction actuels <span class="hint">ceux que tu as aujourd’hui · vide = portefeuille plein</span>
    <input type="number" min="0" max={T.maxPts ?? 5} placeholder="?" value={T.pts ?? ""}
      onchange={e => { const n = Number(e.target.value); T.pts = e.target.value === "" || !Number.isFinite(n) ? null : Math.min(T.maxPts ?? 5, Math.max(0, Math.round(n))); }}></label>
  <label>Durée d’une évaluation (min) <span class="hint">attente et mise en place comprises</span>
    <input type="number" min="15" max="180" step="5" value={T.evalMin} onchange={num("evalMin", 15, 180)}></label>
  <label>Durée de la phase d’évals (jours) <span class="hint">du rendu à la dernière éval ; le projet suivant commence pendant ce temps</span>
    <input type="number" min="1" max="30" value={T.evalDays} onchange={num("evalDays", 1, 30)}></label>
  <label class="check"><input type="checkbox" bind:checked={T.give}> Compter aussi les évals que tu fais pour gagner les points</label>
</div>

<p class="panel sum">Chaque projet coûte <b>{perProject.toFixed(1).replace(".0", "")} h</b> d’évaluations et <b>{T.evals} points</b> de correction.
  Tu ne peux en stocker que <b>{T.maxPts ?? 5}</b>, soit {Math.floor((T.maxPts ?? 5) / T.evals)} soutenance{Math.floor((T.maxPts ?? 5) / T.evals) > 1 ? "s" : ""} d’avance :
  en temps plein, les projets suivants demandent de corriger pendant la phase.</p>

<style>
  h3 { font-size: 22px }
  h4 { margin: 0; font: 600 12px var(--f-body); text-transform: uppercase; letter-spacing: .06em; color: var(--muted) }
  p { margin: 0 }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px 18px; margin-top: 10px }
  label { display: grid; gap: 4px; font-size: 13px; font-weight: 500 }
  .hint { font-weight: 400; font-size: 12px; color: var(--muted); margin-top: -4px }
  .check { display: flex; gap: 8px; align-items: center; font-weight: 400; grid-column: 1 / -1 }
  .sum { font-size: 13px; margin-top: 12px; background: var(--accent-soft); border-color: transparent; box-shadow: none }
</style>
