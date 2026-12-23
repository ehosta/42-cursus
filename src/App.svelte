<script>
  import { fly } from "svelte/transition";
  import { S, persist, patchProg } from "./lib/state.svelte.js";
  import { M, ui, toast, openSettings } from "./lib/model.svelte.js";
  import Header from "./components/Header.svelte";
  import Catalog from "./components/Catalog.svelte";
  import PlanView from "./components/PlanView.svelte";
  import GraphPage from "./components/graph/GraphPage.svelte";
  import CalendarPage from "./components/CalendarPage.svelte";
  import HelpPage from "./components/HelpPage.svelte";
  import Tour from "./components/Tour.svelte";
  import { startTour } from "./lib/tour.svelte.js";
  import { route } from "./lib/router.svelte.js";
  import Summary from "./components/Summary.svelte";
  import Modal from "./components/Modal.svelte";
  import ProjectInfo from "./components/ProjectInfo.svelte";
  import Settings from "./components/Settings.svelte";
  import Library from "./components/Library.svelte";
  import Pace from "./components/Pace.svelte";
  import History from "./components/History.svelte";
  import { track, undo, redo } from "./lib/history.svelte.js";
  import { historyCopy } from "./lib/state.svelte.js";
  import { pruneLinks, clash } from "./lib/links.js";
  import { nameOf } from "./lib/catalog.js";
  import Todo from "./components/Todo.svelte";

  // Autosave the whole state on every change.
  $effect(() => { JSON.stringify(S); persist(); });
  // Locked projects stay together: locks of projects gone, dates set by hand that fall between two of them.
  $effect(() => pruneLinks());
  $effect(() => {
    const s = S.links.length ? clash(M.sched) : null;
    if (!s) return;
    patchProg(s, { from: null });
    toast(`${nameOf(s)} : date de début retirée, elle séparait des projets cadenassés`);
  });
  // Each change goes to the history.
  $effect(() => { historyCopy(); track(); });
  function key(e) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || !["z", "y"].includes(e.key.toLowerCase())) return;
    if (ui.dialog || ui.info || e.target.closest?.("input, textarea, select, [contenteditable]")) return; // text fields have their own undo
    e.preventDefault();
    if (e.shiftKey || e.key.toLowerCase() === "y") redo(); else undo();
  }
</script>

<svelte:window onkeydown={key} />
<Header />

{#if route.page === "graph"}
  <GraphPage />
{:else if route.page === "calendar"}
  <CalendarPage />
{:else if route.page === "help"}
  <HelpPage />
{:else}
<main class="app">
  <Catalog />
  <section class="center" aria-label="Parcours">
    {#if !Number(S.level) && !Object.keys(S.validated).length && !S.coreDone}
      <div class="welcome">
        <p><b>Pour des projections justes</b>, indique ton niveau actuel et ce que tu as déjà validé.</p>
        <span class="wa"><button type="button" class="btn small" onclick={() => startTour("discover")}>Visite guidée</button>
        <button type="button" class="btn primary small" onclick={() => openSettings("profile")}>Renseigner mon profil</button></span>
      </div>
    {/if}
    <PlanView />
  </section>
  <Summary />
</main>
{/if}

{#if ui.info}
  <Modal onclose={() => (ui.info = null)}><ProjectInfo slug={ui.info} /></Modal>
{/if}
{#if ui.dialog === "settings"}
  <Modal onclose={() => (ui.dialog = null)} wide><Settings /></Modal>
{:else if ui.dialog === "library"}
  <Modal onclose={() => (ui.dialog = null)} wide><Library /></Modal>
{:else if ui.dialog === "pace"}
  <Modal onclose={() => (ui.dialog = null)} wide><Pace /></Modal>
{:else if ui.dialog === "history"}
  <Modal onclose={() => (ui.dialog = null)}><History /></Modal>
{:else if ui.dialog === "todo"}
  <Modal onclose={() => (ui.dialog = null)}><Todo /></Modal>
{/if}

<Tour />

{#if ui.toast}
  <div class="toast" role="status" transition:fly={{ y: 12, duration: 220 }}>{ui.toast}</div>
{/if}

<style>
  .app {
    display: grid; grid-template-columns: minmax(270px, 310px) minmax(0, 1fr) minmax(280px, 320px); gap: 28px; align-items: start;
    padding: 24px max(16px, env(safe-area-inset-right, 0px)) 56px max(16px, env(safe-area-inset-left, 0px)); max-width: 1640px; margin: 0 auto;
  }
  .app > :global(*) { min-width: 0 }
  .center { display: grid; gap: 16px; align-content: start }
  .welcome { display: flex; flex-wrap: wrap; gap: 10px 16px; align-items: center; justify-content: space-between; padding: 12px 16px;
    border-radius: var(--r); background: var(--accent-soft); font-size: 13.5px }
  .welcome p { margin: 0 }
  .wa { display: flex; gap: 6px }
  @media (max-width: 1099px) { .app { grid-template-columns: minmax(0, 1fr) } }
  .toast {
    position: fixed; left: 50%; translate: -50% 0; bottom: calc(20px + env(safe-area-inset-bottom, 0px)); z-index: 60;
    background: var(--fg); color: var(--bg); padding: 9px 16px; border-radius: 999px; font-size: 13px; box-shadow: var(--shadow-lift);
  }
</style>
