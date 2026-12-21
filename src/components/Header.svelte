<script>
  import { lvOf } from "../lib/catalog.js";
  import { planned, curXp, baseLevel } from "../lib/state.svelte.js";
  import { ui } from "../lib/model.svelte.js";
  import { gainOf } from "../lib/rules.js";
  import { route, go } from "../lib/router.svelte.js";
  import logo from "../assets/logo.svg?raw";
  let hh = $state(60);
  $effect(() => document.documentElement.style.setProperty("--header-h", `${hh}px`));

  const finalLv = $derived(lvOf(curXp() + planned().reduce((a, s) => a + gainOf(s), 0)));
</script>

<header class="top" bind:clientHeight={hh}>
  <a class="brand" href="#parcours" onclick={e => { e.preventDefault(); go("plan"); }}>
    <span class="logo" aria-hidden="true">{@html logo}</span>
    <h1>Atelier <em>parcours</em></h1>
  </a>

  <nav class="seg" aria-label="Pages">
    <button type="button" aria-pressed={route.page === "plan"} onclick={() => go("plan")}>Parcours</button>
    <button type="button" aria-pressed={route.page === "graph"} onclick={() => go("graph")}>Graphe</button>
    <button type="button" aria-pressed={route.page === "calendar"} onclick={() => go("calendar")}>Calendrier</button>
  </nav>

  <div class="end">
    <button type="button" class="lvl mono" title="Niveau de départ → niveau projeté (modifiable dans Réglages)" onclick={() => (ui.dialog = "settings")}>
      niv. {baseLevel().toFixed(2)} <span aria-hidden="true">→</span> <b>{finalLv.toFixed(2)}</b>
    </button>
    <button type="button" class="btn" onclick={() => (ui.dialog = "settings")}>Réglages</button>
    <button type="button" class="btn primary" onclick={() => (ui.dialog = "library")}>Sauvegardes</button>
  </div>
</header>

<style>
  .top {
    display: flex; flex-wrap: wrap; gap: 10px 20px; align-items: center;
    padding: 10px max(16px, env(safe-area-inset-right, 0px)) 10px max(16px, env(safe-area-inset-left, 0px));
    background: color-mix(in srgb, var(--bg) 85%, transparent); backdrop-filter: blur(12px);
    border-bottom: 1px solid var(--line); position: sticky; top: 0; z-index: 20;
  }
  .brand { display: flex; align-items: center; gap: 10px; color: inherit; text-decoration: none }
  .logo { width: 32px; height: 32px; display: block; border-radius: 9px; box-shadow: 0 4px 14px -6px color-mix(in srgb, var(--accent) 70%, transparent); transition: transform .3s cubic-bezier(.3,1.4,.5,1) }
  .logo :global(svg) { display: block; width: 100%; height: 100% }
  .brand:hover .logo { transform: rotate(-6deg) scale(1.05) }
  h1 { font-size: 17px }
  h1 em { font-style: normal; color: var(--accent) }
  .end { margin-left: auto; display: flex; gap: 8px; align-items: center }
  .lvl { border: 0; background: none; font-size: 12.5px; color: var(--muted); padding: 4px 8px; border-radius: 8px }
  .lvl b { color: var(--accent); font-weight: 600 }
  .lvl:hover { background: var(--sunk) }
  @media (max-width: 640px) { .lvl { display: none } .end { margin-left: 0 } }
</style>
