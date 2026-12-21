// =====================================================================
//  3D blocky fighters (three.js, rendered offscreen, composited into the 2D canvas).
//  Same skeleton and POSE angles as the old 2D rig, so every move in the
//  choreography still works. Each fighter is built once from its `look`:
//  box limbs, toon shading, ink outlines, and block-built hair, horns, hats,
//  capes, coats and weapons so every character stays recognisable.
//  RIG3D.draw(ctx, F, x, y, s, f, pose, t, opt) → { hand, hand2, chest, head, center } in canvas px.
//  Extra opt (all optional): yaw (3/4 turn toward camera, default .62), spin (extra turn around the
//  vertical axis), roll (flip around the body centre), squash (1 = none; >1 taller, <1 flatter).
// =====================================================================
(function () {
  const T3 = window.THREE;
  const INK = 0x07060f;
  const FR = { L: -440, R: 440, B: -170, T: 580 };          // frustum in rig units (feet at 0,0)
  const FW = FR.R - FR.L, FH = FR.T - FR.B;
  const BUCKETS = [0.35, 0.6, 0.9, 1.25, 1.7, 2.3, 3.2];
  const renderers = {};
  const camera = new T3.OrthographicCamera(FR.L, FR.R, FR.T, FR.B, 1, 5000);
  camera.position.set(0, 0, 2000); camera.lookAt(0, 0, 0);
  const scene = new T3.Scene();
  scene.add(new T3.AmbientLight(0xffffff, 0.42));
  const key = new T3.DirectionalLight(0xffffff, 0.62); key.position.set(-0.8, 1.4, 2); scene.add(key);
  const rim = new T3.DirectionalLight(0xffffff, 0.22); rim.position.set(1.5, 0.6, -1); scene.add(rim);
  // 3-step toon ramp
  const ramp = new T3.DataTexture(new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]), 3, 1);
  ramp.minFilter = ramp.magFilter = T3.NearestFilter; ramp.needsUpdate = true;

  const matCache = {};
  const col = c => (c && c[0] === '#') ? c : '#888888';
  const toon = (c, extra = {}) => { const k = col(c) + JSON.stringify(Object.keys(extra)); if (!extra.map && !extra.emissiveMap && matCache[k]) return matCache[k]; const m = new T3.MeshToonMaterial(Object.assign({ color: new T3.Color(col(c)), gradientMap: ramp }, extra)); if (!extra.map && !extra.emissiveMap) matCache[k] = m; return m; };
  const flat = c => { const k = 'flat' + col(c); return matCache[k] || (matCache[k] = new T3.MeshBasicMaterial({ color: new T3.Color(col(c)) })); };
  const inkMat = new T3.MeshBasicMaterial({ color: INK, side: T3.BackSide });

  // box with an inverted-hull ink outline; (w, h, d) = size along x (front/back), y (up), z (left/right)
  function box(w, h, d, mat, o = 3.2) {
    const g = new T3.BoxGeometry(w, h, d); const m = new T3.Mesh(g, mat);
    if (o > 0) { const ol = new T3.Mesh(g, inkMat); ol.scale.set((w + 2 * o) / w, (h + 2 * o) / h, (d + 2 * o) / d); m.add(ol); }
    return m;
  }
  // 4-sided pyramid (blocky spike) pointing +y, base centred at origin
  function spike(r, h, mat, o = 2.5) {
    const g = new T3.ConeGeometry(r, h, 4); g.rotateY(Math.PI / 4); g.translate(0, h / 2, 0);
    const m = new T3.Mesh(g, mat);
    if (o > 0) { const ol = new T3.Mesh(g, inkMat); ol.scale.set(1 + o / r, 1 + o / h, 1 + o / r); ol.position.y = -o * .5; m.add(ol); }
    return m;
  }
  const at = (obj, x, y, z) => { obj.position.set(x, y, z); return obj; };

  // ---------- painted textures ----------
  function canvasTex(size, paint) { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); paint(g, size); const t = new T3.CanvasTexture(c); t.anisotropy = 4; return t; }
  // face: 64x64 rig units painted at 4px/unit; u right = toward the fighter's left cheek... we paint as seen from the front
  function faceTextures(L) {
    const S = 256, U = S / 64, X = u => S / 2 + u * U, Y = v => S / 2 + v * U;
    const base = L.head === 'face' || L.head === 'alien' ? L.skin : L.head === 'hood' ? '#05040a' : L.headColor;
    const eyeCol = L.eyeColor || '#16121c';
    const paintEyes = (g, glowPass) => {
      const st = L.blindfold ? 'none' : (L.head === 'hood' ? 'glow' : L.head === 'chainsaw' ? 'saw' : L.head === 'dome' ? 'dome' : L.eyes);
      if (st === 'glow') { g.fillStyle = eyeCol; g.shadowColor = eyeCol; g.shadowBlur = glowPass ? 18 : 0; [-12, 12].forEach(u => g.fillRect(X(u - 6), Y(-6), 12 * U, 6 * U)); g.shadowBlur = 0; return; }
      if (glowPass) { if (st === 'visor' || st === 'tvisor') g.fillStyle = eyeCol; else return; }
      if (st === 'dot') { g.fillStyle = eyeCol; [-11, 11].forEach(u => g.fillRect(X(u - 3), Y(-8), 6 * U, 9 * U)); g.fillStyle = '#fff'; [-11, 11].forEach(u => g.fillRect(X(u - 2), Y(-7), 2 * U, 2 * U)); g.fillStyle = 'rgba(20,10,20,.85)'; [-11, 11].forEach(u => g.fillRect(X(u - 6), Y(-13), 12 * U, 2.4 * U)); }
      else if (st === 'lens') { g.fillStyle = eyeCol; g.strokeStyle = '#07060f'; g.lineWidth = 2.5 * U; [[-12, .35], [12, -.35]].forEach(([u, r]) => { g.beginPath(); g.ellipse(X(u), Y(-5), 10 * U, 6 * U, r, 0, 7); g.fill(); g.stroke(); }); }
      else if (st === 'visor') { g.fillStyle = eyeCol; [[-20, -4], [4, 20]].forEach(([a, b]) => g.fillRect(X(a), Y(-8), (b - a) * U, 5 * U)); }
      else if (st === 'tvisor') { g.fillStyle = eyeCol; g.fillRect(X(-22), Y(-12), 44 * U, 8 * U); g.fillRect(X(-4), Y(-12), 8 * U, 30 * U); }
      else if (st === 'dome') { g.fillStyle = '#1d1d26'; g.fillRect(X(-24), Y(-16), 48 * U, 44 * U); g.fillStyle = '#3a3a44'; [-11, 11].forEach(u => g.fillRect(X(u - 8), Y(-10), 16 * U, 12 * U)); g.fillStyle = '#5b6070'; g.beginPath(); g.moveTo(X(-7), Y(10)); g.lineTo(X(7), Y(10)); g.lineTo(X(0), Y(26)); g.fill(); }
      else if (st === 'saw') { g.fillStyle = '#07060f'; [-11, 11].forEach(u => g.fillRect(X(u - 4), Y(-10), 8 * U, 8 * U)); g.fillStyle = '#fff'; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(X(-22 + i * 5.5), Y(10)); g.lineTo(X(-16.5 + i * 5.5), Y(10)); g.lineTo(X(-19.25 + i * 5.5), Y(20)); g.fill(); } g.fillStyle = '#07060f'; g.fillRect(X(-24), Y(9), 48 * U, 2 * U); }
    };
    const map = canvasTex(S, g => {
      g.fillStyle = col(base); g.fillRect(0, 0, S, S);
      // soft top light / chin shade so the block reads as a face
      const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(0,0,0,.14)'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
      if (L.head === 'cowl') { g.fillStyle = col(L.skin || '#f2c39b'); g.fillRect(X(-20), Y(6), 40 * U, 26 * U); }
      if (L.head === 'helmet') { g.fillStyle = col(L.plate || L.headColor); g.fillRect(X(-22), Y(-18), 44 * U, 46 * U); g.strokeStyle = '#07060f'; g.lineWidth = 2 * U; g.strokeRect(X(-22), Y(-18), 44 * U, 46 * U); }
      if (L.head === 'hood') { g.fillStyle = col(L.skin || '#ddd'); g.fillRect(X(-14), Y(10), 28 * U, 16 * U); }
      if (L.maskOpenJaw) { g.fillStyle = col(L.maskOpenJaw); g.fillRect(X(-16), Y(8), 32 * U, 22 * U); }
      if (L.webLines) { g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1.5 * U; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(Math.cos(a) * 46), Y(Math.sin(a) * 46)); g.stroke(); } [12, 24].forEach(r => { g.beginPath(); g.arc(X(0), Y(0), r * U, 0, 7); g.stroke(); }); }
      if (L.tattoo) { g.strokeStyle = col(L.tattoo); g.lineWidth = 3.5 * U; g.lineCap = 'square'; [[-26, -24, -14, -8], [0, -30, 0, -16], [26, -24, 14, -8], [-26, 6, -12, 12], [26, 6, 12, 12], [0, 16, 0, 30]].forEach(([a, b, c, d]) => { g.beginPath(); g.moveTo(X(a), Y(b)); g.lineTo(X(c), Y(d)); g.stroke(); }); }
      if (L.marks) { g.fillStyle = col(L.marks); [-1, 1].forEach(s => { g.fillRect(X(s * 14 - 7), Y(4), 14 * U, 3 * U); g.fillRect(X(s * 14 - 7), Y(10), 14 * U, 3 * U); }); }
      if (L.whiskers) { g.fillStyle = '#3a2516'; [-1, 1].forEach(s => { for (let i = 0; i < 3; i++) g.fillRect(X(s * 20 - 7), Y(4 + i * 5), 14 * U, 2 * U); }); }
      if (L.chin) { g.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i < 5; i++) g.fillRect(X(-10 + i * 5), Y(16), 2 * U, 12 * U); }
      if (L.maskLower) { g.fillStyle = col(L.maskLower); g.fillRect(0, Y(4), S, S - Y(4)); }
      if (L.maskEyes) { g.fillStyle = col(L.maskEyes); g.fillRect(0, Y(-14), S, 14 * U); }
      if (L.eyePatch) { g.fillStyle = col(L.eyePatch); g.fillRect(X(2), Y(-14), 22 * U, 16 * U); }
      paintEyes(g, false);
      if (L.blindfold) { g.fillStyle = col(L.blindfold); g.fillRect(0, Y(-14), S, 16 * U); }
      if (L.grin) { g.strokeStyle = '#b5121b'; g.lineWidth = 4 * U; g.beginPath(); g.moveTo(X(-16), Y(10)); g.lineTo(X(-10), Y(18)); g.lineTo(X(10), Y(18)); g.lineTo(X(16), Y(10)); g.stroke(); }
      else if ((L.head === 'face' || L.head === 'alien') && !L.maskLower && !L.beard) { g.fillStyle = 'rgba(40,15,20,.85)'; g.fillRect(X(-6), Y(14), 12 * U, 2.6 * U); }
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 6; g.strokeRect(0, 0, S, S);
    });
    const glows = L.blindfold ? false : (L.head === 'hood' || ['glow', 'visor', 'tvisor'].includes(L.eyes));
    const emissiveMap = glows ? canvasTex(S, g => { g.fillStyle = '#000'; g.fillRect(0, 0, S, S); paintEyes(g, true); }) : null;
    return { map, emissiveMap };
  }
  function chestTexture(L) {
    const S = 256, base = col(L.torso);
    const em = L.emblem, hasArt = (em && em.shape !== 'none') || L.chestBox || L.clouds;
    if (!hasArt) return null;
    return canvasTex(S, g => {
      g.fillStyle = base; g.fillRect(0, 0, S, S);
      const cx = S / 2, cy = S * .36, k = 3.2;
      if (L.clouds) cloud(g, S * .3, S * .7, 7, L.clouds);
      if (L.chestBox) { g.fillStyle = '#2a2a33'; g.fillRect(cx - 16 * k, cy - 8 * k, 32 * k, 22 * k); ['#ff3b3b', '#38f2ff', '#2cff6a'].forEach((c, i) => { g.fillStyle = c; g.fillRect(cx - 12 * k + i * 9 * k, cy - 2 * k, 6 * k, 6 * k); }); }
      if (em && em.shape !== 'none') {
        g.save(); g.translate(cx, cy); g.scale(k, k); if (em.glow) { g.shadowColor = em.color; g.shadowBlur = 12; }
        const P = pts => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); };
        if (em.shape === 'circle') { g.fillStyle = em.color; g.beginPath(); g.arc(0, 0, 17, 0, 7); g.fill(); g.fillStyle = em.fill || em.color; g.beginPath(); g.arc(0, 0, 12, 0, 7); g.fill(); }
        if (em.shape === 'diamond') { g.fillStyle = em.color; P([0, -22, 26, -6, 0, 24, -26, -6]); g.fill(); if (em.fill) { g.fillStyle = em.fill; P([0, -14, 16, -5, 0, 14, -16, -5]); g.fill(); } }
        if (em.shape === 'oval') { g.fillStyle = em.color; g.beginPath(); g.ellipse(0, 0, 28, 16, 0, 0, 7); g.fill(); g.fillStyle = em.fill || '#000'; g.beginPath(); g.ellipse(0, 0, 18, 7, 0, 0, 7); g.fill(); }
        if (em.shape === 'v') { g.fillStyle = em.color; P([-28, -14, -14, -14, 0, 8, 14, -14, 28, -14, 0, 22]); g.fill(); }
        if (em.shape === 'star') { g.fillStyle = em.color; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 8 : 19, a = i / 10 * 6.2832 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); }
        if (em.shape === 'spider') { g.fillStyle = em.color; g.strokeStyle = em.color; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, 5, 10, 0, 0, 7); g.fill(); for (let i = 0; i < 4; i++) [-1, 1].forEach(s => { g.beginPath(); g.moveTo(0, -4 + i * 3); g.lineTo(s * 18, -14 + i * 9); g.stroke(); }); }
        g.restore();
      }
    });
  }
  function cloud(g, x, y, k, c) { g.fillStyle = c; g.strokeStyle = '#fff'; g.lineWidth = k * .8; g.beginPath(); g.arc(x - 2 * k, y, 2.2 * k, 0, 7); g.arc(x + 1 * k, y - 1.4 * k, 2.6 * k, 0, 7); g.arc(x + 3.6 * k, y + .3 * k, 2 * k, 0, 7); g.fill(); g.stroke(); }
  const cloudTex = (base, c) => canvasTex(128, g => { g.fillStyle = col(base); g.fillRect(0, 0, 128, 128); cloud(g, 40, 40, 5, c); cloud(g, 92, 96, 5, c); });

  // ---------- build a fighter ----------
  function build(F) {
    const L = F.look, bulk = L.bulk || 1;
    const tw = 66 * bulk, td = 38 * bulk, th = 104, aw = 24 * bulk, lw = 28 * bulk;
    const root = new T3.Group(), roll = new T3.Group(), body = new T3.Group();
    root.add(roll); roll.add(body); roll.position.y = 150; body.position.y = -150;
    const R = { root, roll, body, L, bulk, tw, td, th, parts: {} };
    const C = k => col(L[k] || '#888888');
    // torso (front = +x)
    const chestTex = chestTexture(L);
    const torsoMat = toon(C('torso')), front = chestTex ? toon('#ffffff', { map: chestTex }) : torsoMat;
    const torso = new T3.Group(); body.add(torso); R.torso = torso;
    const tb = box(td, th, tw, [front, torsoMat, torsoMat, torsoMat, torsoMat, torsoMat]); tb.position.y = -th / 2; torso.add(tb);
    if (L.torso2 && L.torso2 !== L.torso) [-1, 1].forEach(sz => torso.add(at(box(td + 8, 16, 24 * bulk, toon(L.torso2)), 0, -6, sz * (tw / 2 - 6))));
    if (L.belt) torso.add(at(box(td + 4, 12, tw + 4, toon(L.belt), 2), 0, -th + 10, 0));
    if (L.cloak) { // open long coat: back + side panels and tails
      const cm = L.clouds ? toon('#ffffff', { map: cloudTex(L.cloak, L.clouds) }) : toon(L.cloak);
      torso.add(at(box(6, th + 6, tw + 10, cm, 2.5), -td / 2 - 3, -th / 2, 0));
      [-1, 1].forEach(sz => torso.add(at(box(td + 6, th + 6, 6, cm, 2.5), 0, -th / 2, sz * (tw / 2 + 4))));
      R.tails = [];
      [[-td / 2 - 3, 0, tw + 8], [0, 1, 0]].forEach(() => {});
      const tail = new T3.Group(); tail.position.set(-td / 2 - 2, -th, 0); torso.add(tail); R.tails.push(tail);
      let p = tail; for (let i = 0; i < 3; i++) { const seg = new T3.Group(); seg.position.y = i ? -30 : 0; p.add(seg); seg.add(at(box(5, 30, tw + 8, cm, 2.2), 0, -15, 0)); R.tails.push(seg); p = seg; }
    }
    if (L.cape) {
      const cm = toon(L.cape); const cape = new T3.Group(); cape.position.set(-td / 2 - 4, -4, 0); torso.add(cape); R.cape = [];
      let p = cape; for (let i = 0; i < 5; i++) { const seg = new T3.Group(); seg.position.y = i ? -32 : 0; p.add(seg); seg.add(at(box(4, 32, tw * 1.12, cm, 2.2), 0, -16, 0)); R.cape.push(seg); p = seg; }
    }
    // head
    const head = new T3.Group(); head.position.y = 40; torso.add(head); R.head = head;
    buildHead(R, head, L);
    // limbs: group pivot, upper box, child pivot, lower box, end
    const limb = (len1, len2, w, mat, endMat, endSize) => {
      const p1 = new T3.Group(); p1.add(at(box(w, len1 + 4, w, mat), 0, -len1 / 2, 0));
      const p2 = new T3.Group(); p2.position.y = -len1; p1.add(p2); p2.add(at(box(w * .96, len2 + 4, w * .96, mat), 0, -len2 / 2, 0));
      const end = new T3.Group(); end.position.y = -len2; p2.add(end);
      if (endMat) end.add(at(box(endSize, endSize, endSize, endMat), 0, -endSize * .2, 0));
      return { p1, p2, end };
    };
    R.legs = [1, -1].map(sz => { const l = limb(62, 64, lw, toon(C('leg')), null, 0); l.p1.position.set(0, 130, sz * (lw / 2 + 1)); body.add(l.p1);
      l.end.add(at(box(46, 16, lw + 2, toon(C('foot'))), 10, -2, 0)); if (L.knee) l.p2.add(at(box(8, 14, lw * .7, toon(L.knee), 2), lw / 2 + 3, 0, 0)); return l; });
    R.arms = [1, -1].map(sz => { const a = limb(50, 50, aw, toon(C('arm')), toon(C('hand')), 26 * bulk); a.p1.position.set(0, -8, sz * (tw / 2 + aw / 2 + 1)); torso.add(a.p1); return a; });
    if (L.weapon) buildWeapon(R, R.arms[0].end, L.weapon);
    // markers
    R.mk = {}; const mk = (name, parent, x, y, z) => { const o = new T3.Object3D(); o.position.set(x, y, z); parent.add(o); R.mk[name] = o; };
    mk('hand', R.arms[0].end, 0, -4, 0); mk('hand2', R.arms[1].end, 0, -4, 0); mk('chest', torso, td / 2, -30, 0); mk('head', head, 0, 0, 0); mk('center', body, 0, 80, 0);
    return R;
  }
  function buildHead(R, head, L) {
    const hs = 62, hh = 58;
    const { map, emissiveMap } = faceTextures(L);
    const baseCol = L.head === 'face' || L.head === 'alien' ? L.skin : L.head === 'hood' ? '#05040a' : L.headColor;
    const side = toon(baseCol);
    const frontMat = toon('#ffffff', emissiveMap ? { map, emissiveMap, emissive: new T3.Color('#ffffff') } : { map });
    let hx = hs, hy = hh, hz = hs;
    if (L.head === 'dome') { hx = 70; hy = 66; hz = 70; }
    if (L.head === 'helmet') { hx = 64; hy = 64; hz = 62; }
    const top = L.head === 'face' || L.head === 'alien' ? toon((L.hair && L.hair.style !== 'bald' && L.hair.color) || baseCol) : side;
    head.add(box(hx, hy, hz, [frontMat, side, top, side, side, side]));
    const hc = toon((L.hair && L.hair.color) || '#111');
    const hairStyle = (L.hair && L.hair.style) || 'bald';
    const topY = hy / 2;
    if (L.head === 'face' || L.head === 'alien') {
      if (['short', 'long', 'slick', 'antenna', 'spiky', 'spiky-up', 'flame', 'tilted'].includes(hairStyle)) { // cap + back block
        head.add(at(box(hx + 6, 14, hz + 6, hc), -2, topY + 2, 0));
        head.add(at(box(14, hy * .7, hz + 6, hc), -hx / 2 - 2, topY - hy * .32, 0));
        if (hairStyle !== 'slick') head.add(at(box(10, 12, hz + 6, hc), hx / 2 - 2, topY - 6, 0)); // fringe
      }
      if (hairStyle === 'long') { const g = new T3.Group(); g.position.set(-hx / 2 - 4, topY - 6, 0); head.add(g); g.add(at(box(14, 96, hz + 4, hc), 0, -48, 0)); R.longHair = g; }
      if (hairStyle === 'slick') head.add(at(box(8, 8, hz * .6, hc), hx / 2 - 4, topY + 6, 6));
      if (hairStyle === 'spiky') for (let i = 0; i < 9; i++) { const a = -1.25 + i * .31, s = spike(12, 44, hc); s.position.set(-4 + Math.sin(a * .6) * 6, topY + 4, Math.sin(a) * 30); s.rotation.set(Math.sin(a) * .9, 0, -.35 + Math.cos(a) * .1); head.add(s); }
      if (hairStyle === 'spiky-up') for (let i = 0; i < 6; i++) { const z = -26 + i * 10.4, s = spike(11, 58 - Math.abs(i - 2.5) * 7, hc); s.position.set(0, topY + 6, z); s.rotation.x = (i - 2.5) * .08; head.add(s); }
      if (hairStyle === 'flame') for (let i = 0; i < 7; i++) { const z = -30 + i * 10, s = spike(13, 96 - Math.abs(i - 3) * 14, hc); s.position.set(-6, topY + 4, z); s.rotation.set((i - 3) * .07, 0, .22); head.add(s); }
      if (hairStyle === 'tilted') for (let i = 0; i < 5; i++) { const s = spike(14, 60, hc); s.position.set(-4, topY + 4, -22 + i * 11); s.rotation.z = 1.0 + i * .05; head.add(s); }
      if (hairStyle === 'antenna') [-10, 12].forEach((z, i) => { const s = spike(5, 70, hc); s.position.set(2, topY + 8, z); s.rotation.x = (i ? -1 : 1) * .25; head.add(s); });
      if (L.ears === 'long') [-1, 1].forEach(sz => { const s = spike(9, 50, toon(L.skin)); s.position.set(-4, 2, sz * hz / 2); s.rotation.x = sz * 1.35; head.add(s); });
      if (L.beard) head.add(at(box(12, 22, hz * .9, toon(L.beard)), hx / 2 + 2, -hy / 2 + 6, 0));
      if (L.headband) { head.add(at(box(hx + 6, 10, hz + 6, toon(L.headband), 2), 0, 10, 0)); head.add(at(box(4, 14, 26, toon('#c7ccd6'), 2), hx / 2 + 4, 10, 0)); }
      if (L.tiara) { head.add(at(box(6, 8, hz * .9, toon(L.tiara), 2), hx / 2 + 2, 14, 0)); head.add(at(spike(5, 14, toon(L.tiara), 1.5), hx / 2 + 3, 18, 0)); }
      if (L.blindfold) head.add(at(box(hx + 6, 16, hz + 6, toon(L.blindfold), 2), 0, 6, 0));
      if (L.hat === 'straw') { head.add(at(box(128, 5, 128, toon('#f1cf6b'), 2.5), 0, topY + 4, 0)); head.add(at(box(64, 26, 64, toon('#f1cf6b'), 2.5), 0, topY + 18, 0)); head.add(at(box(66, 8, 66, toon('#c8102e'), 2), 0, topY + 10, 0)); }
    }
    if (L.head === 'cowl' || L.head === 'mask') {
      const hm = toon(L.headColor);
      if (L.ears === 'pointy') [-1, 1].forEach(sz => head.add(at(spike(8, 36, hm), -2, topY, sz * 18)));
      if (L.ears === 'small') [-1, 1].forEach(sz => head.add(at(spike(7, 18, hm), 0, topY, sz * 20)));
      if (L.ears === 'fins') [-1, 1].forEach(sz => { const s = spike(8, 50, hm); s.position.set(-8, 8, sz * hz / 2); s.rotation.x = sz * 1.0; s.rotation.z = .5; head.add(s); });
      if (L.horns) [-1, 1].forEach(sz => { const s = spike(6, 30, toon(L.horns)); s.position.set(-6, 12, sz * hz / 2); s.rotation.x = sz * 1.1; s.rotation.z = .6; head.add(s); });
    }
    if (L.head === 'hood') { const hm = toon(L.headColor); const H = 74; head.add(at(box(H + 4, 10, H, hm), -4, topY + 6, 0)); head.add(at(box(10, H, H, hm), -hx / 2 - 6, 0, 0)); [-1, 1].forEach(sz => head.add(at(box(H, H, 8, hm), -2, 0, sz * (hz / 2 + 5)))); head.add(at(box(12, 10, H * .7, hm), hx / 2 + 4, topY + 2, 0)); }
    if (L.head === 'dome') { const hm = toon(L.headColor); head.add(at(box(hx + 14, 16, hz + 20, hm), -4, -hy / 2 + 2, 0)); head.add(at(box(hx + 4, 12, hz + 4, hm), -2, topY - 2, 0)); }
    if (L.head === 'helmet') head.add(at(box(14, hy * .8, hz + 2, toon(L.headColor)), -hx / 2 + 4, -2, 0));
    if (L.head === 'chainsaw') { const bar = box(16, 110, 12, toon('#c7ccd6')); bar.position.set(8, topY + 52, 0); head.add(bar); for (let i = 0; i < 9; i++) [-1, 1].forEach(s => { const tooth = spike(4, 9, flat('#07060f'), 0); tooth.position.set(8 + s * 9, topY + 6 + i * 11, 0); tooth.rotation.z = -s * Math.PI / 2; head.add(tooth); }); }
    if (L.faceHorns) {
      const fm = toon(L.faceHorns);
      if (L.montrals) { [-1, 1].forEach(sz => { const s = spike(12, 76, fm); s.position.set(-2, topY - 4, sz * 18); s.rotation.x = -sz * .12; head.add(s); }); head.add(at(box(12, 80, 18, fm), -hx / 2 - 6, -20, 10)); }
      else if (L.hair && L.hair.style === 'long') [-1, 1].forEach(sz => { // big curved horns built from 3 blocks each
        const g = new T3.Group(); g.position.set(0, topY - 2, sz * 18); head.add(g); let p = g;
        [[16, 30, .5], [13, 30, -.35], [10, 28, -.5]].forEach(([w, h, r], i) => { const s = new T3.Group(); s.position.y = i ? h : 0; s.rotation.x = -sz * r; p.add(s); s.add(at(box(w, h + 4, w, fm, 2.2), 0, h / 2, 0)); p = s; });
      });
      else for (let i = 0; i < 6; i++) { const a = -2.5 + i * .4, s = spike(5, 16, fm, 1.6); s.position.set(Math.cos(a) * 20, topY - 2, Math.sin(a) * 22); head.add(s); }
    }
  }
  function buildWeapon(R, hand, wp) {
    const g = new T3.Group(); hand.add(g); R.weapon = g; const c = col(wp.color);
    if (wp.type === 'saber') { g.add(at(box(9, 30, 9, toon('#9aa3b5'), 2), 0, -6, 0)); const blade = new T3.Mesh(new T3.BoxGeometry(10, 150, 10), flat('#ffffff')); blade.position.y = -96; g.add(blade); const glowB = new T3.Mesh(new T3.BoxGeometry(18, 156, 18), new T3.MeshBasicMaterial({ color: new T3.Color(c), transparent: true, opacity: .55 })); glowB.position.y = -96; g.add(glowB); R.blade = { col: c, len: 170 }; }
    else if (wp.type === 'katana' || wp.type === 'sword') { g.add(at(box(8, 26, 8, toon('#2a1d14'), 2), 0, -4, 0)); g.add(at(box(8, 6, 24, toon('#c9a441'), 2), 0, -18, 0)); g.add(at(box(5, 140, 12, toon(c), 2), 0, -90, 0)); }
    else if (wp.type === 'axe') { g.add(at(box(8, 130, 8, toon('#6b4a2a'), 2), 0, -50, 0)); g.add(at(box(8, 50, 44, toon(c), 2.5), 0, -100, 24)); }
    else if (wp.type === 'claws') for (let i = -1; i <= 1; i++) g.add(at(box(3, 64, 3, toon(c), 1.2), 0, -40, i * 8));
    else if (wp.type === 'staff') { g.add(at(box(10, 200, 10, toon('#6b4a2a'), 2), 0, -60, 0)); const gem = new T3.Mesh(new T3.IcosahedronGeometry(18, 0), flat(c)); gem.position.y = -172; g.add(gem); R.blade = { col: c, len: 172, gem: true }; }
    else if (wp.type === 'shield') { const sh = new T3.Group(); sh.position.set(0, -10, 14); g.add(sh); const tex = canvasTex(128, q => { [[64, c], [48, '#ffffff'], [32, c], [18, '#1f3f9a']].forEach(([r, k]) => { q.fillStyle = k; q.beginPath(); q.arc(64, 64, r, 0, 7); q.fill(); }); q.fillStyle = '#fff'; q.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 6 : 15, a = i / 10 * 6.2832 - Math.PI / 2; q.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } q.fill(); });
      const disc = new T3.Mesh(new T3.CylinderGeometry(48, 48, 8, 10), [toon(c), toon('#ffffff', { map: tex }), toon(c)]); disc.rotation.x = Math.PI / 2; sh.add(disc); }
  }

  // ---------- pose + draw ----------
  const models = {};
  const v3 = new T3.Vector3();
  function renderer(pr) {
    let b = BUCKETS.find(x => x >= pr) || BUCKETS[BUCKETS.length - 1];
    if (!renderers[b]) { const r = new T3.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(Math.round(FW * b), Math.round(FH * b), false); r.setClearColor(0x000000, 0); renderers[b] = r; }
    return [renderers[b], b];
  }
  function draw(ctx, F, x, y, s, f, pose, t, opt = {}) {
    const id = F.id || F.short;
    const R = models[id] || (models[id] = build(F));
    const L = R.L;
    const yaw = opt.yaw ?? .62, spin = opt.spin || 0;
    R.root.rotation.set(0, (f > 0 ? -yaw : Math.PI + yaw) + spin * (f > 0 ? 1 : -1), 0);
    R.roll.rotation.z = -(opt.roll || 0);
    const sq = opt.squash || 1; R.root.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    R.body.rotation.z = -pose.lean;
    const breathe = Math.sin(t * 3.1 + id.length) * 3, hip = 130 - pose.crouch;
    R.legs.forEach(l => { l.p1.position.y = hip; });
    R.legs[0].p1.rotation.z = pose.lL; R.legs[0].p2.rotation.z = pose.kL; R.legs[1].p1.rotation.z = pose.lR; R.legs[1].p2.rotation.z = pose.kR;
    R.torso.position.y = hip + 100 + breathe;
    R.arms[0].p1.rotation.z = pose.aL; R.arms[0].p2.rotation.z = pose.eL; R.arms[1].p1.rotation.z = pose.aR; R.arms[1].p2.rotation.z = pose.eR;
    R.head.rotation.z = Math.sin(t * 2.1 + id.length) * .03;
    if (R.cape) R.cape.forEach((sgm, i) => { sgm.rotation.z = (i ? 0 : -.18 + pose.lean * .5) - (.05 + Math.sin(t * 6 - i * .9) * .09) * (i ? 1 : .5); sgm.rotation.x = Math.sin(t * 4.3 - i) * .03 * i; });
    if (R.tails) R.tails.forEach((sgm, i) => { sgm.rotation.z = i ? -(.04 + Math.sin(t * 6.5 - i) * .08) : -.12; });
    if (R.longHair) R.longHair.rotation.z = -.08 + Math.sin(t * 2.6) * .07;
    scene.add(R.root);
    scene.overrideMaterial = opt.silhouette ? flat(opt.silhouette) : null;
    R.root.updateMatrixWorld(true);
    const m = ctx.getTransform(), zs = Math.hypot(m.a, m.b) * s;
    const [rd] = renderer(zs);
    rd.render(scene, camera);
    scene.remove(R.root); scene.overrideMaterial = null;
    ctx.save(); if (opt.alpha !== undefined) ctx.globalAlpha *= opt.alpha;
    ctx.drawImage(rd.domElement, x + FR.L * s, y - FR.T * s, FW * s, FH * s);
    ctx.restore();
    const P = o => { o.getWorldPosition(v3); return [x + v3.x * s, y - v3.y * s]; };
    const out = { hand: P(R.mk.hand), hand2: P(R.mk.hand2), chest: P(R.mk.chest), head: P(R.mk.head), center: P(R.mk.center) };
    if (R.blade && !opt.silhouette) { // energy glow along a saber / staff gem, in 2D on top
      const tip = new T3.Vector3(0, -R.blade.len, 0); R.weapon.localToWorld(tip); const base = new T3.Vector3(0, -20, 0); R.weapon.localToWorld(base);
      ctx.save(); if (opt.alpha !== undefined) ctx.globalAlpha *= opt.alpha; ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = R.blade.col; ctx.shadowBlur = 30 * s; ctx.strokeStyle = R.blade.col; ctx.globalAlpha *= .5; ctx.lineWidth = 14 * s; ctx.lineCap = 'round'; ctx.beginPath();
      if (R.blade.gem) { ctx.arc(x + tip.x * s, y - tip.y * s, 16 * s, 0, 7); ctx.stroke(); } else { ctx.moveTo(x + base.x * s, y - base.y * s); ctx.lineTo(x + tip.x * s, y - tip.y * s); ctx.stroke(); }
      ctx.restore();
    }
    return out;
  }
  window.RIG3D = { draw };
})();
