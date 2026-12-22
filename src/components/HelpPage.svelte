<script>
  // Help: guided tours on the real app, two things to play with (overlapping projects, alumnization), and the FAQ.
  import { slide } from "svelte/transition";
  import { S } from "../lib/state.svelte.js";
  import { openSettings } from "../lib/model.svelte.js";
  import { TOURS, startTour, nextTour } from "../lib/tour.svelte.js";
  import { FAQ } from "../lib/faq.js";
  import { dayTxt } from "../lib/alumni.js";
  import { parseDay, addMonths, addDays, levelCalendar, xpDeadline } from "../lib/alumnization.js";
  import AlumniTrack from "./AlumniTrack.svelte";

  const next = $derived(nextTour());

  // demo 1: two projects of 100 h
  let hours = $state(35), evalDays = $state(4), pts = $state(5);
  const work = $derived((100 / hours) * 7);
  const total = $derived(work * 2 + evalDays);
  const left = $derived(Math.max(0, pts - 3));

  // demo 2: the official rules on made-up values
  let cc = $state("2027-01-15"), level = $state(9), bonus = $state(0), job = $state(false), jobAt = $state(14);
  const D = $derived.by(() => {
    const from = parseDay(cc) || parseDay("2027-01-15");
    const contracts = job ? [{ start: addMonths(from, jobAt), end: addDays(addMonths(from, jobAt + 6), -1) }] : [];
    const c = levelCalendar({ cc: from, levelRef: level, level, bonusPlan: bonus, contracts });
    return { from, contracts, ...c, list: c.milestones.filter(m => m.level > level), xp: xpDeadline(from, contracts) };
  });

  let q = $state(""), open = $state(null);
  const norm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/’/g, "'");
  const words = $derived(norm(q).split(/\s+/).filter(Boolean));
  const faq = $derived(FAQ.map(([cat, list]) => [cat, list.filter(x => { const t = norm([cat, x.q, ...x.a].join(" ")); return words.every(w => t.includes(w)); })]).filter(([, l]) => l.length));
</script>

<main class="help">
  <header class="hero">
    <h2>Prends l’app en main</h2>
    <p>Des visites courtes, directement sur ton parcours. Tu essaies pour de vrai, et tu peux tout remettre comme avant à la fin.</p>
    <button type="button" class="btn primary" onclick={() => startTour((next || TOURS[0]).id)}>{!next ? "Refaire la visite" : S.help.done.length ? `Continuer : ${next.title}` : "Commencer la visite"}</button>
  </header>

  <section aria-labelledby="toursH">
    <div class="sh"><h3 id="toursH">Visites guidées</h3><span class="muted">{S.help.done.length} sur {TOURS.length} terminée{S.help.done.length > 1 ? "s" : ""}</span></div>
    <div class="tours">
      {#each TOURS as t (t.id)}
        {@const ok = S.help.done.includes(t.id)}
        <button type="button" class="tour" class:ok onclick={() => startTour(t.id)}>
          <span class="ic" aria-hidden="true">{ok ? "✓" : t.icon}</span>
          <span><b>{t.title}</b><small>{t.desc}</small></span>
          <em>{t.time}</em>
        </button>
      {/each}
    </div>
  </section>

  <section class="demo" id="evals">
    <div class="txt"><h3>Rendre un projet, commencer le suivant</h3>
      <p>Après le rendu, les évals prennent quelques jours. Tu n’attends pas : le projet suivant commence tout de suite. Fais bouger les curseurs avec deux projets de 100 h.</p>
      <label>Heures par semaine <input type="range" min="8" max="60" bind:value={hours}><b>{hours} h</b></label>
      <label>Durée des évals <input type="range" min="1" max="14" bind:value={evalDays}><b>{evalDays} j</b></label>
      <label>Points au départ <input type="range" min="0" max="5" bind:value={pts}><b>{pts}</b></label>
    </div>
    <div class="play">
      {#each [0, 1] as k}
        <div class="gl"><span class="g p{k}" style="left:{(k * work / total) * 100}%;width:{(work / total) * 100}%">Projet {k + 1}</span><span class="g ev p{k}" style="left:{((k + 1) * work / total) * 100}%;width:{(evalDays / total) * 100}%" title="Évals du projet {k + 1}"></span></div>
      {/each}
      <p class="out"><b>{Math.round(total)} jours</b> en tout. {pts >= 3 ? `Le projet 1 coûte 3 points, il t’en reste ${left}.` : `Il te manque ${3 - pts} point${3 - pts > 1 ? "s" : ""} pour le projet 1.`} {left >= 3 ? "Assez pour le projet 2." : `Il faut donc corriger ${3 - left} fois pendant le projet 2.`}</p>
    </div>
  </section>

  <section class="demo" id="alumnisation">
    <div class="txt"><h3>L’alumnisation, avec tes propres dates</h3>
      <p>Tout part d’une date : la validation du tronc commun. Cette démo suit les règles officielles et ne touche pas à ton parcours.</p>
      <label>Tronc commun validé le <input type="date" bind:value={cc}></label>
      <label>{D.regime === "transition" ? "Niveau au 1er janv. 2027" : "Niveau atteint"} <input type="range" min="7" max="17" bind:value={level}><b>{level}</b></label>
      <label>Évals bonus par niveau <input type="range" min="0" max="5" bind:value={bonus}><b>{bonus}</b></label>
      <label class="chk"><input type="checkbox" bind:checked={job}> Un stage de 6 mois</label>
      {#if job}<label>Il commence au mois <input type="range" min="1" max="46" bind:value={jobAt}><b>{jobAt}</b></label>{/if}
    </div>
    <div class="play">
      <AlumniTrack cc={D.from} end={D.hard} breakEnd={D.breakEnd} deadlines={D.list} contracts={D.contracts} xp={D.xp} />
      <ul class="key"><li><i class="k1"></i>pause</li><li><i class="k2"></i>niveau dû</li><li><i class="k3"></i>8 mois sans projet</li><li><i class="k4"></i>stage + 60 jours</li></ul>
      <ol>
        {#if D.breakEnd}<li><b>Jusqu’au {dayTxt(D.breakEnd)}</b> : pause, rien à valider.</li>{:else}<li><b>Pas de pause</b> : tronc commun validé avant octobre 2026, les niveaux partent du 1er juillet 2027.</li>{/if}
        {#each D.list.slice(0, 3) as m}<li><b>{dayTxt(m.date)}</b> : niveau {m.level}{m.byContract ? ", reporté par le stage" : m.bonusDays ? `, dont ${m.bonusDays} jours de bonus` : ""}.</li>{:else}<li><b>{level >= 17 ? "Niveau 17 atteint" : "Aucune échéance"}</b> : plus de niveau à rendre.</li>{/each}
        {#if D.list.length > 3}<li class="muted">… et ainsi de suite jusqu’au niveau {D.list.at(-1).level}, le {dayTxt(D.list.at(-1).date)}.</li>{/if}
        <li><b>Tous les 8 mois</b> au plus : un projet validé, le premier avant le {dayTxt(D.xp)}.</li>
        <li><b>{dayTxt(D.hard)}</b> : fin des 4,5 ans, quoi qu’il arrive.</li>
      </ol>
      <button type="button" class="btn small" onclick={() => openSettings("alumni")}>Renseigner mes vraies dates</button>
    </div>
  </section>

  <section aria-labelledby="faqH">
    <div class="sh"><h3 id="faqH">Questions fréquentes</h3><input type="search" bind:value={q} placeholder="Chercher : stage, points, export…" aria-label="Chercher dans les questions"></div>
    {#each faq as [cat, list] (cat)}
      <h4>{cat}</h4>
      <div class="qs">
        {#each list as x (x.q)}
          {@const on = open === x.q}
          <div class="q" class:on>
            <button type="button" class="qh" aria-expanded={on} onclick={() => (open = on ? null : x.q)}><span>{x.q}</span><i aria-hidden="true"></i></button>
            {#if on}
              <div class="qa" transition:slide={{ duration: 180 }}>
                {#each x.a as p}<p>{p}</p>{/each}
                {#if x.tour}<button type="button" class="btn small" onclick={() => startTour(...x.tour)}>Montre-moi</button>{/if}
                {#if x.tab}<button type="button" class="btn small" onclick={() => openSettings(x.tab)}>Ouvrir ce réglage</button>{/if}
              </div>
            {/if}
          </div>
        {/each}
      </div>
    {:else}<p class="muted">Aucune question ne contient « {q} ». Essaie un mot plus court.</p>{/each}
  </section>
</main>

<style>
  .help { max-width: 980px; margin: 0 auto; padding: 32px 16px 72px; display: grid; gap: 44px }
  .hero { display: grid; gap: 12px; justify-items: start }
  .hero h2 { font-size: clamp(28px, 5vw, 40px); letter-spacing: -.025em }
  .hero p { margin: 0; font-size: 15.5px; color: var(--muted); max-width: 56ch }
  .hero .btn { padding: 9px 20px; font-size: 14.5px }
  h3 { font-size: 21px }
  .sh { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px 16px; margin-bottom: 14px }
  .sh input { width: min(300px, 100%); border-radius: 999px; padding: 8px 14px }
  .tours { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(290px, 100%), 1fr)); gap: 10px }
  .tour { display: grid; grid-template-columns: auto 1fr auto; gap: 12px; align-items: center; text-align: left; padding: 12px 14px; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); transition: border-color .2s var(--ease), box-shadow .2s var(--ease) }
  .tour:hover { border-color: color-mix(in srgb, var(--accent) 50%, var(--line)); box-shadow: var(--shadow-lift) }
  .tour b { display: block; font-size: 14px; font-weight: 600 }
  .tour small { font-size: 12.5px; color: var(--muted) }
  .tour em { font: 11.5px var(--f-mono); color: var(--faint) }
  .ic { width: 38px; height: 38px; display: grid; place-items: center; border-radius: 10px; font-size: 18px; background: var(--accent-soft) }
  .ok .ic { background: var(--good-bg); color: var(--good); font-weight: 700 }

  .demo { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); gap: 28px; scroll-margin-top: 90px; padding: 22px; background: var(--surface); border: 1px solid var(--line); border-radius: 18px }
  @media (max-width: 760px) { .demo { grid-template-columns: minmax(0, 1fr); padding: 16px } }
  .txt { display: grid; gap: 10px; align-content: start }
  .txt p { margin: 0 0 4px; color: var(--muted) }
  .txt label { display: grid; grid-template-columns: 150px minmax(0, 1fr) 36px; gap: 10px; align-items: center; font-size: 13px; min-height: 30px }
  .txt label:has([type=date]) { grid-template-columns: 150px auto; justify-content: start }
  .txt label.chk { display: flex; gap: 8px }
  .txt label b { font: 500 13px var(--f-mono); text-align: right }
  input[type=range] { accent-color: var(--accent); width: 100% }
  .play { display: grid; gap: 10px; align-content: center; min-width: 0; padding: 14px 16px; border-radius: var(--r); background: var(--bg) }
  .gl { position: relative; height: 30px }
  .g { position: absolute; top: 0; bottom: 0; display: grid; align-items: center; padding: 0 8px; box-sizing: border-box; font-size: 12px; font-weight: 500; white-space: nowrap; overflow: hidden; border-radius: 6px 0 0 6px; background: color-mix(in srgb, var(--c) 34%, var(--surface)); box-shadow: inset 3px 0 0 var(--c); transition: left .25s var(--ease), width .25s var(--ease) }
  .g.ev { padding: 0; box-shadow: none; background: color-mix(in srgb, var(--c) 8%, var(--surface)); border: 1px dashed var(--c); border-radius: 0 6px 6px 0 }
  .p0 { --c: var(--accent) } .p1 { --c: var(--good) }
  .out { margin: 6px 0 0; font-size: 13.5px }
  ol { margin: 0; padding: 0; list-style: none; display: grid; gap: 5px; font-size: 13.5px }
  .play .btn { justify-self: start }
  .key { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 11.5px; color: var(--muted) }
  .key li { display: inline-flex; align-items: center; gap: 5px }
  .key i { width: 11px; height: 11px; border-radius: 3px }
  .k1 { background: color-mix(in srgb, var(--good) 45%, var(--surface)) } .k2 { border: 1.5px solid var(--faint) } .key .k3 { border-radius: 50%; width: 8px; height: 8px; background: var(--warn) } .k4 { background: color-mix(in srgb, var(--pro) 55%, var(--surface)) }

  h4 { margin: 18px 0 6px; font: 600 13px var(--f-body); color: var(--accent) }
  .qs { border: 1px solid var(--line); border-radius: var(--r); background: var(--surface); overflow: hidden }
  .q + .q { border-top: 1px solid var(--line) }
  .qh { width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 16px; border: 0; background: none; text-align: left; padding: 12px 16px; font-size: 14px; font-weight: 500 }
  .qh:hover { background: var(--sunk) }
  .qh:focus-visible { outline-offset: -2px }
  .qh i { flex: none; width: 8px; height: 8px; border: solid var(--muted); border-width: 0 2px 2px 0; rotate: 45deg; translate: 0 -2px; transition: rotate .2s var(--ease) }
  .on .qh i { rotate: 225deg; translate: 0 2px }
  .qa { padding: 0 16px 14px; max-width: 70ch }
  .qa p { margin: 0 0 8px; color: color-mix(in srgb, var(--fg) 82%, var(--muted)) }
</style>
