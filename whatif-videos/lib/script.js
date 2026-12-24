// =====================================================================
//  SCRIPT WRITER: turns two database entries + the scaling verdict into a full video spec:
//  narration (a movie-trailer story, no explanations), on-screen captions, sound cues and the post caption.
//  The scaling decides who wins and how the fight is choreographed; the script never talks about it.
//
//  v9 timeline (real seconds, tl9 below):
//    0–3      cold open: the winner's biggest attack under "What if A fought B?"
//    3–9.5    character select: A locks in (~5.4 s), then B (~8.0 s); one story line each
//    9.5–12   VS splash: one tension line
//    12–55.7  the fight: 22 beat-units at fs = 1.35 s, plus four 3.5 s power-up interludes
//             (loser lvl 1 → winner lvl 1 → loser lvl 2 → winner lvl 2, where the gap becomes obvious)
//    55.7–62.3 verdict: "<Winner> wins." + epilogue + comment CTA
//  Narration can stretch any beat (lib/narrate.py), so every line is written to fit its window.
// =====================================================================
const S = require('./scaling');
const STORY = require('./story');
const SCENARIOS = require('./scenarios');
const STORIES = require('../data/stories');   // hand-written stories per matchup (override the template lines)

function rng(seedStr) { // deterministic per matchup
  let h = 2166136261; for (const ch of seedStr) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
}
const FS = 1.42;                       // fight pacing: 1 beat-unit = 1.42 s
// v9 timeline (TikTok Creator Rewards only pays on videos of 1 minute+; our data: 57% leave by second 3):
// cold open = the biggest attack (0–3s) → character select → VS → fight with 4 power-up interludes → short verdict
const PU_DUR = 3.5;
function tl9(W, L, wSide) {
  const lSide = wSide === 'a' ? 'b' : 'a', pw = (F, i) => ((F.anim || {}).powerups || ['POWERING UP', 'FULL POWER'])[i];
  const pu = [ { at: 2.2, side: lSide, level: 1, name: pw(L, 0), dur: PU_DUR }, { at: 3.9, side: wSide, level: 1, name: pw(W, 0), dur: PU_DUR },
    { at: 7.9, side: lSide, level: 2, name: pw(L, 1), dur: PU_DUR }, { at: 12.9, side: wSide, level: 2, name: pw(W, 1), dur: PU_DUR } ];
  // v12 pacing (team review + retention data: the curve falls hardest from 3 to 10 s): select 5.0 s, VS 2.3 s, and the first
  // interlude waits until after the opening exchange, so the first blow lands ~10 s in instead of ~15.5 s; a 4.4 s end card
  const SEL = 5.0, VSD = 2.3, F0 = 3 + SEL + VSD, FE = F0 + 22 * FS + pu.length * PU_DUR, V = 5.0;   // total ≥ 60.5 s: TikTok Creator Rewards pays only on 1 min+
  return { v9: true, hook: [0, 3], select: [3, 3 + SEL], vs: [3 + SEL, F0], versions: [3, 3 + SEL / 2], stats: [3 + SEL / 2, 3 + SEL], faceoff: [3 + SEL, F0],
    fight: [F0, FE], verdict: [FE, FE + V], fs: FS, pu, end: FE + V, verdictShort: true, story: true };
}
// fight beat-unit → timeline seconds on a v9 timeline (interludes that start at or before x shift it).
// The interlude at beat p plays over [FT9(tl, p) - dur, FT9(tl, p)).
const FT9 = (tl, x) => tl.fight[0] + x * tl.fs + tl.pu.filter(p => p.at <= x + 1e-9).length * PU_DUR;
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
// spoken-length estimate for the narrator voice (Kokoro @1.18 ≈ 15 spoken chars/s, measured) → pick only variants that fit the window
const est = s => speakNames(say(s)).length / 15;
const pickFit = (r, arr, win) => { const ok = arr.filter(x => est(x) <= win - .25); return ok.length ? pick(r, ok) : (r(), arr.slice().sort((x, y) => est(x) - est(y))[0]); };
const star = s => s.split(' ').map(w => `*${w}*`).join(' ');                       // highlight every word
const starSpans = s => s.replace(/\*([^*]+)\*/g, (m, x) => star(x));               // "*Gear Fifth.*" → "*Gear* *Fifth.*"
const nice = s => s.toLowerCase().replace(/(^|[^a-z'])([a-z])/g, (m, p, c) => p + c.toUpperCase()); // IRON MAN → Iron Man
const DEFAULT_STORY = c => ({ title: c.name.toLowerCase(), home: 'another world', who: `${nice(c.short)}. Nobody has ever stopped them.`,
  pu: [`${nice(c.short)} starts to glow. *${nice((c.anim && c.anim.powerups || ['Powering up'])[0])}.*`, `Everything at once. *${nice((c.anim && c.anim.powerups || ['', 'Full power'])[1])}.*`], call: nice(c.moves.ult.name) + '!' });

// ---------- choreography variants (user: "every video should have different battle sequences") ----------
// The story beats keep their anchor hits (opener 2.0, counter 6.0, clash end, ult 17.5, K.O. 18.0) because the narration sits on
// them; what happens INSIDE each beat changes per video. The style of each section rotates with the episode number, so two
// videos in a row never share one; counts, rhythm, camera and route come from the matchup. Engine + SFX both read spec.fight.choreo.
const EX_STYLES = ['air', 'ground', 'blink', 'rush'], CL_STYLES = ['sky', 'ground', 'orbit'], LAST_STYLES = ['parry', 'dodge', 'clash'];
function choreo(id, episode, f) {
  const r = rng(id + '#choreo'), n = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1)), oth = s => s === 'a' ? 'b' : 'a';
  const rhythm = (t0, t1, k, swing) => { const dt = (t1 - t0) / (k - 1), sw = Math.min(swing, Math.max(0, (dt - .1) / (2 * dt))); return Array.from({ length: k }, (_, i) => +(t0 + i * dt + (i && i < k - 1 ? (i % 2 ? 1 : -1) * sw * dt : 0)).toFixed(3)); };   // uneven, never closer than 0.1 s
  // opener (melee openers only): 1-3 blocked blows before the heavy one at 2.0
  const ok = n(1, 3), op = rhythm(.95 + r() * .15, 1.6 + r() * .15, Math.max(2, ok), r() * .2).slice(0, ok);
  // exchange (beat 2, close fights): 4.5 → 5.5, then the counter combo at 5.62
  const exStyle = EX_STYLES[episode % EX_STYLES.length], exN = exStyle === 'rush' ? n(5, 7) : n(5, 9);
  const exT = rhythm(4.48 + r() * .18, 5.42 + r() * .08, exN, r() * .28), cBy = f.counter.by;
  let side = r() < .5 ? 'a' : 'b'; const exBy = exT.map((_, i) => { if (exStyle === 'rush') return cBy; if (i && r() < .25) return side; side = i ? oth(side) : side; return side; });
  const exHit = exT.map((_, i) => (exStyle === 'rush' ? i % 2 === 1 : r() < .34) ? 'hit' : 'block');
  if (!exHit.includes('hit')) exHit[n(1, exHit.length - 1)] = 'hit';   // somebody always gets through
  // melee clash (beat 3): 9.55 → 11.0, the loser is thrown at 11.2
  const clStyle = CL_STYLES[(episode + n(0, 2)) % CL_STYLES.length], clN = n(5, 9), clT = rhythm(9.52 + r() * .14, 10.85 + r() * .15, clN, r() * .25);
  let cs = r() < .5 ? 'a' : 'b'; const clBy = clT.map((_, i) => { if (i) cs = r() < .2 ? cs : oth(cs); return cs; });
  const last = { style: LAST_STYLES[(episode + 1) % LAST_STYLES.length], t: +(16.0 + r() * .25).toFixed(3) };
  // camera tendencies and the route across the battlefield
  const cam = { psi: +((r() - .5) * .5).toFixed(3), h: +(.7 + r() * .7).toFixed(3), d: +(.9 + r() * .22).toFixed(3), roll: +(.5 + r() * 1.3).toFixed(3) };
  const route = [+((r() < .5 ? -1 : 1) * (.8 + r() * .6)).toFixed(3), +((r() < .5 ? -1 : 1) * (.6 + r() * .5)).toFixed(3)];
  return { op, ex: { style: exStyle, t: exT, by: exBy, hit: exHit }, cl: { style: clStyle, t: clT, by: clBy }, last, cam, route };
}

function buildSpec(a, b, episode = 1) {
  const v = S.decide(a, b);
  const W = v.winner === a.id ? a : b, L = v.winner === a.id ? b : a;
  const r = rng(a.id + '|' + b.id);
  const wSide = W === a ? 'a' : 'b', lSide = wSide === 'a' ? 'b' : 'a';
  const nA = nice(a.short), nB = nice(b.short), nW = nice(W.short), nL = nice(L.short);

  // ---------- stats (kept for the analysis tools; never narrated) ----------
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

  // ---------- story: who they are, where they meet (scenario rotates by episode so the feed stays varied) ----------
  const SC = SCENARIOS[episode % SCENARIOS.length];
  const sa = STORY[a.id] || DEFAULT_STORY(a), sb = STORY[b.id] || DEFAULT_STORY(b), sW = W === a ? sa : sb, sL = W === a ? sb : sa;
  const fill = tpl => tpl.replace(/\{A\}/g, nA).replace(/\{B\}/g, nB).replace(/\{W\}/g, nW).replace(/\{L\}/g, nL);
  const whatIf = `What if ${nA} fought ${nB}?`;
  const AU = STORIES[`${a.id}-vs-${b.id}`] || {};
  const story = { scenario: SC.id, title: SC.title, place: SC.place,
    a: { title: sa.title, home: sa.home, line: starSpans(AU.a || sa.who) },
    b: { title: sb.title, home: sb.home, line: starSpans(AU.b || sb.who) } };
  const vsLine = AU.vs || pickFit(r, SC.vs.map(fill), 2.45);
  const faceoffLines = [{ t0: .1, t1: 2.45, text: vsLine }];
  const epilogue = AU.epilogue || pickFit(r, SC.epilogue.map(fill), 2.1);

  // ---------- choreography (from the scaling result; the narration only shows it) ----------
  const style = v.cantScratch || v.tenths >= 9 ? 'stomp' : v.close ? 'close' : 'standard';
  const o = L.moves.open, wd1 = W.moves.def[0], wd2 = W.moves.def[1] || W.moves.def[0];
  const big = L.moves.big, ult = W.moves.ult;
  const PROJ = ['beam', 'blasts', 'flames', 'lightning', 'force', 'megabeam'];
  const wProj = [W.moves.big, W.moves.open].find(m => PROJ.includes(m.kind));
  const clash = style !== 'close' ? null : PROJ.includes(big.kind) && wProj ? { type: 'beam', move: wProj } : { type: 'melee', move: { name: W.moves.melee, color: W.color } };
  const cleanMove = n => n.replace(/\s*\((100% OUTPUT|seriously|ew|cute)\)/gi, '');
  const mv = m => star(cleanMove(typeof m === 'string' ? m : m.name));

  // ---------- the power-up interludes: canon transformations, escalating ----------
  const puLines = (AU.pu || [sL.pu[0], sW.pu[0], sL.pu[1], sW.pu[1]]).map(starSpans);

  // ---------- fight narration, beat by beat (fight-local beat-units; one line per beat window) ----------
  // windows in real seconds: 0–2.2 ≈ 3.0 s · 2.2–3.9 ≈ 2.3 s · 4–5.7 ≈ 2.3 s · 5.7–7.9 ≈ 3.0 s · 8–10 ≈ 2.7 s
  //                          10–12.9 ≈ 3.9 s · 13–15.6 ≈ 3.5 s · 15.6–17 ≈ 1.9 s · 17–18.3 ≈ 1.75 s · 18.3–20.3 ≈ 2.7 s · 20.3–22 ≈ 2.3 s
  const opener = [`${nL} moves first. ${mv(o)}!`, `No warning. ${mv(o)}!`, `${nL} strikes first. ${mv(o)}!`];
  const defLine = {
    clones: [`Just a clone. ${nW} was watching.`, `Poof. A clone. Wrong ${nW}.`],
    shield: [`${mv(wd1)}. Not a scratch.`, `The smoke clears. ${mv(wd1)}.`],
    dodge: [`It hits empty air.`, `${nW} was never there.`],
    tank: [`${nW} takes it. Doesn't blink.`, `Direct hit. ${nW} smiles.`],
    phase: [`It passes straight through.`, `It goes right through ${nW}.`],
    regen: [`The wound closes. Instantly.`, `${nW} heals it in a second.`],
  };
  const answer = style === 'close' ? [`Blow for blow!`, `Toe to toe! Nobody backs up.`] : [`Now ${nW} moves.`, `${nW}'s turn.`, `${nW} stops waiting.`];
  const speedGap = W.spd - L.spd;
  const counter = style === 'close'
    ? [`${mv(L.moves.melee)}! ${nW} actually felt that.`, `${mv(L.moves.melee)} lands. ${nW} bleeds.`, `${mv(L.moves.melee)}! First blood.`]
    : speedGap >= 1
      ? [`${nL} never sees it. ${mv(W.moves.melee)}!`, `Too fast. ${mv(W.moves.melee)}!`]
      : [`${mv(W.moves.melee)}! ${nL} goes flying.`, `${mv(W.moves.melee)}! The ground splits.`];
  const bigLine = [`${nL} goes all in. ${mv(big)}!`, `Everything ${nL} has. ${mv(big)}!`, `${mv(big)}!`];
  const bigDef = {
    clones: [`It levels the clones. The real ${nW} is somewhere else.`, `It hits a hundred clones. Not one of them was real.`],
    shield: [`${mv(wd2)}. It holds. Not even a crack.`, `The shield holds. ${nW} hasn't moved.`],
    dodge: [`${nW} slips past it like it's standing still.`, `It tears the arena in half. ${nW} isn't in it.`],
    tank: [`${nW} walks straight through it.`, `It lands. Full force. Nothing happens.`],
    phase: [`It goes right through. Nothing to hit.`],
    regen: [`It lands. ${nW} heals right through it.`, `It tears ${nW} open. Then it closes.`],
  };
  const clashLine = !clash ? null : clash.type === 'beam'
    ? [`${mv(clash.move)} meets it head-on. The sky splits.`, `${nW} answers with ${mv(clash.move)}. They collide!`]
    : [`${nW} catches it. Point blank. Neither one gives.`, `${nW} meets it head-on. Neither one backs down.`];
  const gap = style === 'close'
    ? [`Both of them are bleeding. Only one has more.`, `${nL} pushed ${nW} this far. Nobody else ever has.`]
    : style === 'stomp'
      ? [`${nL} can feel it now. This was never a fight.`, `The air goes heavy. ${nL} takes a step back.`]
      : [`${nL} can feel it. Something just changed.`, `The ground lifts. ${nL} takes one step back.`];
  const last = style === 'close' ? [`One more swing!`, `One last hit. Almost!`] : [`One last shot. Nothing.`, `One last try. Useless.`];
  const koLine = style === 'close'
    ? [`One hit away. ${star(nL + ' is down.')}`, `So close. ${star(nL + ' is down.')}`]
    : [`Silence. ${star(nL + ' is down.')}`, `${nL} doesn't get up.`, `${star(nL + ' is down.')} Lights out.`];
  // the winner's last beat must fit who they are (and engine.html animates the same choice): stoic winners walk off without
  // looking back, warm-hearted ones grin at a rival who pushed them, the rest stand alone
  const STOIC = ['levi', 'itachi', 'obiwan', 'yoda', 'frieren', 'zoro', 'madara'], WARM = ['naruto', 'luffy', 'goku', 'tanjiro', 'cap', 'spiderman', 'allmight', 'superman'];
  const after = STOIC.includes(W.id) ? [`${nW} doesn't even look back.`, `${nW} sheathes it. Already walking away.`]
    : WARM.includes(W.id) ? (style === 'close' ? [`${nW} grins. What a fight.`, `${nW} is grinning. Best fight ever.`] : [`${nW} grins. Easy.`, `And just like that, it's over.`])
    : [`${nW} stands alone in the dust.`, `And just like that, it's over.`];
  const captions = [
    { t0: 0, t1: 2.2, text: pickFit(r, opener, 2.97) },
    { t0: 2.2, t1: 3.9, text: pickFit(r, defLine[wd1.kind], 2.3) },
    { t0: 4.0, t1: 5.7, text: pickFit(r, answer, 2.3) },
    { t0: 5.7, t1: 7.9, text: pickFit(r, counter, 2.97) },
    { t0: 8.0, t1: 10.0, text: pickFit(r, bigLine, 2.7) },
    { t0: 10.0, t1: 12.9, text: clash ? pickFit(r, clashLine, 3.9) : pickFit(r, bigDef[wd2.kind], 3.9) },
    { t0: 13.0, t1: 15.6, text: pickFit(r, gap, 3.5) },
    { t0: 15.6, t1: 17.0, text: pickFit(r, last, 1.89) },
    { t0: 17.0, t1: 18.3, text: star(sW.call) },
    { t0: 18.3, t1: 20.3, text: pickFit(r, koLine, 2.7) },
    { t0: 20.3, t1: 22.0, text: pickFit(r, after, 2.3) },
  ];
  if (AU.fight) AU.fight.forEach((x, i) => { if (x && captions[i]) captions[i].text = x; });
  const fight = {
    style, clash,
    opener: { by: lSide, move: o, def: wd1 },
    counter: { by: style === 'close' ? lSide : wSide, melee: style === 'close' ? L.moves.melee : W.moves.melee },
    big: { by: lSide, move: big, def: wd2 },
    ult: { by: wSide, move: ult },
    captions,
  };

  // ---------- verdict reasons (analysis only: lib/results.js; never narrated or shown on v9) ----------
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

  const ctas = [
    { cta: 'WHO SHOULD FIGHT NEXT?', say: 'Who should fight next?' },
    { cta: 'COMMENT THE NEXT MATCHUP', say: 'Comment the next matchup.' },
    { cta: 'AGREE? COMMENT BELOW', say: 'Agree? Comment below.' },
    { cta: 'DROP YOUR NEXT MATCHUP', say: 'Drop your next matchup.' },
  ];
  const cta = pick(r, ctas);
  const winLine = AU.win || pickFit(r, [`${nW} wins.`, `Winner. ${nW}.`, `${nW} takes it.`], 2.0);

  // character-select grid: 12 fighters (the two picks + 10 others, deterministic per matchup), select = their grid slots
  const others = S.getRoster().filter(c => c.id !== a.id && c.id !== b.id).map(c => [rng(a.id + b.id + c.id)(), c]).sort((x, y) => x[0] - y[0]).slice(0, 10).map(x => x[1]);
  const grid = others.slice(); const ia = Math.floor(r() * 12); grid.splice(ia, 0, a); let ib = Math.floor(r() * 11); if (ib >= ia) ib++; grid.splice(ib, 0, b);
  const roster = grid.slice(0, 12).map(pub), select = { a: roster.findIndex(c => c.id === a.id), b: roster.findIndex(c => c.id === b.id) };

  const tl = tl9(W, L, wSide);
  tl.pu.forEach((p, i) => { p.line = puLines[i]; });   // narration text for each interlude (*starred* = highlight)
  const spec = {
    id: `${a.id}-vs-${b.id}`, episode,
    hook: whatIf, tagline: `${SC.title} · ${SC.place}`.toUpperCase(),
    rules: 'One fight · No rematch',
    disclaimer: 'Fan-made animation. Not affiliated with any rights holder.',
    a: pub(a), b: pub(b), winner: wSide, verdictInfo: v,
    tl, roster, select, stats, winsW, paper: null, faceoff: vsLine, faceoffLines, fight, story, arena: SC.arena, epilogue,
    verdict: { odds: v.odds, reasons: reasons.slice(0, 3), flip: ['REMATCH?', `${nL.toUpperCase()} FANS, SPEAK UP`], cta: cta.cta, ctaSay: cta.say, winLine },
  };
  spec.fight.choreo = choreo(spec.id, episode, spec.fight);
  spec.cues = cues(spec);
  spec.post = post(spec, W, L, v);
  spec.narration = narration(spec, a, b, W, L, v);
  return spec;
}

// ---------- narration: one spoken line per beat, timed to the captions ----------
// Each line: { t: start (s), end: latest it should finish, text: spoken text, tag: delivery tag }
// lib/narrate.py gives each line the window up to the next line's start and stretches the video if a line overruns.
// Pronunciations, checked against the TTS phonemizer output (kokoro / espeak)
const PRON = [['Luffy', 'Loofy'], ['Itachi', 'Itahchi'], ['Madara', 'Mahdahrah'], ['Ichigo', 'Eecheego'], ['Saitama', 'Sightahma'], ['Garou', 'Gahroh'],
  ['Levi', 'Leevye'], ['Frieren', 'Freeren'], ['Yhwach', 'Yoohahbah'], ['Grogu', 'Grohgoo'], ['Kamehameha', 'Kah meh hah meh hah'], ['Rasengan', 'Rahsengahn'],
  ['Sharingan', 'Shahreengahn'], ['Mjolnir', 'Myoalneer'], ['Tsukuyomi', 'Tsookooyohmee'], ['Haki', 'Hahkee'], ['Bankai', 'Bahnkye'], ['Shikai', 'Sheekye'],
  ['Jinchuriki', 'Jinchooreekee'], ['Kanabo', 'Kahnahboh'], ['Susanoo', 'Soosahnoh'], ['Amaterasu', 'Ahmahtehrahsoo'], ['Tanjiro', 'Tahnjeeroh'], ['Eren', 'Ehren'],
  ['Giri', 'Geary'], ['Jin-Woo', 'Jin Woo'], ['Bagua', 'Bah gwah'], ['Mangekyo', 'Mahngehkyoh'], ['Rinnegan', 'Rinnehgahn'], ['Getsuga', 'Getsoogah'],
  ['Mugetsu', 'Moogetsoo'], ['Bajrang', 'Bahjrahng'], ['Sukuna', 'Sookoonah'], ['Kurama', 'Koorahmah'], ['Baryon', 'Bareeon'], ['Gojo', 'Gohjoh'],
  ['Zoltraak', 'Zoltrahk'], ['Kaido', 'Kyedoh'], ['Agamotto', 'Agahmotto'], ['Vaapad', 'Vahpad'], ['Soresu', 'Sorehsoo'], ['Ataru', 'Ahtahroo'],
  ['Apokolips', 'Apockoleeps'], ['Totsuka', 'Totsookah'], ['Raikiri', 'Rye keeree'], ['Snikt', 'Snickt']];
function speakNames(s) { s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); for (const [w, r] of PRON) s = s.replace(new RegExp(`\\b${w}\\b`, 'gi'), r); return s; }
function say(s) { // make on-screen text speakable
  return s.replace(/\*/g, '')
    .replace(/(\d+)\/10/g, '$1 out of 10')
    .replace(/\+/g, ' plus').replace(/\bKO\b/g, 'K.O.').replace(/\bDR\./gi, 'Doctor').replace(/·/g, ',')
    .replace(/\bO\.D\.M\./g, 'O D M').replace(/ \/ /g, ' or ')
    .replace(/\b[A-Z][A-Z'.-]+\b/g, w => ['KO', 'K.O.', 'O', 'D', 'M'].includes(w) ? w : w.charAt(0) + w.slice(1).toLowerCase())
    .replace(/\bvs\b\.?/gi, 'versus').replace(/\s+/g, ' ').trim();
}
function narration(spec, a, b, W, L, v) {
  const N = [], add = (t, end, text, tag = '') => N.push({ t: +t.toFixed(3), end: +end.toFixed(3), text: speakNames(say(text)), tag });
  const T = spec.tl, V = T.verdict[0], s0 = T.select[0];
  const P2 = T.stats[0], VS = T.vs[0] + .1;           // captions: story.a.line over tl.versions, story.b.line over tl.stats
  add(0.1, s0 + .15, spec.hook, '[excited]');                                   // "What if A fought B?" over the cold open
  add(s0 + .2, P2, spec.story.a.line, '[serious]');                            // P1 picked
  add(P2, VS, spec.story.b.line, '[serious]');                                  // P2 picked
  add(VS, T.fight[0], spec.faceoffLines[0].text, '[whispers]');                // VS splash
  // fight + power-up interludes, merged in time order
  const ev = [];
  T.pu.forEach(p => { const e = FT9(T, p.at); ev.push({ t: e - p.dur + .05, text: p.line, tag: p.level === 2 ? '[shouting]' : '[excited]' }); });
  spec.fight.captions.forEach(c => ev.push({ t: FT9(T, c.t0) + .05, text: c.text, tag: '' }));
  ev.sort((x, y) => x.t - y.t).forEach((e, i, arr) => add(e.t, arr[i + 1] ? arr[i + 1].t : V + .3, e.text, e.tag));
  add(V + .2, V + 1.2, spec.verdict.winLine, '[shouting]');
  add(V + 1.2, V + 2.8, spec.epilogue);
  add(V + 2.8, T.end, 'Who really wins? Comment.');   // matches the on-screen poll (sceneVerdictPoll)
  return N;
}

function pub(c) { // what the renderer needs
  const { id, name, short, color, color2, version, source, look, moves, franchise } = c;
  return { id, name, short, color, color2, version, source, look, moves, franchise, flies: !!look.flies, canon: c.canon || {}, anim: c.anim || {} };
}

// Sound cues on the v9 timeline (absolute seconds). Types must exist in lib/sfx.py.
const kindSnd = { missiles: 'launch', blasts: 'pew', beam: 'beam', lightning: 'zap', slash: 'slash', force: 'pulse', web: 'thwip', throw: 'spin', rush: 'punches', flames: 'fire', bomb: 'charge', megabeam: 'beam', storm: 'zap' };
function cues(spec) {
  const c = [], T = spec.tl, V = T.verdict[0], f = spec.fight;
  const add = (t, type, extra = {}) => c.push({ t: +t.toFixed(3), type, ...extra });
  const addF = (x, type, extra = {}) => add(FT9(T, x), type, extra.dur ? { ...extra, dur: +(extra.dur * T.fs).toFixed(3) } : extra); // fight beat-units
  const ultSnd = kindSnd[f.ult.move.kind] || 'whoosh';
  // cold open (engine sceneColdOpen9): charge (beats 13–13.9) → flash at .9 → ult release (beat 17.3 ≈ 1.57 s) → impact (beat 18 ≈ 2.92 s)
  add(0, 'charge', { dur: .9 }); add(.05, 'slam'); add(.88, 'boom'); add(.9, 'whoosh'); add(1.57, ultSnd, { dur: 1.3 });
  add(2.88, 'impact'); add(2.92, 'explosion', { big: true }); add(2.95, 'debris', { dur: 1.2 });
  // character select (scenes-intro.js timing): eased cursor hops, then a lock-in stamp for each pick, READY, VS splash
  const sk = (T.select[1] - T.select[0]) / 6.5, sx = t => T.select[0] + (t - 3) * sk;   // the select scene is designed at 6.5 s and played faster
  [3.30, 3.47, 3.66, 3.87, 4.10, 4.36, 4.65, 4.98, 6.10, 6.27, 6.46, 6.67, 6.90, 7.16, 7.45, 7.78].forEach(t => add(sx(t), 'tick'));
  [5.4, 8.0].forEach(t => { add(sx(t), 'stamp'); add(sx(t) + .01, 'impact'); add(sx(t) + .02, 'boom'); });
  add(sx(8.55), 'slam'); add(sx(9.1), 'whoosh');
  add(T.vs[0] + .05, 'whoosh'); add(T.vs[0] + .52, 'slam'); add(T.vs[0] + .52, 'boom'); add(T.vs[0] + 2.1, 'whoosh');
  // power-up interludes: a riser into the burst
  T.pu.forEach(p => { const st = FT9(T, p.at) - p.dur; add(st + .4, 'riser', { dur: 2.0 }); add(st + 2.45, 'boom'); add(st + 2.45, 'charge', { dur: .9 }); add(st + 2.47, 'impact'); });
  // fight: generic per-kind sounds, on the beat clock
  addF(.3, kindSnd[f.opener.move.kind] || 'whoosh', { dur: 1.6 });
  addF(2.0, 'explosion'); addF(2.5, f.opener.def.kind === 'clones' ? 'poof' : 'hit');
  const CH = f.choreo;
  if (CH && f.opener && f.opener.move.kind === 'rush') CH.op.forEach(t => addF(t, 'hit'));
  if (f.style === 'close') { addF(4.2, 'whoosh');
    if (CH) CH.ex.t.forEach((t, i) => { if (CH.ex.style === 'blink') addF(t - .05, 'whoosh'); addF(t, CH.ex.hit[i] === 'hit' ? 'hit' : (i % 2 ? 'slash' : 'hit'), { dur: .25 }); });
    else addF(4.6, 'punches', { dur: 1.1 });
    addF(5.7, 'charge', { dur: .3 }); }
  else { addF(4.3, 'scan', { dur: 1.3 }); addF(5.7, 'whoosh'); }
  addF(6.0, 'impact'); addF(6.05, 'hit');
  addF(8.3, 'charge', { dur: 1.2 }); addF(9.5, kindSnd[f.big.move.kind] || 'beam', { dur: 2.1 }); addF(9.6, 'hit');
  if (f.clash) {
    addF(9.55, f.clash.type === 'beam' ? (kindSnd[f.clash.move.kind] || 'beam') : 'slash', { dur: 2.0 }); addF(9.6, 'boom');
    if (f.clash.type === 'melee') (CH ? CH.cl.t : [0, 1, 2, 3, 4, 5, 6].map(i => 9.6 + i * .22)).forEach((t, i) => addF(t, i % 2 ? 'hit' : 'slash', { dur: .3 }));
    addF(11.5, 'explosion');
  } else addF(11.6, 'whoosh');
  if (CH && f.style === 'close') addF(CH.last.t, CH.last.style === 'dodge' ? 'whoosh' : CH.last.style === 'clash' ? 'slash' : 'hit');
  addF(13.2, 'charge', { dur: 4.0 }); addF(17.3, ultSnd, { dur: .7 });
  addF(18, 'impact'); addF(18.05, 'explosion', { big: true }); addF(19.6, 'debris', { dur: 2 });
  // verdict
  add(V, 'riser', { dur: .3 }); add(V + .15, 'slam'); add(V + .45, 'boom');
  add(V + 1.1, 'slam'); add(V + 1.3, 'stamp'); add(V + 1.45, 'stamp');   // the poll slams in, then each side's pill
  return c.sort((x, y) => x.t - y.t);
}

// Caption: never reveals the winner (that's what the video is for); a story tease,
// and only tags the universes actually in the fight.
const CAPTION_NAME = { naruto: 'Six Paths Naruto', ironman: 'Iron Man', vader: 'Darth Vader', goku: 'Ultra Instinct Goku', superman: 'Superman',
  spiderman: 'Spider-Man', batman: 'Batman', gojo: 'Gojo', zoro: 'King of Hell Zoro', doom: 'Doctor Doom', jinwoo: 'Shadow Monarch Jin-Woo',
  sukuna: '15-finger Sukuna', magneto: 'Magneto', hulk: 'Savage Hulk', flash: 'The Flash', thanos: 'Infinity Gauntlet Thanos', joker: 'The Joker',
  cap: 'Captain America', supergirl: 'Supergirl', garou: 'Cosmic Garou', madara: 'Ten-Tails Madara', venom: 'Venom', mace: 'Mace Windu', loki: 'Loki',
  maul: 'Darth Maul', itachi: 'Itachi', thor: 'Stormbreaker Thor', levi: 'Levi', yoda: 'Yoda', grogu: 'Grogu', denji: 'Chainsaw Man Denji',
  ichigo: 'Bankai Ichigo', luffy: 'Gear 5 Luffy', saitama: 'Saitama', doommcu: 'Doctor Doom', shanks: 'Shanks', kaido: 'Kaido' };
function post(spec, W, L, v) {
  const slug = x => '#' + x.replace(/[^a-z0-9]/gi, '').toLowerCase();
  const genre = f => (f === 'Marvel' ? '#marvel' : f === 'DC' ? '#dc' : f === 'Star Wars' ? '#starwars' : '#anime');
  const a = spec.a, b = spec.b, st = spec.fight.style;
  const teases = st === 'close' ? ['and it comes down to the last hit 😳', 'this one goes to the wire 😳', 'nobody agrees on this one 😳', 'one move decides it 😳', 'wait for the last transformation 😳']
    : st === 'stomp' ? ['wait for the last transformation 👀', 'the comments are going to be mad 👀', 'watch till the end 👀']
    : ['only one walks away ⚔️', 'wait for the final form ⚔️', 'one of them was holding back ⚔️'];
  const tease = (t => t.charAt(0).toUpperCase() + t.slice(1))(teases[(spec.episode || 0) % teases.length]);
  const custom = require('../data/captions')[`${a.id}-vs-${b.id}`];
  const tags = ['#whatif', '#versus', '#animation', ...(a.id === 'doommcu' || b.id === 'doommcu' ? ['#avengersdoomsday', '#doctordoom'] : []), slug(a.short), slug(b.short), slug(a.franchise), slug(b.franchise), genre(a.franchise), genre(b.franchise), '#fyp'];
  return [
    custom || `What if ${CAPTION_NAME[a.id] || nice(a.short)} fought ${CAPTION_NAME[b.id] || nice(b.short)}? ${tease}`,
    `Who wins? Comment your pick 👇`,
    [...new Set(tags)].join(' '),
  ].join('\n');
}

module.exports = { buildSpec, FT9, tl9, speakNames, say };
