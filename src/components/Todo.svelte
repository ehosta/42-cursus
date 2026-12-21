<script>
  // "À faire" popup: the next steps in order, from the same dates as the calendar.
  import { M, ui } from "../lib/model.svelte.js";
  import { todo } from "../lib/todo.js";
  import { dayTxt } from "../lib/alumni.js";
  import { go } from "../lib/router.svelte.js";

  const steps = $derived(todo(M.sched, M.alumni));
  let all = $state(false);
  const shown = $derived(all ? steps : steps.slice(0, 6));
  const ICON = { start: "▶", work: "⌨", evals: "✓", pro: "💼", alert: "⚠" };
  const open = s => { if (!s.slug) return; ui.dialog = null; ui.info = s.slug; };
</script>

<h2>À faire</h2>
<p class="muted">Dans l’ordre, d’après les dates de ton parcours et du calendrier.</p>
{#if !steps.length}
  <p>Rien de prévu : ajoute des projets à ton parcours.</p>
{:else}
  <ol>
    {#each shown as s, k (k)}
      <li class="k-{s.kind}" class:late={s.late} class:now={s.now}>
        <span class="ic" aria-hidden="true">{ICON[s.kind]}</span>
        <button type="button" class="txt" disabled={!s.slug} onclick={() => open(s)}>
          <b>{s.text}</b>
          {#if s.note}<span>{s.note}</span>{/if}
        </button>
        <time class="mono">{s.late ? "en retard" : s.now ? "maintenant" : dayTxt(s.date)}</time>
      </li>
    {/each}
  </ol>
  <div class="foot">
    {#if steps.length > 6}<button type="button" class="btn small" onclick={() => (all = !all)}>{all ? "Moins" : `Tout voir (${steps.length})`}</button>{/if}
    <button type="button" class="btn small" onclick={() => { ui.dialog = null; go("calendar"); }}>Ouvrir le calendrier</button>
  </div>
{/if}

<style>
  h2 { margin: 0 0 2px }
  .muted { margin: 0 0 14px; color: var(--muted); font-size: 13px }
  ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; counter-reset: n }
  li { display: grid; grid-template-columns: 28px minmax(0, 1fr) auto; gap: 10px; align-items: center; padding: 9px 12px;
    border-radius: var(--r-sm); background: var(--sunk); border-left: 3px solid transparent }
  li.now { border-left-color: var(--accent) }
  li.late { border-left-color: var(--bad); background: color-mix(in srgb, var(--bad) 9%, var(--sunk)) }
  .ic { display: grid; place-items: center; width: 28px; height: 28px; border-radius: 8px; background: var(--surface); font-size: 13px }
  .txt { display: grid; gap: 1px; text-align: left; border: 0; background: none; padding: 0; color: inherit; min-width: 0 }
  .txt:not(:disabled):hover b { color: var(--accent) }
  .txt b { font-size: 13.5px; font-weight: 600 }
  .txt span { font-size: 12px; color: var(--muted) }
  time { font-size: 11.5px; color: var(--muted); white-space: nowrap }
  li.late time { color: var(--bad); font-weight: 600 }
  li.now:not(.late) time { color: var(--accent); font-weight: 600 }
  .foot { display: flex; gap: 8px; justify-content: flex-end; margin-top: 14px }
</style>
