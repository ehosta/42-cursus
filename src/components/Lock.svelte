<script>
  // Padlock icon, open or closed.
  let { open = false } = $props();
</script>

<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <rect x="3" y="7.2" width="10" height="6.8" rx="1.6" fill={open ? "none" : "currentColor"} /><path d={open ? "M5.4 7V4.6a2.6 2.6 0 0 1 5-1" : "M5.4 7V4.8a2.6 2.6 0 0 1 5.2 0V7"} />
</svg>
