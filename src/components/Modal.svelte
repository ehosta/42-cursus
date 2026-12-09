<script>
  import { onMount } from "svelte";
  let { onclose, wide = false, children } = $props();
  let dlg;
  onMount(() => dlg.showModal());
</script>

<dialog bind:this={dlg} class:wide onclose={onclose} onclick={e => e.target === dlg && dlg.close()}>
  <div class="body">
    <button type="button" class="icon-btn close" aria-label="Fermer" onclick={() => dlg.close()}>✕</button>
    {@render children()}
  </div>
</dialog>

<style>
  dialog {
    border: 1px solid var(--line); border-radius: 18px; background: var(--surface); color: var(--fg); padding: 0;
    width: min(620px, calc(100vw - 32px)); max-height: calc(100vh - 48px); box-shadow: var(--shadow-lift);
    animation: pop .22s var(--ease);
  }
  dialog.wide { width: min(780px, calc(100vw - 32px)) }
  dialog::backdrop { background: rgb(20 20 30 / .28); backdrop-filter: blur(3px); animation: fadein .2s }
  .body { display: grid; gap: 14px; padding: 22px 24px 24px; position: relative }
  .close { position: absolute; top: 14px; right: 14px }
  @keyframes pop { from { opacity: 0; transform: translateY(8px) scale(.98) } }
  @keyframes fadein { from { opacity: 0 } }
</style>
