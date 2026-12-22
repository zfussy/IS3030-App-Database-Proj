// =====================================================================
//  SCRIPT WRITER: turns two database entries + the scaling verdict
//  into a full video spec: hook, versions, stat rows, fight captions,
//  verdict, sound cues, and a social post caption.
//  Timeline (choreography seconds, see TL below): hook → versions → quick stat summary →
//  face-off (tension build) → fight (22 beat-units played at FS = 1.35x, so moves wind up
//  before they land) → verdict. Narration can stretch any beat further (lib/narrate.py).
// =====================================================================
const S = require('./scaling');
const STORY = require('./story');
const SCENARIOS = require('./scenarios');

function rng(seedStr) { // deterministic per matchup
  let h = 2166136261; for (const ch of seedStr) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
}
const FS = 1.35;                       // fight pacing: 1 beat-unit = 1.35 s
const FIGHT0 = 15, FIGHT_LEN = 22 * FS, VERDICT0 = FIGHT0 + FIGHT_LEN;
const TL = { hook: [0, 3.5], versions: [3.5, 7], stats: [7, 11.5], faceoff: [11.5, FIGHT0], fight: [FIGHT0, VERDICT0], verdict: [VERDICT0, VERDICT0 + 6.6], fs: FS, end: VERDICT0 + 6.6, coldOpen: true, verdictShort: true, story: true };
const FT = x => FIGHT0 + x * FS;        // fight beat-unit → timeline seconds
// v9 timeline (TikTok Creator Rewards only pays on videos of 1 minute+; our data: 57% leave by second 3):
// cold open = the biggest attack (0–3s) → character select → VS → fight with 4 power-up interludes → short verdict
const PU_DUR = 3.5;
function tl9(W, L, wSide) {
  const lSide = wSide === 'a' ? 'b' : 'a', pw = (F, i) => ((F.anim || {}).powerups || ['POWERING UP', 'FULL POWER'])[i];
  const pu = [ { at: 0, side: lSide, level: 1, name: pw(L, 0), dur: PU_DUR }, { at: 3.9, side: wSide, level: 1, name: pw(W, 0), dur: PU_DUR },
    { at: 7.9, side: lSide, level: 2, name: pw(L, 1), dur: PU_DUR }, { at: 12.9, side: wSide, level: 2, name: pw(W, 1), dur: PU_DUR } ];
  const F0 = 12, FE = F0 + 22 * FS + pu.length * PU_DUR, V = 6.6;
  return { v9: true, hook: [0, 3], select: [3, 9.5], vs: [9.5, F0], versions: [3, 6.25], stats: [6.25, 9.5], faceoff: [9.5, F0],
    fight: [F0, FE], verdict: [FE, FE + V], fs: FS, pu, end: FE + V, verdictShort: true, story: true };
}
// fight beat-unit → timeline seconds on a v9 timeline (interludes that start at or before x shift it)
const FT9 = (tl, x) => tl.fight[0] + x * tl.fs + tl.pu.filter(p => p.at <= x + 1e-9).length * PU_DUR;
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
const star = s => s.split(' ').map(w => `*${w}*`).join(' '); // highlight every word of a name

function buildSpec(a, b, episode = 1) {
  const v = S.decide(a, b);
  const W = v.winner === a.id ? a : b, L = v.winner === a.id ? b : a;
  const r = rng(a.id + '|' + b.id);
  const wSide = W === a ? 'a' : 'b';

  // ---------- stats ----------
  const row = (label, key, lab) => ({
    label, a: a[key], b: b[key], max: key === 'hax' || key === 'skill' || key === 'stam' ? 10 : 11,
    la: lab ? lab(a[key]) : `${a[key]}/10`, lb: lab ? lab(b[key]) : `${b[key]}/10`,
    fa: a.feats[key], fb: b.feats[key],
  });
  const stats = [
    row('ATTACK POTENCY', 'ap', S.apLabel), row('SPEED', 'spd', S.speedLabel), row('DURABILITY', 'dur', S.apLabel),
    row('ABILITIES', 'hax'), row('FIGHT IQ', 'skill'), row('STAMINA', 'stam'),
  ];
  const winsW = stats.filter(s => (W === a ? s.a > s.b : s.b > s.a)).length;

  // ---------- scenario: why they meet, and where (rotates by episode so the feed stays varied) ----------
  const SC = SCENARIOS[episode % SCENARIOS.length];
  const sa = STORY[a.id] || { title: a.name.toLowerCase(), home: 'another world' }, sb = STORY[b.id] || { title: b.name.toLowerCase(), home: 'another world' };
  const cap = x => x.charAt(0).toUpperCase() + x.slice(1);
  const fill = tpl => tpl.replace(/\{A\}/g, a.short).replace(/\{B\}/g, b.short).replace(/\{W\}/g, W.short).replace(/\{L\}/g, L.short)
    .replace(/\{homeA\}/g, sa.home).replace(/\{homeB\}/g, sb.home).replace(/\{titleA\}/g, sa.title).replace(/\{titleB\}/g, sb.title).replace(/\{TitleB\}/g, cap(sb.title));
  const hook = fill(pick(r, SC.hook));
  const story = { scenario: SC.id, title: SC.title, place: SC.place,
    a: { title: sa.title, home: sa.home, line: fill(pick(r, SC.introA)) },
    b: { title: sb.title, home: sb.home, line: fill(pick(r, b.look.flies ? SC.introB.fly : SC.introB.land)) } };
  // ---------- face-off: the narrator builds the tension (no character voices) ----------
  const fStyle = v.cantScratch || v.tenths >= 9 ? 'stomp' : v.close ? 'close' : 'standard';
  const tense = {
    close: [`Neither one blinks. Neither one gives an inch.`, `Two legends. One way out.`, `This could go either way.`],
    stomp: [`${L.short} feels it now. Something is very wrong.`, `${W.short} hasn't even moved yet.`, `One of them is about to find out how big the gap really is.`],
    standard: [`The air goes still.`, `Every muscle tightens. Every breath slows.`, `No more words. Only the fight.`],
  }[fStyle];
  const faceoffLines = [
    { t0: .15, t1: 1.8, text: fill(pick(r, SC.faceoff)) },
    { t0: 1.8, t1: 3.45, text: pick(r, tense) },
  ];
  const epilogue = fill(pick(r, SC.epilogue));

  // ---------- fight captions (fight-local seconds 0–22) ----------
  const o = L.moves.open, wd1 = W.moves.def[0], wd2 = W.moves.def[1] || W.moves.def[0];
  const big = L.moves.big, ult = W.moves.ult;
  const opener = [
    `${L.short} moves first. ${star(o.name)}.`,
    `No warning. ${L.short} unleashes ${star(o.name)}!`,
    `Before the dust even settles: ${star(o.name)}!`,
    `${L.short} strikes first, and strikes hard. ${star(o.name)}!`,
  ];
  const defLine = {
    clones: [`...but that was a ${star(wd1.name.replace(/S$/, ''))}. And there are hundreds more.`, `Smoke clears. A clone. The real ${W.short} was watching the whole time.`],
    shield: [`${W.short}'s ${star(wd1.name)} swallows every hit.`, `The smoke clears. ${star(wd1.name)}. Not a scratch.`],
    dodge: [`${star(wd1.name)}. ${W.short} was never there.`, `It hits empty air. ${W.short} is already gone.`],
    tank: [`${W.short} just... takes it. ${star(wd1.name)}.`, `Direct hit. ${W.short} doesn't even blink.`, `${W.short} lets it land. On purpose.`],
    phase: [`${star(wd1.name)}: it passes straight through.`],
    regen: [`It lands, and ${W.short} heals it in a second. ${star(wd1.name)}.`],
  };
  const speedGap = W.spd - L.spd;
  const counter = v.close
    ? [`${L.short} lands a clean ${star(L.moves.melee)}! ${W.short} actually felt that.`, `${star(L.moves.melee)} connects! For the first time, ${W.short} bleeds.`]
    : speedGap >= 1
      ? [`${L.short} never sees it coming. ${star(W.moves.melee)}!`, `Too slow. ${W.short}'s ${star(W.moves.melee)} lands before ${L.short} can even react.`]
      : [`${W.short} answers with ${star(W.moves.melee)}, and ${L.short} goes flying.`, `${star(W.moves.melee)}! The whole arena feels that one.`];
  const bigLine = [`${L.short} goes all in: ${star(big.name)}.`, `Desperation move: ${star(big.name)}!`, `Everything ${L.short} has: ${star(big.name)}.`];
  const bigDef = {
    clones: [`More clones. ${W.short} isn't even in range.`],
    shield: [`${star(wd2.name)} holds. Zero damage.`, `${W.short} blocks it with ${star(wd2.name)}.`],
    dodge: [`${star(wd2.name)}. Too slow to land.`, `${W.short} sidesteps. ${star(wd2.name)}.`],
    tank: [`${W.short} walks straight through it. ${star(wd2.name)}.`, `It hits. And nothing happens. ${star(wd2.name)}.`],
    phase: [`${star(wd2.name)}: nothing to hit.`],
    regen: [`It lands, and ${star(wd2.name)} undoes it.`],
  };
  const ultLine = [`Now ${W.short} ends it: ${star(ult.name)}.`, `${W.short} stops playing: ${star(ult.name)}.`, `Finisher: ${star(ult.name)}.`];
  const tierW = S.apLabel(W.ap), tierLd = S.apLabel(L.dur);
  const koLine = v.cantScratch
    ? [`${star(tierW.toUpperCase())} power vs ${tierLd.toLowerCase()} durability. ${star(L.short + ' IS DOWN.')}`]
    : v.close
      ? [`${L.short} was one hit away. But ${star(L.short + ' IS DOWN.')}`, `It could have gone either way... ${star(L.short + ' IS DOWN.')}`]
      : [`${L.short} can't take ${star(tierW.toUpperCase())} power. ${star(L.short + ' IS DOWN.')}`, `Silence. Then the dust settles. ${star(L.short + ' IS DOWN.')}`];

  // choreography style: stomps stay one-sided; close fights trade blows and clash
  const style = v.cantScratch || v.tenths >= 9 ? 'stomp' : v.close ? 'close' : 'standard';
  const PROJ = ['beam', 'blasts', 'flames', 'lightning', 'force', 'megabeam'];
  const wProj = [W.moves.big, W.moves.open].find(m => PROJ.includes(m.kind));
  const clash = style !== 'close' ? null : PROJ.includes(big.kind) && wProj ? { type: 'beam', move: wProj } : { type: 'melee', move: { name: W.moves.melee, color: W.color } };
  const clashLine = !clash ? null : clash.type === 'beam'
    ? [`${W.short} answers with ${star(clash.move.name)}. They collide!`, `${star(clash.move.name)} meets it head-on. Neither one gives.`]
    : [`${W.short} meets it head-on! Neither one backs down.`, `Point blank! ${W.short} won't give an inch.`];
  const exchangeLine = [`They meet in the middle. Blow for blow!`, `Toe to toe! Neither one takes a step back.`];
  const fight = {
    style, clash,
    opener: { by: L === a ? 'a' : 'b', move: o, def: wd1 },
    counter: { by: v.close ? (L === a ? 'a' : 'b') : wSide, melee: v.close ? L.moves.melee : W.moves.melee },
    big: { by: L === a ? 'a' : 'b', move: big, def: wd2 },
    ult: { by: wSide, move: ult },
    captions: [
      { t0: 0, t1: 2.2, text: pick(r, opener) },
      { t0: 2.2, t1: 4.0, text: pick(r, defLine[wd1.kind]) },
      { t0: 4.0, t1: 5.7, text: style === 'close' ? pick(r, exchangeLine) : pick(r, [`${W.short} doesn't wait.`, `Now it's ${W.short}'s turn.`, `${W.short} stops being patient.`]) },
      { t0: 5.7, t1: 8.0, text: pick(r, counter) },
      { t0: 8.0, t1: 10.0, text: pick(r, bigLine) },
      { t0: 10.0, t1: 13.0, text: clash ? pick(r, clashLine) : pick(r, bigDef[wd2.kind]) },
      { t0: 13.0, t1: 15.6, text: pick(r, ultLine) },
      { t0: 15.6, t1: 18.0, text: pick(r, v.close
        ? [`${L.short} throws everything left into ${star(L.moves.open.name)}...`, `${L.short} fires back with everything! Is it enough?`]
        : [`${L.short} fires ${star(L.moves.open.name)} one last time. It ${star("doesn't")} ${star('matter.')}`, `${L.short} throws everything left. ${star("Doesn't")} ${star('matter.')}`]) },
      { t0: 18.3, t1: 20.3, text: pick(r, koLine) },
      { t0: 20.3, t1: 22.0, text: pick(r, [`${W.short} stands alone in the dust.`, `${W.short} doesn't look back.`, `And just like that, it's over.`]) },
    ],
  };

  // ---------- verdict reasons from the biggest real gaps ----------
  const reasons = [];
  if (v.cantScratch) reasons.push(`${L.short} can't even scratch ${W.short}`);
  const cmp = (label, key, lab) => { // only claim a gap the labels actually show
    const d = W[key] - L[key]; if (d < 0.5) return;
    const lw = lab(W[key]), ll = lab(L[key]);
    reasons.push(lw !== ll ? `${label}: ${lw} vs ${ll}` : `${label}: higher end of ${lw} (${W[key]} vs ${L[key]})`);
  };
  cmp('Power', 'ap', S.apLabel); cmp('Speed', 'spd', S.speedLabel); cmp('Durability', 'dur', S.apLabel);
  v.counters.filter(n => !/not enough/.test(n)).forEach(n => reasons.push(n.charAt(0).toUpperCase() + n.slice(1)));
  if (W.hax - L.hax >= 2) reasons.push(`Abilities: ${W.feats.hax}`);
  if (W.skill - L.skill >= 2) reasons.push(`Fight IQ: ${W.feats.skill}`);
  if (reasons.length < 3 && L.intel > W.intel) reasons.push(`${L.short} is smarter, but it isn't enough`);
  if (reasons.length < 3 && winsW >= 4) reasons.push(`${W.short} wins ${winsW} of 6 categories`);
  if (reasons.length < 3 && v.close) reasons.push(`Razor-thin margin: small edges decide it`);
  if (reasons.length < 3) reasons.push(`Better overall record against the whole roster`);
  const shortReasons = reasons.slice(0, 3);

  const flip = v.close
    ? [`COULD IT FLIP?`, `YES: ${L.short} TAKES ${10 - v.tenths} IN 10. RUN IT BACK?`]
    : v.cantScratch
      ? [`COULD IT FLIP?`, `NO. DIFFERENT TIERS ENTIRELY.`]
      : [`COULD IT FLIP?`, `ONLY WITH A STRONGER VERSION OF ${L.short}`];
  // stat summary: what the numbers say, without spoiling the winner
  const paper = style === 'close' ? { banner: 'ON PAPER: DEAD EVEN', say: `On paper, these two are dead even. So it comes down to the fight.` }
    : style === 'stomp' ? { banner: 'ON PAPER: A MISMATCH?', say: `On paper, this looks lopsided. But let's see it play out.` }
      : { banner: 'ON PAPER: ONE HAS THE EDGE', say: `On paper, one of them has the edge. But fights aren't won on paper.` };
  const faceoffOld = style === 'close'
    ? pick(r, [`Neither one moves. One mistake ends this.`, `They lock eyes. Both of them know: one opening is all it takes.`])
    : style === 'stomp'
      ? pick(r, [`${L.short} feels it right away. Something is very wrong.`, `${W.short} hasn't even gotten serious yet. ${L.short} can feel it.`])
      : pick(r, [`They size each other up. Then... silence.`, `The air goes still. Who blinks first?`]);
  const ctas = ['WHO SHOULD FIGHT NEXT?', 'COMMENT THE NEXT MATCHUP', 'AGREE? COMMENT BELOW', 'DROP YOUR NEXT MATCHUP'];

  // character-select grid: 12 fighters (the two picks + 10 others, deterministic per matchup), select = their grid slots
  const others = S.getRoster().filter(c => c.id !== a.id && c.id !== b.id).map(c => [rng(a.id + b.id + c.id)(), c]).sort((x, y) => x[0] - y[0]).slice(0, 10).map(x => x[1]);
  const grid = others.slice(); const ia = Math.floor(r() * 12); grid.splice(ia, 0, a); let ib = Math.floor(r() * 11); if (ib >= ia) ib++; grid.splice(ib, 0, b);
  const roster = grid.slice(0, 12).map(pub), select = { a: roster.findIndex(c => c.id === a.id), b: roster.findIndex(c => c.id === b.id) };
  const spec = {
    id: `${a.id}-vs-${b.id}`, episode,
    hook, tagline: 'POWER-SCALED · VERSIONS STATED · NO BIAS',
    rules: 'Random encounter · No prep · Fight to KO',
    disclaimer: 'Fan-made power-scaling analysis. Not affiliated with any rights holder.',
    a: pub(a), b: pub(b), winner: wSide, verdictInfo: v,
    tl: tl9(W, L, wSide), roster, select, stats, winsW, paper, faceoff: faceoffLines[0].text, faceoffLines, fight, story, arena: SC.arena, epilogue,
    verdict: { odds: v.odds, reasons: shortReasons, flip, cta: pick(r, ctas) },
  };
  spec.cues = cues(spec);
  spec.post = post(spec, W, L, v);
  spec.narration = narration(spec, a, b, W, L, v);
  return spec;
}

// ---------- narration: one spoken line per beat, timed to the subtitles ----------
// Each line: { t: start (s), end: latest it should finish, text: spoken text, tag: v4 delivery tag }
// Pronunciations, checked against the TTS phonemizer output (kokoro / espeak)
const PRON = [['Luffy', 'Loofy'], ['Itachi', 'Itahchi'], ['Madara', 'Mahdahrah'], ['Ichigo', 'Eecheego'], ['Saitama', 'Sightahma'], ['Garou', 'Gahroh'],
  ['Levi', 'Leevye'], ['Frieren', 'Freeren'], ['Yhwach', 'Yoohahbah'], ['Grogu', 'Grohgoo'], ['Kamehameha', 'Kah meh hah meh hah'], ['Rasengan', 'Rahsengahn'],
  ['Sharingan', 'Shahreengahn'], ['Mjolnir', 'Myoalneer'], ['Tsukuyomi', 'Tsookooyohmee'], ['Haki', 'Hahkee'], ['Bankai', 'Bahnkye'], ['Shikai', 'Sheekye'],
  ['Jinchuriki', 'Jinchooreekee'], ['Kanabo', 'Kahnahboh'], ['Susanoo', 'Soosahnoh'], ['Amaterasu', 'Ahmahtehrahsoo'], ['Tanjiro', 'Tahnjeeroh'], ['Eren', 'Ehren'],
  ['Giri', 'Geary'], ['Jin-Woo', 'Jin Woo'], ['Bagua', 'Bah gwah']];
function speakNames(s) { s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); for (const [w, r] of PRON) s = s.replace(new RegExp(`\\b${w}\\b`, 'gi'), r); return s; }
function say(s) { // make on-screen text speakable
  return s.replace(/\*/g, '')
    .replace(/\(100% OUTPUT\)/gi, 'at a hundred percent output')
    .replace(/(\d+)\/10/g, '$1 out of 10')
    .replace(/\bMassively FTL\+/gi, 'massively faster than light, plus').replace(/\bFTL\b/gi, 'faster than light')
    .replace(/\+/g, ' plus').replace(/\bKO\b/g, 'K.O.').replace(/\bDR\./g, 'Doctor').replace(/·/g, ',')
    .replace(/\(seriously\)/gi, 'seriously').replace(/\(ew\)/gi, '').replace(/ \/ /g, ' or ')
    .replace(/\b[A-Z][A-Z'.-]+\b/g, w => ['KO', 'IQ', 'K.O.'].includes(w) ? w : w.charAt(0) + w.slice(1).toLowerCase())
    .replace(/\bvs\b\.?/gi, 'versus').replace(/\s+/g, ' ').trim();
}
function narration(spec, a, b, W, L, v) {
  const N = [], add = (t, end, text, tag = '') => N.push({ t, end, text: speakNames(say(text)), tag });
  const T = spec.tl, V = T.verdict[0];
  add(0.1, T.hook[1] - .05, `What if ${a.short} fought ${b.short}? ${spec.hook}`, '[excited]');
  add(T.versions[0] + .15, T.versions[1] - .05, spec.story.a.line, '[serious]');
  add(T.stats[0] + .2, T.stats[1] - .05, spec.story.b.line, '[serious]');
  spec.faceoffLines.forEach((l, i, arr) => add(T.faceoff[0] + l.t0, arr[i + 1] ? T.faceoff[0] + arr[i + 1].t0 : T.faceoff[1] - .05, l.text, '[whispers]'));
  spec.fight.captions.forEach((c, i, arr) => add(FT(c.t0) + .05, arr[i + 1] ? FT(arr[i + 1].t0) : V - .1, c.text, ''));
  add(V + .3, V + 2.2, `The winner... ${W.short}! ${v.odds} fights.`, '[shouting]');
  const rs = spec.verdict.reasons, two = rs.slice(0, 2).join('. ');
  add(V + 2.3, V + 4.3, spec.epilogue);   // the story's ending; the on-screen reasons carry the power-scaling
  add(V + 4.4, V + 6.5, `${spec.verdict.cta.replace(/\?$/, '?').replace(/([^?])$/, '$1.')}`);
  return N;
}

function pub(c) { // what the renderer needs
  const { id, name, short, color, color2, version, source, look, moves, franchise } = c;
  return { id, name, short, color, color2, version, source, look, moves, franchise, flies: !!look.flies, canon: c.canon || {}, anim: c.anim || {} };
}

// Sound cues on the fixed timeline (absolute seconds)
function cues(spec) {
  const c = [], T = spec.tl, V = T.verdict[0];
  const add = (t, type, extra = {}) => c.push({ t: +t.toFixed(3), type, ...extra });
  const addF = (x, type, extra = {}) => add(FT(x), type, extra.dur ? { ...extra, dur: extra.dur * FS } : extra); // fight beat-units
  // hook
  add(0, 'impact'); add(.05, 'boom'); add(.75, 'hit'); add(.78, 'debris'); add(1.45, 'slam'); add(1.5, 'whoosh'); add(1.85, 'boom'); add(2.08, 'whoosh'); add(2.69, 'tick');   // cold open, then title card
  // arrival A: a rift cracks open, the fighter walks out, title card
  add(T.versions[0], 'riser', { dur: .9 }); add(T.versions[0] + .9, 'boom'); add(T.versions[0] + 1.0, 'charge'); add(T.versions[0] + 1.6, 'stamp');
  // arrival B: drops from the sky, superhero landing, title card
  add(T.stats[0] + .1, 'whoosh'); add(T.stats[0] + .95, 'impact'); add(T.stats[0] + 1.0, 'boom'); add(T.stats[0] + 1.02, 'debris'); add(T.stats[0] + 1.8, 'stamp');
  // face-off: low boom, wind, slow riser into FIGHT!
  add(T.faceoff[0], 'boom'); add(T.faceoff[0] + .2, 'scan', { dur: 3 }); add(T.faceoff[0] + 1.9, 'whoosh'); add(T.faceoff[1] - 2.6, 'riser', { dur: 2.6 });
  // fight: generic per-kind sounds
  const kindSnd = { missiles: 'launch', blasts: 'pew', beam: 'beam', lightning: 'zap', slash: 'slash', force: 'pulse', web: 'thwip', throw: 'spin', rush: 'punches', flames: 'fire', bomb: 'charge', megabeam: 'beam', storm: 'zap' };
  const f = spec.fight, F = 0; { const add = addF;
  add(F + .3, kindSnd[f.opener.move.kind] || 'whoosh', { dur: 1.6 });
  add(F + 2.0, 'explosion'); add(F + 2.5, f.opener.def.kind === 'clones' ? 'poof' : 'hit');
  if (f.style === 'close') { add(F + 4.2, 'whoosh'); add(F + 4.6, 'punches', { dur: 1.1 }); add(F + 5.7, 'charge', { dur: .3 }); }
  else { add(F + 4.3, 'scan', { dur: 1.3 }); add(F + 5.7, 'whoosh'); } add(F + 6.0, 'impact'); add(F + 6.05, 'hit');
  add(F + 8.3, 'charge', { dur: 1.2 }); add(F + 9.5, kindSnd[f.big.move.kind] || 'beam', { dur: 2.1 }); add(F + 9.6, 'hit');
  if (f.clash) { add(F + 9.55, f.clash.type === 'beam' ? (kindSnd[f.clash.move.kind] || 'beam') : 'slash', { dur: 2.0 }); add(F + 9.6, 'boom'); if (f.clash.type === 'melee') for (let i = 0; i < 7; i++) add(F + 9.6 + i * .22, i % 2 ? 'hit' : 'slash', { dur: .3 }); add(F + 11.5, 'explosion'); }
  else add(F + 11.6, 'whoosh');
  add(F + 13, 'boom'); add(F + 13.2, 'charge', { dur: 4.0 }); add(F + 17.3, kindSnd[f.ult.move.kind] || 'whoosh', { dur: .7 });
  add(F + 18, 'impact'); add(F + 18.05, 'explosion', { big: true }); add(F + 19.6, 'debris', { dur: 2 }); }
  // verdict
  add(V, 'riser', { dur: .3 }); add(V + .3, 'slam'); add(V + .8, 'boom'); add(V + 1.8, 'stamp');
  for (let i = 0; i < 3; i++) add(V + 2.3 + i * .56, 'swish');
  add(V + 4.4, 'tick'); add(V + 5.6, 'slam');
  return c.sort((x, y) => x.t - y.t);
}

// Caption: never reveals the winner (that's what the video is for), teases by fight type,
// and only tags the universes actually in the fight.
const CAPTION_NAME = { naruto: 'Six Paths Naruto', ironman: 'Iron Man', vader: 'Darth Vader', goku: 'Ultra Instinct Goku', superman: 'Superman',
  spiderman: 'Spider-Man', batman: 'Batman', gojo: 'Gojo', zoro: 'King of Hell Zoro', doom: 'Doctor Doom', jinwoo: 'Shadow Monarch Jin-Woo',
  sukuna: '20-finger Sukuna', magneto: 'Magneto', hulk: 'Savage Hulk', flash: 'The Flash', thanos: 'Infinity Gauntlet Thanos', joker: 'The Joker',
  cap: 'Captain America', supergirl: 'Supergirl', garou: 'Cosmic Garou', madara: 'Ten-Tails Madara', venom: 'Venom', mace: 'Mace Windu', loki: 'Loki',
  maul: 'Darth Maul', itachi: 'Itachi', thor: 'Stormbreaker Thor', levi: 'Levi', yoda: 'Yoda', grogu: 'Grogu', denji: 'Chainsaw Man Denji',
  ichigo: 'Bankai Ichigo', luffy: 'Gear 5 Luffy', saitama: 'Saitama', doommcu: 'Doctor Doom', shanks: 'Shanks', kaido: 'Kaido' };
function post(spec, W, L, v) {
  const slug = x => '#' + x.replace(/[^a-z0-9]/gi, '').toLowerCase();
  const genre = f => (f === 'Marvel' ? '#marvel' : f === 'DC' ? '#dc' : f === 'Star Wars' ? '#starwars' : '#anime');
  const a = spec.a, b = spec.b, st = spec.fight.style;
  const nm = x => x.toLowerCase().replace(/(^|[^a-z])([a-z])/g, (m, p, c) => p + c.toUpperCase());
  const teases = st === 'close' ? ['and it is closer than you think 😳', 'this one comes down to the wire 😳', 'nobody agrees on this one 😳', 'one move decides this 😳', 'the comments are split on this one 😳']
    : st === 'stomp' ? ['one of them never stood a chance 👀', 'the comments are going to be mad 👀', 'this one is not even debatable 👀']
    : ['only one walks away ⚔️', 'power scaling settles it ⚔️', 'the gap is real ⚔️'];
  const tease = teases[(spec.episode || 0) % teases.length];
  const custom = require('../data/captions')[`${a.id}-vs-${b.id}`];
  const tags = ['#whatif', '#powerscaling', '#versus', ...(a.id === 'doommcu' || b.id === 'doommcu' ? ['#avengersdoomsday', '#doctordoom'] : []), slug(a.short), slug(b.short), slug(a.franchise), slug(b.franchise), genre(a.franchise), genre(b.franchise), '#fyp'];
  return [
    custom || `${CAPTION_NAME[a.id] || nm(a.short)} vs ${CAPTION_NAME[b.id] || nm(b.short)}, ${tease}`,
    `Who wins? Comment your pick 👇`,
    [...new Set(tags)].join(' '),
  ].join('\n');
}

module.exports = { buildSpec };
