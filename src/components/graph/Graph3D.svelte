<script>
  // 3D dependency graph with map-like navigation: drag to turn, right-drag / arrows to slide, wheel to zoom toward the cursor.
  // Layout: fixed floors by prerequisite depth (lib/graph.js layout3d). Depth cues: lit spheres sized by XP, labels above them, distance fog and a ground grid.
  import { onMount, onDestroy } from "svelte";
  import * as THREE from "three";
  import ForceGraph3D from "3d-force-graph";
  import SpriteText from "three-spritetext";
  import { layout3d } from "../../lib/graph.js";

  let { data, chain, selected, highlight, onselect } = $props();

  let el, graph, ground, towerLabels, w = $state(800), h = $state(600);
  const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const palette = () => ({
    bg: css("--bg"), fg: css("--fg"), muted: css("--muted"), line: css("--line"), surface: css("--surface"),
    plan: css("--accent"), done: css("--good"), bad: css("--bad"), pro: css("--pro"), extra: css("--faint"),
  });
  let C = palette();

  const colorOf = n => (n.status === "plan" ? (n.pro ? C.pro : C.plan) : n.status === "done" ? C.done : n.status === "bad" ? C.bad : n.extra ? C.extra : C.muted);
  const id = x => (typeof x === "object" ? x.id : x);
  const dimmed = n => (chain ? !chain.has(n.id) : highlight && n.status === "out" && selected !== n.id);
  const radius = n => 3 + Math.sqrt(n.xp || 0) / 32;

  function nodeObject(n) {
    const g = new THREE.Group();
    const dim = dimmed(n);
    const r = radius(n);
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(r, 24, 16),
      new THREE.MeshLambertMaterial({ color: colorOf(n), transparent: true, opacity: dim ? 0.3 : n.status === "out" ? 0.6 : 0.95, emissive: colorOf(n), emissiveIntensity: n.status === "out" ? 0.05 : 0.25 }),
    );
    g.add(sphere);
    if (selected === n.id) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 3, 0.6, 8, 40), new THREE.MeshBasicMaterial({ color: C.fg }));
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
    }
    const s = new SpriteText(n.name.length > 24 ? n.name.slice(0, 23) + "…" : n.name);
    s.fontFace = "Inter, sans-serif";
    s.fontWeight = n.status === "out" ? "500" : "600";
    s.textHeight = n.status === "out" ? 4.5 : 6;
    s.color = n.status === "out" ? C.fg : "#ffffff";
    s.backgroundColor = n.status === "out" ? C.surface : colorOf(n);
    s.borderRadius = 3;
    s.padding = [2, 1.2];
    s.position.y = r + 6;
    s.material.transparent = true;
    s.material.opacity = dim ? 0.35 : 1;
    s.material.depthWrite = false;
    g.add(s);
    return g;
  }
  const linkLit = l => chain && chain.has(id(l.source)) && chain.has(id(l.target));

  function render() {
    if (!graph) return;
    graph.nodeThreeObject(nodeObject)
      .linkColor(l => (linkLit(l) ? C.plan : C.muted))
      .linkOpacity(chain ? 0.6 : 0.4)
      .linkWidth(l => (linkLit(l) ? 1.6 : 0.4))
      .linkDirectionalArrowColor(l => (linkLit(l) ? C.plan : C.muted));
  }

  let lastKey = "";
  function load() {
    if (!graph) return;
    const key = data.nodes.map(n => n.id).join("|") + "#" + data.links.length;
    if (key === lastKey) { // same graph, only colours changed: keep positions
      const byId = Object.fromEntries(data.nodes.map(n => [n.id, n]));
      for (const n of graph.graphData().nodes) Object.assign(n, byId[n.id]);
      render();
      return;
    }
    lastKey = key;
    // fixed positions (no physics): projects never pile up on each other
    const { pos, labels } = layout3d(data.nodes, data.links);
    placeLabels(labels);
    const nodes = data.nodes.map(n => { const p = pos[n.id]; return { ...n, x: p.x, y: p.y, z: p.z, fx: p.x, fy: p.y, fz: p.z }; });
    graph.graphData({ nodes, links: data.links.map(l => ({ ...l })) });
    render();
  }

  // ---------- scene helpers
  function bounds() {
    const ns = graph.graphData().nodes.filter(n => n.x !== undefined);
    const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity };
    for (const n of ns) {
      b.x0 = Math.min(b.x0, n.x); b.x1 = Math.max(b.x1, n.x);
      b.y0 = Math.min(b.y0, n.y); b.y1 = Math.max(b.y1, n.y);
      b.z0 = Math.min(b.z0, n.z); b.z1 = Math.max(b.z1, n.z);
    }
    b.c = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, z: (b.z0 + b.z1) / 2 };
    return b;
  }
  function placeGround() {
    const scene = graph.scene();
    if (ground) scene.remove(ground);
    const b = bounds();
    if (!Number.isFinite(b.y0)) return;
    const size = Math.max(b.x1 - b.x0, b.z1 - b.z0) * 2.2 + 400;
    ground = new THREE.GridHelper(size, Math.round(size / 40), C.line, C.line);
    ground.material.transparent = true;
    ground.material.opacity = 0.55;
    ground.position.set(b.c.x, b.y0 - 50, b.c.z);
    scene.add(ground);
  }
  // category names floating above each tower
  function placeLabels(labels) {
    const scene = graph.scene();
    if (towerLabels) scene.remove(towerLabels);
    towerLabels = new THREE.Group();
    for (const l of labels) {
      const t = new SpriteText(l.name);
      t.fontFace = "Bricolage Grotesque, Inter, sans-serif";
      t.fontWeight = "650";
      t.textHeight = 16;
      t.color = C.fg;
      t.backgroundColor = C.surface;
      t.borderRadius = 6;
      t.padding = [6, 3];
      t.material.depthWrite = false;
      t.position.set(l.x, l.y, l.z);
      towerLabels.add(t);
    }
    scene.add(towerLabels);
  }
  function setFog(near, far) {
    graph.scene().fog = new THREE.Fog(C.bg, near, far);
  }
  function orbitFog() {
    const cam = graph.camera(), t = graph.controls().target;
    const d = cam.position.distanceTo(t);
    setFog(d * 0.9, d * 3.2);
  }

  // ---------- camera API (used by the page buttons). Orbit controls: the camera always turns around a target.
  const moveCamera = (pos, look, ms = 800) => graph.cameraPosition(pos, look, ms);

  // Keep the current viewing angle and just bring the target (and the camera) to a point.
  function goTo(c, dist, ms = 800) {
    const cam = graph.camera(), t = graph.controls().target;
    const dir = cam.position.clone().sub(t);
    if (dir.lengthSq() < 1) dir.set(0.25, 0.3, 0.92);
    dir.normalize().multiplyScalar(dist);
    moveCamera({ x: c.x + dir.x, y: c.y + dir.y, z: c.z + dir.z }, { x: c.x, y: c.y, z: c.z }, ms);
  }
  export function focusNode(nodeId) {
    const n = graph?.graphData().nodes.find(x => x.id === nodeId);
    if (n && n.x !== undefined) goTo(n, 260);
  }
  // Frame a set of nodes: fit their bounding box (width and height) in the view, seen from the current angle.
  function frame(filter, ms = 800) {
    const ns = graph?.graphData().nodes.filter(n => n.x !== undefined && filter(n));
    if (!ns?.length) return;
    const ext = k => [Math.min(...ns.map(n => n[k])), Math.max(...ns.map(n => n[k]))];
    const [x0, x1] = ext("x"), [y0, y1] = ext("y"), [z0, z1] = ext("z");
    const c = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2 };
    const cam = graph.camera();
    const vf = (cam.fov * Math.PI) / 360, hf = Math.atan(Math.tan(vf) * cam.aspect);
    const d = Math.max((x1 - x0) / 2 / Math.tan(hf), (y1 - y0) / 2 / Math.tan(vf), 120) * 1.1 + (z1 - z0) / 2;
    goTo(c, d, ms);
    return true;
  }
  export function fit(planOnly = false) {
    return frame(planOnly ? (n => n.status === "plan" || n.status === "bad") : () => true);
  }
  export function fitIds(set) {
    if (!graph || !set?.size) return;
    if (set.size === 1) return focusNode([...set][0]);
    frame(n => set.has(n.id));
  }
  export function zoomBy(f) {
    if (!graph) return;
    const cam = graph.camera(), t = graph.controls().target;
    goTo(t, cam.position.distanceTo(t) / f, 300);
  }
  // Slide the view sideways / up-down (arrow keys), like a map.
  function pan(dx, dy) {
    const cam = graph.camera(), controls = graph.controls();
    const d = cam.position.distanceTo(controls.target) * 0.06;
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrix, 0).multiplyScalar(dx * d);
    const up = new THREE.Vector3().setFromMatrixColumn(cam.matrix, 1).multiplyScalar(dy * d);
    cam.position.add(right).add(up);
    controls.target.add(right).add(up);
    controls.update();
  }

  onMount(() => {
    graph = new ForceGraph3D(el, { controlType: "orbit" })
      .backgroundColor(C.bg)
      .showNavInfo(false)
      .enableNodeDrag(false) // dragging must always move the view, never a project
      .nodeId("id").nodeLabel(n => `${n.name}${n.phase ? ` · ${n.phase}` : ""}`)
      .linkDirectionalArrowLength(4).linkDirectionalArrowRelPos(1).linkCurvature(0.1)
      .cooldownTicks(1)
      .onNodeClick(n => { onselect(n.id); focusNode(n.id); })
      .onBackgroundClick(() => onselect(null))
      .onNodeHover(n => (el.style.cursor = n ? "pointer" : ""))
      .width(w).height(h);
    load();

    const controls = graph.controls();
    Object.assign(controls, {
      enableDamping: true, dampingFactor: 0.12, rotateSpeed: 0.6, zoomSpeed: 1.1, panSpeed: 0.9,
      zoomToCursor: true, screenSpacePanning: true, minDistance: 30, maxDistance: 4000,
      minPolarAngle: 0.15, maxPolarAngle: Math.PI - 0.15, // never flip upside down
    });
    controls.addEventListener("change", orbitFog);

    // Arrows / ZQSD / WASD slide the view, + and - zoom. Ignored while typing in a field.
    const onKey = e => {
      if (e.target.closest?.("input, textarea, select") || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      const m = { arrowleft: [-1, 0], q: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, 1], z: [0, 1], w: [0, 1], arrowdown: [0, -1], s: [0, -1] }[k];
      if (m) { e.preventDefault(); pan(...m); }
      else if (k === "+" || k === "=") zoomBy(1.25);
      else if (k === "-") zoomBy(0.8);
    };
    addEventListener("keydown", onKey);

    let settled = false;
    graph.onEngineStop(() => {
      placeGround();
      if (settled) return;
      settled = true;
      // open facing the category towers, slightly from above
      const cam = graph.camera(), t = graph.controls().target;
      cam.position.copy(t).add(new THREE.Vector3(0, 0.22, 1).normalize().multiplyScalar(cam.position.distanceTo(t) || 1000));
      fit();
      setTimeout(orbitFog, 850);
    });

    // follow the light/dark theme
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onTheme = () => { C = palette(); graph.backgroundColor(C.bg); placeGround(); orbitFog(); lastKey = ""; load(); };
    mq.addEventListener("change", onTheme);
    return () => { mq.removeEventListener("change", onTheme); removeEventListener("keydown", onKey); controls.removeEventListener("change", orbitFog); };
  });
  onDestroy(() => { graph?._destructor?.(); graph = null; });

  $effect(() => { data; load(); });
  $effect(() => { chain; selected; highlight; render(); });
  $effect(() => { graph?.width(w).height(h); });
</script>

<div class="wrap" bind:clientWidth={w} bind:clientHeight={h}><div bind:this={el}></div></div>

<style>
  .wrap { position: absolute; inset: 0; overflow: hidden }
</style>
