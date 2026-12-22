<script>
  // The 54 months after the common core on one line: break, level deadlines, contracts, end of the parcours, today.
  import { dayTxt } from "../lib/alumni.js";
  import { addDays } from "../lib/alumnization.js";
  let { cc, end, breakEnd = null, deadlines = [], contracts = [], planEnd = null, xp = null } = $props();
  const pct = d => Math.min(100, Math.max(0, ((d - cc) / (end - cc)) * 100));
  const today = new Date();
  const years = $derived(Array.from({ length: 6 }, (_, k) => new Date(cc.getFullYear() + 1 + k, 0, 1)).filter(d => d < end));
</script>

<div class="track">
  <div class="rail">
    {#if breakEnd}<i class="zone brk" style="left:0;width:{pct(breakEnd)}%" title="3 mois de pause, jusqu’au {dayTxt(breakEnd)}"></i>{/if}
    {#each contracts as c}{#if c.end > cc && c.start < end}<i class="zone pro" style="left:{pct(c.start)}%;width:{pct(addDays(c.end, 60)) - pct(c.start)}%" title="Contrat du {dayTxt(c.start)} au {dayTxt(c.end)}, puis 60 jours : les échéances attendent"></i>{/if}{/each}
    {#if planEnd && planEnd > cc}<i class="plan" style="width:{pct(planEnd)}%" title="Ton parcours va jusqu’au {dayTxt(planEnd)}"></i>{/if}
    {#each years as y}<span class="yr" style="left:{pct(y)}%">{y.getFullYear()}</span>{/each}
    {#if today > cc && today < end}<i class="now" style="left:{pct(today)}%" title="Aujourd’hui"></i>{/if}
    {#if xp && xp > cc && xp < end}<i class="xp" style="left:{pct(xp)}%" title="Prochain projet à valider avant le {dayTxt(xp)} (règle des 8 mois)"></i>{/if}
    {#each deadlines as d}
      <b class="lv" class:ok={d.ok} class:bad={d.ok === false && !d.beyond} style="left:{pct(d.date)}%" title="Niveau {d.target ?? d.level} avant le {dayTxt(d.date)}">{d.target ?? d.level}</b>
    {/each}
  </div>
  <div class="ends"><span>{dayTxt(cc)}</span><span>{dayTxt(end)}</span></div>
</div>

<style>
  .track { padding: 14px 8px 0 }
  .rail { position: relative; height: 10px; border-radius: 999px; background: var(--sunk); box-shadow: inset 0 0 0 1px var(--line) }
  i { position: absolute; display: block }
  .zone { top: 0; bottom: 0; border-radius: 999px }
  .brk { background: color-mix(in srgb, var(--good) 45%, var(--surface)) }
  .pro { background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--pro) 60%, var(--surface)) 0 4px, color-mix(in srgb, var(--pro) 30%, var(--surface)) 4px 8px) }
  .plan { left: 0; top: 3px; height: 4px; border-radius: 999px; background: color-mix(in srgb, var(--accent) 70%, transparent) }
  .now { width: 2px; top: -5px; bottom: -5px; background: var(--fg); border-radius: 2px }
  .xp { width: 7px; height: 7px; border-radius: 50%; top: 1.5px; translate: -50% 0; background: var(--warn); box-shadow: 0 0 0 2px var(--surface) }
  .lv { position: absolute; top: 50%; translate: -50% -50%; min-width: 19px; height: 19px; display: grid; place-items: center; border-radius: 6px; font: 700 10px/1 var(--f-mono);
    color: var(--muted); background: var(--surface); border: 1.5px solid var(--faint); z-index: 1 }
  .lv.ok { color: var(--good); background: var(--good-bg); border-color: var(--good) }
  .lv.bad { color: var(--bad); background: var(--bad-bg); border-color: var(--bad) }
  .yr { position: absolute; top: 16px; translate: -50% 0; font: 10px var(--f-mono); color: var(--faint) }
  .yr::before { content: ""; position: absolute; left: 50%; top: -5px; height: 4px; border-left: 1px solid var(--line) }
  .ends { display: flex; justify-content: space-between; margin: 22px -8px 0; font: 11px var(--f-mono); color: var(--muted) }
</style>
