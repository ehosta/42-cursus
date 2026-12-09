<script>
  // RNCP categories a project counts for (tracked titles only), as one light line of text.
  // Highlighted: the category it is actually used for in the current plan.
  import { P, MEMBER, SHORT, LABEL, CAT_LABEL } from "../lib/catalog.js";
  import { S } from "../lib/state.svelte.js";
  import { M } from "../lib/model.svelte.js";
  let { slug } = $props();
  const mem = $derived((MEMBER[slug] || []).filter(m => S.tracked.includes(m.t)));
</script>

{#if mem.length && !P[slug].pro}
  <p class="cats">
    {#each mem as m, k}{k ? " · " : ""}<span class:used={M.used.has(`${m.t}:${m.c}:${slug}`)} title={LABEL[m.t].join(" · ")}>{SHORT[m.t]} {CAT_LABEL[m.c] || m.c}</span>{/each}
  </p>
{/if}

<style>
  .cats { margin: 0; font-size: 11.5px; color: var(--faint); line-height: 1.45 }
  .used { color: var(--accent); font-weight: 500 }
</style>
