<script>
  import { P, fmt, teamTxt, maxMark, bonusTxt } from "../lib/catalog.js";
  import { S, moveItem, removeItem, addWithPrereqs, proCfg, proDefaults, rhythmDefaults, defaultMark, markOf } from "../lib/state.svelte.js";
  import { M, ui, toast } from "../lib/model.svelte.js";
  import { gainOf, evalHours, projHours, issuesFor, proCapacity, CONTRACTS, PRO_CONTRACTS, JOB_CONTRACTS, RHYTHMS, STAGES, stageOf, ptsTxt, coefOf, pctOf, maxPct, evalsLeft, isoDay } from "../lib/rules.js";
  import { dayTxt } from "../lib/alumni.js";
  import { activeLinks, brokenLinks, removeLink } from "../lib/links.js";
  import Lock from "./Lock.svelte";
  import Tags from "./Tags.svelte";
  import DatesEditor from "./DatesEditor.svelte";
  import { SQUEEZE, squeezeOf } from "../lib/goal.js";

  let { slug, i, lvStart, prev } = $props();
  const p = $derived(P[slug]);
  const issues = $derived(issuesFor(slug, i, M.where, lvStart, M.tl[i], M.sched));
  // order locks: projects this one stays after; the padlock drawn between two cards already says it for the previous one
  const broken = $derived(brokenLinks(S, M.sched).filter(l => l[1] === slug).map(l => l[0]));
  const locks = $derived(activeLinks().filter(l => l[1] === slug && (l[0] !== prev || broken.includes(l[0]))).map(l => l[0]));
  const level = $derived(issues.some(x => x.kind === "bad") ? "bad" : issues.length || broken.length ? "warn" : "");
  const cfg = $derived(p.pro ? proCfg(slug) : null);
  const custom = $derived(S.marks[slug] !== undefined); // emptying the field goes back to the default mark

  function setMark(v) {
    const n = Math.round(Number(v));
    if (!v || !Number.isFinite(n)) delete S.marks[slug];
    else S.marks[slug] = Math.max(p.pro ? 100 : 0, Math.min(maxMark(slug), n));
  }
  function setCfg(key, v) {
    const next = { ...proCfg(slug), [key]: v };
    delete next.workDays; // old "days a week" setting, replaced by hours
    if (key === "contract" && v === "alt" && next.rhythm === "full") Object.assign(next, { rhythm: "weeks" }, rhythmDefaults("weeks"));
    if (key === "rhythm") Object.assign(next, rhythmDefaults(v));
    S.pro[slug] = next;
  }
  // numeric field: clamp, fall back to the default when emptied
  const num = (key, min, max) => e => {
    const n = Number(e.target.value);
    setCfg(key, e.target.value === "" || !Number.isFinite(n) ? proDefaults(slug)[key] : Math.min(max, Math.max(min, Math.round(n))));
  };
  const st = $derived(stageOf(slug));
  const sc = $derived(M.sched.find(x => x.slug === slug)); // dates shared with the calendar (late, finished on…)
  let editDates = $state(false);
  const short = d => d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  const endDay = e => new Date(+e.end - 1);
  // progress / difficulty of this project; default values are not stored
  function setProg(key, v) {
    const next = { ...(S.prog[slug] || {}), [key]: v };
    if (v === null || v === undefined || v === "") delete next[key];
    if (key === "st" && v === "done" && !next.doneAt) next.doneAt = isoDay(new Date()); // finished today unless changed
    if (next.st === "todo") delete next.st;
    if (next.coef === 1) delete next.coef;
    if (Object.keys(next).length) S.prog[slug] = next; else delete S.prog[slug];
  }
  const numProg = (key, min, max, step = 1) => e => {
    const n = Number(String(e.target.value).replace(",", "."));
    const v = e.target.value === "" || !Number.isFinite(n) ? null : Math.min(max, Math.max(min, Math.round(n / step) * step));
    setProg(key, v);
    if (v !== null) e.target.value = v; // out of range: show the limit even when the stored value doesn't change
  };

  function fix() {
    const n = addWithPrereqs(slug, M.where[slug]);
    toast(n ? `${n} prérequis ajouté${n > 1 ? "s" : ""}` : "Rien à ajouter");
  }
</script>

<div class="item {level} st-{st}" class:pro={p.pro} class:job={p.job} class:obsolete={p.obsolete} data-slug={slug} draggable="true"
  ondragstart={e => { ui.drag = slug; e.dataTransfer.setData("text/plain", slug); e.dataTransfer.effectAllowed = "move"; }}
  ondragend={() => (ui.drag = null)} role="listitem">
  <div class="row1">
    {#if p.job}
      <input class="nm jobname" value={p.name} aria-label="Nom de l’emploi" onchange={e => setCfg("name", e.target.value.trim() || "Emploi")}>
      <span class="hors" title="Ne compte pour aucun titre RNCP ni pour l’alumnisation : il réduit seulement tes heures d’école">hors RNCP</span>
    {:else}
      <button type="button" class="nm" onclick={() => (ui.info = slug)}>{p.name}</button>
      <span class="xp mono">+{fmt(gainOf(slug))}</span>
    {/if}
  </div>
  <div class="meta mono">
    {#if p.h}<span title="Heures de projet restantes (estimation intra × difficulté, moins ce qui est fait) + heures d’évaluation">{fmt(Math.round(projHours(slug)))} h + {fmt(evalHours(slug))} h</span>{/if}
    {#if !p.pro}<span>{teamTxt(p.team)}</span>{/if}
    {#if p.lvl}<span>niv. {p.lvl}+</span>{/if}
    {#if sc?.pts?.earn}<span class="earn" title="Prévision au moment du rendu : {ptsTxt(sc)}">+{sc.pts.earn} pt{sc.pts.earn > 1 ? "s" : ""} à gagner</span>{/if}
    {#if !p.job}<label class="mark" class:custom title="{bonusTxt(slug)} Vide = selon ta règle de bonus (Réglages).">
      <input type="number" min={p.pro ? 100 : 0} max={maxMark(slug)} step="1" placeholder={defaultMark(slug)} value={S.marks[slug] ?? ""}
        aria-label="Note visée pour {p.name}" onchange={e => setMark(e.target.value)}>%
    </label>{/if}
  </div>

  {#if p.pro}
    <div class="cfg">
      <div class="sel">
        <select aria-label="Type de contrat" value={cfg.contract} onchange={e => setCfg("contract", e.target.value)}>
          {#each p.job ? JOB_CONTRACTS : PRO_CONTRACTS as k}<option value={k}>{CONTRACTS[k]}</option>{/each}
        </select>
        <select aria-label="Rythme" value={cfg.rhythm} onchange={e => setCfg("rhythm", e.target.value)}>
          {#each Object.entries(RHYTHMS) as [k, l]}<option value={k}>{l}</option>{/each}
        </select>
      </div>
      {#if cfg.rhythm === "weeks"}
        <label class="f"><span>Semaines en entreprise</span><input type="number" min="1" max="12" value={cfg.companyWeeks} onchange={num("companyWeeks", 1, 12)}></label>
        <label class="f"><span>Semaines à l’école</span><input type="number" min="0" max="12" value={cfg.schoolWeeks} onchange={num("schoolWeeks", 0, 12)}></label>
      {/if}
      <label class="f"><span>H/sem au travail</span><input type="number" min="1" max="60" value={cfg.workH} onchange={num("workH", 1, 60)}></label>
      <label class="f" title={cfg.rhythm === "weeks" ? "Heures de projets par semaine pendant les semaines en entreprise (soirs, week-ends). Les semaines d’école comptent tes heures habituelles." : "Heures par semaine que tu garderas pour les projets de l’école"}>
        <span>{cfg.rhythm === "weeks" ? "H/sem d’école en entreprise" : "H/sem pour l’école"}</span>
        <input type="number" min="0" max="60" value={cfg.schoolH} onchange={num("schoolH", 0, 60)}></label>
      {#if p.job}
        <label class="f" title="Vide ou 0 = pas de date de fin"><span>Durée (mois)</span><input type="number" min="0" max="240" placeholder="sans fin" value={cfg.months || ""}
          onchange={e => { const n = Math.round(Number(e.target.value)); setCfg("months", Number.isFinite(n) && n > 0 ? Math.min(240, n) : 0); }}></label>
      {:else}
        <label class="f"><span>Durée (mois)</span><input type="number" min="1" max="36" value={cfg.months} onchange={num("months", 1, 36)}></label>
      {/if}
      <p class="cap">≈ {Math.round(proCapacity(cfg))} h/sem pour l’école en moyenne{cfg.rhythm === "weeks" ? ` (${S.time.hpw} h les semaines d’école)` : ""}</p>
    </div>
  {/if}

  {#if !p.pro}
    <div class="prog">
      <select aria-label="Avancement de {p.name}" value={st} onchange={e => setProg("st", e.target.value)}>
        {#each Object.entries(STAGES) as [k, l]}<option value={k}>{l}</option>{/each}
      </select>
      {#if st === "wip"}
        <label title="Part du projet déjà faite, de 0 à {maxPct(slug)} %{maxPct(slug) > 100 ? " (au-delà de 100 : les bonus)" : ""}. Les heures restantes sont calculées jusqu’à la note visée ({Math.max(100, markOf(slug))} %).">
          <input class="mono" type="number" min="0" max={maxPct(slug)} step="5" value={pctOf(slug)} onchange={numProg("pct", 0, maxPct(slug))}> % fait</label>
      {:else if st === "evals"}
        <label title="Évaluations qu’il te reste à passer (chacune coûte un point de correction)">
          <input class="mono" type="number" min="0" max={S.time.evals} step="1" value={evalsLeft(slug)} onchange={numProg("left", 0, S.time.evals)}> éval{evalsLeft(slug) > 1 ? "s" : ""} restante{evalsLeft(slug) > 1 ? "s" : ""}</label>
      {/if}
      {#if st !== "evals" && st !== "done"}
        <label class="coef" class:custom={coefOf(slug) !== 1} title="Difficulté pour toi : multiplie les heures du projet (1 = estimation de l’intra, 1,5 = 50 % de temps en plus, 0,75 = plus rapide)">
          diff. ×<input class="mono" type="number" min="0.25" max="5" step="0.25" value={coefOf(slug)} onchange={numProg("coef", 0.25, 5, 0.05)}></label>
      {/if}
      {#if S.goal?.title && st !== "evals" && st !== "done"}
        <select class="squeeze" class:on={squeezeOf(slug) !== "normal"} aria-label="Compression de {p.name} pour l’objectif RNCP"
          title="Pour ton objectif RNCP : les projets « en premier » sont compressés deux fois plus, les « pas compressibles » gardent leur durée"
          value={squeezeOf(slug)} onchange={e => setProg("squeeze", e.target.value === "normal" ? null : e.target.value)}>
          {#each Object.entries(SQUEEZE) as [k, l]}<option value={k}>{l}</option>{/each}
        </select>
        {#if sc?.comp < 1}<span class="sq mono" title="Durée après compression, par rapport à l’estimation">⚡ {Math.round(sc.comp * 100)} %</span>{/if}
      {/if}
    </div>
  {/if}

  {#if sc}
    <button type="button" class="when mono" class:late={sc.late} class:done={sc.done} class:set={sc.setStart || sc.setEnd} aria-expanded={editDates}
      title="Dates partagées avec le calendrier · cliquer pour les modifier" onclick={() => (editDates = !editDates)}>
      {#if sc.done}✓ terminé le {dayTxt(endDay(sc))}
      {:else if sc.open}dès le {dayTxt(sc.start)}, sans fin
      {:else if sc.kind === "project" && sc.evals && !sc.late && !sc.early && st !== "evals"}{short(sc.start)} → {short(sc.submit)} · évals → {dayTxt(endDay(sc))}
      {:else}{short(sc.start)} → {dayTxt(endDay(sc))}{#if sc.late}&nbsp;· {sc.auto ? "en retard" : "retard prévu"} {sc.late} j{:else if sc.early}&nbsp;· {sc.early} j de moins{/if}{/if}
      <span aria-hidden="true">{editDates ? "▴" : "✎"}</span>
    </button>
    {#if editDates}<DatesEditor {slug} compact />{/if}
  {/if}

  {#if locks.length}
    <ul class="locks">
      {#each locks as a (a)}
        <li class:broken={broken.includes(a)}><Lock /> <span>{broken.includes(a) ? `devrait passer après ${P[a].name}` : `après ${P[a].name}`}</span>
          <button type="button" aria-label="Retirer le cadenas : {P[a].name} avant {p.name}" title="Retirer le cadenas" onclick={() => removeLink(a, slug)}>✕</button></li>
      {/each}
    </ul>
  {/if}
  <Tags {slug} />

  {#if issues.length}
    <ul class="issues">
      {#each issues as x}
        <li class={x.kind}>{x.text}{#if x.fix}{" "}<button type="button" class="fix" onclick={fix}>ajouter avant</button>{/if}</li>
      {/each}
    </ul>
  {/if}

  <div class="mv">
    <button type="button" class="icon-btn" aria-label="Phase précédente" title="Phase précédente" disabled={i === 0} onclick={() => moveItem(slug, i - 1)}>←</button>
    <button type="button" class="icon-btn" aria-label="Phase suivante" title="Phase suivante" onclick={() => moveItem(slug, i + 1)}>→</button>
    <button type="button" class="icon-btn" aria-label="Retirer {p.name}" title="Retirer du parcours" onclick={() => removeItem(slug)}>✕</button>
  </div>
</div>

<style>
  .locks { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 2px 10px; font-size: 11.5px; color: var(--accent) }
  .locks li { display: inline-flex; align-items: center; gap: 4px } .locks li.broken { color: var(--warn) }
  .locks button { border: 0; background: none; padding: 0 4px; color: var(--muted); font-size: 11px }
  .squeeze { font-size: 11.5px; padding: 2px 4px; max-width: 150px }
  .squeeze.on { border-color: color-mix(in srgb, var(--accent) 50%, var(--line)) }
  .sq { font-size: 11.5px; color: var(--warn); font-weight: 600 }
  .item { position: relative; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-sm); padding: 10px 12px; display: grid; gap: 4px; cursor: grab;
    transition: box-shadow .2s var(--ease), border-color .2s }
  .item:hover { box-shadow: var(--shadow-lift) }
  .item:active { cursor: grabbing }
  .item.obsolete .nm { text-decoration: line-through; text-decoration-color: color-mix(in srgb, var(--bad) 60%, transparent) }
  .item.job { background: color-mix(in srgb, var(--job) 8%, var(--surface)); border-color: color-mix(in srgb, var(--job) 30%, var(--line)) }
  .jobname { flex: 1; min-width: 0; font-weight: 600; font-size: 13.5px; padding: 2px 6px; border-color: transparent; background: transparent }
  .jobname:hover, .jobname:focus { border-color: var(--line); background: var(--surface) }
  .hors { font-size: 11px; color: var(--job); white-space: nowrap }
  .item.pro { background: var(--pro-bg); border-color: color-mix(in srgb, var(--pro) 20%, var(--line)) }
  .item.warn { border-color: color-mix(in srgb, var(--warn) 45%, var(--line)) }
  .item.bad { border-color: color-mix(in srgb, var(--bad) 50%, var(--line)) }
  .row1 { display: flex; align-items: baseline; gap: 8px }
  .nm { flex: 1; font-weight: 500; background: none; border: 0; padding: 0; text-align: left; overflow-wrap: anywhere }
  .nm:hover { color: var(--accent) }
  .xp { font-size: 12px; color: var(--accent); font-weight: 500 }
  .pro .xp { color: var(--pro) }
  .meta { font-size: 11px; color: var(--muted); display: flex; flex-wrap: wrap; gap: 2px 10px; align-items: center }
  .earn { color: var(--warn) }
  .mark { display: inline-flex; align-items: center; gap: 1px; margin-left: auto }
  .mark input { width: 40px; padding: 0 2px; font: inherit; text-align: right; border-color: transparent; background: transparent; -moz-appearance: textfield }
  .mark input::-webkit-inner-spin-button, .mark input::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0 }
  .mark input:hover, .mark input:focus { border-color: var(--line); background: var(--surface) }
  .mark.custom input { color: var(--accent); font-weight: 600 }
  .prog { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; font-size: 11.5px; color: var(--muted) }
  .prog select { font-size: 11.5px; padding: 1px 4px; max-width: 150px }
  .prog label { display: inline-flex; align-items: center; gap: 3px }
  .prog input { width: 44px; font-size: 11.5px; padding: 1px 4px; text-align: right }
  .prog .coef { margin-left: auto }
  .when { justify-self: start; border: 0; background: none; padding: 1px 4px; margin-left: -4px; border-radius: 6px; font-size: 11px; color: var(--muted); text-align: left }
  .when:hover { background: var(--sunk); color: var(--fg) }
  .when.set { color: var(--accent) }
  .when.late { color: var(--bad) }
  .when.done { color: var(--good) }
  .when span { margin-left: 3px; opacity: .7 }
  .st-done { border-left: 3px solid color-mix(in srgb, var(--good) 70%, var(--line)) }
  .prog .coef.custom input { color: var(--accent); font-weight: 600 }
  .st-wip { border-left: 3px solid color-mix(in srgb, var(--accent) 55%, var(--line)) }
  .st-evals { border-left: 3px solid color-mix(in srgb, var(--warn) 70%, var(--line)) }
  .cfg { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 10px; font-size: 11.5px; color: var(--muted); margin-top: 4px; padding: 8px 10px;
    background: color-mix(in srgb, var(--surface) 60%, transparent); border-radius: var(--r-sm) }
  .sel { grid-column: 1 / -1; display: flex; gap: 6px }
  .sel select { flex: 1; min-width: 0; font-size: 12px; padding: 3px 6px }
  .f { display: grid; gap: 2px }
  .f input { width: 100%; font-size: 12px; padding: 2px 6px }
  .cap { grid-column: 1 / -1; margin: 0; font-size: 11.5px; color: var(--pro) }
  .issues { list-style: none; margin: 2px 0 0; padding: 0; display: grid; gap: 3px; font-size: 12px }
  .issues li { padding: 3px 8px; border-radius: 6px }
  .issues .warn { color: var(--warn); background: var(--warn-bg) }
  .issues .bad { color: var(--bad); background: var(--bad-bg) }
  .fix { border: 0; background: none; color: var(--accent); text-decoration: underline; padding: 0; font-size: 12px }
  /* move / remove: on hover only (always visible on touch screens) */
  .mv { position: absolute; top: -10px; right: 8px; display: flex; gap: 1px; padding: 1px; background: var(--surface); border: 1px solid var(--line);
    border-radius: 999px; box-shadow: var(--shadow); opacity: 0; transform: translateY(3px); transition: opacity .15s, transform .15s }
  .mv .icon-btn { width: 22px; height: 22px; font-size: 12px; border-radius: 999px }
  .item:hover .mv, .item:focus-within .mv { opacity: 1; transform: none }
  @media (hover: none) { .mv { opacity: 1; transform: none } }

  /* As a row, when the phase is wide enough: name and hours on the left, progress over dates on the right;
     details (contract, dates editor, tags, warnings) below over the full width */
  @container (min-width: 560px) {
    .item { grid-template-columns: minmax(0, 1fr) 330px; column-gap: 14px; row-gap: 3px; align-items: center; padding: 8px 12px }
    .row1 { grid-column: 1; grid-row: 1 }
    .meta { grid-column: 1; grid-row: 2; flex-wrap: nowrap; white-space: nowrap; overflow: hidden }
    .mark { margin-left: 4px }
    .prog { grid-column: 2; grid-row: 1; flex-wrap: nowrap; justify-content: flex-end }
    .prog .coef { margin-left: 0 }
    .prog label { white-space: nowrap }
    .prog select { max-width: 140px }
    .when { grid-column: 2; grid-row: 2; justify-self: end; margin: 0 -4px 0 0; white-space: nowrap }
    .item.pro .when { grid-row: 1 / span 2 }
    .item > :global(*):not(.row1):not(.meta):not(.prog):not(.when):not(.mv) { grid-column: 1 / -1 }
    .cfg { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)) }
  }</style>
