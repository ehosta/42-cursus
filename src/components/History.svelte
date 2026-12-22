<script>
  // Every change made to the parcours, latest first: click one to go back to how things were right after it.
  import { hist, goTo, clearHistory } from "../lib/history.svelte.js";
  const days = $derived.by(() => {
    const out = [];
    hist.items.forEach((x, k) => {
      const d = new Date(x.t).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
      if (out[0]?.d !== d) out.unshift({ d, items: [] });
      out[0].items.unshift({ ...x, k });
    });
    return out;
  });
  const hour = t => new Date(t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  let sure = $state(false);
</script>

<h3>Historique</h3>
<p class="muted">Clique sur une étape pour y revenir. Celles d’après restent disponibles tant que tu ne modifies rien. Raccourcis : Ctrl ou ⌘ + Z, et avec Maj pour rétablir.</p>

{#each days as g (g.d)}
  <section>
    <h4>{g.d}</h4>
    <ol>
      {#each g.items as x (x.k)}
        <li><button type="button" class:on={x.k === hist.at} class:undone={x.k > hist.at} aria-current={x.k === hist.at ? "step" : undefined} onclick={() => goTo(x.k)}>
          <time class="mono">{hour(x.t)}</time><span>{x.label}</span>{#if x.k === hist.at}<em>maintenant</em>{:else if x.k > hist.at}<em>annulé</em>{/if}
        </button></li>
      {/each}
    </ol>
  </section>
{/each}

<div class="foot">
  <span class="note">Les 60 dernières modifications du parcours et des réglages, dans ce navigateur.</span>
  {#if hist.items.length > 1}
    {#if sure}<button type="button" class="btn small bad" onclick={() => { clearHistory(); sure = false; }}>Oui, effacer</button><button type="button" class="btn ghost small" onclick={() => (sure = false)}>Annuler</button>
    {:else}<button type="button" class="btn ghost small" onclick={() => (sure = true)}>Effacer l’historique</button>{/if}
  {/if}
</div>

<style>
  h3 { font-size: 22px }
  h4 { font: 600 12.5px var(--f-body); color: var(--muted); margin: 0 0 4px }
  p { margin: 0; font-size: 13px }
  ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px }
  li button { width: 100%; display: grid; grid-template-columns: 44px minmax(0, 1fr) auto; gap: 10px; align-items: baseline; text-align: left; border: 0; background: none;
    padding: 7px 10px; border-radius: var(--r-sm); color: inherit; font-size: 13.5px }
  li button:hover { background: var(--sunk) }
  li button.on { background: var(--accent-soft) }
  .undone span { color: var(--muted); text-decoration: line-through }
  time { font-size: 11.5px; color: var(--muted) }
  em { font-style: normal; font-size: 11.5px; color: var(--muted) }
  .on em { color: var(--accent) }
  .foot { display: flex; flex-wrap: wrap; gap: 8px; align-items: center }
  .foot .note { flex: 1; min-width: 200px }
</style>
