// =====================================================================
//  POWER-UP ACTING: what each power-up line (lib/story.js `pu`) SHOWS. The narration says "Deadpool winks at you" or
//  "Gojo pulls down the blindfold", so the interlude acts it out instead of a generic aura scream.
//  ACTS[id] = [level-1 act, level-2 act]; every field optional:
//    pose    still · point · neck · flex · armUp · handFace · bladeUp · biteArm · cord   (default: crouch → strain → scream)
//    keep    true = the pose holds through the burst (calm transformations don't scream)
//    face0   face before the burst · face after it: { wink, closed, tint: '#hex', mark: '#hex', noBlind }
//    faceAt  [t0, t1] seconds into the interlude when `face` shows (default: from the burst on)
//    hair    '#hex' hair colour from the burst (Super Saiyan Blue, Ultra Instinct silver ...)
//    prop    a held prop from propAt seconds on (Mjolnir for Cap); it stays in the fight after a level-2 act
//    ignite  true = the blade lights / is drawn at the burst
//    grow    body scale after the burst (Hulk angrier and bigger, Gear Fourth ...)
//    fx      [[kind, colour?, n?], ...] breath · shadows · clones · armor · runes · mist · nanites · goo · steel · stones ·
//            beat · spikes · laugh · sense · void · gas · crack · sun · plates
// =====================================================================
const ACTS = {
  naruto:      [{ pose: 'still', keep: true, face0: { closed: true }, face: { tint: '#ff9a1f' } }, { face: { tint: '#ffb020' }, fx: [['mist', '#ff7a3a']] }],
  sasuke:      [{ pose: 'still', keep: true, face: { tint: '#e0101f' } }, { face: { tint: '#b48cff' }, fx: [['armor', '#a855f7']] }],
  kakashi:     [{ pose: 'handFace', face: { tint: '#e0101f', one: true } }, { face: { tint: '#e0101f', one: true } }],
  goku:        [{ hair: '#2fc8ff', face: { tint: '#2fc8ff' } }, { pose: 'still', keep: true, hair: '#e6ebf5', face: { tint: '#dce6ff' } }],
  vegeta:      [{ hair: '#2fc8ff', face: { tint: '#2fc8ff' } }, { hair: '#7a2bd6', face: { tint: '#c63cff' } }],
  saitama:     [{ pose: 'still', keep: true }, { pose: 'neck', face: { tint: '#1c1c22' } }],
  luffy:       [{ pose: 'biteArm', grow: 1.12, puff: 1, keep: true }, { hair: '#f4f2ff', fx: [['beat', '#ffffff']] }],
  gojo:        [{ pose: 'handFace', face: { noBlind: true, tint: '#7fe3ff' } }, { pose: 'still', keep: true, face: { noBlind: true, tint: '#7fe3ff' }, fx: [['void', '#7fe3ff']] }],
  tanjiro:     [{ face0: { mark: '#c8102e' }, face: { mark: '#e0102a' }, faceAt: [.8, 9] }, { face: { mark: '#e0102a' }, fx: [['breath', '#ff7a1f']] }],
  allmight:    [{ pose: 'flex', keep: true }, { grow: 1.15 }],
  superman:    [{ pose: 'still', keep: true }, { face: { tint: '#ff2020' } }],
  batman:      [{ pose: 'still', keep: true }, { pose: 'still', keep: true, face: { tint: '#ffffff' } }],
  wonderwoman: [{ pose: 'flex' }, { pose: 'bladeUp', ignite: true }],
  flash:       [{ face: { tint: '#ffe14a' } }, { fx: [['sense', '#ffe14a']] }],
  darkseid:    [{ pose: 'still', keep: true, face: { tint: '#ff2020' } }, { face: { tint: '#ff2020' }, grow: 1.1 }],
  greenlantern:[{ pose: 'armUp' }, { pose: 'armUp' }],
  joker:       [{ pose: 'still', keep: true, fx: [['laugh', '#2cff6a']] }, { fx: [['laugh', '#2cff6a', 2]] }],
  ironman:     [{ fx: [['nanites', '#c0392b']] }, { fx: [['nanites', '#ffd23f']] }],
  spiderman:   [{ pose: 'still', keep: true, fx: [['sense', '#ffffff']] }, { pose: 'neck' }],
  thor:        [{ pose: 'armUp' }, { face: { tint: '#bfe9ff' } }],
  hulk:        [{ grow: 1.18 }, { grow: 1.3 }],
  thanos:      [{ pose: 'armUp', keep: true, fx: [['stones', null, 4]] }, { pose: 'armUp', keep: true, fx: [['stones', null, 6]] }],
  strange:     [{ fx: [['runes', '#2cff6a']] }, { fx: [['runes', '#ffb02e', 3]] }],
  wanda:       [{ fx: [['mist', '#ff2a5c']] }, { fx: [['mist', '#ff2a5c']] }],
  cap:         [{ pose: 'rise', keep: true }, { pose: 'armUp2', keep: true, prop: 'mjolnir', propAt: 1.1, fx: [['bolt', '#bfe9ff']] }],
  wolverine:   [{ ignite: true }, { face: { tint: '#ffffff' } }],
  deadpool:    [{ pose: 'point', keep: true, face: { wink: true }, faceAt: [1.05, 1.75] }, { pose: 'neck' }],
  blackpanther:[{ fx: [['nanites', '#c7ccd6']] }, {}],
  silversurfer:[{ fx: [['sun', '#e8fbff']] }, { face: { tint: '#ffffff' } }],
  vader:       [{ pose: 'bladeUp', keep: true, ignite: true }, {}],
  yoda:        [{ pose: 'still', keep: true, face0: { closed: true }, face: { closed: true } }, { ignite: true }],
  sidious:     [{ pose: 'still', keep: true, fx: [['laugh', '#9fb8ff']] }, {}],
  obiwan:      [{ pose: 'bladeUp', keep: true }, { pose: 'still', keep: true }],
  luke:        [{ pose: 'still', keep: true, face0: { closed: true } }, { ignite: true }],
  mando:       [{ pose: 'still', keep: true }, { pose: 'bladeUp', ignite: true }],
  jinwoo:      [{ fx: [['shadows', '#7a5cff']] }, { face: { tint: '#7a5cff' }, fx: [['shadows', '#7a5cff', 2]] }],
  levi:        [{ ignite: true, fx: [['gas', '#ffffff']] }, { pose: 'still', keep: true }],
  sukuna:      [{ fx: [['laugh', '#ff2438']] }, { face: { tint: '#ff2438' } }],
  frieren:     [{ pose: 'still', keep: true }, { pose: 'still', keep: true, fx: [['runes', '#bfe3ff', 2]] }],
  itachi:      [{ pose: 'still', keep: true, face: { tint: '#e0101f' } }, { face: { tint: '#e0101f' }, fx: [['armor', '#ff3b3b']] }],
  madara:      [{ fx: [['armor', '#3f7dff']] }, { face: { tint: '#d9c8ff' } }],
  zoro:        [{ pose: 'bladeUp', keep: true }, { pose: 'bladeUp' }],
  denji:       [{ pose: 'cord' }, {}],
  ichigo:      [{ ignite: true }, {}],
  yhwach:      [{ face: { tint: '#ff3030' } }, { fx: [['shadows', '#111116', 2]] }],
  garou:       [{ pose: 'neck' }, { face: { tint: '#ffffff' } }],
  doom:        [{ pose: 'armUp', fx: [['runes', '#2cff6a']] }, {}],
  loki:        [{ fx: [['clones', '#7dd36a', 9]] }, { fx: [['runes', '#ffd23f']] }],
  venom:       [{ fx: [['goo', '#0b0b12']] }, { grow: 1.15, fx: [['goo', '#0b0b12', 2]] }],
  magneto:     [{ fx: [['steel', '#9aa3b5']] }, { pose: 'armUp' }],
  supergirl:   [{ pose: 'still', keep: true, fx: [['sun', '#ffd24a']] }, { face: { tint: '#ff2020' } }],
  harley:      [{ fx: [['laugh', '#ff2b5c']] }, { pose: 'still', keep: true }],
  doomsday:    [{ fx: [['spikes', '#e9e2d0']] }, { grow: 1.25, fx: [['spikes', '#e9e2d0', 2]] }],
  grogu:       [{ pose: 'armUp', keep: true }, {}],
  mace:        [{ pose: 'bladeUp', ignite: true }, { pose: 'still', keep: true }],
  ahsoka:      [{ pose: 'still', keep: true }, { ignite: true }],
  maul:        [{ pose: 'bladeUp', ignite: true }, {}],
  doommcu:     [{ fx: [['runes', '#2cff6a']] }, {}],
  shanks:      [{ pose: 'still', keep: true }, { pose: 'still', keep: true }],
  kaido:       [{ grow: 1.15 }, { grow: 1.28 }],
};
if (typeof module !== 'undefined') module.exports = { ACTS };
