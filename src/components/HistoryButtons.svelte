<script>
  // Undo / redo, and the list of changes. Used above the parcours and on the calendar.
  import { ui } from "../lib/model.svelte.js";
  import { hist, undo, redo } from "../lib/history.svelte.js";
</script>

<span class="hist" data-tour="history">
  <button type="button" class="icon-btn" aria-label="Annuler" title={hist.canUndo ? `Annuler : ${hist.items[hist.at].label}` : "Rien à annuler"} disabled={!hist.canUndo} onclick={undo}><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 4L3.5 8l4 4M3.5 8H12a4.5 4.5 0 010 9H8" /></svg></button>
  <button type="button" class="icon-btn" aria-label="Rétablir" title={hist.canRedo ? `Rétablir : ${hist.items[hist.at + 1].label}` : "Rien à rétablir"} disabled={!hist.canRedo} onclick={redo}><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 4l4 4-4 4M16.5 8H8a4.5 4.5 0 000 9h4" /></svg></button>
  <button type="button" class="btn ghost small" onclick={() => (ui.dialog = "history")}>Historique</button>
</span>

<style>
  .hist { display: inline-flex; align-items: center; gap: 2px }
  .icon-btn:disabled { opacity: .35; cursor: default }
</style>
