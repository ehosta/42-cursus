<script>
  import { P, TITLES, MEMBER, THEMES, SHORT, CAT_LABEL, TENSION, done, doneMark, fmtK, teamTxt, bonusTxt, maxMark, evalTension, tensionTxt } from "../lib/catalog.js";
  import { S, planned, newPhase, moveItem, renamePhases, setValidated, addJob } from "../lib/state.svelte.js";
  import { M, ui, toast } from "../lib/model.svelte.js";
  import { gainOf, issuesFor } from "../lib/rules.js";
  import { slide } from "svelte/transition";
  import Tags from "./Tags.svelte";

  const themeNames = [...THEMES.map(([n]) => n), "Expérience pro"];
  const filterOpts = [["", "Titres suivis"], ["*", "Tous les projets"],
    ...TITLES.flatMap(t => t.cats.map(c => [`${t.id}:${c.id}`, `${SHORT[t.id]} · ${CAT_LABEL[c.id] || c.name}`])), ["extra", "Hors RNCP"], ["pro", "Expérience pro"], ["core", "Tronc commun"]];

  const list = $derived.by(() => {
    const q = S.q.trim().toLowerCase(), cf = S.catFilter;
    const inPlan = new Set(planned());
    let l = Object.values(P).filter(p => {
      if (p.job && !p.template) return false; // jobs already added: only the entry that adds one is listed
      if (p.core) return !S.coreDone && (cf === "" || cf === "*" || cf === "core");
      if (cf === "core") return false;
      if (p.pro) return cf === "pro" || cf === "*" || cf === "" || S.themes.includes("Expérience pro");
      if (cf === "pro") return false;
      const mem = MEMBER[p.slug] || [];
      if (cf === "extra") return p.extra;
      if (cf === "" && S.tracked.length && mem.length && !mem.some(m => S.tracked.includes(m.t))) return false;
      if (cf.includes(":") && !mem.some(m => `${m.t}:${m.c}` === cf)) return false;
      return true;
    });
    if (S.hideDone) l = l.filter(p => !done(p.slug));
    if (S.favOnly) l = l.filter(p => S.fav.includes(p.slug));
    if (S.themes.length) l = l.filter(p => p.themes.some(t => S.themes.includes(t)));
    if (S.openOnly) l = l.filter(p => !issuesFor(p.slug, S.phases.length, M.where, 99).some(i => i.kind === "bad"));
    if (q) l = l.filter(p => `${p.name} ${p.slug} ${p.obj.join(" ")} ${p.themes.join(" ")} ${p.desc || ""}`.toLowerCase().includes(q));
    const score = p => (p.core ? 2e6 : p.pro ? 1e6 : (MEMBER[p.slug] || []).filter(m => S.tracked.includes(m.t)).length * 1e5 + p.xp);
    const sorters = {
      score: (a, b) => score(b) - score(a), xp: (a, b) => b.xp - a.xp,
      rate: (a, b) => b.xp / (b.h || 1e9) - a.xp / (a.h || 1e9), h: (a, b) => (a.h || 9999) - (b.h || 9999),
      name: (a, b) => a.name.localeCompare(b.name),
    };
    if (S.hideObsolete) l = l.filter(p => !p.obsolete);
    return l.sort((a, b) => (a.obsolete ? 1 : 0) - (b.obsolete ? 1 : 0) || (sorters[S.sort] || sorters.score)(a, b)).map(p => ({ p, inPlan: inPlan.has(p.slug) }));
  });

  function add(slug) {
    if (!S.phases.length) S.phases.push(newPhase());
    if (P[slug].template) { addJob(S.phases.length - 1); toast(`Emploi ajouté à ${S.phases.at(-1).name}`); return; }
    moveItem(slug, S.phases.length - 1);
    renamePhases();
    toast(`${P[slug].name} ajouté à ${S.phases.at(-1).name}`);
  }
  let showFilters = $state(false);
  const activeFilters = $derived(S.themes.length + [S.favOnly, S.openOnly, S.hideObsolete].filter(Boolean).length + (S.hideDone ? 0 : 1));
  const toggleTheme = n => (S.themes = S.themes.includes(n) ? S.themes.filter(x => x !== n) : [...S.themes, n]);
  const toggleFav = s => (S.fav = S.fav.includes(s) ? S.fav.filter(x => x !== s) : [...S.fav, s]);
</script>

<aside class="catalog side" aria-labelledby="catH">
  <h2 id="catH">Catalogue <small>{list.length}</small></h2>
  <input type="search" bind:value={S.q} placeholder="Rechercher un projet, une techno…" aria-label="Rechercher un projet">
  <div class="frow">
    <select bind:value={S.catFilter} aria-label="Compte pour">{#each filterOpts.filter(([v]) => v !== "core" || !S.coreDone) as [v, l]}<option value={v}>{v === "" && !S.tracked.length ? "Projets RNCP" : l}</option>{/each}</select>
    <select bind:value={S.sort} aria-label="Trier par">
      <option value="score">Utilité RNCP</option><option value="xp">XP</option><option value="rate">XP / heure</option>
      <option value="h">Durée</option><option value="name">Nom</option>
    </select>
    <button type="button" class="ftoggle" aria-expanded={showFilters} onclick={() => (showFilters = !showFilters)}>
      Filtres{#if activeFilters}<span class="count">{activeFilters}</span>{/if}
    </button>
  </div>
  {#if showFilters}
    <div class="filters" transition:slide={{ duration: 180 }}>
      <div class="chips" aria-label="Thèmes">
        {#each themeNames as n}
          <button type="button" class="chip" aria-pressed={S.themes.includes(n)} onclick={() => toggleTheme(n)}>{n}</button>
        {/each}
      </div>
      <div class="checks">
        <label><input type="checkbox" bind:checked={S.favOnly}> favoris seulement</label>
        <label><input type="checkbox" bind:checked={S.openOnly}> prérequis OK</label>
        <label><input type="checkbox" bind:checked={S.hideDone}> masquer validés</label>
        <label><input type="checkbox" bind:checked={S.hideObsolete}> masquer obsolètes</label>
      </div>
    </div>
  {/if}

  <div class="list">
    {#each list as { p, inPlan } (p.slug)}
      {@const isDone = done(p.slug)}
      {@const fav = S.fav.includes(p.slug)}
      <div class="card" class:pro={p.pro} class:extra={p.extra} class:obsolete={p.obsolete} class:muted-card={inPlan || isDone} draggable={!inPlan && !isDone}
        ondragstart={e => { ui.drag = p.slug; e.dataTransfer.setData("text/plain", p.slug); e.dataTransfer.effectAllowed = "copyMove"; }}
        ondragend={() => (ui.drag = null)} role="listitem">
        <div class="row1">
          <button type="button" class="nm" onclick={() => (ui.info = p.slug)}>{p.name}</button>
          {#if !p.job}<span class="xp mono">{fmtK(gainOf(p.slug))}</span>{/if}
        </div>
        <div class="meta">
          {#if p.h}<span>{p.h} h</span>{/if}
          {#if !p.pro}<span>{teamTxt(p.team)}</span>{/if}
          {#if p.lvl}<span>niv. {p.lvl}+</span>{/if}
          {#if p.core}<span class="pill info">tronc commun</span>{/if}
          {#if !isDone && ["none", "tight"].includes(evalTension(p.slug)?.lvl)}<span class="tense" title={tensionTxt(evalTension(p.slug))}>{TENSION[evalTension(p.slug).lvl]}</span>{/if}
          {#if p.job}<span class="hors" title="Ne compte pour aucun titre RNCP ni pour l’alumnisation">hors RNCP · sans note · ajoutable à volonté</span>{/if}
          {#if p.extra}<span class="hors" title="Ne compte pour aucun titre RNCP, mais rapporte de l’XP">hors RNCP</span>{/if}
          {#if !p.pro && maxMark(p.slug) <= 100 && S.mark > 100}<span class="cap" title={bonusTxt(p.slug)}>max 100 %</span>{/if}
          {#if p.obsolete}<span class="pill bad" title={p.obsoleteWhy}>obsolète</span>{/if}
          {#if p.isNew}<span class="pill info" title="Ajouté par la dernière synchro intra">nouveau</span>{/if}
          {#if isDone}<span class="pill good">validé {doneMark(p.slug)}</span>
          {:else if inPlan}<span class="pill info">{S.phases[M.where[p.slug]]?.name}</span>{/if}
        </div>
        <Tags slug={p.slug} />
        <div class="acts">
          <button type="button" class="act star" class:on={fav} aria-pressed={fav} aria-label="Favori" title="Favori" onclick={() => toggleFav(p.slug)}>{fav ? "★" : "☆"}</button>
          {#if !p.job}<button type="button" class="act chk" class:on={isDone} aria-pressed={isDone} aria-label="{p.name} validé"
            title={isDone ? "Validé : cliquer pour annuler" : "Marquer comme déjà validé"}
            onclick={() => { const was = isDone, inP = inPlan; setValidated(p.slug, !was); toast(was ? `${p.name} n’est plus validé` : `${p.name} marqué validé${inP ? " et retiré du parcours" : ""}`); }}>✓</button>{/if}
          {#if !inPlan && !isDone}
            <button type="button" class="act add" aria-label="Ajouter {p.name} à la dernière phase" title="Ajouter à la dernière phase" onclick={() => add(p.slug)}>+</button>
          {/if}
        </div>
      </div>
    {:else}
      <p class="note">Aucun projet ne correspond. Retire un filtre.</p>
    {/each}
  </div>
</aside>

<style>
  .catalog { display: grid; gap: 10px; align-content: start }
  @media (min-width: 1100px) { .side { position: sticky; top: calc(var(--header-h, 60px) + 20px); max-height: calc(100vh - var(--header-h, 60px) - 40px); grid-template-rows: auto auto auto auto minmax(0, 1fr) } }
  h2 { font-size: 17px; display: flex; gap: 8px; align-items: baseline }
  h2 small { font: 12px var(--f-mono); color: var(--faint) }
  input[type=search] { width: 100%; padding: 8px 14px; border-radius: 999px }
  .frow { display: flex; gap: 6px; align-items: center }
  .frow select { font-size: 12.5px; padding: 4px 6px; min-width: 0; flex: 1 }
  .ftoggle { border: 1px solid var(--line); background: var(--surface); border-radius: var(--r-sm); padding: 4px 10px; font-size: 12.5px; color: var(--muted);
    display: inline-flex; gap: 6px; align-items: center; white-space: nowrap }
  .ftoggle[aria-expanded="true"] { color: var(--fg); background: var(--sunk) }
  .count { background: var(--accent); color: var(--on-accent); border-radius: 999px; font-size: 10.5px; padding: 0 6px; line-height: 16px }
  .filters { display: grid; gap: 10px; padding: 10px 12px; background: var(--sunk); border-radius: var(--r-sm) }
  .chips { display: flex; flex-wrap: wrap; gap: 5px }
  .chip { border: 1px solid var(--line); background: var(--surface); border-radius: 999px; padding: 2px 10px; font-size: 12px; color: var(--muted); transition: all .2s var(--ease) }
  .chip[aria-pressed="true"] { border-color: transparent; color: var(--accent); background: var(--accent-soft); font-weight: 500 }
  .checks { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 10px; font-size: 12px; color: var(--muted) }
  .checks label { display: inline-flex; gap: 6px; align-items: center }
  .list { display: grid; gap: 6px; overflow: auto; min-height: 120px; padding: 2px 4px 2px 2px; align-content: start }
  @media (max-width: 1099px) { .list { max-height: 60vh } }
  .card { position: relative; background: var(--surface); border: 1px solid transparent; border-radius: var(--r-sm); padding: 9px 12px; display: grid; gap: 3px;
    transition: border-color .2s var(--ease), box-shadow .2s var(--ease) }
  .card[draggable="true"] { cursor: grab }
  .card:hover { border-color: var(--line); box-shadow: var(--shadow) }
  .card.muted-card { opacity: .6 }
  .card.obsolete .nm { text-decoration: line-through; text-decoration-color: color-mix(in srgb, var(--bad) 60%, transparent) }
  .card.pro { background: var(--pro-bg) }
  .card.extra { background: color-mix(in srgb, var(--surface) 55%, var(--sunk)); box-shadow: inset 2px 0 0 color-mix(in srgb, var(--muted) 40%, transparent) }
  .card.extra .acts { background: linear-gradient(to right, transparent, color-mix(in srgb, var(--surface) 55%, var(--sunk)) 16px) }
  .hors { color: var(--muted); font-style: italic }
  .card.pro .xp { color: var(--pro) }
  .row1 { display: flex; align-items: baseline; gap: 8px }
  .nm { flex: 1; font-weight: 500; background: none; border: 0; padding: 0; text-align: left; overflow-wrap: anywhere }
  .nm:hover { color: var(--accent) }
  .xp { font-size: 12px; color: var(--accent); font-weight: 500 }
  .cap, .tense { color: var(--warn) }
  .meta { font: 11px var(--f-mono); color: var(--muted); display: flex; flex-wrap: wrap; gap: 2px 10px; align-items: center }
  /* actions appear on hover (always visible on touch screens) */
  .acts { position: absolute; right: 6px; bottom: 6px; display: flex; gap: 4px; opacity: 0; transition: opacity .15s;
    padding-left: 18px; background: linear-gradient(to right, transparent, var(--surface) 16px) }
  .card.pro .acts { background: linear-gradient(to right, transparent, var(--pro-bg) 16px) }
  .card:hover .acts, .card:focus-within .acts { opacity: 1 }
  @media (hover: none) { .acts { opacity: 1 } }
  .act { width: 24px; height: 24px; border-radius: 999px; border: 1px solid var(--line); background: var(--surface); color: var(--muted); font-size: 12px; line-height: 1; padding: 0;
    display: grid; place-items: center; transition: all .15s }
  .act:hover { color: var(--fg); border-color: var(--muted) }
  .star.on { color: #d9a33a; opacity: 1 }
  .chk:hover, .chk.on { color: var(--good); border-color: var(--good) }
  .chk.on { background: var(--good-bg); border-color: transparent }
  .add { background: var(--accent); color: var(--on-accent); border-color: transparent; font-weight: 600 }
  .add:hover { color: var(--on-accent); background: color-mix(in srgb, var(--accent) 85%, var(--fg)) }
  /* a favourite keeps its star visible */
  .card:has(.star.on) .acts { opacity: 1 }
  .card:has(.star.on):not(:hover) .act:not(.star) { opacity: 0 }
</style>
