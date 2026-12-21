<script>
  // Global calendar of the parcours (like Google Agenda): month grid or agenda list, with estimated project dates,
  // turn-ins, work experiences, phases and alumnization deadlines. Exportable as .ics.
  import { S } from "../lib/state.svelte.js";
  import { M, ui, toast } from "../lib/model.svelte.js";
  import { events, monthGrid, KINDS, groupOf, sameDay, day, toIcs } from "../lib/calendar.js";
  import { dayTxt } from "../lib/alumni.js";
  import { download, slugify } from "../lib/export.js";

  const PALETTE = ["#5566cc", "#2f8f83", "#c0793a", "#a25ab5", "#3f87c5", "#b0566b", "#6f8f2f", "#8a6d3b"];
  const colorOf = e => (e.kind === "pro" ? "var(--pro)" : e.bad ? "var(--bad)" : e.kind === "level" ? "var(--good)" : e.phase !== undefined ? PALETTE[e.phase % PALETTE.length] : "var(--muted)");
  const WD = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];
  const today = day(new Date());

  let view = $state("month");
  let show = $state(Object.fromEntries(Object.keys(KINDS).map(k => [k, true])));
  let sel = $state(null);

  const all = $derived(events(M.sched, M.tl, M.alumni));
  const evs = $derived(all.filter(e => show[groupOf(e.kind)]));
  const range = $derived(all.length ? [all[0].start, all.reduce((m, e) => (e.end > m ? e.end : m), all[0].end)] : [today, today]);

  // start on this month if the parcours covers it, else on its first month
  const startMonth = () => { const d = range[0] <= today && today <= range[1] ? today : range[0]; return { y: d.getFullYear(), m: d.getMonth() }; };
  let cur = $state(startMonth());
  const shift = n => { const d = new Date(cur.y, cur.m + n, 1); cur = { y: d.getFullYear(), m: d.getMonth() }; };
  const goToday = () => { cur = { y: today.getFullYear(), m: today.getMonth() }; };
  const weeks = $derived(monthGrid(cur.y, cur.m, evs));
  const title = $derived(new Date(cur.y, cur.m, 1).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }));

  // agenda: one line per milestone, grouped by month
  const agenda = $derived.by(() => {
    const items = [];
    for (const e of evs) {
      if (e.kind === "project") items.push({ e, d: e.start, txt: `Début · ${e.title}`, r: 3 }, { e, d: e.end, txt: `Validation estimée · ${e.title}`, end: true, r: 2 });
      else if (e.kind === "pro") items.push({ e, d: e.start, txt: `Début · ${e.title}`, r: 3 }, { e, d: e.end, txt: `Fin · ${e.title}`, end: true, r: 2 });
      else items.push({ e, d: e.start, txt: e.title, r: e.kind === "phase" ? 0 : 1 });
    }
    // same day: phase start, turn-ins and deadlines, validations, then what starts
    items.sort((a, b) => a.d - b.d || a.r - b.r);
    const groups = [];
    for (const it of items) {
      const k = it.d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
      if (groups.at(-1)?.k !== k) groups.push({ k, items: [] });
      groups.at(-1).items.push(it);
    }
    return groups;
  });

  const span = e => (sameDay(e.start, e.end) ? dayTxt(e.start) : `${dayTxt(e.start)} → ${dayTxt(e.end)}`);
  async function exportIcs() {
    const name = `${S.name} · Atelier parcours`;
    if (await download(`${slugify(S.name)}.ics`, toIcs(all, name), "text/calendar")) toast(`${all.length} événements exportés`);
    else toast("Téléchargement indisponible ici");
  }
</script>

<main class="cal-page">
  <div class="bar">
    <div class="nav">
      <button type="button" class="btn small" onclick={goToday}>Aujourd’hui</button>
      {#if view === "month"}
        <button type="button" class="icon-btn" aria-label="Mois précédent" onclick={() => shift(-1)}>‹</button>
        <button type="button" class="icon-btn" aria-label="Mois suivant" onclick={() => shift(1)}>›</button>
        <h2>{title}</h2>
      {:else}
        <h2>Agenda</h2>
      {/if}
    </div>
    <div class="seg" role="group" aria-label="Vue">
      <button type="button" aria-pressed={view === "month"} onclick={() => (view = "month")}>Mois</button>
      <button type="button" aria-pressed={view === "agenda"} onclick={() => (view = "agenda")}>Agenda</button>
    </div>
    <button type="button" class="btn small" onclick={exportIcs} title="Fichier .ics à importer dans Google Agenda, Apple Calendrier ou Outlook">Exporter .ics</button>
  </div>

  <div class="filters">
    {#each Object.entries(KINDS) as [k, l]}
      <label class="chip k-{k}"><input type="checkbox" bind:checked={show[k]}> {l}</label>
    {/each}
    <span class="note">Dates estimées d’après tes heures dispo (Réglages) : les projets d’une phase s’enchaînent dans leur ordre.</span>
  </div>

  {#if !all.length}
    <p class="empty">Ajoute des projets à ton parcours pour voir leur calendrier.</p>
  {:else}
  <div class="body">
    {#if view === "month"}
      <div class="month" aria-label="Calendrier de {title}">
        <div class="wd">{#each WD as d}<span>{d}</span>{/each}</div>
        {#each weeks as w}
          <div class="week" style="--lanes:{w.lanes}">
            {#each w.days as d, k}
              <div class="cell" class:out={d.getMonth() !== cur.m} class:today={sameDay(d, today)} style="grid-column:{k + 1}">
                <span class="num">{d.getDate() === 1 ? d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : d.getDate()}</span>
              </div>
            {/each}
            {#each w.placed as x (x.e.id)}
              <button type="button" class="ev k-{x.e.kind}" class:span={x.e.kind === "project" || x.e.kind === "pro"} class:alt={x.e.alt} class:cl={x.contL} class:cr={x.contR}
                class:sel={sel?.id === x.e.id} class:past={x.e.end < today}
                style="grid-column:{x.a + 1} / {x.b + 2}; grid-row:{x.lane + 2}; --c:{colorOf(x.e)}"
                title="{x.e.title} · {span(x.e)}{x.e.detail ? ` · ${x.e.detail}` : ''}" onclick={() => (sel = x.e)}>
                {#if x.e.kind === "submit"}↗ {:else if x.e.kind === "level"}{x.e.bad ? "⚠" : "◆"} {:else if x.e.kind === "gap" || x.e.kind === "limit"}⚠ {:else if x.e.kind === "phase"}▸ {/if}{x.e.short || x.e.title}
              </button>
            {/each}
          </div>
        {/each}
      </div>
    {:else}
      <div class="agenda">
        {#each agenda as g}
          <h3>{g.k}</h3>
          <ul>
            {#each g.items as it}
              <li class:past={it.d < today}>
                <span class="d mono">{it.d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric" })}</span>
                <button type="button" class="dot" style="--c:{colorOf(it.e)}" class:sel={sel?.id === it.e.id} onclick={() => (sel = it.e)}>
                  <b>{it.txt}</b>{#if it.e.detail && !it.end}<span class="muted">&nbsp;· {it.e.detail}</span>{/if}
                </button>
              </li>
            {/each}
          </ul>
        {/each}
      </div>
    {/if}

    <aside class="side">
      {#if sel}
        <div class="card" style="--c:{colorOf(sel)}">
          <p class="kind">{KINDS[groupOf(sel.kind)]}{sel.phase !== undefined ? ` · ${S.phases[sel.phase]?.name}` : ""}</p>
          <h3>{sel.title}</h3>
          <p class="mono when">{span(sel)}</p>
          {#if sel.detail}<p>{sel.detail}</p>{/if}
          <div class="acts">
            {#if sel.slug}<button type="button" class="btn small" onclick={() => (ui.info = sel.slug)}>Fiche du projet</button>{/if}
            <button type="button" class="btn small ghost" onclick={() => (sel = null)}>Fermer</button>
          </div>
        </div>
      {:else}
        <p class="note">Clique sur un événement pour voir ses détails.</p>
      {/if}
      <div class="legend">
        <h4>Phases</h4>
        {#each M.tl as t}
          <p><span class="sw" style="background:{PALETTE[t.i % PALETTE.length]}"></span>{S.phases[t.i].name}
            <span class="muted mono">{dayTxt(t.from)} → {dayTxt(t.to)}</span></p>
        {/each}
        <p class="note">↗ rendu estimé (passage en évals) · ◆ échéance d’alumnisation · ⚠ échéance à risque</p>
      </div>
    </aside>
  </div>
  {/if}
</main>

<style>
  .cal-page { max-width: 1640px; margin: 0 auto; padding: 20px max(16px, env(safe-area-inset-right, 0px)) 56px max(16px, env(safe-area-inset-left, 0px)); display: grid; gap: 12px }
  .bar { display: flex; flex-wrap: wrap; gap: 10px 16px; align-items: center }
  .nav { display: flex; align-items: center; gap: 6px; margin-right: auto }
  .nav h2 { font-size: 22px; margin-left: 6px; text-transform: capitalize }
  .nav .icon-btn { font-size: 20px; color: var(--muted) }
  .filters { display: flex; flex-wrap: wrap; gap: 6px 8px; align-items: center }
  .filters .note { margin-left: auto }
  .chip { display: inline-flex; align-items: center; gap: 5px; font-size: 12.5px; padding: 3px 10px 3px 6px; border: 1px solid var(--line); border-radius: 999px; background: var(--surface); cursor: pointer }
  .chip input { margin: 0; accent-color: var(--accent) }
  .empty { padding: 40px; text-align: center; color: var(--muted); background: var(--surface); border: 1px dashed var(--line); border-radius: var(--r) }
  .body { display: grid; grid-template-columns: minmax(0, 1fr) 280px; gap: 20px; align-items: start }
  @media (max-width: 1000px) { .body { grid-template-columns: minmax(0, 1fr) } }

  /* month grid */
  .month { background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); overflow: hidden }
  .wd { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); border-bottom: 1px solid var(--line) }
  .wd span { padding: 6px 8px; font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: var(--muted); text-align: center }
  .week { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); grid-template-rows: 26px repeat(var(--lanes), 22px) minmax(14px, 1fr);
    min-height: 112px; row-gap: 2px; position: relative; border-bottom: 1px solid var(--line) }
  .week:last-child { border-bottom: 0 }
  .cell { grid-row: 1 / -1; border-right: 1px solid var(--line); padding: 4px 6px; min-width: 0 }
  .cell:nth-child(7) { border-right: 0 }
  .cell.out { background: var(--sunk) }
  .cell.out .num { color: var(--faint) }
  .num { font-size: 12px; display: inline-grid; place-items: center; min-width: 22px; height: 22px; border-radius: 999px; padding: 0 4px }
  .cell.today .num { background: var(--accent); color: var(--on-accent); font-weight: 600 }
  .ev { z-index: 1; margin: 0 3px; min-width: 0; border: 0; text-align: left; font-size: 11.5px; line-height: 20px; height: 20px; padding: 0 6px;
    border-radius: 5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--fg); background: transparent }
  .ev:not(.span) { color: color-mix(in srgb, var(--c) 80%, var(--fg)) }
  .ev:not(.span):hover { background: color-mix(in srgb, var(--c) 12%, transparent) }
  .ev.span { background: color-mix(in srgb, var(--c) 22%, var(--surface)); border-left: 3px solid var(--c); font-weight: 500 }
  .ev.span:hover { background: color-mix(in srgb, var(--c) 32%, var(--surface)) }
  .ev.span.alt { background: color-mix(in srgb, var(--c) 38%, var(--surface)) }
  .ev.k-pro { background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--c) 18%, var(--surface)) 0 6px, color-mix(in srgb, var(--c) 26%, var(--surface)) 6px 12px) }
  .ev.k-phase { font-weight: 600; text-transform: uppercase; font-size: 10.5px; letter-spacing: .04em }
  .ev.cl { margin-left: 0; border-top-left-radius: 0; border-bottom-left-radius: 0; border-left-width: 0 }
  .ev.cr { margin-right: 0; border-top-right-radius: 0; border-bottom-right-radius: 0 }
  .ev.past { opacity: .55 }
  .ev.sel { outline: 2px solid var(--c); outline-offset: 1px }

  /* agenda */
  .agenda { background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); padding: 6px 18px 14px }
  .agenda h3 { font-size: 15px; text-transform: capitalize; margin: 14px 0 6px; padding-bottom: 4px; border-bottom: 1px solid var(--line) }
  .agenda ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px }
  .agenda li { display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: 10px; align-items: baseline; font-size: 13px }
  .agenda li.past { opacity: .55 }
  .agenda .d { font-size: 12px; color: var(--muted) }
  .dot { border: 0; background: none; text-align: left; padding: 3px 6px 3px 18px; border-radius: 6px; position: relative }
  .dot::before { content: ""; position: absolute; left: 4px; top: .75em; width: 8px; height: 8px; border-radius: 999px; background: var(--c) }
  .dot b { font-weight: 500 }
  .dot:hover, .dot.sel { background: var(--sunk) }

  /* side */
  .side { display: grid; gap: 14px; position: sticky; top: calc(var(--header-h, 60px) + 16px) }
  .card { background: var(--surface); border: 1px solid var(--line); border-top: 4px solid var(--c); border-radius: var(--r); padding: 12px 14px; display: grid; gap: 4px }
  .card h3 { font-size: 17px }
  .card p { margin: 0; font-size: 13px }
  .kind { font-size: 11px !important; text-transform: uppercase; letter-spacing: .05em; color: var(--muted) }
  .when { color: var(--muted); font-size: 12px !important }
  .acts { display: flex; gap: 6px; margin-top: 6px }
  .legend { display: grid; gap: 4px; font-size: 12.5px }
  .legend h4 { margin: 0; font: 600 11px var(--f-body); text-transform: uppercase; letter-spacing: .06em; color: var(--muted) }
  .legend p { margin: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 2px 6px }
  .legend .mono { font-size: 11px }
  .sw { width: 10px; height: 10px; border-radius: 3px; display: inline-block }
</style>
