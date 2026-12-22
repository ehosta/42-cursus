<script>
  import { slide } from "svelte/transition";
  import { lvOf, xpOf, P } from "../lib/catalog.js";
  import { S, curXp, rushGain, library, saveToLibrary, deleteFromLibrary, applyPlan, parsePlan, snapshotPlan, snapshotFull, tidyPlan, backupCurrent } from "../lib/state.svelte.js";
  import { say } from "../lib/history.svelte.js";
  import { toast } from "../lib/model.svelte.js";
  import { toTxt, toCsv, download, slugify } from "../lib/export.js";

  let name = $state(S.name);
  let pasted = $state("");
  let shown = $state(null); // {name, text} when download is unavailable
  let error = $state("");

  const info = item => {
    // a backup with its profile starts from its own level, a parcours alone from yours
    const start = item.profile ? xpOf(Number(item.profile.level) || 0) : curXp();
    const rush = item.profile?.rush ?? { now: S.rush.now, goal: item.rush ? item.rush.goal : S.rush.goal };
    const items = item.phases.flatMap(ph => ph.items).filter(s => P[s]);
    const pct = s => (item.marks?.[s] ?? (P[s].pro ? 100 : item.mark ?? 100)) / 100;
    const xp = items.reduce((a, s) => a + P[s].xp * pct(s), start + rushGain(rush));
    return `${items.filter(s => !P[s].pro).length} projets · niv. ${lvOf(xp).toFixed(2)}`;
  };
  const when = iso => (iso ? new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "");

  function save() {
    const n = name.trim() || "Mon parcours";
    saveToLibrary(n);
    toast(`« ${n} » enregistré`);
  }
  function load(item) {
    backupCurrent();
    say(`« ${item.name} » chargé`);
    const dropped = applyPlan(item);
    name = S.name;
    toast(`« ${item.name} » chargé${dropped ? ` · ${dropped} projet(s) ignoré(s)` : ""}`);
  }
  async function exportFile(fileName, text, mime) {
    if (!(await download(fileName, text, mime))) shown = { name: fileName, text };
  }
  const exportJson = (data = snapshotPlan()) => exportFile(`${data.profile ? "sauvegarde" : "parcours"}-${slugify(data.name)}.json`, JSON.stringify(tidyPlan(data), null, 2), "application/json");

  function importText(text) {
    error = "";
    try {
      const data = parsePlan(text);
      backupCurrent();
      if (Array.isArray(data?.phases)) say(`« ${data.name || "Parcours"} » importé`);
      const dropped = applyPlan(data);
      name = S.name;
      pasted = "";
      toast(`Parcours « ${S.name} » importé${data.profile ? ", profil compris" : ""}${dropped ? ` · ${dropped} projet(s) ignoré(s)` : ""}`);
    } catch (e) {
      error = e instanceof SyntaxError ? "Ce texte n’est pas un JSON valide." : e.message;
    }
  }
  async function importFile(e) {
    const f = e.target.files?.[0];
    if (f) importText(await f.text());
    e.target.value = "";
  }
</script>

<h3>Sauvegardes</h3>
<p class="muted">Garde plusieurs versions de ton parcours, compare-les, et échange-les en fichier .json.</p>

<section class="box">
  <label class="name">Nom du parcours actuel <input type="text" bind:value={name} onkeydown={e => e.key === "Enter" && save()}></label>
  <div class="row">
    <button type="button" class="btn primary" onclick={save}>Enregistrer</button>
  </div>
</section>

<section class="box">
  <h4>Exporter</h4>
  <div class="ways">
    <button type="button" class="btn" onclick={() => exportJson(snapshotFull())}>Sauvegarde complète .json</button>
    <span class="note">Parcours et profil : niveau, projets validés, Rushes, alumnisation. Pour changer d’ordinateur.</span>
    <button type="button" class="btn" onclick={() => exportJson()}>Parcours seul .json</button>
    <span class="note">Sans ton niveau ni tes projets validés. Pour le partager.</span>
  </div>
  <div class="row">
    <button type="button" class="btn ghost" onclick={() => exportFile(`${slugify(S.name) || "parcours"}.txt`, toTxt(), "text/plain")}>Résumé .txt</button>
    <button type="button" class="btn ghost" onclick={() => exportFile(`${slugify(S.name) || "parcours"}.csv`, toCsv(), "text/csv")}>Tableau .csv</button>
  </div>
</section>

<section>
  <h4>Parcours enregistrés</h4>
  {#if library.items.length}
    <ul class="lib">
      {#each library.items as item (item.name)}
        <li transition:slide={{ duration: 180 }}>
          <div class="meta">
            <b>{item.name}</b>
            <span class="muted mono">{info(item)} · {when(item.saved)}{item.profile ? " · avec profil" : ""}</span>
          </div>
          <button type="button" class="btn small" onclick={() => load(item)}>Charger</button>
          <button type="button" class="btn small ghost" title={item.profile ? "Parcours et profil" : "Parcours seul"} onclick={() => exportJson(item)}>.json</button>
          <button type="button" class="btn small ghost danger" onclick={() => deleteFromLibrary(item.name)} aria-label="Supprimer {item.name}">Supprimer</button>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="note">Aucun parcours enregistré pour l’instant.</p>
  {/if}
  <p class="note">Ils restent dans ce navigateur. Le bouton .json en fait un fichier à garder ailleurs.</p>
</section>

<section class="box">
  <h4>Importer</h4>
  <div class="row">
    <label class="btn file">Choisir un fichier .json<input type="file" accept=".json,application/json" onchange={importFile}></label>
    <span class="note">ou colle le contenu :</span>
  </div>
  <textarea bind:value={pasted} placeholder={'{ "app": "atelier-parcours", "phases": [...] }'} rows="4"></textarea>
  <div class="row">
    <button type="button" class="btn" disabled={!pasted.trim()} onclick={() => importText(pasted)}>Importer le texte</button>
    {#if error}<span class="err">{error}</span>{/if}
  </div>
  <p class="note">Le parcours actuel est copié dans « Sauvegarde auto » avant chaque import ou chargement. Une sauvegarde complète remplace aussi ton profil.</p>
</section>

{#if shown}
  <section transition:slide>
    <h4>{shown.name}</h4>
    <p class="note">Le téléchargement n’est pas disponible ici : copie le contenu.</p>
    <textarea readonly rows="8" onfocus={e => e.target.select()}>{shown.text}</textarea>
  </section>
{/if}

<style>
  h3 { font-size: 22px }
  h4 { font: 600 14px var(--f-body); margin: 0 0 8px }
  p { margin: 0 }
  section { display: grid; gap: 8px }
  .box { background: var(--sunk); border-radius: var(--r); padding: 14px }
  .name { display: grid; gap: 4px; font-size: 13px; font-weight: 500 }
  .row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center }
  .ways { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 8px 12px; align-items: center }
  @media (max-width: 560px) { .ways { grid-template-columns: 1fr } }
  .lib { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px }
  .lib li { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding: 8px 10px; border: 1px solid var(--line); border-radius: var(--r-sm) }
  .lib .meta { flex: 1; min-width: 180px; display: grid }
  .lib .meta span { font-size: 11.5px }
  .file { position: relative; overflow: hidden }
  .file input { position: absolute; inset: 0; opacity: 0; cursor: pointer }
  textarea { width: 100%; font: 12px var(--f-mono); background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-sm); padding: 8px; resize: vertical }
  .err { color: var(--bad); font-size: 12.5px }
  .btn:disabled { opacity: .5; cursor: default }
</style>
