<script>
  import { onMount } from "svelte";
  import { zoom, zoomIdentity } from "d3-zoom";
  import { select } from "d3-selection";
  import { fmtK } from "../../lib/catalog.js";
  import { THEME_NAMES, themeOf } from "../../lib/graph.js";

  let { data, chain, selected, highlight, onselect } = $props();

  const W = 156, H = 42, LAYER = 170;

  // Layout (fixed, no physics): one column per category (thème), one band per prerequisite depth, top → bottom.
  // Inside a column, a band holds rows of at most PER_ROW projects, ordered so children sit under their prerequisites.
  const PER_ROW = 4, GAP_X = 26, GAP_Y = 22;
  const layout = $derived.by(() => {
    const pos = {};
    const linked = data.nodes.filter(n => n.linked);
    const parents = {};
    for (const l of data.links) (parents[l.target] ||= []).push(l.source);
    const groups = THEME_NAMES.filter(t => linked.some(n => themeOf(n.id) === t));
    const maxD = Math.max(0, ...linked.map(n => n.depth));
    const cell = (t, d) => linked.filter(n => themeOf(n.id) === t && n.depth === d);
    // column widths and band heights
    const colW = Object.fromEntries(groups.map(t => [t, Math.min(PER_ROW, Math.max(1, ...Array.from({ length: maxD + 1 }, (_, d) => cell(t, d).length))) * (W + GAP_X) + 80]));
    const bandRows = Array.from({ length: maxD + 1 }, (_, d) => Math.max(1, ...groups.map(t => Math.ceil(cell(t, d).length / PER_ROW))));
    const bandY = [];
    let y = 0;
    for (let d = 0; d <= maxD; d++) { bandY[d] = y; y += bandRows[d] * (H + GAP_Y) + LAYER * 0.45; }
    const cols = [];
    let x = 0;
    for (const t of groups) {
      const cx = x + colW[t] / 2;
      cols.push({ name: t, x: cx, w: colW[t] });
      for (let d = 0; d <= maxD; d++) {
        const ns = cell(t, d);
        const px = n => { const ps = (parents[n.id] || []).filter(p => pos[p]); return ps.length ? ps.reduce((a, p) => a + pos[p].x, 0) / ps.length : cx; };
        ns.sort((a, b) => px(a) - px(b) || a.name.localeCompare(b.name));
        ns.forEach((n, k) => {
          const row = Math.floor(k / PER_ROW), inRow = Math.min(PER_ROW, ns.length - row * PER_ROW), col = k % PER_ROW;
          pos[n.id] = { x: cx + (col - (inRow - 1) / 2) * (W + GAP_X), y: bandY[d] + row * (H + GAP_Y) };
        });
      }
      x += colW[t];
    }
    // projects without any dependency: a tidy grid under the graph
    const loose = data.nodes.filter(n => !n.linked).sort((a, b) => (a.status === "out") - (b.status === "out") || a.name.localeCompare(b.name));
    let label = null;
    if (loose.length) {
      const xs = Object.values(pos).map(p => p.x), ys = Object.values(pos).map(p => p.y);
      const cx = xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : 0;
      const top = ys.length ? Math.max(...ys) + LAYER * 1.4 : 0;
      const cols = Math.max(4, Math.ceil(Math.sqrt(loose.length * 3)));
      const x0 = cx - ((cols - 1) * (W + 24)) / 2;
      loose.forEach((n, i) => (pos[n.id] = { x: x0 + (i % cols) * (W + 24), y: top + Math.floor(i / cols) * (H + 26) }));
      label = { x: x0 - W / 2, y: top - H / 2 - 22, n: loose.length };
    }
    const top = Math.min(0, ...Object.values(pos).map(p => p.y)) - H - 70;
    return { pos, label, cols: cols.map(c => ({ ...c, y: top })) };
  });

  // ---------- pan & zoom
  let svg;
  let t = $state(zoomIdentity);
  const z = zoom().scaleExtent([0.05, 2.5]).on("zoom", e => (t = e.transform));
  let w = $state(800), h = $state(600);

  function animateTo(target, ms = 450) {
    const from = t, start = performance.now();
    const ease = x => 1 - Math.pow(1 - x, 3);
    const step = now => {
      const p = Math.min(1, (now - start) / ms), e = ease(p);
      const k = from.k * Math.pow(target.k / from.k, e);
      const tr = zoomIdentity.translate(from.x + (target.x - from.x) * e, from.y + (target.y - from.y) * e).scale(k);
      select(svg).call(z.transform, tr);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  export function fitIds(set) { fit(set); }
  // planOnly: true = my projects, a Set = those ids, false = everything
  export function fit(planOnly = false) {
    let ids = data.nodes.filter(n => !planOnly || (planOnly instanceof Set ? planOnly.has(n.id) : n.status === "plan" || n.status === "bad")).map(n => n.id);
    if (!ids.length) ids = data.nodes.map(n => n.id);
    const ps = ids.map(id => layout.pos[id]).filter(Boolean);
    if (!ps.length) return;
    const x0 = Math.min(...ps.map(p => p.x)) - W, x1 = Math.max(...ps.map(p => p.x)) + W;
    const y0 = Math.min(...ps.map(p => p.y)) - H * 2, y1 = Math.max(...ps.map(p => p.y)) + H * 2;
    const k = Math.min(1.2, Math.max(0.05, Math.min(w / (x1 - x0), (h - 60) / (y1 - y0))));
    animateTo(zoomIdentity.translate(w / 2 - ((x0 + x1) / 2) * k, h / 2 - ((y0 + y1) / 2) * k).scale(k));
  }
  export function focusNode(id) {
    const p = layout.pos[id];
    if (!p) return;
    const k = Math.max(t.k, 0.9);
    animateTo(zoomIdentity.translate(w / 2 - p.x * k, h / 2 - p.y * k).scale(k));
  }
  export function zoomBy(f) {
    const k = Math.min(2.5, Math.max(0.05, t.k * f));
    const cx = (w / 2 - t.x) / t.k, cy = (h / 2 - t.y) / t.k;
    animateTo(zoomIdentity.translate(w / 2 - cx * k, h / 2 - cy * k).scale(k), 250);
  }

  onMount(() => {
    select(svg).call(z).on("dblclick.zoom", null);
    requestAnimationFrame(() => fit(data.nodes.some(n => n.status === "plan")));
  });

  // ---------- highlight
  let hover = $state(null);
  const near = $derived.by(() => {
    if (!hover) return null;
    const s = new Set([hover]);
    for (const l of data.links) { if (l.source === hover) s.add(l.target); if (l.target === hover) s.add(l.source); }
    return s;
  });
  const lit = $derived(near || chain);
  const isMine = n => n.status === "plan" || n.status === "bad";
  const nodeCls = n => {
    if (lit) return lit.has(n.id) ? "lit" : "dim";
    return highlight && n.status === "out" ? "fade" : "";
  };
  const edgeCls = l => {
    if (lit) return lit.has(l.source) && lit.has(l.target) ? "lit" : "dim";
    const mine = data.nodes.find(n => n.id === l.target);
    return highlight && mine && !isMine(mine) ? "fade" : "";
  };
  const statusOf = $derived(Object.fromEntries(data.nodes.map(n => [n.id, n])));
  const edgePath = l => {
    const a = layout.pos[l.source], b = layout.pos[l.target];
    if (!a || !b) return "";
    const down = b.y > a.y + H;
    const x1 = a.x, y1 = down ? a.y + H / 2 : a.y, x2 = b.x, y2 = down ? b.y - H / 2 : b.y;
    const dy = Math.max(40, Math.abs(y2 - y1) / 2);
    return down ? `M${x1},${y1} C${x1},${y1 + dy} ${x2},${y2 - dy} ${x2},${y2}` : `M${x1},${y1} L${x2},${y2}`;
  };
  const badEdge = l => statusOf[l.target]?.status !== "out" && statusOf[l.target]?.status !== "done" && statusOf[l.source]?.status === "out";
  const short = s => (s.length > 20 ? s.slice(0, 19) + "…" : s);
  const tiny = s => (s.length > 11 ? s.slice(0, 10) + "…" : s);
  const lod = $derived(t.k < 0.3 ? "far" : t.k < 0.55 ? "mid" : "near");
</script>

<div class="wrap" bind:clientWidth={w} bind:clientHeight={h}>
  <svg bind:this={svg} class={lod} role="img" aria-label="Graphe des dépendances entre projets, déplaçable et zoomable"
    onclick={e => { if (e.target === svg) onselect(null); }}>
    <defs>
      <marker id="g2-arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="arrow" /></marker>
      <marker id="g2-arr-lit" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="arrow lit" /></marker>
    </defs>
    <g transform="translate({t.x},{t.y}) scale({t.k})">
      {#each layout.cols as c (c.name)}
        <rect x={c.x - c.w / 2 + 20} y={c.y - 34} width={c.w - 40} height="100000" rx="24" class="col-bg" />
        <text x={c.x} y={c.y} class="col-label" text-anchor="middle">{c.name}</text>
      {/each}
      {#if layout.label}
        <text x={layout.label.x} y={layout.label.y} class="group-label">Sans lien de dépendance · {layout.label.n}</text>
      {/if}
      {#each data.links as l (l.source + ">" + l.target)}
        {@const c = edgeCls(l)}
        <path d={edgePath(l)} class="edge {c}" class:any={l.any} class:bad={badEdge(l)}
          marker-end={c === "lit" ? "url(#g2-arr-lit)" : "url(#g2-arr)"} />
      {/each}
      {#each data.nodes as n (n.id)}
        {@const p = layout.pos[n.id]}
        {#if p}
          <g class="node {n.status} {nodeCls(n)}" class:pro={n.pro} class:extra={n.extra} class:obsolete={n.obsolete} class:sel={selected === n.id}
            transform="translate({p.x - W / 2},{p.y - H / 2})" role="button" tabindex="-1" aria-label={n.name}
            onmouseenter={() => (hover = n.id)} onmouseleave={() => (hover = null)}
            onclick={() => onselect(n.id)} ondblclick={() => { onselect(n.id); focusNode(n.id); }} onkeydown={e => e.key === "Enter" && onselect(n.id)}>
            <title>{n.name}</title>
            <rect width={W} height={H} rx="12" />
            <text x="12" y={lod === "near" ? 18 : 26} class="t">{lod === "far" ? tiny(n.name) : short(n.name)}</text>
            {#if lod === "near"}
              <text x="12" y="33" class="s">{n.status === "done" ? "validé" : n.phase || "hors parcours"} · {fmtK(n.xp)}</text>
            {/if}
          </g>
        {/if}
      {/each}
    </g>
  </svg>
</div>

<style>
  .wrap { position: absolute; inset: 0 }
  svg { width: 100%; height: 100%; display: block; cursor: grab; touch-action: none;
    background-image: radial-gradient(color-mix(in srgb, var(--line) 70%, transparent) 1px, transparent 1px); background-size: 22px 22px }
  svg:active { cursor: grabbing }
  .col-bg { fill: color-mix(in srgb, var(--sunk) 55%, transparent) }
  .col-label { font: 650 26px var(--f-display); fill: var(--muted) }
  .edge { fill: none; stroke: color-mix(in srgb, var(--muted) 45%, transparent); stroke-width: 1.3; transition: opacity .25s, stroke .25s }
  .edge.any { stroke-dasharray: 5 5 }
  .edge.bad { stroke: color-mix(in srgb, var(--bad) 70%, transparent) }
  .edge.lit { stroke: var(--accent); stroke-width: 2.2 }
  .edge.fade { opacity: .3 }
  .edge.dim { opacity: .08 }
  .arrow { fill: color-mix(in srgb, var(--muted) 60%, transparent) }
  .arrow.lit { fill: var(--accent) }
  .node { cursor: pointer; transition: opacity .25s }
  .node rect { fill: var(--surface); stroke: var(--line); stroke-width: 1.2; transition: stroke .2s, fill .2s }
  .node:hover rect { stroke: var(--accent) }
  .node.out rect { stroke-dasharray: 4 3 }
  .node.extra rect { fill: color-mix(in srgb, var(--surface) 50%, var(--sunk)); stroke-dasharray: 4 3 }
  .node.done rect { fill: var(--good-bg); stroke: color-mix(in srgb, var(--good) 55%, transparent) }
  .node.plan rect { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 2 }
  .node.pro.plan rect { fill: var(--pro-bg); stroke: var(--pro) }
  .node.bad rect { fill: var(--bad-bg); stroke: var(--bad); stroke-width: 2 }
  .node.sel rect { stroke: var(--accent); stroke-width: 3.5 }
  .node.fade { opacity: .6 }
  .node.dim { opacity: .14 }
  .node.obsolete .t { text-decoration: line-through }
  .t { font: 500 12.5px var(--f-body); fill: var(--fg); pointer-events: none }
  .plan .t, .bad .t { font-weight: 600 }
  .s { font: 10.5px var(--f-mono); fill: var(--muted); pointer-events: none }
  .mid .t { font-size: 16px }
  .far .t { font-size: 24px; font-weight: 600 }
  .far .node.out .t, .far .node.done .t { opacity: 0 }
  .far .node.out.lit .t, .far .node.done.lit .t { opacity: 1 }
  .group-label { font: 600 15px var(--f-body); fill: var(--muted) }
</style>
