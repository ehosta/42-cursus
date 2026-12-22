// The alumnization rules of the Advanced Core (system of January 1st, 2027), as pure functions: no app state here.
// They follow the official simulator (alumnization.42.fr). Dates are local days.
//
// Everything counts from one date, the day the common core was validated ("cc"):
// - cc + 54 months: the hard deadline. Nothing moves it.
// - cc + 3 months: end of the break. Then level 10 at cc + 9 months, and one more level every 6 months up to 17 (cc + 51).
// - Common core validated before October 1st, 2026 (transition): no break; the level after the one held on January 1st,
//   2027 is due on July 1st, 2027, then one every 6 months, or later when the normal calendar leaves more time.
// - XP: a project validated at least every 8 months, the only rule left (with the 54 months) from level 17.
// - Bonus evaluations: +3 days each on the next level deadlines, 5 per level and 30 (90 days) in total.
// - Contract: a level deadline falling from its start to 60 days after its end is checked on that last day, and the
//   8-month clock doesn't run meanwhile. The other level deadlines don't move.
export const RULES = {
  launch: "2027-01-01", transitionCutoff: "2026-10-01", transitionFirst: "2027-07-01",
  breakMonths: 3, firstMonths: 9, stepMonths: 6, firstLevel: 10, finalLevel: 17, hardMonths: 54, xpMonths: 8,
  bonusDays: 3, bonusPerLevel: 5, bonusMax: 30, contractDays: 60,
};
export const parseDay = v => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || "");
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
};
const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
// Calendar months, on the same day of the month (or its last day).
export function addMonths(d, n) {
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
  return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last));
}
const daysBetween = (a, b) => Math.round((b - a) / 864e5);
export const regimeOf = cc => (cc >= parseDay(RULES.launch) ? "normal" : cc >= parseDay(RULES.transitionCutoff) ? "late" : "transition");

// Contracts [{ start, end }] (last day included) -> pauses [{ start, end }] up to 60 days after, overlapping ones merged.
export function pausesOf(contracts) {
  const out = [];
  for (const c of [...contracts].sort((a, b) => a.start - b.start)) {
    const p = { start: day(c.start), end: addDays(day(c.end), RULES.contractDays) }, last = out.at(-1);
    if (last && p.start <= last.end) { if (p.end > last.end) last.end = p.end; } else out.push(p);
  }
  return out;
}

// Level deadlines. levelRef: level on January 1st, 2027 (transition only); level: today's, for the planned bonuses.
export function levelCalendar({ cc, levelRef = 0, level = 0, bonusDone = 0, bonusPlan = 0, contracts = [] }) {
  const regime = regimeOf(cc), hard = addMonths(cc, RULES.hardMonths);
  const normal = lv => addMonths(cc, RULES.firstMonths + RULES.stepMonths * (lv - RULES.firstLevel));
  const initial = [], dropped = [];
  if (regime !== "transition") for (let lv = RULES.firstLevel; lv <= RULES.finalLevel; lv++) initial.push({ level: lv, initial: normal(lv) });
  else for (let lv = Math.floor(levelRef) + 1, i = 0; lv <= RULES.finalLevel; lv++, i++) {
    const t = addMonths(parseDay(RULES.transitionFirst), RULES.stepMonths * i);
    const g = lv >= RULES.firstLevel ? normal(lv) : null;
    const date = g && g > t ? g : t;
    if (date >= hard) dropped.push(lv); else initial.push({ level: lv, initial: date });
  }
  const pauses = pausesOf(contracts);
  let ahead = 0;
  const milestones = initial.map(m => {
    const evals = Math.min(RULES.bonusMax, bonusDone + (level >= m.level ? 0 : bonusPlan * ++ahead));
    const pushed = addDays(m.initial, evals * RULES.bonusDays), capped = pushed > hard;
    let date = capped ? hard : pushed;
    const p = pauses.find(p => date >= p.start && date <= p.end);
    if (p) date = p.end > hard ? hard : p.end;
    return { ...m, date, bonusDays: evals * RULES.bonusDays, capped, byContract: !!p };
  });
  return { regime, hard, breakEnd: regime === "transition" ? null : addMonths(cc, RULES.breakMonths), milestones, dropped };
}

// Latest day for the next validated project after `last`.
export function xpDeadline(last, contracts = []) {
  let limit = addMonths(last, RULES.xpMonths);
  for (const p of pausesOf(contracts)) {
    if (p.end <= last || p.start >= limit) continue;
    limit = p.start <= last ? addMonths(p.end, RULES.xpMonths) : addDays(limit, daysBetween(p.start, p.end));
  }
  return limit;
}
