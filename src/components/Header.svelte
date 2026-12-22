<script>
  import { lvOf } from "../lib/catalog.js";
  import { planned, curXp, baseLevel } from "../lib/state.svelte.js";
  import { ui, openSettings } from "../lib/model.svelte.js";
  import { gainOf } from "../lib/rules.js";
  import { route, go } from "../lib/router.svelte.js";
  import logo from "../assets/logo.svg?raw";
  import { M } from "../lib/model.svelte.js";
  import { todo } from "../lib/todo.js";
  const urgent = $derived(todo(M.sched, M.alumni).filter(s => s.now || s.late).length);
  let hh = $state(60);
  $effect(() => document.documentElement.style.setProperty("--header-h", `${hh}px`));

  const finalLv = $derived(lvOf(curXp() + planned().reduce((a, s) => a + gainOf(s), 0)));
</script>

<header class="top" bind:clientHeight={hh}>
  <a class="brand" href="#parcours" onclick={e => { e.preventDefault(); go("plan"); }}>
    <span class="logo" aria-hidden="true">{@html logo}</span>
    <h1 aria-label="42 Cursus"><b aria-hidden="true">42</b><em aria-hidden="true">Cursus</em></h1>
  </a>

  <nav class="seg" aria-label="Pages">
    <button type="button" aria-pressed={route.page === "plan"} onclick={() => go("plan")}>Parcours</button>
    <button type="button" aria-pressed={route.page === "graph"} onclick={() => go("graph")}>Graphe</button>
    <button type="button" aria-pressed={route.page === "calendar"} onclick={() => go("calendar")}>Calendrier</button>
    <button type="button" aria-pressed={route.page === "help"} onclick={() => go("help")}>Aide</button>
  </nav>

  <div class="end">
    <button type="button" class="btn todo" class:hot={urgent} onclick={() => (ui.dialog = "todo")} title="Ce qu’il faut faire, dans l’ordre"
      aria-label={urgent ? `À faire : ${urgent} maintenant` : "À faire"}>
      <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3 5.5l1.6 1.6L7.5 4.2M3 11.5l1.6 1.6 2.9-2.9M10.5 6h6.5M10.5 12h6.5M10.5 16.5h4"/></svg>
      À faire{#if urgent}<span class="badge mono">{urgent}</span>{/if}
    </button>
    <button type="button" class="lvl mono" title="Niveau de départ → niveau projeté (modifiable dans Réglages)" onclick={() => openSettings("profile")}>
      niv. {baseLevel().toFixed(2)} <span aria-hidden="true">→</span> <b>{finalLv.toFixed(2)}</b>
    </button>
    <button type="button" class="btn" data-tour="settings" onclick={() => (ui.dialog = "settings")}>Réglages</button>
    <button type="button" class="btn primary" data-tour="library" onclick={() => (ui.dialog = "library")}>Sauvegardes</button>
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
  /* wordmark: a heavy, tight "42" and a lighter "cursus" in the accent gradient, on one baseline */
  h1 { display: flex; align-items: center; gap: 6px; font-size: 19px; line-height: 1; letter-spacing: -.02em }
  /* the pill is centred on the word; the right padding makes up for the negative tracking after the last digit */
  h1 b { display: inline-grid; place-items: center; height: 22px; box-sizing: border-box;
    padding: 1px calc(5px + .06em) 0 5px; font-family: var(--f-mono, ui-monospace, monospace); font-weight: 800; letter-spacing: -.06em;
    line-height: 1; border-radius: 6px; color: var(--bg); background: var(--fg); font-size: 15px }
  h1 em { font-style: normal; font-weight: 650;
    background: linear-gradient(100deg, var(--accent), color-mix(in srgb, var(--accent) 45%, #c084fc));
    -webkit-background-clip: text; background-clip: text; color: transparent }
  .todo .badge { min-width: 18px; padding: 0 5px; border-radius: 999px; background: var(--accent); color: var(--on-accent); font-size: 11px; line-height: 18px; text-align: center }
  .todo.hot .badge { background: var(--bad) }
  .brand:hover h1 b { background: var(--accent) }
  .end { margin-left: auto; display: flex; gap: 8px; align-items: center }
  .lvl { border: 0; background: none; font-size: 12.5px; color: var(--muted); padding: 4px 8px; border-radius: 8px }
  .lvl b { color: var(--accent); font-weight: 600 }
  .lvl:hover { background: var(--sunk) }
  @media (max-width: 640px) { .lvl { display: none } .end { margin-left: 0 } }
</style>
