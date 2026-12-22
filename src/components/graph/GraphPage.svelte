<script>
  import { fly, fade } from "svelte/transition";
  import { tick } from "svelte";
  import { P, done, fmt, nameOf, teamTxt, TITLES, MEMBER, SHORT, LABEL, CAT_LABEL, THEMES } from "../../lib/catalog.js";
  import { S, planned, newPhase, moveItem, renamePhases } from "../../lib/state.svelte.js";
  import { M, ui, toast } from "../../lib/model.svelte.js";
  import { issuesFor } from "../../lib/rules.js";
  import { selectNodes, buildGraph, chainOf } from "../../lib/graph.js";
  import Graph2D from "./Graph2D.svelte";
  import Graph3D from "./Graph3D.svelte";
  import GraphSearch from "./GraphSearch.svelte";

  const G = S.graph;
  G.mode ??= "3d";
  G.isolated ??= true;
  G.cats ??= [];

  function statusOf(s) {
    if (done(s)) return "done";
    const i = M.where[s];
    if (i === undefined) return "out";
    return issuesFor(s, i, M.where, M.tl[i]?.lvStart ?? 0, M.tl[i], M.sched).some(x => x.kind === "bad") ? "bad" : "plan";
  }
  const ids = $derived(selectNodes({ scope: G.scope, focus: G.focus, tracked: S.tracked, planned: planned(), showDone: G.showDone }));
  const data = $derived.by(() => {
    const g = buildGraph(ids, { where: M.where, statusOf, phaseName: i => S.phases[i]?.name });
    if (!G.isolated) g.nodes = g.nodes.filter(n => n.linked || n.status !== "out");
    return g;
  });
  const chain = $derived(ui.sel && data.nodes.some(n => n.id === ui.sel) ? chainOf(ui.sel, data.links) : null);

  // ---------- categories (RNCP title categories + themes)
  const categories = $derived.by(() => {
    const inGraph = data.nodes.map(n => n.id);
    const out = [];
    for (const t of TITLES) for (const c of t.cats) {
      const ids = inGraph.filter(s => (MEMBER[s] || []).some(m => m.t === t.id && m.c === c.id));
      out.push({ key: `${t.id}:${c.id}`, group: `${LABEL[t.id][0]} · ${LABEL[t.id][1]}`, label: `${SHORT[t.id]} · ${CAT_LABEL[c.id] || c.name}`, ids, count: ids.length });
    }
    for (const [name] of [...THEMES, ["Expérience pro"]]) {
      const ids = inGraph.filter(s => P[s].themes.includes(name));
      out.push({ key: `theme:${name}`, group: "Thèmes", label: name, ids, count: ids.length });
    }
    return out.filter(c => c.count);
  });
  const groups = $derived([...new Set(categories.map(c => c.group))]);
  const matchSet = $derived.by(() => {
    const picked = categories.filter(c => G.cats.includes(c.key));
    return picked.length ? new Set(picked.flatMap(c => c.ids)) : null;
  });
  const lit = $derived(chain ?? matchSet);
  let catsOpen = $state(false);
  async function toggleCat(key, on = !G.cats.includes(key)) {
    G.cats = on ? [...new Set([...G.cats, key])] : G.cats.filter(k => k !== key);
    ui.sel = null;
    await tick();
    if (matchSet) view?.fitIds(matchSet);
  }
  const catLabel = key => categories.find(c => c.key === key)?.label || key.replace(/^theme:/, "");
  const sel = $derived(ui.sel ? P[ui.sel] : null);
  const selNode = $derived(data.nodes.find(n => n.id === ui.sel));

  let view; // Graph2D | Graph3D instance
  function select(id, center = false) {
    ui.sel = id;
    if (center) view?.focusNode(id);
  }
  function add(slug) {
    if (!S.phases.length) S.phases.push(newPhase());
    moveItem(slug, S.phases.length - 1);
    renamePhases();
    toast(`${P[slug].name} ajouté à ${S.phases.at(-1).name}`);
  }
  const unlocks = s => data.links.filter(l => l.source === s).map(l => l.target);
  const prereqs = s => data.links.filter(l => l.target === s).map(l => l.source);
  const STATUS = { done: ["validé", "good"], plan: ["dans le parcours", "info"], bad: ["prérequis mal placé", "bad"], out: ["hors parcours", ""] };
</script>

<section class="page">
  <div class="toolbar">
    <div class="seg" role="group" aria-label="Dimension">
      <button type="button" aria-pressed={G.mode === "2d"} onclick={() => (G.mode = "2d")}>2D</button>
      <button type="button" aria-pressed={G.mode === "3d"} onclick={() => (G.mode = "3d")}>3D</button>
    </div>
    <div class="seg" role="group" aria-label="Projets affichés">
      <button type="button" aria-pressed={G.scope === "all"} onclick={() => (G.scope = "all")}>Tous</button>
      <button type="button" aria-pressed={G.scope === "tracked"} onclick={() => (G.scope = "tracked")}>Titres suivis</button>
      <button type="button" aria-pressed={G.scope === "plan"} onclick={() => (G.scope = "plan")}>Mon parcours</button>
      <button type="button" aria-pressed={G.scope === "focus"} disabled={!ui.sel && !G.focus}
        onclick={() => { G.scope = "focus"; G.focus = ui.sel || G.focus; }} title="Ancêtres et descendants du projet sélectionné">Autour de la sélection</button>
    </div>
    <GraphSearch nodes={data.nodes} {categories} onproject={id => select(id, true)} oncategory={key => toggleCat(key, true)} />
    <div class="catpick">
      <button type="button" class="btn" aria-expanded={catsOpen} onclick={() => (catsOpen = !catsOpen)}>Catégories{G.cats.length ? ` · ${G.cats.length}` : ""} ▾</button>
      {#if catsOpen}
        <div class="pop panel" transition:fade={{ duration: 120 }}>
          {#each groups as g}
            <div class="grp"><b>{g}</b>
              <div class="chips">
                {#each categories.filter(c => c.group === g) as c (c.key)}
                  <button type="button" class="chip" aria-pressed={G.cats.includes(c.key)} onclick={() => toggleCat(c.key)}>{c.label.replace(/^R\w+ · /, "")} <small>{c.count}</small></button>
                {/each}
              </div>
            </div>
          {/each}
          <div class="row"><button type="button" class="btn small ghost" onclick={() => { G.cats = []; }}>Tout désélectionner</button>
            <button type="button" class="btn small primary" onclick={() => (catsOpen = false)}>OK</button></div>
        </div>
      {/if}
    </div>
    <div class="toggles">
      <label class="field"><input type="checkbox" bind:checked={G.highlight}> mettre en avant mon parcours</label>
      <label class="field"><input type="checkbox" bind:checked={G.showDone}> validés</label>
      <label class="field"><input type="checkbox" bind:checked={G.isolated}> sans lien</label>
    </div>
    <span class="count mono">{data.nodes.length} projets · {data.links.length} liens</span>
  </div>
  {#if G.cats.length}
    <div class="selected-cats" transition:fade={{ duration: 150 }}>
      <span class="muted">Catégories :</span>
      {#each G.cats as k (k)}<span class="pill info">{catLabel(k)} <button type="button" aria-label="Retirer {catLabel(k)}" onclick={() => toggleCat(k, false)}>✕</button></span>{/each}
      <span class="muted mono">{matchSet?.size ?? 0} projets</span>
      <button type="button" class="btn small" onclick={() => matchSet && view?.fitIds(matchSet)}>Y aller</button>
      <button type="button" class="btn small ghost" onclick={() => (G.cats = [])}>Effacer</button>
    </div>
  {/if}

  <div class="stage">
    {#key G.mode}
      <div class="canvas" in:fade={{ duration: 200 }}>
        {#if G.mode === "3d"}
          <Graph3D bind:this={view} {data} chain={lit} selected={ui.sel} highlight={G.highlight} onselect={select} />
        {:else}
          <Graph2D bind:this={view} {data} chain={lit} selected={ui.sel} highlight={G.highlight} onselect={select} />
        {/if}
      </div>
    {/key}

    <div class="legend panel">
      <span><i class="sw plan"></i>dans le parcours</span>
      <span><i class="sw done"></i>validé</span>
      <span><i class="sw bad"></i>prérequis mal placé</span>
      <span><i class="sw out"></i>hors parcours</span>
      <span><i class="ln"></i>requis</span><span><i class="ln any"></i>un parmi plusieurs</span>
      <span class="hint">{G.mode === "2d" ? "Glisser : déplacer · molette ou pincer : zoom · double-clic : centrer" : "Clique un projet pour t’en approcher"}</span>
    </div>

    {#if G.mode === "3d"}
      <div class="keys panel" aria-label="Commandes 3D">
        <div><span class="mouse">glisser</span> tourner autour</div>
        <div><span class="mouse">clic droit</span> ou <kbd>←</kbd><kbd>↑</kbd><kbd>→</kbd><kbd>↓</kbd> se déplacer</div>
        <div><span class="mouse">molette</span> ou <kbd>+</kbd><kbd>−</kbd> zoomer vers la souris</div>
      </div>
    {/if}

    <div class="zoom">
      <button type="button" class="btn" aria-label="Zoomer" onclick={() => view?.zoomBy(1.4)}>+</button>
      <button type="button" class="btn" aria-label="Dézoomer" onclick={() => view?.zoomBy(1 / 1.4)}>−</button>
      <button type="button" class="btn" onclick={() => view?.fit()}>Tout voir</button>
      <button type="button" class="btn" onclick={() => view?.fit(true)}>Mon parcours</button>
    </div>

    {#if sel}
      <aside class="side panel" transition:fly={{ x: 24, duration: 220 }}>
        <button type="button" class="icon-btn close" aria-label="Fermer" onclick={() => (ui.sel = null)}>✕</button>
        <h3>{sel.name}</h3>
        <div class="meta mono">
          {#if selNode}<span class="pill {STATUS[selNode.status][1]}">{STATUS[selNode.status][0]}{selNode.phase ? ` · ${selNode.phase}` : ""}</span>{/if}
          {#if sel.obsolete}<span class="pill bad">obsolète</span>{/if}
          <span>{fmt(sel.xp)} XP</span>{#if sel.h}<span>{sel.h} h</span>{/if}{#if !sel.pro}<span>{teamTxt(sel.team)}</span>{/if}
        </div>
        {#if sel.desc}<p class="desc">{sel.desc}</p>{/if}
        {#if prereqs(ui.sel).length}
          <div><b>Prérequis</b><div class="links">{#each prereqs(ui.sel) as s}<button type="button" class="chipbtn" onclick={() => select(s, true)}>{nameOf(s)}{done(s) ? " ✓" : ""}</button>{/each}</div></div>
        {/if}
        {#if unlocks(ui.sel).length}
          <div><b>Débloque</b><div class="links">{#each unlocks(ui.sel) as s}<button type="button" class="chipbtn" onclick={() => select(s, true)}>{nameOf(s)}</button>{/each}</div></div>
        {/if}
        <div class="row">
          {#if M.where[ui.sel] === undefined && !done(ui.sel)}<button type="button" class="btn primary small" onclick={() => add(ui.sel)}>Ajouter au parcours</button>{/if}
          <button type="button" class="btn small" onclick={() => view?.focusNode(ui.sel)}>Centrer</button>
          <button type="button" class="btn small ghost" onclick={() => (ui.info = ui.sel)}>Fiche complète</button>
        </div>
      </aside>
    {/if}
  </div>
</section>

<style>
  .page { height: calc(100dvh - var(--header-h, 68px)); display: grid; grid-template-rows: auto auto minmax(0, 1fr) }
  .catpick { position: relative }
  .pop { position: absolute; z-index: 30; top: calc(100% + 6px); left: 0; width: min(560px, 90vw); max-height: 60vh; overflow: auto; display: grid; gap: 12px; box-shadow: var(--shadow-lift) }
  .grp { display: grid; gap: 6px }
  .grp b { font-size: 12px; color: var(--muted); font-weight: 600 }
  .chips { display: flex; flex-wrap: wrap; gap: 5px }
  .chip { border: 1px solid var(--line); background: var(--surface); border-radius: 999px; padding: 2px 10px; font-size: 12.5px; color: var(--fg); transition: all .2s var(--ease) }
  .chip small { color: var(--muted); font: 10.5px var(--f-mono); margin-left: 3px }
  .chip[aria-pressed="true"] { background: var(--accent); border-color: transparent; color: var(--on-accent) }
  .chip[aria-pressed="true"] small { color: inherit; opacity: .8 }
  .selected-cats { display: flex; flex-wrap: wrap; gap: 6px 8px; align-items: center; padding: 7px max(16px, env(safe-area-inset-right, 0px)) 7px max(16px, env(safe-area-inset-left, 0px));
    border-bottom: 1px solid var(--line); background: color-mix(in srgb, var(--accent-soft) 45%, var(--surface)); font-size: 12.5px }
  .selected-cats .pill button { border: 0; background: none; color: inherit; padding: 0 0 0 2px; font-size: 11px }
  .toolbar { display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; padding: 10px max(16px, env(safe-area-inset-right, 0px)) 10px max(16px, env(safe-area-inset-left, 0px)); border-bottom: 1px solid var(--line); background: var(--surface) }
  .seg button:disabled { opacity: .4; cursor: default }
  .toggles { display: flex; flex-wrap: wrap; gap: 4px 12px }
  .toggles .field { font-size: 12.5px; gap: 5px }
  .count { font-size: 12px; color: var(--muted); margin-left: auto }
  .selected-cats { grid-row: 2 }
  .stage { grid-row: 3; position: relative; overflow: hidden; background: var(--bg) }
  .canvas { position: absolute; inset: 0 }
  .legend { position: absolute; left: 14px; bottom: 14px; display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 12px; color: var(--muted); max-width: min(560px, calc(100% - 28px)); padding: 8px 12px;
    background: color-mix(in srgb, var(--surface) 88%, transparent); backdrop-filter: blur(8px) }
  .legend span { display: inline-flex; gap: 6px; align-items: center }
  .hint { flex-basis: 100%; color: var(--faint) }
  .sw { width: 14px; height: 10px; border-radius: 4px; border: 1.5px solid var(--line); display: inline-block; background: var(--surface) }
  .sw.done { background: var(--good-bg); border-color: var(--good) }
  .sw.plan { background: var(--accent-soft); border-color: var(--accent) }
  .sw.bad { background: var(--bad-bg); border-color: var(--bad) }
  .sw.out { border-style: dashed }
  .ln { width: 22px; border-top: 1.5px solid var(--muted); display: inline-block }
  .ln.any { border-top-style: dashed }
  .keys { position: absolute; left: 14px; top: 14px; display: grid; gap: 5px; font-size: 12px; color: var(--muted); padding: 10px 12px;
    background: color-mix(in srgb, var(--surface) 88%, transparent); backdrop-filter: blur(8px); pointer-events: none }
  kbd { display: inline-grid; place-items: center; min-width: 20px; height: 20px; padding: 0 5px; margin-right: 3px; border: 1px solid var(--line); border-bottom-width: 2px;
    border-radius: 5px; background: var(--surface); color: var(--fg); font: 500 11px var(--f-mono) }
  .mouse { font: 500 11px var(--f-mono); color: var(--fg) }
  .zoom { position: absolute; right: 14px; bottom: 14px; display: flex; gap: 6px; flex-wrap: wrap; justify-content: end }
  .zoom .btn { background: color-mix(in srgb, var(--surface) 90%, transparent); backdrop-filter: blur(8px); min-width: 34px; justify-content: center }
  .side { position: absolute; top: 14px; right: 14px; width: min(340px, calc(100% - 28px)); max-height: calc(100% - 80px); overflow: auto; display: grid; gap: 10px;
    background: color-mix(in srgb, var(--surface) 94%, transparent); backdrop-filter: blur(10px); box-shadow: var(--shadow-lift) }
  .side h3 { font-size: 19px; padding-right: 28px }
  .close { position: absolute; top: 10px; right: 10px }
  .meta { display: flex; flex-wrap: wrap; gap: 4px 10px; font-size: 11.5px; color: var(--muted); align-items: center }
  .desc { margin: 0; font-size: 13px; color: var(--muted); display: -webkit-box; -webkit-line-clamp: 5; line-clamp: 5; -webkit-box-orient: vertical; overflow: hidden }
  b { font-size: 12.5px; font-weight: 600 }
  .links { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px }
  .chipbtn { border: 1px solid var(--line); background: var(--surface); border-radius: 999px; padding: 1px 9px; font-size: 12px; transition: border-color .2s }
  .chipbtn:hover { border-color: var(--accent); color: var(--accent) }
  .row { display: flex; flex-wrap: wrap; gap: 6px }
  @media (max-width: 700px) { .count { margin-left: 0 } .legend .hint { display: none } }
</style>
