<script>
  // One setting: its name, what it changes in plain words, and the control on the right.
  let { name, unit = "", required = false, children, hint } = $props();
</script>

<label class="set" class:required>
  <span class="t"><b>{name}{#if required}<i>à renseigner</i>{/if}</b><small>{@render hint?.()}</small></span>
  <span class="c">{@render children()}{#if unit}<em>{unit}</em>{/if}</span>
</label>

<style>
  .set { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px 20px; align-items: center; padding: 11px 0; border-top: 1px solid var(--line) }
  .t { display: grid; gap: 1px }
  b { font-size: 13.5px; font-weight: 550 }
  b i { font: 500 11px var(--f-body); color: var(--warn); background: var(--warn-bg); border-radius: 999px; padding: 1px 8px; margin-left: 8px }
  small { font-size: 12.5px; line-height: 1.45; color: var(--muted) }
  .c { display: inline-flex; align-items: center; gap: 6px }
  .c :global(input[type=number]) { width: 76px; text-align: right }
  .c :global(input[type=checkbox]) { width: 18px; height: 18px }
  .c em { font-style: normal; font-size: 12.5px; color: var(--muted); min-width: 46px }
  .required .c :global(input) { border-color: var(--warn) }
  @media (max-width: 560px) { .set { grid-template-columns: 1fr } .c { justify-self: start } }
</style>
