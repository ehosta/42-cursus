<script module>
  // Kept while the app is open (not saved): the selected event / day, and whether a relative period was re-anchored
  // on today this session.
  const session = { sel: null, selDay: null, anchored: false };
</script>

<script>
  // Global calendar of the parcours (like Google Agenda): month grid or agenda list, with estimated project dates,
  // turn-ins, work experiences, phases and alumnization deadlines. Exportable as .ics.
  import { S } from "../lib/state.svelte.js";
  import HistoryButtons from "./HistoryButtons.svelte";
  import DatesEditor from "./DatesEditor.svelte";
  import { isoDay, ptsTxt } from "../lib/rules.js";
  import { patchProg } from "../lib/state.svelte.js";
  import { fromIso, shiftIso, placeByDate, moveItemDates, setItemEnd, layoutNow, startsNow } from "../lib/move.js";
  import { leadOf } from "../lib/links.js";
  import { nameOf, LABEL } from "../lib/catalog.js";
  import { M, ui, toast } from "../lib/model.svelte.js";
  import { events, monthGrid, yearDays, KINDS, groupOf, sameDay, day, addDays, toIcs, icsEvents, evalFrom, inEvals } from "../lib/calendar.js";
  import { dayTxt } from "../lib/alumni.js";
  import { download, slugify } from "../lib/export.js";

  const PALETTE = ["#5566cc", "#2f8f83", "#c0793a", "#a25ab5", "#3f87c5", "#b0566b", "#6f8f2f", "#8a6d3b"];
  const colorOf = e => (e.kind === "title" ? "var(--gold)" : e.kind === "pro" ? "var(--pro)" : e.kind === "job" ? "var(--job)" : e.bad ? "var(--bad)" : e.kind === "level" ? "var(--good)" : e.phase !== undefined ? PALETTE[e.phase % PALETTE.length] : "var(--muted)");
  const WD = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];
  const today = day(new Date());

  // settings saved with the rest of the state (S.cal), so they survive a page change or a reload
  const C = S.cal;
  let view = $state(C.view || "month");
  let show = $state(Object.fromEntries(Object.keys(KINDS).map(k => [k, C.show?.[k] ?? true])));
  let sel = $state(session.sel);
  // the selected event, kept up to date when its dates change
  const ev = $derived(sel ? all.find(e => e.id === sel.id) ?? sel : null);
  // its schedule entry (project or work experience), whose dates can be set by hand
  const se = $derived(ev?.slug && ["project", "submit", "pro", "job"].includes(ev.kind) ? M.sched.find(x => x.slug === ev.slug) : null);

  // ---------- drag and drop: move a project / work experience, or drag its right edge to change its end.
  // Changes apply live while dragging; on drop, a moved item goes to the phase covering its new start date.
  const DRAGGABLE = ["project", "submit", "pro", "job"]; // the dates of a phase follow from its content
  let drag = null, dragging = $state(false), justDragged = false;
  const daysDiff = (a, b) => Math.round((day(b) - day(a)) / 864e5);
  function dateAt(x, y) {
    if (drag.track) {
      const r = drag.track.getBoundingClientRect();
      return day(new Date(+tFrom + Math.min(1, Math.max(0, (x - r.left) / r.width)) * (tTo - tFrom)));
    }
    const cell = document.elementsFromPoint(x, y).find(n => n.dataset?.day);
    return cell ? fromIso(cell.dataset.day) : null;
  }
  function startDrag(pe, e, mode) {
    if (pe.button !== 0 || !DRAGGABLE.includes(e.kind)) return;
    const track = pe.currentTarget.closest(".track");
    drag = { e, mode, x0: pe.clientX, y0: pe.clientY, track, moved: false, delta: 0, layout: layoutNow(), starts: startsNow() };
    drag.d0 = dateAt(pe.clientX, pe.clientY);
    if (!drag.d0) { drag = null; return; }
    // locked projects move together: the first one gets the date
    const slug = drag.slug = mode === "move" && (e.kind === "project" || e.kind === "submit") ? leadOf(e.slug) : e.slug;
    const it = M.sched.find(x => x.slug === slug);
    drag.orig = { prog: { ...(S.prog[slug] || {}) }, startIso: isoDay(it.start), endIso: isoDay(day(new Date(+it.end - 1))) };
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp, { once: true });
  }
  function onMove(pe) {
    if (!drag) return;
    if (!drag.moved && Math.hypot(pe.clientX - drag.x0, pe.clientY - drag.y0) < 5) return;
    drag.moved = true; dragging = true;
    const d = dateAt(pe.clientX, pe.clientY);
    if (!d) return;
    const delta = daysDiff(drag.d0, d);
    if (delta === drag.delta) return;
    drag.delta = delta;
    const { e, mode, orig } = drag;
    if (e.kind === "pro" || e.kind === "job") {
      const from = shiftIso(orig.startIso, delta);
      patchProg(e.slug, { from });
      placeByDate(e.slug, from, drag.layout, drag.starts); // work experiences swap places live
    }
    else if (mode === "end") {
      const end = shiftIso(orig.endIso, delta);
      setItemEnd(e.slug, end < orig.startIso ? orig.startIso : end);
    } else moveItemDates(drag.slug, orig, delta);
  }
  function onUp() {
    removeEventListener("pointermove", onMove);
    if (drag?.moved) {
      justDragged = true;
      setTimeout(() => (justDragged = false), 0);
      if (drag.slug && drag.mode === "move" && drag.delta) placeByDate(drag.slug, shiftIso(drag.orig.startIso, drag.delta), drag.layout, drag.starts);
    }
    drag = null; dragging = false;
  }
  const choose = e => { if (!justDragged) pick(e); };

  const all = $derived(events(M.sched, M.tl, M.alumni, M.unlocks));
  const evs = $derived(all.filter(e => show[groupOf(e.kind)]));
  // from the first thing planned (titles and deadlines are dates to reach, not the start of the parcours)
  const firstDay = $derived(new Date(Math.min(...(all.filter(e => e.kind !== "title" && groupOf(e.kind) !== "alumni").concat(all.slice(-1))).map(e => +e.start))));
  const range = $derived(all.length ? [firstDay, all.reduce((m, e) => (e.end > m ? e.end : m), all[0].end)] : [today, today]);

  // start on this month if the parcours covers it, else on its first month
  const startMonth = () => { const d = range[0] <= today && today <= range[1] ? today : range[0]; return { y: d.getFullYear(), m: d.getMonth() }; };
  // saved period; a relative period starts again from this month when the app is opened another day
  let cur = $state(C.cur && !(C.rel && !session.anchored) ? { ...C.cur } : C.rel ? { y: today.getFullYear(), m: today.getMonth() } : startMonth());
  session.anchored = true;
  // year-like views (Année, 12 mois, 5 ans): "fixe" = calendar years from January, "relatif" = from the month shown
  // (today's month when switching), moving one month at a time
  let rel = $state(!!C.rel);
  // year-like views with arrows: Année, 12 mois, custom number of months ("Jusqu'à la fin" has a fixed range)
  const multi = $derived(view === "year" || view === "line" || view === "custom");
  let nMonths = $state(C.months || 24);
  $effect(() => { Object.assign(S.cal, { view, show: { ...show }, rel, months: nMonths, cur: { ...cur } }); });
  $effect(() => { session.sel = sel; session.selDay = selDay; });
  const setMonths = v => { const n = Math.round(Number(v)); nMonths = Number.isFinite(n) ? Math.min(120, Math.max(2, n)) : 24; };
  const shift = n => { const d = new Date(cur.y, cur.m + (multi && !rel ? 12 * n : n), 1); cur = { y: d.getFullYear(), m: d.getMonth() }; };
  function setRel(on) {
    rel = on;
    if (on) cur = { y: today.getFullYear(), m: today.getMonth() };
  }
  const gridEvs = $derived(evs.filter(e => e.kind !== "job")); // jobs run for years: only on the timelines and agenda
  const year = $derived(yearDays(cur.y, gridEvs, rel ? cur.m : 0));
  let selDay = $state(session.selDay); // year view: day clicked, with its events
  const pick = x => { selDay = null; sel = x; };
  const openMonth = mo => { cur = { y: mo.y, m: mo.m }; view = "month"; };
  // timeline views ("frise"): 12 months or 5 years spread horizontally
  const isLine = $derived(view === "line" || view === "custom" || view === "end");
  // "Jusqu'à la fin": up to the last thing planned; fixe = whole calendar years, relatif = from this month
  const tFrom = $derived(view === "end"
    ? (rel ? new Date(today.getFullYear(), today.getMonth(), 1) : new Date(range[0].getFullYear(), 0, 1))
    : new Date(cur.y, rel ? cur.m : 0, 1));
  // end of the work: last project / work experience / phase (alumnization deadlines go on after the parcours)
  const workEnd = $derived(day(new Date(Math.max(+range[0], ...M.sched.filter(e => !e.open).map(e => +e.end - 1), ...M.tl.map(t => +t.to - 1)))));
  const tTo = $derived.by(() => {
    if (view !== "end") return new Date(tFrom.getFullYear(), tFrom.getMonth() + (view === "custom" ? nMonths : 12), 1);
    const end = rel ? new Date(workEnd.getFullYear(), workEnd.getMonth() + 1, 1) : new Date(workEnd.getFullYear() + 1, 0, 1);
    return end > tFrom ? end : new Date(tFrom.getFullYear(), tFrom.getMonth() + 1, 1);
  });
  const spanMonths = $derived((tTo.getFullYear() - tFrom.getFullYear()) * 12 + tTo.getMonth() - tFrom.getMonth());
  const long = $derived(spanMonths > 24); // long ranges: a tick every 3 months, years labelled
  const monthYear = d => d.toLocaleDateString("fr-FR", { month: "short", year: "numeric" });
  const rangeTitle = $derived(tFrom.getMonth() === 0 && tTo.getMonth() === 0
    ? (spanMonths === 12 ? String(tFrom.getFullYear()) : `${tFrom.getFullYear()} – ${tTo.getFullYear() - 1}`)
    : `${monthYear(tFrom)} – ${monthYear(new Date(tTo.getFullYear(), tTo.getMonth() - 1, 1))}`);
  const pct = d => Math.min(100, Math.max(0, ((d - tFrom) / (tTo - tFrom)) * 100));
  const wpct = e => Math.max(0.15, pct(addDays(e.end, 1)) - pct(e.start));
  let lineW = $state(900);
  // right edge of a bar including its label (labels may run past short bars), in % of the track
  const reach = e => Math.max(pct(addDays(e.end, 1)), pct(e.start) + ((e.title.length * 6.6 + 14) / Math.max(200, lineW - 146)) * 100);
  function pack(list) {
    const lanes = [];
    for (const e of list) {
      let i = lanes.findIndex(l => l.end <= pct(e.start) + 0.01);
      if (i < 0) { i = lanes.length; lanes.push({ items: [], end: 0 }); }
      lanes[i].items.push(e); lanes[i].end = reach(e);
    }
    return lanes.map(l => l.items);
  }
  const line = $derived.by(() => {
    const vis = evs.filter(e => e.end >= tFrom && e.start < tTo);
    const projects = pack(vis.filter(e => e.kind === "project"));
    const laneOf = Object.fromEntries(projects.flatMap((l, i) => l.map(e => [e.slug, i])));
    const phases = show.phase ? M.tl.filter(t => !t.onlyPro && t.to >= tFrom && t.from < tTo).map(t => ({ t, e: all.find(e => e.id === `ph-${t.i}`) })) : [];
    // a phase with a long contract runs over the next ones: another row (a few days of evaluations don't count)
    const phaseLanes = [];
    for (const p of phases) {
      const l = phaseLanes.find(l => +l.at(-1).t.to - 21 * 864e5 <= +p.t.from);
      if (l) l.push(p); else phaseLanes.push([p]);
    }
    const ticks = [];
    for (let d = new Date(tFrom); d < tTo; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      const m = d.getMonth();
      const first = +d === +tFrom;
      if (long ? (spanMonths > 72 ? m === 0 : m % 3 === 0) || first : true) ticks.push({ d, x: pct(d), year: m === 0,
        label: long ? (m === 0 ? String(d.getFullYear()) : first && m <= 9 ? monthYear(d) : "")
          : rel && (m === 0 || first) ? d.toLocaleDateString("fr-FR", { month: "short", year: "2-digit" }) : d.toLocaleDateString("fr-FR", { month: "short" }) });
    }
    return { projects, laneOf, phases: phaseLanes, ticks, pros: pack(vis.filter(e => e.kind === "pro")), jobs: pack(vis.filter(e => e.kind === "job")),
      submits: vis.filter(e => e.kind === "submit"), alumni: vis.filter(e => e.kind === "level" || e.kind === "gap" || e.kind === "limit"), titles: vis.filter(e => e.kind === "title") };
  });
  const workOn = x => x.spans.find(e => e.kind === "project" && !inEvals(e, x.d)); // the project being worked on that day
  const evalOn = x => x.spans.find(e => inEvals(e, x.d));
  // correction points: the next turn-ins with the points left at that time
  const points = $derived(M.sched.filter(e => e.pts?.need).sort((a, b) => a.submit - b.submit));
  const dayColor = x => { const p = workOn(x) || x.spans.find(e => e.kind === "project") || x.spans[0]; return p ? colorOf(p) : null; };
  const goToday = () => { cur = { y: today.getFullYear(), m: today.getMonth() }; };
  const weeks = $derived(monthGrid(cur.y, cur.m, gridEvs));
  const title = $derived(new Date(cur.y, cur.m, 1).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }));

  // agenda: one line per milestone, grouped by month
  const agenda = $derived.by(() => {
    const items = [];
    for (const e of evs) {
      if (e.kind === "project") items.push({ e, d: e.start, txt: `Début · ${e.title}`, r: 3 }, { e, d: e.end, txt: `${e.done ? "Terminé" : e.late ? `Validation estimée (${e.late} j de retard)` : "Validation estimée"} · ${e.title}`, end: true, r: 2 });
      else if (e.kind === "job") items.push({ e, d: e.start, txt: `Début · ${e.title}`, r: 3 }, ...(e.open ? [] : [{ e, d: e.end, txt: `Fin · ${e.title}`, end: true, r: 2 }]));
      else if (e.kind === "pro") items.push({ e, d: e.start, txt: `Début · ${e.title}`, r: 3 }, { e, d: e.end, txt: `Fin · ${e.title}`, end: true, r: 2 });
      else items.push({ e, d: e.start, txt: e.kind === "submit" ? `${e.title}, début des évals` : e.title, r: e.kind === "phase" ? 0 : e.kind === "title" ? 2.5 : 1 });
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

  const span = e => (e.open ? `depuis le ${dayTxt(e.start)}, sans fin` : sameDay(e.start, e.end) ? dayTxt(e.start) : `${dayTxt(e.start)} → ${dayTxt(e.end)}`);
  async function exportIcs() {
    const name = `${S.name} · 42 Cursus`;
    const list = icsEvents(all);
    if (await download(`${slugify(S.name)}.ics`, toIcs(list, name), "text/calendar")) toast(`${list.length} événements exportés`);
    else toast("Téléchargement indisponible ici");
  }
</script>

<main class="cal-page" class:dragging>
  <div class="toolbar">
    <div class="nav">
      <button type="button" class="btn small" onclick={goToday}>Aujourd’hui</button>
      {#if view === "month"}
        <button type="button" class="icon-btn" aria-label="Mois précédent" onclick={() => shift(-1)}>‹</button>
        <button type="button" class="icon-btn" aria-label="Mois suivant" onclick={() => shift(1)}>›</button>
        <h2>{title}</h2>
      {:else if view === "year" || isLine}
        {#if multi}
          <button type="button" class="icon-btn" aria-label={rel ? "Mois précédent" : "Année précédente"} onclick={() => shift(-1)}>‹</button>
          <button type="button" class="icon-btn" aria-label={rel ? "Mois suivant" : "Année suivante"} onclick={() => shift(1)}>›</button>
        {/if}
        <h2>{rangeTitle}</h2>
        {#if view === "custom"}
          <label class="nm"><input type="number" min="2" max="120" value={nMonths} onchange={e => setMonths(e.target.value)} aria-label="Nombre de mois"> mois</label>
        {/if}
        <div class="seg mode" role="group" aria-label="Période">
          <button type="button" aria-pressed={!rel} onclick={() => setRel(false)} title="Années civiles, de janvier à décembre">Fixe</button>
          <button type="button" aria-pressed={rel} onclick={() => setRel(true)} title={view === "end" ? "À partir du mois en cours" : "À partir du mois en cours, glisse mois par mois"}>Relatif</button>
        </div>
      {:else}
        <h2>Agenda</h2>
      {/if}
    </div>
    <HistoryButtons />
    <div class="seg" role="group" aria-label="Vue">
      <button type="button" aria-pressed={view === "month"} onclick={() => (view = "month")}>Mois</button>
      <button type="button" aria-pressed={view === "year"} onclick={() => (view = "year")}>Année</button>
      <button type="button" aria-pressed={view === "line"} onclick={() => (view = "line")} title="Les 12 mois de l’année étalés en frise">12 mois</button>
      <button type="button" aria-pressed={view === "custom"} onclick={() => (view = "custom")} title="Frise sur le nombre de mois de ton choix">{nMonths} mois</button>
      <button type="button" aria-pressed={view === "end"} onclick={() => (view = "end")} title="Frise jusqu’à la fin estimée de ton parcours (dernier projet, expérience pro ou phase)">Jusqu’à la fin</button>
      <button type="button" aria-pressed={view === "agenda"} onclick={() => (view = "agenda")}>Agenda</button>
    </div>
    <button type="button" class="btn small" data-tour="ics" onclick={exportIcs} title="Fichier .ics à importer dans Google Agenda, Apple Calendrier ou Outlook">Exporter .ics</button>
  </div>

  <div class="filters">
    {#each Object.entries(KINDS) as [k, l]}
      <label class="chip k-{k}"><input type="checkbox" bind:checked={show[k]}> {l}</label>
    {/each}
    <span class="note">Dates estimées d’après tes heures dispo (Réglages) : un projet commence dès que le précédent est rendu, pendant ses évals.</span>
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
              <div class="cell" data-day={isoDay(d)} class:out={d.getMonth() !== cur.m} class:today={sameDay(d, today)} style="grid-column:{k + 1}">
                <span class="num">{d.getDate() === 1 ? d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : d.getDate()}</span>
              </div>
            {/each}
            {#each w.placed as x (x.e.id)}
              <button type="button" class="ev k-{x.e.kind}" class:late={x.e.late} class:done={x.e.done} class:span={x.e.kind === "project" || x.e.kind === "pro"} class:alt={x.e.alt} class:cl={x.contL} class:cr={x.contR}
                class:sel={sel?.id === x.e.id} class:past={x.e.end < today}
                style="grid-column:{x.a + 1} / {x.b + 2}; grid-row:{x.lane + 2}; --c:{colorOf(x.e)}"
                class:drag={DRAGGABLE.includes(x.e.kind)}
                title="{x.e.title} · {span(x.e)}{x.e.detail ? ` · ${x.e.detail}` : ''}{DRAGGABLE.includes(x.e.kind) ? ' · glisser pour déplacer' : ''}"
                onpointerdown={pe => startDrag(pe, x.e, "move")} onclick={() => choose(x.e)}>
                {#if x.e.kind === "project" && !x.contR}<span class="grip-end" role="presentation" title="Tirer pour changer la fin"
                  onpointerdown={pe => { pe.stopPropagation(); startDrag(pe, x.e, "end"); }}></span>{/if}
                {#if x.ev < 100}<i class="evz" class:first={x.ev > 0} style="left:{x.ev}%">{x.ev > 0 ? `${x.e.evals} éval${x.e.evals > 1 ? "s" : ""}` : `Évals · ${x.e.title}`}</i>{/if}
                {#if x.ev === 0}<!-- evaluations only: named in their own part -->{:else if x.e.kind === "submit"}↗ {:else if x.e.kind === "level"}{x.e.bad ? "⚠" : "◆"} {:else if x.e.kind === "gap" || x.e.kind === "limit"}⚠ {:else if x.e.kind === "phase"}▸ {:else if x.e.kind === "title"}★ {:else if x.e.done}✓ {/if}{#if x.ev > 0}<span class="t" style={x.ev < 100 ? `max-width:calc(${x.ev}% - 4px)` : ""}>{x.e.short || x.e.title}</span>{/if}
              </button>
            {/each}
          </div>
        {/each}
      </div>
    {:else if isLine}
      <div class="line" bind:clientWidth={lineW}>
        <div class="row axis"><span class="lab"></span>
          <div class="track">
            {#each line.ticks as k}<span class="tick" class:yr={k.year} style="left:{k.x}%">{k.label}</span>{/each}
          </div>
        </div>
        {#each line.phases as lane, li}
          <div class="row"><span class="lab">{li ? "" : "Phases"}</span>
            <div class="track">
              {#each lane as { t, e } (t.i)}
                <button type="button" class="bar ph" class:sel={sel?.id === e?.id} style="left:{pct(t.from)}%; width:{Math.max(0.15, pct(t.to) - pct(t.from))}%; --c:{PALETTE[t.i % PALETTE.length]}"
                  title="{S.phases[t.i].name} · {dayTxt(t.from)} → {dayTxt(t.lastDay)} · dates calculées d’après son contenu"
                  onclick={() => e && choose(e)}>{S.phases[t.i].name}</button>
              {/each}
            </div>
          </div>
        {/each}
        {#each line.projects as lane, li}
          <div class="row"><span class="lab">{li ? "" : "Projets"}</span>
            <div class="track">
              {#each lane as e (e.id)}
                <button type="button" class="bar prj" class:alt={e.alt} class:late={e.late} class:done={e.done} class:sel={sel?.id === e.id} class:past={e.end < today} style="left:{pct(e.start)}%; width:{wpct(e)}%; --c:{colorOf(e)}"
                  title="{e.title} · {span(e)} · {e.detail} · glisser pour déplacer, tirer le bord droit pour la fin"
                  onpointerdown={pe => startDrag(pe, e, "move")} onclick={() => choose(e)}>{#if e.submit}<i class="evz" style="left:{evalFrom(e, e.start, e.end)}%"></i>{/if}<span>{e.done ? "✓ " : ""}{e.title}</span><i class="grip-end" role="presentation"
                  onpointerdown={pe => { pe.stopPropagation(); startDrag(pe, e, "end"); }}></i></button>
              {/each}
              {#each line.submits.filter(s => line.laneOf[s.slug] === li) as s (s.id)}
                <button type="button" class="pin sub" style="left:{pct(s.start)}%; --c:{colorOf(s)}" title="{s.title} · {dayTxt(s.start)}" aria-label={s.title} onclick={() => pick(s)}></button>
              {/each}
            </div>
          </div>
        {/each}
        {#each line.jobs as lane, li}
          <div class="row"><span class="lab">{li ? "" : "Emplois hors RNCP"}</span>
            <div class="track">
              {#each lane as e (e.id)}
                <button type="button" class="bar job" class:open={e.open} class:sel={sel?.id === e.id} style="left:{pct(e.start)}%; width:{wpct(e)}%; --c:var(--job)"
                  title="{e.title} · {e.detail} · glisser pour déplacer" onpointerdown={pe => startDrag(pe, e, "move")} onclick={() => choose(e)}>{e.title}</button>
              {/each}
            </div>
          </div>
        {/each}
        {#each line.pros as lane, li}
          <div class="row"><span class="lab">{li ? "" : "Expériences pro"}</span>
            <div class="track">
              {#each lane as e (e.id)}
                <button type="button" class="bar pro" class:sel={sel?.id === e.id} style="left:{pct(e.start)}%; width:{wpct(e)}%; --c:var(--pro)"
                  title="{e.title} · {span(e)} · {e.detail} · glisser pour déplacer" onpointerdown={pe => startDrag(pe, e, "move")} onclick={() => choose(e)}>{e.title}</button>
              {/each}
            </div>
          </div>
        {/each}
        {#if line.titles.length}
          <div class="row"><span class="lab">Titres RNCP</span>
            <div class="track">
              {#each line.titles as e (e.id)}
                <button type="button" class="pin ti" class:left={pct(e.start) > 80} class:sel={sel?.id === e.id} style="left:{pct(e.start)}%; --c:{colorOf(e)}"
                  title="{e.title} · {dayTxt(e.start)} · {e.detail}" onclick={() => pick(e)}><b>★</b><span>{e.short}</span></button>
              {/each}
            </div>
          </div>
        {/if}
        {#if line.alumni.length}
          <div class="row"><span class="lab">Alumnisation</span>
            <div class="track">
              {#each line.alumni as e (e.id)}
                <button type="button" class="pin al" class:bad={e.bad} class:sel={sel?.id === e.id} style="left:{pct(e.start)}%; --c:{colorOf(e)}"
                  title="{e.title} · {dayTxt(e.start)} · {e.detail}" onclick={() => pick(e)}><span>{e.kind === "level" ? e.title.match(/\d+/)?.[0] : "!"}</span></button>
              {/each}
            </div>
          </div>
        {/if}
        {#if today >= tFrom && today < tTo}<div class="now" style="--x:{pct(today)}"><span>aujourd’hui</span></div>{/if}
        {#if !line.projects.length && !line.pros.length && !line.alumni.length && !line.titles.length}<p class="note pad">Rien de prévu sur cette période.</p>{/if}
      </div>
    {:else if view === "year"}
      <div class="year">
        {#each year as mo}
          <div class="mini">
            <button type="button" class="mname" onclick={() => openMonth(mo)}>{new Date(mo.y, mo.m, 1).toLocaleDateString("fr-FR", rel && (mo.m === 0 || mo === year[0]) ? { month: "long", year: "numeric" } : { month: "long" })}</button>
            <div class="mgrid">
              {#each WD as d}<span class="mwd">{d[0]}</span>{/each}
              {#each { length: mo.blanks } as _}<span></span>{/each}
              {#each mo.days as x}
                {@const c = dayColor(x)}
                {@const ez = evalOn(x)}
                <button type="button" class="md" class:has={c} class:evo={ez && !workOn(x)} class:both={ez && workOn(x)} class:pro={x.spans.length && x.spans.every(e => e.kind === "pro")} class:today={sameDay(x.d, today)}
                  class:past={x.d < today} class:pick={selDay && sameDay(selDay.d, x.d)} style={c ? `--c:${c}; --e:${ez ? colorOf(ez) : c}` : ""}
                  title="{x.d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}{[...x.spans, ...x.marks].map(e => `\n· ${e.title}${inEvals(e, x.d) ? " (évals)" : ""}`).join('')}"
                  onclick={() => { sel = null; selDay = x; }}>
                  {x.d.getDate()}
                  {#if x.marks.length}<i class="mk" class:bad={x.marks.some(e => e.bad)} class:sub={x.marks.every(e => e.kind === "submit")} class:ti={x.marks.some(e => e.kind === "title")}></i>{/if}
                </button>
              {/each}
            </div>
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
      {#if selDay && !sel}
        <div class="card" style="--c:{dayColor(selDay) || 'var(--line)'}">
          <p class="kind">{selDay.d.toLocaleDateString("fr-FR", { weekday: "long" })}</p>
          <h3>{dayTxt(selDay.d)}</h3>
          {#if selDay.spans.length + selDay.marks.length}
            <ul class="daylist">
              {#each [...selDay.marks, ...selDay.spans] as e}
                <li><button type="button" class="dot" style="--c:{colorOf(e)}" onclick={() => pick(e)}><b>{e.title}</b></button></li>
              {/each}
            </ul>
          {:else}<p class="muted">Rien de prévu ce jour-là.</p>{/if}
          <div class="acts"><button type="button" class="btn small ghost" onclick={() => (selDay = null)}>Fermer</button></div>
        </div>
      {:else if ev}
        <div class="card" style="--c:{colorOf(ev)}">
          <p class="kind">{KINDS[groupOf(ev.kind)]}{ev.phase !== undefined ? ` · ${S.phases[ev.phase]?.name}` : ""}</p>
          <h3>{ev.title}</h3>
          <p class="mono when">{span(ev)}</p>
          {#if ev.detail}<p>{ev.detail}</p>{/if}
          {#if se?.kind === "project" && !se.done && se.evals}
            {@const sub = day(se.submit)}{@const last = day(new Date(+se.end - 1))}
            <div class="parts">
              {#if sub > day(se.start)}<p><i class="sw"></i><b>Réalisation</b><span class="mono">{dayTxt(day(se.start))} → {dayTxt(addDays(sub, -1))}</span></p>{/if}
              <p><i class="sw evs"></i><b>Évaluations ({se.evals})</b><span class="mono">{dayTxt(sub)} → {dayTxt(last)}</span></p>
              {#if se.pts?.need}<p class="muted">{ptsTxt(se)}.</p>{/if}
              {#if se.within?.length}<p class="muted">Commence pendant les évals de {se.within.map(nameOf).join(", ")}.</p>{/if}
              {#if se.across?.length}<p class="muted">Pendant ses évals, tu avances déjà sur {se.across.map(nameOf).join(", ")}.</p>{/if}
            </div>
          {/if}
          {#if se}<DatesEditor slug={se.slug} stage />{/if}
          <div class="acts">
            {#if ev.slug}<button type="button" class="btn small" onclick={() => (ui.info = ev.slug)}>Fiche du projet</button>{/if}
            <button type="button" class="btn small ghost" onclick={() => (sel = null)}>Fermer</button>
          </div>
        </div>
      {:else}
        <p class="note">Clique sur un événement pour voir ses détails.</p>
      {/if}
      {#if M.unlocks.length}
        <div class="legend titles">
          <h4>Titres RNCP</h4>
          {#each M.unlocks as u (u.t.id)}
            {@const e = all.find(x => x.id === `title-${u.t.id}`)}
            {#if e}<p><button type="button" class="dot" style="--c:var(--gold)" class:sel={sel?.id === e.id} onclick={() => { cur = { y: e.start.getFullYear(), m: e.start.getMonth() }; pick(e); }}><b>{LABEL[u.t.id].join(" · ")}</b> <span class="muted mono">{dayTxt(e.start)}</span></button></p>
            {:else if u.at === 0}<p><b>{LABEL[u.t.id].join(" · ")}</b> <span class="muted">conditions déjà remplies</span></p>
            {:else}<p><b>{LABEL[u.t.id].join(" · ")}</b> <span class="muted">pas débloqué avec ce parcours. Manque : {u.missing.join(", ")}</span></p>{/if}
          {/each}
        </div>
      {/if}
      {#if points.length}
        <div class="legend" data-tour="points">
          <h4>Points de correction</h4>
          <p class="note">En poche à chaque rendu → après les évals. Plafond : {S.time.maxPts ?? 5}{S.time.pts == null || S.time.pts === "" ? " (départ supposé plein, à régler dans Réglages)" : ""}.</p>
          <ul class="pts">
            {#each points as e (e.slug)}
              <li title={ptsTxt(e)}><button type="button" onclick={() => pick(all.find(x => x.id === `prj-${e.slug}`))}>{nameOf(e.slug)}</button>
                <span class="mono muted">{e.submit.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "2-digit" })}</span>
                <span class="mono">{e.pts.before} → {e.pts.after}</span>
                <b class:need={e.pts.earn}>{e.pts.earn ? `+${e.pts.earn} à gagner` : "ok"}</b></li>
            {/each}
          </ul>
        </div>
      {/if}
      <div class="legend">
        <h4>Phases</h4>
        {#each M.tl.filter(t => !t.onlyPro) as t}
          <p><span class="sw" style="background:{PALETTE[t.i % PALETTE.length]}"></span>{S.phases[t.i].name}
            <span class="muted mono">{dayTxt(t.from)} → {dayTxt(t.lastDay)}</span></p>
        {/each}
        <p><span class="sw evs" style="--c:var(--muted)"></span>évals (plein : réalisation)</p>
        <p class="note">↗ rendu estimé (passage en évals) · ◆ échéance d’alumnisation · ⚠ échéance à risque · ★ titre RNCP débloqué. Vue année : souligné en pointillés = évals en cours, point bleu = rendu, vert = échéance tenue, rouge = à risque, jaune = titre débloqué.</p>
      </div>
    </aside>
  </div>
  {/if}
</main>

<style>
  .cal-page { max-width: 1640px; margin: 0 auto; padding: 20px max(16px, env(safe-area-inset-right, 0px)) 56px max(16px, env(safe-area-inset-left, 0px)); display: grid; gap: 12px }
  .toolbar { display: flex; flex-wrap: wrap; gap: 10px 16px; align-items: center }
  .nav { display: flex; align-items: center; gap: 6px; margin-right: auto }
  .nav h2 { font-size: 22px; margin-left: 6px; text-transform: capitalize }
  .nav .icon-btn { font-size: 20px; color: var(--muted) }
  .nav .mode { margin-left: 10px }
  .nm { display: inline-flex; align-items: center; gap: 4px; font-size: 13px; color: var(--muted); margin-left: 8px }
  .nm input { width: 56px; font-size: 13px; padding: 2px 6px }
  .nav .mode button { padding: 3px 10px; font-size: 12px }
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
  .ev.span.late { box-shadow: inset 0 -2px 0 var(--bad) }
  .ev.span.done, .bar.done { opacity: .7 }
  /* evaluation part of a project: lighter and dashed, after the solid work part */
  .evz { position: absolute; right: 0; top: 0; bottom: 0; box-sizing: border-box; padding: 0 5px; overflow: hidden; text-overflow: ellipsis; font-style: normal; font-size: 10.5px; line-height: 18px;
    background: color-mix(in srgb, var(--c) 7%, var(--surface)); border: 1px dashed color-mix(in srgb, var(--c) 75%, var(--surface)); border-radius: 0 5px 5px 0; pointer-events: none }
  .ev .t { display: inline-block; max-width: 100%; overflow: hidden; text-overflow: ellipsis; vertical-align: top }
  .ev.k-pro { background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--c) 18%, var(--surface)) 0 6px, color-mix(in srgb, var(--c) 26%, var(--surface)) 6px 12px) }
  .ev.k-title { background: var(--gold); color: #221a00; font-weight: 600 }
  .ev.k-phase { font-weight: 600; text-transform: uppercase; font-size: 10.5px; letter-spacing: .04em }
  .ev.cl { margin-left: 0; border-top-left-radius: 0; border-bottom-left-radius: 0; border-left-width: 0 }
  .ev.cr { margin-right: 0; border-top-right-radius: 0; border-bottom-right-radius: 0 }
  .ev.past { opacity: .55 }
  .ev.sel { outline: 2px solid var(--c); outline-offset: 1px }

  /* timeline ("frise") */
  .line { --lab: 118px; position: relative; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); padding: 8px 14px 14px; display: grid; gap: 4px; overflow: hidden }
  .row { display: grid; grid-template-columns: var(--lab) minmax(0, 1fr); align-items: center; min-height: 26px }
  .lab { font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: var(--muted) }
  .track { position: relative; height: 24px }
  .axis .track { height: 22px; border-bottom: 1px solid var(--line) }
  .tick { position: absolute; bottom: 0; height: 100%; padding-left: 4px; border-left: 1px solid var(--line); font-size: 11px; color: var(--muted); text-transform: capitalize; white-space: nowrap }
  .tick.yr { border-left-color: color-mix(in srgb, var(--fg) 35%, var(--line)); color: var(--fg); font-weight: 600 }
  .bar { position: absolute; top: 2px; height: 20px; border: 0; padding: 0 6px; border-radius: 5px; font-size: 11.5px; line-height: 20px; text-align: left;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--fg); font-weight: 500;
    background: color-mix(in srgb, var(--c) 24%, var(--surface)); box-shadow: inset 3px 0 0 var(--c) }
  .bar.late { box-shadow: inset 3px 0 0 var(--c), inset 0 -2px 0 var(--bad) }
  .bar.alt { background: color-mix(in srgb, var(--c) 40%, var(--surface)) }
  .bar:hover { background: color-mix(in srgb, var(--c) 50%, var(--surface)); z-index: 2; overflow: visible; min-width: max-content }
  .bar.ph { background: color-mix(in srgb, var(--c) 14%, var(--surface)); box-shadow: inset 0 3px 0 var(--c); font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: .03em }
  .bar.job { background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--c) 14%, var(--surface)) 0 6px, color-mix(in srgb, var(--c) 24%, var(--surface)) 6px 12px) }
  .bar.job.open { mask-image: linear-gradient(90deg, #000 85%, transparent) }
  .bar.pro { background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--c) 18%, var(--surface)) 0 6px, color-mix(in srgb, var(--c) 28%, var(--surface)) 6px 12px) }
  .bar.past { opacity: .55 }
  .bar.sel, .pin.sel { outline: 2px solid var(--c); outline-offset: 1px; z-index: 3 }
  /* project names may run past a short bar (lanes leave room for them) */
  .bar.prj { overflow: visible }
  .bar.prj:hover { min-width: 0 }
  .bar.prj span { position: relative; z-index: 1; white-space: nowrap }
  .pin { position: absolute; top: 3px; translate: -50% 0; border: 0; padding: 0; z-index: 2 }
  .pin.ti { display: inline-flex; align-items: center; gap: 3px; translate: -8px 0; color: var(--gold); font-size: 12px; background: none; white-space: nowrap; border-radius: 5px }
  .pin.ti.left { flex-direction: row-reverse; translate: calc(-100% + 8px) 0 }
  .pin.ti b { font-size: 16px; line-height: 1 } .pin.ti span { font-weight: 600 }
  .titles .dot { font-size: inherit; color: inherit; margin-left: -4px }
  .pin.sub { top: -3px; width: 0; height: 0; border-left: 5px solid transparent; border-right: 5px solid transparent; border-top: 7px solid var(--c); background: none }
  .pin.al { width: 18px; height: 18px; rotate: 45deg; border-radius: 3px; background: color-mix(in srgb, var(--c) 25%, var(--surface)); border: 1.5px solid var(--c);
    font-size: 9.5px; font-weight: 700; color: var(--c); display: grid; place-items: center }
  .pin.al span { rotate: -45deg; line-height: 1 }
  .now { position: absolute; top: 8px; bottom: 8px; left: calc(14px + var(--lab) + (100% - 28px - var(--lab)) * var(--x) / 100); width: 2px; background: var(--accent); pointer-events: none; z-index: 4 }
  .now span { position: absolute; bottom: -4px; left: 4px; font-size: 10px; color: var(--accent); white-space: nowrap }
  .pad { padding: 12px 0 }

  /* drag and drop */
  .ev.drag, .bar { cursor: grab; touch-action: none }
  .bar.ph { cursor: pointer; touch-action: auto }
  .dragging, .dragging * { cursor: grabbing !important; user-select: none }
  .grip-end { position: absolute; right: 0; top: 0; bottom: 0; width: 7px; cursor: ew-resize; border-radius: 0 5px 5px 0 }
  .grip-end:hover { background: color-mix(in srgb, var(--c) 60%, transparent) }
  .ev.span { position: relative }

  /* year */
  .year { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 14px; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); padding: 16px }
  .mname { border: 0; background: none; padding: 2px 4px; font: 600 14px var(--f-display); text-transform: capitalize; border-radius: 6px; margin-bottom: 4px }
  .mname:hover { color: var(--accent); background: var(--sunk) }
  .mgrid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px }
  .mwd { font-size: 10px; color: var(--faint); text-align: center; text-transform: uppercase }
  .md { position: relative; border: 0; padding: 0; aspect-ratio: 1; display: grid; place-items: center; font-size: 11px; border-radius: 5px;
    background: transparent; color: var(--muted); font-variant-numeric: tabular-nums }
  .md:hover { background: var(--sunk); color: var(--fg) }
  .md.has { background: color-mix(in srgb, var(--c) 30%, var(--surface)); color: var(--fg) }
  .md.has:hover { background: color-mix(in srgb, var(--c) 45%, var(--surface)) }
  .md.pro { background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--pro) 18%, var(--surface)) 0 4px, color-mix(in srgb, var(--pro) 30%, var(--surface)) 4px 8px) }
  .md.evo { background: color-mix(in srgb, var(--e) 8%, var(--surface)); outline: 1px dashed color-mix(in srgb, var(--e) 75%, var(--surface)); outline-offset: -1px }
  .md.both::after { content: ""; position: absolute; left: 3px; right: 3px; bottom: 2px; border-bottom: 2px dotted var(--e) }
  .md.past { opacity: .55 }
  .md.today { box-shadow: inset 0 0 0 2px var(--accent); font-weight: 600 }
  .md.pick { outline: 2px solid var(--fg); outline-offset: 1px }
  .mk { position: absolute; top: 2px; right: 2px; width: 5px; height: 5px; border-radius: 999px; background: var(--good) }
  .mk.sub { background: var(--accent) }
  .mk.bad { background: var(--bad) }
  .mk.ti { background: var(--gold); width: 7px; height: 7px }
  .daylist { list-style: none; margin: 4px 0 0; padding: 0; display: grid; gap: 2px; font-size: 13px }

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
  .pts { list-style: none; margin: 0; padding: 0; display: grid; gap: 3px; max-height: 260px; overflow: auto; font-size: 12px }
  .pts li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 8px; padding: 3px 0; border-bottom: 1px solid var(--line) }
  .pts button { border: 0; background: none; padding: 0; text-align: left; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
  .pts button:hover { color: var(--accent) }
  .pts .mono { font-size: 11px }
  .pts li > :nth-child(even) { justify-self: end }
  .pts b { font-weight: 500; color: var(--good) }
  .pts b.need { color: var(--warn) }
  .parts { display: grid; gap: 3px; margin: 4px 0; padding: 8px; border-radius: var(--r-sm); background: var(--sunk) }
  .parts p { font-size: 12px; display: flex; flex-wrap: wrap; align-items: center; gap: 0 6px }
  .parts .sw { background: var(--c) }
  .parts .mono { font-size: 11px; color: var(--muted) }
  .sw.evs { background: transparent; border: 1px dashed var(--c); box-sizing: border-box }
  .sw { width: 10px; height: 10px; border-radius: 3px; display: inline-block }
</style>
