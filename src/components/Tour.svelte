<script>
  // Spotlight on the element of the current step, with its card next to it. The app stays usable underneath.
  import { ui } from "../lib/model.svelte.js";
  import { tour, tourOf, move, stopTour, answer, checkStep } from "../lib/tour.svelte.js";
  const t = $derived(tourOf());
  const step = $derived(t?.steps[tour.k]);
  let box = $state(null), at = $state({ x: 0, y: 0 }), card = $state(), found = $state(true);
  const hidden = $derived(ui.dialog || ui.info);

  // on each step: bring the target into view, then follow it (scroll, layout changes, page change)
  $effect(() => {
    if (!step || tour.asking) return;
    const { sel } = step;
    let raf, scrolled = false, t0 = performance.now(), first = true;
    const loop = () => {
      const el = [...document.querySelectorAll(sel)].find(e => e.getClientRects().length);
      found = !!el || performance.now() - t0 < 500;
      if (el && !scrolled) { scrolled = true; if (el.matches("details")) el.open = true; const r = el.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight) el.scrollIntoView({ block: r.height > innerHeight * .6 ? "start" : "center" }); if (r.height > innerHeight * .6) scrollBy(0, -80); }
      place(el?.getBoundingClientRect());
      if (first && card) { first = false; card.focus({ preventScroll: true }); }
      checkStep();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop); // not called right away: the effect would depend on what it writes
    return () => cancelAnimationFrame(raf);
  });
  function place(r) {
    const w = card?.offsetWidth || 340, h = card?.offsetHeight || 180, W = innerWidth, H = innerHeight, g = 16;
    const clamp = (v, max) => Math.max(12, Math.min(v, max - 12));
    let next = { x: (W - w) / 2, y: (H - h) / 2 }, b = null;
    if (r) {
      const p = 6, top = Math.max(4, r.top - p), left = Math.max(4, r.left - p), right = Math.min(W - 4, r.right + p), bottom = Math.min(H - 4, r.bottom + p);
      b = { x: left, y: top, w: Math.max(0, right - left), h: Math.max(0, bottom - top) };
      const y = clamp(top, H - h), x = clamp(left, W - w);
      next = right + g + w < W ? { x: right + g, y } : left - g - w > 0 ? { x: left - g - w, y } : bottom + g + h < H ? { x, y: bottom + g } : top - g - h > 0 ? { x, y: top - g - h } : { x: W - w - 20, y: H - h - 20 };
    }
    if (JSON.stringify(b) !== JSON.stringify(box)) box = b;
    if (next.x !== at.x || next.y !== at.y) at = next;
  }
  function key(e) {
    if (!t || hidden || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === "Escape") stopTour(); else if (tour.asking) return;
    else if (e.key === "ArrowRight") move(1); else if (e.key === "ArrowLeft") move(-1);
  }
</script>

<svelte:window onkeydown={key} />

{#if t && !hidden}
  {#if tour.asking}
    <div class="veil"></div>
    <div class="card mid" role="alertdialog" aria-label="Fin de la visite">
      <h3>Tu as modifié ton parcours</h3>
      <p>Tu veux garder les changements faits pendant la visite ?</p>
      <div class="row"><button type="button" class="btn" onclick={() => answer(false)}>Remettre comme avant</button><button type="button" class="btn primary" onclick={() => answer(true)}>Garder</button></div>
    </div>
  {:else}
    {#if box}<div class="spot" style="transform:translate({box.x}px,{box.y}px);width:{box.w}px;height:{box.h}px"></div>{:else}<div class="veil"></div>{/if}
    <div class="card" bind:this={card} tabindex="-1" role="dialog" aria-label="Visite guidée : {t.title}" style="transform:translate({at.x}px,{at.y}px)">
      <p class="top"><span>{t.icon} {t.title}</span><button type="button" class="icon-btn" aria-label="Quitter la visite" onclick={stopTour}>✕</button></p>
      <div aria-live="polite"><h3>{step.title}</h3>
        <p>{found || !step.none ? step.text : step.none}</p>
        {#if step.ask && found}<p class="ask" class:ok={tour.ok}><i aria-hidden="true">{tour.ok ? "✓" : "→"}</i>{tour.ok ? "Bien joué !" : `À toi : ${step.ask}`}</p>{/if}</div>
      <div class="row">
        <span class="dots" aria-label="Étape {tour.k + 1} sur {t.steps.length}">{#each t.steps as _, k}<i class:on={k === tour.k} class:past={k < tour.k}></i>{/each}</span>
        {#if tour.k}<button type="button" class="btn ghost small" onclick={() => move(-1)}>Retour</button>{/if}
        <button type="button" class="btn small" class:primary={!step.ask || tour.ok || !found} onclick={() => move(1)}>{tour.k === t.steps.length - 1 ? "Terminer" : step.ask && !tour.ok && found ? "Passer" : "Suivant"}</button>
      </div>
    </div>
  {/if}
{/if}

<style>
  .spot { position: fixed; top: 0; left: 0; z-index: 50; border-radius: 14px; pointer-events: none; box-shadow: 0 0 0 2px var(--accent), 0 0 0 200vmax rgb(12 14 22 / .55); transition: transform .3s var(--ease), width .3s var(--ease), height .3s var(--ease) }
  .veil { position: fixed; inset: 0; z-index: 50; background: rgb(12 14 22 / .55) }
  .card { position: fixed; top: 0; left: 0; z-index: 51; width: min(340px, calc(100vw - 24px)); display: grid; gap: 10px; padding: 14px 16px; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; box-shadow: var(--shadow-lift); transition: transform .3s var(--ease); outline: none }
  .card.mid { top: 50%; left: 50%; translate: -50% -50% }
  p { margin: 0; font-size: 13.5px }
  h3 { font-size: 17px; margin-bottom: 4px }
  .top { display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: var(--muted) }
  .ask { margin-top: 10px; padding: 8px 10px; border-radius: var(--r-sm); background: var(--accent-soft); font-weight: 500; display: flex; gap: 8px }
  .ask i { font-style: normal; color: var(--accent) }
  .ask.ok, .ask.ok i { background: var(--good-bg); color: var(--good) }
  .row { display: flex; align-items: center; justify-content: flex-end; gap: 6px }
  .dots { display: flex; gap: 5px; margin-right: auto }
  .dots i { width: 6px; height: 6px; border-radius: 999px; background: var(--line); transition: width .2s var(--ease) }
  .dots .past { background: color-mix(in srgb, var(--accent) 45%, var(--line)) }
  .dots .on { width: 18px; background: var(--accent) }
</style>
