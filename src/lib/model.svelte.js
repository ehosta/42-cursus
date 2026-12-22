// Derived values shared by the components (recomputed when the state changes).
import { TITLES } from "./catalog.js";
import { S, phaseIndex, baseLevel } from "./state.svelte.js";
import { alumni } from "./alumni.js";
import { evaluate, proStatus, schedule } from "./rules.js";
import { planWithGoal, unlockOf } from "./goal.js";

class Model {
  where = $derived.by(phaseIndex);
  // timeline, compressed to reach the RNCP goal when one is set (goal.js)
  plan = $derived.by(planWithGoal);
  tl = $derived(this.plan.tl);
  goal = $derived(this.plan.goal);
  sched = $derived.by(() => schedule(this.tl));
  evals = $derived.by(() => Object.fromEntries(TITLES.map(t => [t.id, evaluate(t.id)])));
  pro = $derived.by(proStatus);
  alumni = $derived.by(() => alumni(this.tl, baseLevel(), this.sched));
  // when each title aimed at (tracked, or the one with a date) is unlocked: [{ t, at, by, rush, missing }]
  unlocks = $derived.by(() => TITLES.filter(t => S.tracked.includes(t.id) || S.goal.title === t.id).map(t => ({ t, ...unlockOf(t, this.sched) })));
  // "title:cat:slug" keys of the categories a project is actually counted in
  used = $derived.by(() => {
    const u = new Set();
    for (const id of S.tracked) for (const c of this.evals[id].cats) for (const s of c.used) u.add(`${id}:${c.id}:${s}`);
    return u;
  });
}
export const M = new Model();

// Small UI bus: toasts, dialogs, drag state.
export const ui = $state({ toast: "", info: null, dialog: null, drag: null, dragPhase: null, sel: null, settingsTab: "profile" });
export const openSettings = tab => { ui.settingsTab = tab; ui.dialog = "settings"; };
let timer;
export function toast(msg) {
  ui.toast = msg;
  clearTimeout(timer);
  timer = setTimeout(() => (ui.toast = ""), 2600);
}
