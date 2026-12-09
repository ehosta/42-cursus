<script>
  // Search box with live suggestions: projects (fly to them) and categories (select them).
  import { fade } from "svelte/transition";
  let { nodes, categories, onproject, oncategory } = $props();

  let q = $state(""), open = $state(false), active = $state(0), input;
  const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const STATUS = { done: ["validé", "good"], plan: ["parcours", "info"], bad: ["à corriger", "bad"], out: ["", ""] };

  const results = $derived.by(() => {
    const t = norm(q.trim());
    if (!t) return [];
    const score = name => { const n = norm(name); return n === t ? 0 : n.startsWith(t) ? 1 : n.includes(t) ? 2 : 9; };
    const cats = categories.filter(c => score(c.label) < 9).sort((a, b) => score(a.label) - score(b.label)).slice(0, 3)
      .map(c => ({ kind: "cat", key: c.key, label: c.label, sub: `${c.count} projets` }));
    const projs = nodes.filter(n => score(n.name) < 9 || norm(n.id).includes(t))
      .sort((a, b) => score(a.name) - score(b.name) || (a.status === "out") - (b.status === "out") || a.name.localeCompare(b.name))
      .slice(0, 8).map(n => ({ kind: "proj", key: n.id, label: n.name, status: n.status, sub: n.phase || "" }));
    return [...projs, ...cats];
  });

  function pick(r) {
    if (!r) return;
    if (r.kind === "cat") oncategory(r.key); else onproject(r.key);
    q = ""; open = false; input.blur();
  }
  function key(e) {
    if (e.key === "ArrowDown") { e.preventDefault(); active = Math.min(results.length - 1, active + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); active = Math.max(0, active - 1); }
    else if (e.key === "Enter") { e.preventDefault(); pick(results[active]); }
    else if (e.key === "Escape") { open = false; input.blur(); }
  }
</script>

<div class="search">
  <input bind:this={input} type="search" bind:value={q} placeholder="Chercher un projet ou une catégorie…" aria-label="Chercher un projet ou une catégorie"
    role="combobox" aria-expanded={open && results.length > 0} aria-controls="graph-search-list" autocomplete="off"
    oninput={() => { open = true; active = 0; }} onfocus={() => (open = true)} onblur={() => setTimeout(() => (open = false), 150)} onkeydown={key}>
  {#if open && results.length}
    <ul id="graph-search-list" role="listbox" transition:fade={{ duration: 120 }}>
      {#each results as r, i (r.kind + r.key)}
        <li role="option" aria-selected={i === active}>
          <button type="button" class:active={i === active} onmousedown={e => e.preventDefault()} onclick={() => pick(r)} onmouseenter={() => (active = i)}>
            <span class="ic" aria-hidden="true">{r.kind === "cat" ? "◎" : "→"}</span>
            <span class="nm">{r.label}</span>
            {#if r.kind === "proj" && STATUS[r.status][0]}<span class="pill {STATUS[r.status][1]}">{STATUS[r.status][0]}</span>{/if}
            {#if r.sub}<span class="sub">{r.sub}</span>{/if}
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .search { position: relative }
  input { width: 270px; max-width: 100%; border-radius: 999px; padding: 6px 14px }
  ul { position: absolute; z-index: 30; top: calc(100% + 6px); left: 0; width: max(100%, 340px); list-style: none; margin: 0; padding: 6px;
    background: var(--surface); border: 1px solid var(--line); border-radius: 14px; box-shadow: var(--shadow-lift) }
  li button { width: 100%; display: flex; gap: 8px; align-items: center; border: 0; background: none; text-align: left; padding: 7px 10px; border-radius: 9px; font-size: 13px }
  li button.active { background: var(--accent-soft) }
  .ic { color: var(--accent); width: 14px }
  .nm { flex: 1; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
  .sub { font: 11px var(--f-mono); color: var(--muted); white-space: nowrap }
</style>
