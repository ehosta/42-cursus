<script>
  import { P, MEMBER, LABEL, CAT_LABEL, TENSION, fmt, dateFr, nameOf, teamTxt, done, doneMark, maxMark, bonusTxt, evalTension, tensionTxt } from "../lib/catalog.js";
  import { S, newPhase, renamePhases, setValidated } from "../lib/state.svelte.js";
  import { M, ui, toast } from "../lib/model.svelte.js";
  import { evalHours } from "../lib/rules.js";
  import { go } from "../lib/router.svelte.js";

  let { slug } = $props();
  const p = $derived(P[slug]);
  const mem = $derived((MEMBER[slug] || []).map(m => `${LABEL[m.t].join(" · ")} → ${CAT_LABEL[m.c] || m.c}`));
  const pre = $derived([...p.all.map(nameOf), ...(p.any || []).map(g => `${g.min} parmi ${g.of.map(nameOf).join(", ")}`)]);
  const unlocks = $derived(Object.values(P).filter(q => q.all.includes(slug) || (q.any || []).some(g => g.of.includes(slug))).map(q => q.name));

  function add() {
    if (!S.phases.length) S.phases.push(newPhase());
    S.phases.at(-1).items.push(slug);
    renamePhases();
    toast(`${p.name} ajouté à ${S.phases.at(-1).name}`);
    ui.info = null;
  }
  function graph() { S.graph.scope = "focus"; S.graph.focus = slug; ui.sel = slug; ui.info = null; go("graph"); }
</script>

<h3>{p.name}</h3>
<div class="meta mono">
  <span>{fmt(p.xp)} XP à 100 %</span>
  {#if p.h}<span>{p.h} h + {fmt(evalHours(slug))} h d’évals</span>{/if}
  {#if !p.pro}<span>{teamTxt(p.team)}</span>{/if}
  {#if p.lvl}<span>niveau {p.lvl} min</span>{/if}
</div>
<p class="bonus">{bonusTxt(slug)}</p>
{#if evalTension(slug)}
  {@const t = evalTension(slug)}
  <p class="tension {t.lvl}"><b>{TENSION[t.lvl]}</b> · {tensionTxt(t)}</p>
{/if}
<div class="valid" class:on={done(slug)}>
  <label><input type="checkbox" checked={done(slug)} onchange={e => setValidated(slug, e.currentTarget.checked)}> Déjà validé</label>
  {#if done(slug)}
    <label>avec <input class="mono" type="number" min="50" max={p.rush ? 125 : maxMark(slug)} step="1" value={doneMark(slug)}
      onchange={e => setValidated(slug, true, e.currentTarget.value)}> %</label>
    <span class="muted">compte pour les titres RNCP et les prérequis, pas pour le niveau (déjà dans ton niveau de départ)</span>
  {/if}
</div>
{#if p.obsolete}<p class="obs">Obsolète sur l’intra depuis le {dateFr(p.obsoleteSince)} ({p.obsoleteWhy}). Il reste ici pour que tu puisses l’ajuster ou le remplacer.</p>{/if}
<p>{p.desc || "Pas de description sur l’intra."}</p>
{#if !p.fr && !p.pro}<p class="note">Description reprise telle quelle de l’intra.</p>{/if}
<div><b>Prérequis</b><p class="muted">{pre.length ? pre.join(" · ") : "Aucun projet requis (hors tronc commun)."}</p></div>
{#if unlocks.length}<div><b>Débloque</b><p class="muted">{unlocks.join(", ")}</p></div>{/if}
{#if mem.length}<div><b>Compte dans</b><p class="muted">{#each mem as m}{m}<br>{/each}</p></div>{/if}
{#if p.obj.length}<div class="tags">{#each p.obj as o}<span class="tag">{o}</span>{/each}</div>{/if}

<div class="row">
  {#if M.where[slug] === undefined && !done(slug)}<button type="button" class="btn primary" onclick={add}>Ajouter au parcours</button>{/if}
  {#if !p.pro}<button type="button" class="btn" onclick={graph}>Voir ses dépendances</button>
    <a class="btn ghost" href="https://projects.intra.42.fr/projects/{encodeURIComponent(slug)}" target="_blank" rel="noopener">Ouvrir sur l’intra ↗</a>{/if}
</div>

<style>
  h3 { font-size: 24px; padding-right: 30px }
  p { margin: 0; max-width: 65ch }
  b { font-weight: 600; font-size: 13px }
  .meta { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 12px; color: var(--muted); align-items: center }
  .bonus { font-size: 13px; color: var(--muted) }
  .tension { font-size: 13px; color: var(--muted); padding: 8px 12px; border-radius: var(--r-sm); background: var(--sunk) }
  .tension b { color: var(--good) }
  .tension.mid b { color: var(--warn) }
  .tension.tight, .tension.none { background: var(--warn-bg) }
  .tension.tight b, .tension.none b { color: var(--warn) }
  .valid { display: flex; flex-wrap: wrap; gap: 6px 14px; align-items: center; font-size: 13px; padding: 8px 12px; border-radius: var(--r-sm); background: var(--sunk) }
  .valid.on { background: var(--good-bg) }
  .valid label { display: inline-flex; gap: 6px; align-items: center }
  .valid input[type=number] { width: 60px; padding: 2px 6px }
  .valid .muted { font-size: 11.5px }
  .obs { color: var(--bad); background: var(--bad-bg); padding: 8px 12px; border-radius: var(--r-sm); font-size: 13px }
  .row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 4px }
  a.btn { text-decoration: none; color: var(--accent) }
</style>
