<script>
  import { flip } from "svelte/animate";
  import { scale } from "svelte/transition";
  import { P, fmt } from "../lib/catalog.js";
  import { S, moveItem, movePhase, renamePhases, addJob } from "../lib/state.svelte.js";
  import { M, ui } from "../lib/model.svelte.js";
  import { monthTxt, rhythmTxt } from "../lib/rules.js";
  import { alumniAdvice, dayTxt } from "../lib/alumni.js";
  import { nameOf } from "../lib/catalog.js";
  import { hasLink, addLink, removeLink } from "../lib/links.js";
  import Lock from "./Lock.svelte";
  import PlanItem from "./PlanItem.svelte";

  let { ph, i } = $props();
  const info = $derived(M.tl[i]);
  let over = $state(null);

  let phaseOver = $state(false);
  // a phase with contracts shows them in a second column; ph.items keeps them all in one list
  const pros = $derived(ph.items.filter(s => P[s].pro));
  const cols = $derived(pros.length ? [{ id: "prj", name: "Projets", items: ph.items.filter(s => !P[s].pro) }, { id: "pro", name: "Expériences pro", items: pros }]
    : [{ id: "all", items: ph.items }]);
  // tie two projects that follow each other, or untie them
  const lock = (a, b) => (hasLink(a, b) ? removeLink : addLink)(a, b);
  let mark = $state(null); // card the dragged item goes next to: { slug, after }
  function dragOver(e) {
    if (ui.dragPhase !== null) { e.preventDefault(); phaseOver = ui.dragPhase !== i; return; }
    if (!ui.drag) return;
    e.preventDefault();
    const card = e.target.closest("[data-slug]");
    let idx = ph.items.length;
    mark = null;
    // next to a card of its own column, else at the end
    if (card && (cols.length === 1 || !!P[card.dataset.slug].pro === !!P[ui.drag]?.pro)) {
      const r = card.getBoundingClientRect();
      const after = e.clientY > r.top + r.height / 2; // one row per item
      idx = ph.items.indexOf(card.dataset.slug) + (after ? 1 : 0);
      mark = { slug: card.dataset.slug, after };
    }
    over = idx;
  }
  function drop(e) {
    e.preventDefault();
    if (ui.dragPhase !== null) { movePhase(ui.dragPhase, i); ui.dragPhase = null; phaseOver = false; return; }
    const s = ui.drag || e.dataTransfer.getData("text/plain");
    if (s && P[s]?.template) addJob(i, over ?? ph.items.length); // the catalogue's job: a new copy each time
    else if (s && P[s]) {
      let idx = over ?? ph.items.length;
      const cur = ph.items.indexOf(s);
      if (cur >= 0 && cur < idx) idx--;
      moveItem(s, i, idx);
    }
    over = null; mark = null;
    ui.drag = null;
  }
</script>

<article class="phase" class:work={info?.work} class:full={info?.work?.full} class:phase-over={phaseOver} class:dragging={ui.dragPhase === i}
  ondragover={e => { if (ui.dragPhase !== null) { e.preventDefault(); phaseOver = ui.dragPhase !== i; } }}
  ondrop={e => { if (ui.dragPhase !== null) drop(e); }}
  ondragleave={e => { if (!e.currentTarget.contains(e.relatedTarget)) phaseOver = false; }} role="group">
  <header>
    <span class="grip" draggable="true" role="button" tabindex="-1" aria-hidden="true" title="Glisser pour déplacer la phase"
      ondragstart={e => { ui.dragPhase = i; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", `phase:${i}`); e.dataTransfer.setDragImage(e.currentTarget.closest("article"), 20, 20); }}
      ondragend={() => (ui.dragPhase = null)}>⠿</span>
    <input class="name" value={ph.name} aria-label="Nom de la phase"
      onchange={e => { ph.name = e.target.value.trim(); renamePhases(); }}>
    {#if info?.work}<span class="pill pro" title="~{Math.round(info.capacity)} h/sem pour l’école">{rhythmTxt(info.work)}</span>{/if}
    {#if ph.items.length}
      {@const a = monthTxt(info.from)} {@const b = monthTxt(info.lastDay)}
      <span class="dates mono" title="Du {dayTxt(info.from)} au {dayTxt(info.lastDay)} : du premier début à la dernière fin de ce que contient la phase. Pour les changer, change celles de ses projets.">{a}{a === b ? "" : ` → ${b}`} · {Math.max(1, Math.round(info.weeks))} sem.</span>
    {/if}
    <span class="order">
      <button type="button" class="icon-btn" disabled={i === 0} aria-label="Monter la phase" title="Monter la phase" onclick={() => movePhase(i, i - 1)}>↑</button>
      <button type="button" class="icon-btn" disabled={i === S.phases.length - 1} aria-label="Descendre la phase" title="Descendre la phase" onclick={() => movePhase(i, i + 1)}>↓</button>
    </span>
    <button type="button" class="icon-btn del" aria-label="Supprimer la phase" title="Supprimer la phase" onclick={() => { S.phases.splice(i, 1); renamePhases(); }}>✕</button>
  </header>

  <div class="stats mono">
    <span><b>+{fmt(info.gain)}</b> XP</span>
    <span>niv. {info.lvStart.toFixed(2)} → <b>{info.lvEnd.toFixed(2)}</b></span>
    <span title="Heures de projet + heures d’évaluation">{fmt(Math.round(info.projH))} h + {fmt(info.evalH)} h évals</span>
  </div>

  {#if alumniAdvice(M.alumni, info, nameOf).length}
    <ul class="alumni">{#each alumniAdvice(M.alumni, info, nameOf) as a}<li class:ok={a.ok}>{a.ok ? "✓" : "⚠"} {a.text}</li>{/each}</ul>
  {/if}
  {#if info.advice.length}
    <ul class="advice">{#each info.advice as a}<li>{a}</li>{/each}</ul>
  {/if}

  <div class="drop" class:over={over !== null} ondragover={dragOver} ondrop={drop} role="group" aria-label="Contenu de {ph.name}"
    ondragleave={e => { if (!e.currentTarget.contains(e.relatedTarget)) { over = null; mark = null; } }}>
    <div class="cols" class:two={cols.length > 1}>
      {#each cols as c (c.id)}
        <div class="col" role="list" aria-label={c.name}>
          {#if c.name}<h4>{c.name}</h4>{/if}
          {#each c.items as slug, k (slug)}
            {@const next = c.items[k + 1]}
            <div animate:flip={{ duration: 220 }} in:scale={{ start: 0.96, duration: 180 }} class="slot" class:before={mark?.slug === slug && !mark.after} class:after={mark?.slug === slug && mark.after} class:tied={next && hasLink(slug, next)}>
              <PlanItem {slug} {i} lvStart={info.lvStart} />
              {#if next && !P[slug].pro && !P[next].pro}
                {@const on = hasLink(slug, next)}
                <button type="button" class="lock" class:on aria-pressed={on} onclick={() => lock(slug, next)} aria-label="Cadenasser {nameOf(slug)} et {nameOf(next)}"
                  title={on ? `${nameOf(next)} suit directement ${nameOf(slug)} : ils bougent ensemble et rien ne passe entre les deux. Cliquer pour ouvrir le cadenas.` : `Cadenasser : ${nameOf(next)} suivra toujours directement ${nameOf(slug)}`}><Lock open={!on} /></button>
              {/if}
            </div>
          {:else}
            <p class="empty">Glisse des projets ici</p>
          {/each}
        </div>
      {/each}
    </div>
  </div>
</article>

<style>
  .phase { position: relative; background: color-mix(in srgb, var(--surface) 55%, var(--bg)); border: 1px solid var(--line); border-radius: var(--r); display: grid; gap: 10px; padding: 14px 16px 16px }
  /* on the top edge, over the border: they take no room in the header */
  .del, .order { position: absolute; top: -13px; z-index: 2; opacity: 0; transition: opacity .15s; background: var(--surface); border: 1px solid var(--line); border-radius: 999px; box-shadow: var(--shadow) }
  .del { right: 14px }
  .order { right: 50px; display: inline-flex; gap: 2px }
  .order button:disabled { opacity: .3; cursor: default }
  .phase:hover .del, .del:focus-visible, .phase:hover .order, .order:focus-within { opacity: 1 }
  @media (hover: none) { .del, .order { opacity: 1 } }
  .grip { cursor: grab; color: var(--faint); font-size: 15px; line-height: 1; margin-left: -4px; user-select: none }
  .grip:hover { color: var(--muted) }
  .phase.phase-over { outline: 2px dashed var(--accent); outline-offset: 3px }
  .phase.dragging { opacity: .5 }
  .phase.work { background: linear-gradient(var(--pro-bg), var(--surface) 120px); border-color: color-mix(in srgb, var(--pro) 22%, var(--line)) }
  header { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px }
  .name { font: 650 16px var(--f-display); border: 1px solid transparent; background: transparent; padding: 2px 6px; margin-left: -6px; border-radius: 8px; width: 16ch; min-width: 0 }
  @supports (field-sizing: content) { .name { field-sizing: content; width: auto; min-width: 5ch; max-width: 26ch } }
  .name:hover, .name:focus { border-color: var(--line); background: var(--surface) }
  .dates { font-size: 12px; color: var(--muted); margin-left: auto }
  .stats { display: flex; flex-wrap: wrap; gap: 4px 18px; font-size: 12px; color: var(--muted); align-items: center }
  .stats b { color: var(--fg); font-weight: 500 }
  .alumni { margin: 0; padding: 0; list-style: none; display: grid; gap: 3px; font-size: 12.5px }
  .alumni li { color: var(--warn); background: var(--warn-bg); border-radius: var(--r-sm); padding: 4px 10px }
  .alumni li.ok { color: var(--good); background: var(--good-bg) }
  .advice { margin: 0; padding: 2px 0 2px 26px; border-left: 2px solid color-mix(in srgb, var(--pro) 45%, transparent); font-size: 12.5px; color: var(--muted); display: grid; gap: 3px }
  /* each project is a row; contracts, when there are some, get a column of their own */
  .drop { container-type: inline-size; min-height: 64px; padding: 6px; margin: 0 -6px -6px;
    border-radius: var(--r-sm); border: 1.5px dashed transparent; transition: background .2s, border-color .2s }
  .drop.over { border-color: color-mix(in srgb, var(--accent) 45%, transparent); background: color-mix(in srgb, var(--accent-soft) 50%, transparent) }
  .cols { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px }
  @container (min-width: 540px) { .cols.two { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr) } }
  .col { container-type: inline-size; display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; align-content: start; min-height: 52px }
  .col h4 { margin: 0; font: 500 11.5px var(--f-body); color: var(--muted) }
  .slot { position: relative; min-width: 0 }
  .slot.before::before, .slot.after::after { content: ""; position: absolute; left: 6px; right: 6px; height: 3px; border-radius: 3px; background: var(--accent); z-index: 1 }
  .slot.before::before { top: -5px }
  .slot.after::after { bottom: -5px }
  /* locked with the next card: a line joins them */
  .slot.tied { box-shadow: 0 6px 0 -1px color-mix(in srgb, var(--accent) 45%, transparent); border-radius: var(--r-sm) }
  /* on the seam between two cards */
  .lock { position: absolute; left: 50%; bottom: -14px; translate: -50% 0; z-index: 2; width: 22px; height: 22px; padding: 0; display: grid; place-items: center; border-radius: 999px;
    border: 1px solid var(--line); background: var(--surface); color: var(--muted); opacity: 0; transition: opacity .15s }
  .slot:hover > .lock, .lock:focus-visible, .lock.on { opacity: 1 }
  .lock:hover { color: var(--accent); border-color: var(--accent) }
  .lock.on { color: var(--accent); border-color: color-mix(in srgb, var(--accent) 50%, var(--line)); background: var(--accent-soft) }
  @media (hover: none) { .lock { opacity: .75 } }
  .empty { margin: 0; align-self: center; text-align: center; color: var(--faint); font-size: 13px; padding: 14px 0 }
</style>
