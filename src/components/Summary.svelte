<script>
  import { FETCHED, LABEL, EVENTS, TITLES, xpOf, lvOf, fmt, nameOf, done } from "../lib/catalog.js";
  import { S, planned, curXp, baseLevel } from "../lib/state.svelte.js";
  import { M, ui } from "../lib/model.svelte.js";
  import { gainOf, monthTxt } from "../lib/rules.js";
  import { dayTxt } from "../lib/alumni.js";
  const al = $derived(M.alumni);
  const G = $derived(M.goal);
  const weeksBetween = (a, b) => Math.ceil((b - a) / (7 * 864e5));

  const plan = $derived(planned());
  const gain = $derived(plan.reduce((a, s) => a + gainOf(s), 0));
  const finalXp = $derived(curXp() + gain);
  const finalLv = $derived(lvOf(finalXp));
  const totals = $derived({
    projH: M.tl.reduce((a, t) => a + t.projH, 0),
    evalH: M.tl.reduce((a, t) => a + t.evalH, 0),
    // phases and contracts can overlap: the length is from the first start to the last end
    weeks: M.tl.length ? (Math.max(...M.tl.map(t => +t.to)) - Math.min(...M.tl.map(t => +t.from))) / (7 * 864e5) : 0,
    over: M.tl.filter(t => t.charge > 1.05).length,
    end: M.tl.length ? new Date(Math.max(...M.tl.map(t => +t.to))) : null,
  });
  const maxLv = $derived(Math.max(22, Math.ceil(finalLv) + 1));
  const pct = lv => Math.min(100, (lv / maxLv) * 100);
  const targets = $derived([...new Set(S.tracked.map(id => TITLES.find(t => t.id === id).level))]);
</script>

<aside class="summary side" aria-labelledby="sumH">
  <h2 id="sumH">Bilan</h2>

  <div class="panel lvl">
    <div class="lv"><span class="big">{finalLv.toFixed(2)}</span><span class="muted">niveau projeté<br>depuis {baseLevel().toFixed(2)}</span></div>
    <div class="bar" aria-hidden="true">
      <div class="now" style="width:{pct(baseLevel())}%"></div>
      <div class="fill" style="left:{pct(baseLevel())}%;width:{Math.max(0, pct(finalLv) - pct(baseLevel()))}%"></div>
      {#each targets as l}<div class="tick" class:ok={finalXp >= xpOf(l)} style="left:{pct(l)}%"><span>{l}</span></div>{/each}
    </div>
    <div class="stats">
      <div><b class="mono">+{fmt(gain / 1000)}k</b><span>XP</span></div>
      <div><b class="mono">{Math.round(totals.weeks / 4.33)}</b><span>mois</span></div>
      <div><b class="mono">{totals.end ? monthTxt(totals.end) : "—"}</b><span>fin estimée</span></div>
      <div title="{fmt(totals.projH)} h de projets + {fmt(totals.evalH)} h d’évaluations"><b class="mono">{fmt(totals.projH + totals.evalH)}</b><span>heures</span></div>
    </div>
    {#if totals.over}<p class="warnline">⚠ {totals.over} phase{totals.over > 1 ? "s" : ""} en surcharge</p>{/if}
    {#if !M.pro.ok}<p class="warnline" title="Il faut 2 expériences pro (la 2ᵉ après la 1ʳᵉ), ou une expérience puis une alternance.">⚠ {M.pro.warn || "Expérience pro à placer"}</p>
    {:else if M.pro.warn}<p class="warnline">⚠ {M.pro.warn}</p>{/if}
  </div>

  <div class="panel goal">
    <h3>Objectif RNCP</h3>
    <div class="grow">
      <select aria-label="Titre visé" bind:value={S.goal.title}>
        <option value="">Aucun</option>
        {#each TITLES as t}<option value={t.id}>{LABEL[t.id].join(" · ")}</option>{/each}
      </select>
      <input type="date" aria-label="Date de fin souhaitée" bind:value={S.goal.end} disabled={!S.goal.title}>
    </div>
    {#if !S.goal.title}
      <p class="note">Choisis un titre et une date : les projets avant lui sont compressés autant que nécessaire (jusqu’à la moitié de leur durée) pour qu’il soit complet à temps.</p>
    {:else if !G}
      <p class="note">Indique la date à laquelle tu veux ce titre.</p>
    {:else if G.fits && !G.squeezed}
      <p class="ok">✓ Tient sans compresser : titre complet le {dayTxt(G.end)}.</p>
    {:else if G.fits}
      <p class="warnline">⚡ {G.squeezed} projet{G.squeezed > 1 ? "s" : ""} compressé{G.squeezed > 1 ? "s" : ""} pour finir le {dayTxt(G.end)} (sinon le {dayTxt(G.uncompressed)}). Choisis sur chaque carte ceux à compresser en premier.</p>
    {:else}
      <p class="badline">✕ {G.level ? `Niveau ${G.level} jamais atteint avec ce parcours : ajoute des projets avant de viser une date.` : G.pro ? `${nameOf(G.pro)} se termine le ${dayTxt(G.proEnd)} : compresser les projets n’y change rien. Avance ou raccourcis l’expérience pro, ou recule la date.` : ""}{#if !G.level && !G.pro}Impossible même en compressant au maximum : {G.end ? `au mieux le ${dayTxt(G.end)}, ${weeksBetween(G.target, G.end)} sem. trop tard` : "le niveau requis n’est pas atteint avec ce parcours"}. Allège le parcours, recule la date ou rends des projets compressibles.{/if}</p>
    {/if}
  </div>

  {#if al}
    {@const bad = al.deadlines.filter(d => !d.ok && !d.beyond).length + al.gaps.length + (al.overEnd ? 1 : 0)}
    <details class="panel alumni" open={bad > 0}>
      <summary>
        <span class="tn"><b>Alumnisation</b></span>
        {#if bad}<span class="pill warn">{bad} alerte{bad > 1 ? "s" : ""}</span>{:else}<span class="pill good">dans les temps</span>{/if}
      </summary>
      <div class="cats">
        {#each al.deadlines as d (d.target)}
          <div class="cat" class:ok={d.ok}>
            <span class="cn">Niveau {d.target} <small class="muted">avant le {dayTxt(d.date)}</small></span>
            <span class="v {d.beyond ? 'muted' : d.ok ? 'good' : 'bad'}">{d.beyond ? `après le parcours` : d.ok ? `✓ ${d.reached ? monthTxt(d.reached) : ""}` : `projeté ${d.lv.toFixed(2)}`}</span>
          </div>
        {:else}
          <p class="note">Niveau 17 atteint au départ : plus d’échéance de niveau, seulement la règle des 8 mois et la limite des 4,5 ans.</p>
        {/each}
        {#each al.gaps as g}
          <div class="cat"><span class="cn">8 mois sans XP <small class="muted">limite le {dayTxt(g.limit)}</small></span><span class="v bad">⚠</span></div>
        {/each}
        {#if al.end}
          <div class="cat" class:ok={!al.overEnd}><span class="cn">Limite 4,5 ans <small class="muted">{dayTxt(al.end)}</small></span>
            <span class="v {al.overEnd ? 'bad' : 'good'}">{al.overEnd ? `parcours fini ${monthTxt(al.planEnd)}` : "✓"}</span></div>
        {/if}
      </div>
      <p class="note">Décompte à partir du {dayTxt(al.ref)}{al.A.pause ? " + 3 mois de pause" : ""} · expériences pro en pause · réglable dans Réglages. Vérifie tes vraies dates sur alumnization.42.fr.</p>
    </details>
  {/if}
  {#if !S.tracked.length}
    <div class="panel pick">
      <p>Choisis le ou les titres RNCP que tu vises pour suivre ce qu’il te manque.</p>
      <button type="button" class="btn primary small" onclick={() => (ui.dialog = "settings")}>Choisir mes titres</button>
    </div>
  {/if}
  {#each S.tracked as id, k (id)}
    {@const ev = M.evals[id]}
    {@const lvOk = finalLv >= ev.t.level}
    {@const nOk = ev.cats.filter(c => c.ok).length}
    {@const all = lvOk && M.pro.ok && nOk === ev.cats.length}
    <details class="panel title" open={k === 0}>
      <summary>
        <span class="tn"><b>{LABEL[id][0]}</b> {LABEL[id][1]}</span>
        {#if all}<span class="pill good">complet</span>{:else}<span class="pill warn">{nOk}/{ev.cats.length}</span>{/if}
        <span class="meter"><i class:ok={all} style="width:{(nOk / ev.cats.length) * 100}%"></i></span>
      </summary>
      <div class="cats">
        <div class="cat" class:ok={lvOk}><span class="cn">Niveau {ev.t.level}</span><span class="v {lvOk ? 'good' : 'bad'}">{lvOk ? "✓" : `manque ${fmt(xpOf(ev.t.level) - finalXp)} XP`}</span></div>
        <div class="cat" class:ok={M.pro.ok}><span class="cn">Expérience pro</span><span class="v {M.pro.ok ? 'good' : 'bad'}">{M.pro.ok ? "✓" : "manque"}</span></div>
        {#each ev.cats as c (c.id)}
          <div class="cat" class:ok={c.ok}>
            <span class="cn">{c.label}</span>
            <span class="v {c.ok ? 'good' : c.used.length ? 'warn' : 'bad'} mono">{c.used.length}/{c.n}{c.xp ? ` · ${fmt(c.xpSum / 1000)}/${fmt(c.xp / 1000)}k` : ""}</span>
            <span class="who">
              {#each c.used as s, k}{k ? ", " : ""}<button type="button" class="lnk" onclick={() => (ui.info = s)}>{nameOf(s)}</button>{done(s) ? " ✓" : ""}{:else}aucun projet{/each}
            </span>
          </div>
        {/each}
        <p class="note">+ {EVENTS[id]} événements pédagogiques (~29 en moyenne)</p>
      </div>
    </details>
  {/each}
  <p class="note foot">Données intra du {FETCHED}</p>
</aside>

<style>
  .goal h3 { margin: 0 0 8px; font: 600 12px var(--f-body); text-transform: uppercase; letter-spacing: .06em; color: var(--muted) }
  .goal .grow { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px }
  .goal select, .goal input { font-size: 12.5px; min-width: 0 }
  .goal p { margin: 8px 0 0; font-size: 12.5px }
  .goal .ok { color: var(--good) }
  .goal .badline { color: var(--bad) }
  .pick { display: grid; gap: 10px; justify-items: start; font-size: 13.5px }
  .pick p { margin: 0; color: var(--muted) }
  .summary { display: grid; gap: 12px; align-content: start }
  @media (min-width: 1100px) { .side { position: sticky; top: calc(var(--header-h, 60px) + 20px); max-height: calc(100vh - var(--header-h, 60px) - 40px); overflow: auto; padding: 2px } }
  h2 { font-size: 17px }
  .lvl { display: grid; gap: 10px }
  .lv { display: flex; align-items: center; gap: 12px; font-size: 12px; line-height: 1.3 }
  .big { font: 650 40px var(--f-display); line-height: 1; font-variant-numeric: tabular-nums; color: var(--accent) }
  .bar { position: relative; height: 6px; background: var(--sunk); border-radius: 999px; margin: 4px 0 16px }
  .bar .now { position: absolute; inset: 0 auto 0 0; background: color-mix(in srgb, var(--accent) 35%, var(--sunk)); border-radius: 999px }
  .bar .fill { position: absolute; top: 0; bottom: 0; background: var(--accent); border-radius: 0 999px 999px 0; transition: width .4s var(--ease) }
  .bar .tick { position: absolute; top: -3px; bottom: -3px; width: 2px; border-radius: 2px; background: var(--muted) }
  .bar .tick.ok { background: var(--good) }
  .bar .tick span { position: absolute; top: 13px; left: 50%; translate: -50% 0; font: 500 10px var(--f-mono); color: var(--muted) }
  .stats { display: grid; grid-template-columns: 1fr 1fr; gap: 8px }
  .stats div { display: grid; gap: 1px; padding: 8px 10px; background: var(--sunk); border-radius: var(--r-sm) }
  .stats b { font-size: 15px; font-weight: 500 }
  .stats span { font-size: 11px; color: var(--muted) }
  .warnline { margin: 0; font-size: 12.5px; color: var(--warn) }
  .title { padding: 0 }
  summary { list-style: none; cursor: pointer; display: grid; grid-template-columns: 1fr auto; gap: 8px 10px; align-items: center; padding: 12px 16px }
  summary::-webkit-details-marker { display: none }
  .tn { font-size: 13.5px; color: var(--muted) }
  .tn b { color: var(--fg); font-weight: 600 }
  .meter { grid-column: 1 / -1; height: 4px; background: var(--sunk); border-radius: 999px; overflow: hidden }
  .meter i { display: block; height: 100%; background: var(--accent); border-radius: 999px; transition: width .4s var(--ease) }
  .meter i.ok { background: var(--good) }
  .cats { padding: 0 16px 12px }
  .cat { display: grid; grid-template-columns: 1fr auto; gap: 1px 8px; align-items: baseline; font-size: 13px; padding: 7px 0; border-top: 1px solid var(--line) }
  .cn { font-weight: 500 }
  .v { font-size: 12px }
  .v.good { color: var(--good) } .v.warn { color: var(--warn) } .v.bad { color: var(--bad) }
  .who { grid-column: 1 / -1; font-size: 12px; color: var(--muted) }
  .lnk { border: 0; background: none; padding: 0; color: inherit; font-size: 12px }
  .lnk:hover { color: var(--accent); text-decoration: underline }
  .cats .note { padding-top: 6px; border-top: 1px solid var(--line) }
  .foot { text-align: center; color: var(--faint) }
</style>
