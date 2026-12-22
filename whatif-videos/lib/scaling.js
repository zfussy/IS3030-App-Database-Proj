// =====================================================================
//  One power scale for every franchise. Every fight is decided here, so
//  results stay consistent: if A > B and B > C, then A > C (only tiny
//  matchup counters can bend that, and only inside close fights).
// =====================================================================

// Attack potency / durability tiers (shared by every franchise)
const AP_TIERS = [
  [1, 'Street level'], [1.5, 'Street+'], [2, 'Wall level'], [2.5, 'Room / Wall+'],
  [3, 'Building level'], [3.5, 'Large Building'], [4, 'City Block'], [4.5, 'Town level'],
  [5, 'City level'], [5.5, 'Mountain level'], [6, 'Large Mountain'], [6.5, 'Island level'],
  [7, 'Country level'], [7.5, 'Continent level'], [8, 'Planet level'], [8.5, 'Large Planet'],
  [9, 'Star level'], [9.5, 'Solar System'], [10, 'Galaxy / Universe'], [10.5, 'Multiverse'],
];
const SPEED_TIERS = [
  [1, 'Human'], [1.5, 'Peak Human'], [2, 'Subsonic'], [2.5, 'Supersonic'], [3, 'Hypersonic'],
  [3.5, 'Hypersonic+'], [4, 'Massively Hypersonic'], [4.5, 'Massively Hypersonic+'],
  [5, 'Sub-Relativistic'], [6, 'Relativistic'], [7, 'Faster than Light'], [8, 'Massively FTL'],
  [9, 'Massively FTL+'], [10, 'Immeasurable'],
];
const label = (tiers, v) => { let l = tiers[0][1]; for (const [n, s] of tiers) if (v >= n - 1e-9) l = s; return l; };
const apLabel = v => label(AP_TIERS, v);
const speedLabel = v => label(SPEED_TIERS, v);

// Weights: raw tiers dominate. One full AP tier (1.0) = 3 pts, max hax = 3.5 pts.
const WEIGHTS = { ap: 3, dur: 2, spd: 2, hax: 0.35, skill: 0.2, intel: 0.08, stam: 0.1 };
function baseScore(c) {
  return WEIGHTS.ap * c.ap + WEIGHTS.dur * c.dur + WEIGHTS.spd * c.spd +
    WEIGHTS.hax * c.hax + WEIGHTS.skill * c.skill + WEIGHTS.intel * c.intel + WEIGHTS.stam * c.stam;
}

// Matchup counters: small, capped, and explained on screen.
// Each rule: attacker tag × defender condition → bonus for the attacker.
const COUNTERS = [
  { has: 'magic', vs: c => (c.weak || []).includes('magic'), bonus: 1.5, why: (a, d) => `${d.short} is weak to magic` },
  { has: 'bypass', vs: c => !(c.tags || []).includes('bypass-resist'), bonus: 1.0, why: (a, d) => `${a.short}'s abilities skip durability` },
  { has: 'untouchable', vs: c => !(c.tags || []).includes('bypass'), bonus: 1.5, why: (a, d) => `${d.short} has no way through ${a.short}'s defense` },
  { has: 'telekinesis', vs: c => (c.tags || []).includes('armored'), bonus: 1.0, why: (a, d) => `${d.short}'s metal armor is a telekinetic target` },
  { has: 'regen', vs: c => !(c.tags || []).includes('bypass'), bonus: 0.5, why: (a, d) => `${a.short} heals faster than ${d.short} can hurt` },
  { has: 'mindcontrol', vs: c => !(c.tags || []).includes('mind-resist'), bonus: 1.0, why: (a, d) => `${d.short} has no mental defense` },
];
const COUNTER_CAP = 2;
function counterBonus(att, def) {
  let b = 0; const notes = [];
  for (const r of COUNTERS) if ((att.tags || []).includes(r.has) && r.vs(def)) { b += r.bonus; notes.push(r.why(att, def)); }
  return { bonus: Math.min(b, COUNTER_CAP), notes };
}

// Raw head-to-head: base score + capped counters. Counters are matchup-specific,
// so on their own they can form rock-paper-scissors loops (A>B>C>A).
function rawDiff(a, b) {
  const ca = counterBonus(a, b), cb = counterBonus(b, a);
  const sa = baseScore(a) + ca.bonus, sb = baseScore(b) + cb.bonus;
  let d = sa - sb;
  if (Math.abs(d) < 1e-6) d = (a.skill - b.skill) || (a.intel - b.intel) || (a.id < b.id ? 0.01 : -0.01); // tie-break on skill/IQ
  return { d, sa, sb, ca, cb };
}

// Loops are removed with one global order: fighters are ranked by how many
// raw head-to-heads they win across the whole roster (Copeland ranking), ties
// broken by base score. The higher-ranked fighter always wins, so the scale is
// transitive by construction. A counter still flips a fight when that agrees
// with the order; when it doesn't, the fight is shown as close (6/10).
let RANK = null;
let ROSTER_ALL = [];
const getRoster = () => ROSTER_ALL;
function setRoster(chars) {
  ROSTER_ALL = chars;
  const wins = new Map(chars.map(c => [c.id, 0]));
  for (const a of chars) for (const b of chars) if (a !== b && rawDiff(a, b).d > 0) wins.set(a.id, wins.get(a.id) + 1);
  const order = [...chars].sort((x, y) => (wins.get(y.id) - wins.get(x.id)) || (baseScore(y) - baseScore(x)) || (x.id < y.id ? -1 : 1));
  RANK = new Map(order.map((c, i) => [c.id, i]));
  return order;
}

// Decide a fight. Deterministic. Returns winner, odds and the reasons.
function decide(a, b) {
  const { d: rd, sa, sb, ca, cb } = rawDiff(a, b);
  let d = rd;
  if (RANK && RANK.has(a.id) && RANK.has(b.id)) {
    const aFirst = RANK.get(a.id) < RANK.get(b.id);
    if (aFirst !== (rd > 0)) d = aFirst ? 0.01 : -0.01;   // the global order overrides a looping counter
  }
  const W = d > 0 ? a : b, L = d > 0 ? b : a;
  const gap = Math.abs(d);
  // Can the loser even hurt the winner?
  const lTags = L.tags || [];
  const cantScratch = L.ap < W.dur - 2 && !lTags.includes('bypass');
  const p = cantScratch ? 1 : 1 / (1 + Math.exp(-gap / 2.2));
  let tenths = Math.round(p * 10);
  if (tenths < 6) tenths = 6;           // the winner is always the more likely result
  if (cantScratch) tenths = 10;
  const counters = (W === a ? ca : cb).notes.concat((W === a ? cb : ca).notes.map(n => n + ' (not enough)'));
  return {
    winner: W.id, loser: L.id, scoreW: +(W === a ? sa : sb).toFixed(2), scoreL: +(W === a ? sb : sa).toFixed(2),
    gap: +gap.toFixed(2), odds: `${tenths}/10`, tenths, cantScratch, close: tenths <= 7, counters,
  };
}

module.exports = { setRoster, getRoster, AP_TIERS, SPEED_TIERS, apLabel, speedLabel, baseScore, decide, counterBonus, WEIGHTS };
