// =====================================================================
//  3D anime fighters (three.js, rendered offscreen, composited into the 2D canvas).
//  Every part is a smooth rounded solid (rounded boxes with true smooth normals, tapered limbs),
//  cel-shaded with ink outlines, on anime proportions: long legs, narrow waist, smaller head.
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
  const BUCKETS = [0.4, 0.6, 0.9, 1.25, 1.7, 2.3, 3.0, 3.8];
  const renderers = {};
  const camera = new T3.OrthographicCamera(FR.L, FR.R, FR.T, FR.B, 1, 5000);
  camera.position.set(0, 0, 2000); camera.lookAt(0, 0, 0);
  const scene = new T3.Scene();
  // lighting: soft sky/ground fill, a warm key, and a rim light tinted with the fighter's own aura each draw
  scene.add(new T3.AmbientLight(0xffffff, 0.2));
  scene.add(new T3.HemisphereLight(0xe4ecff, 0x3b2a46, 0.28));
  const key = new T3.DirectionalLight(0xfff4e6, 0.6); key.position.set(-0.8, 1.4, 2); scene.add(key);
  const rim = new T3.DirectionalLight(0xffffff, 0.55);   // crisp anime rim highlight (banded by the cel ramp) rim.position.set(1.6, 0.9, -1.1); scene.add(rim);
  const SS = 1.5;                                             // supersampling: render 1.5x, downsample when compositing
  // anime cel shading: ONE hard shadow tone and a lit tone (TV-anime "kage" — two colours per surface, no soft ramp)
  const ramp = new T3.DataTexture(new Uint8Array([150, 150, 150, 255, 150, 150, 150, 255, 255, 255, 255, 255, 255, 255, 255, 255]), 4, 1);
  ramp.minFilter = ramp.magFilter = T3.NearestFilter; ramp.needsUpdate = true;

  const matCache = {};
  const col = c => (c && c[0] === '#') ? c : '#888888';
  // bevel/AO texture on every block: bright chamfered edge, a crease line, darker toward the bottom.
  // This is what makes plain boxes read as finished, sculpted blocks instead of flat polygons.
  function bevel(g, S, k = 1) {
    g.save(); g.globalCompositeOperation = 'multiply';
    const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.6, '#f2f2f2'); gr.addColorStop(1, '#dadada'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
    g.restore();
  }
  const BEVEL = canvasTex(8, (g, S) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S); });   // flat anime fills (the old top-to-bottom AO gradient read as CG)
  const toon = (c, extra = {}) => { const custom = extra.map || extra.emissiveMap; const k = col(c) + JSON.stringify(Object.keys(extra)); if (!custom && matCache[k]) return matCache[k];
    const m = new T3.MeshToonMaterial(Object.assign({ color: new T3.Color(col(c)).multiplyScalar(custom ? 1 : 1.06), gradientMap: ramp, map: BEVEL }, extra)); if (!custom) matCache[k] = m; return m; };
  const shade = (hex, k) => { const c = new T3.Color(col(hex)); return '#' + (k < 0 ? c.multiplyScalar(1 + k) : c.lerp(new T3.Color('#ffffff'), k)).getHexString(); };
  const flat = c => { const k = 'flat' + col(c); return matCache[k] || (matCache[k] = new T3.MeshBasicMaterial({ color: new T3.Color(col(c)) })); };
  const inkMat = new T3.MeshBasicMaterial({ color: INK, side: T3.BackSide });
  // coloured line art (cel-anime rule: "outlines are dark versions of the fill, never pure black"): each part's ink is its own
  // fill pushed dark and a little more saturated, so a green cape gets a deep-green line and skin a deep-brown one
  const inkCache = {};
  const inkOf = mat => { const c0 = mat && mat.color; if (!c0 || (mat.map && mat.map !== BEVEL)) return inkMat; const k = c0.getHexString(); if (inkCache[k]) return inkCache[k];
    const hsl = {}; c0.getHSL(hsl); const c = new T3.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.15 + .08), Math.min(.16, hsl.l * .3 + .03));
    return (inkCache[k] = new T3.MeshBasicMaterial({ color: c, side: T3.BackSide })); };

  // rounded box with smooth normals: r = corner radius as a fraction of the smallest side (.5 = capsule-like),
  // tb / tz = taper of the bottom end along x / z (limbs thin toward wrist and ankle, the torso toward the waist)
  const geoCache = {};
  function rgeo(w, h, d, r = .28, tb = 0, tz = tb) {
    const key = [w, h, d, r, tb, tz].map(v => Math.round(v * 100)).join(); if (geoCache[key]) return geoCache[key];
    const rad = Math.min(w, h, d) * Math.min(.5, r), sg = r > .15 ? 6 : 2, g = new T3.BoxGeometry(w, h, d, sg, Math.max(sg, Math.round(sg * h / Math.min(w, d) * .5)), sg);
    const pa = g.attributes.position, na = g.attributes.normal, ix = w / 2 - rad, iy = h / 2 - rad, iz = d / 2 - rad, v = new T3.Vector3(), c = new T3.Vector3();
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i); c.set(Math.max(-ix, Math.min(ix, v.x)), Math.max(-iy, Math.min(iy, v.y)), Math.max(-iz, Math.min(iz, v.z)));
      const n = v.clone().sub(c); if (n.lengthSq() < 1e-6) n.fromBufferAttribute(na, i); n.normalize(); v.copy(c).addScaledVector(n, rad);
      const k = (h / 2 - v.y) / h; v.x *= 1 - tb * k; v.z *= 1 - tz * k;
      pa.setXYZ(i, v.x, v.y, v.z); na.setXYZ(i, n.x, n.y, n.z);
    }
    pa.needsUpdate = na.needsUpdate = true; g.computeBoundingSphere(); return (geoCache[key] = g);
  }
  // rounded solid with an inverted-hull ink outline; (w, h, d) = size along x (front/back), y (up), z (left/right)
  function box(w, h, d, mat, o = 3.2, r = .4, tb = 0, tz = tb) {
    const g = rgeo(w, h, d, r, tb, tz); const m = new T3.Mesh(g, mat);
    if (o > 0) { const ol = new T3.Mesh(g, inkOf(mat)); ol.scale.set((w + 2 * o) / w, (h + 2 * o) / h, (d + 2 * o) / d); m.add(ol); }
    return m;
  }
  // 4-sided pyramid (blocky spike) pointing +y, base centred at origin
  function spike(r, h, mat, o = 2.5) {
    const g = new T3.ConeGeometry(r, h, 7); g.rotateY(Math.PI / 4); g.translate(0, h / 2, 0);
    const m = new T3.Mesh(g, mat);
    if (o > 0) { const ol = new T3.Mesh(g, inkOf(mat)); ol.scale.set(1 + o / r, 1 + o / h, 1 + o / r); ol.position.y = -o * .5; m.add(ol); }
    return m;
  }
  const at = (obj, x, y, z) => { obj.position.set(x, y, z); return obj; };

  // ---------- painted textures ----------
  function canvasTex(size, paint) { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); paint(g, size); const t = new T3.CanvasTexture(c); t.anisotropy = 8; return t; }
  // face: 64x64 rig units painted at 4px/unit; u right = toward the fighter's left cheek... we paint as seen from the front
  function faceTextures(L) {
    const S = 512, U = S / 64, X = u => S / 2 + u * U, Y = v => S / 2 + v * U;
    const base = L.head === 'face' || L.head === 'alien' ? L.skin : L.head === 'hood' ? '#05040a' : L.headColor;
    const isFace = L.head === 'face' || L.head === 'alien', openHelm = L.head === 'helmet' && L.eyes === 'dot' && L.plate === L.skin;   // open helmet with the face showing (Magneto)
    const eyeCol = L.eyeColor || '#16121c';
    const browCol = (L.hair && L.hair.style !== 'bald' && L.hair.color) || shade(base, -.5);
    const ink = '#07060f', es = L.eyeSize || 1;
    const R = (x, y, w, h) => [X(x), Y(y), w * U, h * U];
    const st = L.blindfold ? 'none' : (L.head === 'hood' ? 'glow' : L.head === 'chainsaw' ? 'saw' : L.head === 'dome' ? 'dome' : L.eyes);
    const paintEyes = (g, glowPass) => {
      if (st === 'glow') {
        if (!glowPass && isFace) { g.fillStyle = 'rgba(0,0,0,.35)'; [-12, 12].forEach(u => g.fillRect(...R(u - 8, -9, 16, 10))); }
        g.fillStyle = eyeCol; g.shadowColor = eyeCol; g.shadowBlur = glowPass ? 36 : 0; [-12, 12].forEach(u => g.fillRect(...R(u - 6, -6, 12, 5))); g.shadowBlur = 0;
        g.fillStyle = '#ffffff'; [-12, 12].forEach(u => g.fillRect(...R(u - 4, -5, 8, 2.2))); return;
      }
      if (glowPass) {
        if (st === 'visor' || st === 'tvisor') g.fillStyle = eyeCol;
        else if (st === 'sharingan' || st === 'ripple') { g.globalAlpha = .7; g.fillStyle = st === 'ripple' ? '#b48cff' : '#ff2030'; (L.oneEye ? [11] : [-11, 11]).forEach(u => { g.beginPath(); g.arc(X(u), Y(-6.5), 4.2 * U, 0, 7); g.fill(); }); g.globalAlpha = 1; return; }
        else return;
      }
      if (st === 'dot' || st === 'sharingan' || st === 'ripple') { // anime eye: sclera, iris, pupil, double highlight, heavy upper lash
        [-11, 11].forEach(u => {
          g.save(); g.translate(X(u), Y(-6.5)); g.scale(1.12, 1.32); g.translate(-X(u), -Y(-6.5));   // big anime eyes
          g.fillStyle = st === 'ripple' ? '#d9c8ff' : '#fbfbff'; g.fillRect(...R(u - 6.5, -11, 13, 9.5));
          if (st === 'ripple') { g.strokeStyle = '#3b2160'; g.lineWidth = .9 * U; [1.4, 2.8, 4.2].forEach(r => { g.beginPath(); g.arc(X(u), Y(-6.5), r * U, 0, 7); g.stroke(); }); g.fillStyle = '#3b2160'; g.beginPath(); g.arc(X(u), Y(-6.5), .9 * U, 0, 7); g.fill(); }
          else {
            const pat = u > 0 ? L.eyeL : L.eyeR;   // u > 0 is the fighter's own left eye
            const shu = (st === 'sharingan' && !(L.oneEye && u < 0)) || ['mangekyo-kakashi', 'mangekyo-itachi', 'mangekyo-sasuke', 'mangekyo-madara'].includes(pat); g.fillStyle = shu ? '#d4101f' : (st === 'sharingan' ? '#3a2a22' : eyeCol); g.beginPath(); g.ellipse(X(u), Y(-6.5), 3.8 * U, 4.6 * U, 0, 0, 7); g.fill();
            g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(...R(u - 3.8, -11, 7.6, 2.2));
            g.fillStyle = ink; g.beginPath(); g.ellipse(X(u), Y(-6.3), 1.6 * U, 2.2 * U, 0, 0, 7); g.fill();
            const mp = pat && pat.startsWith('mangekyo') ? pat.slice(9) : (st === 'sharingan' && L.mangekyo) || null;
            if (shu && mp) { g.fillStyle = ink; const cx = X(u), cy = Y(-6.5);   // Mangekyō patterns
              if (mp === 'kakashi') for (let i = 0; i < 3; i++) { const a = i / 3 * 6.2832; g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(cx + Math.cos(a) * 3.6 * U, cy + Math.sin(a) * 3.6 * U, cx + Math.cos(a + 1.3) * 3.5 * U, cy + Math.sin(a + 1.3) * 3.5 * U); g.quadraticCurveTo(cx + Math.cos(a + .9) * 1.6 * U, cy + Math.sin(a + .9) * 1.6 * U, cx, cy); g.fill(); }
              else if (mp === 'itachi') for (let i = 0; i < 3; i++) { const a = i / 3 * 6.2832 - 1.57; g.beginPath(); g.moveTo(cx + Math.cos(a - .35) * 1.2 * U, cy + Math.sin(a - .35) * 1.2 * U); g.quadraticCurveTo(cx + Math.cos(a) * 4.2 * U, cy + Math.sin(a) * 4.2 * U, cx + Math.cos(a + .6) * 3.6 * U, cy + Math.sin(a + .6) * 3.6 * U); g.lineTo(cx + Math.cos(a + .35) * 1.2 * U, cy + Math.sin(a + .35) * 1.2 * U); g.fill(); }
              else { g.lineWidth = .7 * U; g.strokeStyle = ink; g.beginPath(); g.arc(cx, cy, 2.6 * U, 0, 7); g.stroke(); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.2832 - 1.57; g.beginPath(); g.ellipse(cx + Math.cos(a) * 2.7 * U, cy + Math.sin(a) * 2.7 * U, 1.5 * U, .7 * U, a, 0, 7); g.fill(); } }
              g.beginPath(); g.arc(cx, cy, 1 * U, 0, 7); g.fill(); }
            else if (pat === 'rinnegan') { g.fillStyle = '#c9b8ef'; g.beginPath(); g.ellipse(X(u), Y(-6.5), 4.4 * U, 4.9 * U, 0, 0, 7); g.fill(); g.strokeStyle = '#3b2160'; g.lineWidth = .7 * U; [1.2, 2.4, 3.6].forEach(r => { g.beginPath(); g.arc(X(u), Y(-6.5), r * U, 0, 7); g.stroke(); }); g.fillStyle = ink; g.beginPath(); g.arc(X(u), Y(-6.5), .8 * U, 0, 7); g.fill();
              for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832 - 1.57; g.beginPath(); g.arc(X(u) + Math.cos(a) * 3 * U, Y(-6.5) + Math.sin(a) * 3 * U, .55 * U, 0, 7); g.fill(); } }   // Sasuke's left eye: Rinnegan with six tomoe
            else if (shu) { g.strokeStyle = ink; g.lineWidth = .6 * U; g.beginPath(); g.arc(X(u), Y(-6.5), 2.9 * U, 0, 7); g.stroke(); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.2832 - 1.57; g.beginPath(); g.arc(X(u) + Math.cos(a) * 2.9 * U, Y(-6.5) + Math.sin(a) * 2.9 * U, .9 * U, 0, 7); g.fill(); } }
            g.fillStyle = '#ffffff'; g.fillRect(...R(u - 3, -9.8, 2.2, 2.2)); g.fillRect(...R(u + 1.3, -4.6, 1.1, 1.1));
          }
          g.fillStyle = ink; g.fillRect(...R(u - 7.5, -12.6, 15, 2.6)); g.fillRect(...R(u + (u < 0 ? -8.5 : 6.5), -12.6, 2, 4)); // lash + outer flick
          g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(...R(u - 6, -1.6, 12, 1));
          g.restore();
        });
      }
      else if (st === 'big') { // huge dark eyes (Grogu)
        [-12, 12].forEach(u => { g.fillStyle = '#1a0f0a'; g.beginPath(); g.ellipse(X(u), Y(-4), 9 * U, 8 * U, 0, 0, 7); g.fill(); g.fillStyle = '#3d2416'; g.beginPath(); g.ellipse(X(u), Y(-2), 6 * U, 5 * U, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(X(u - 3), Y(-8), 2.4 * U, 0, 7); g.fill(); g.beginPath(); g.arc(X(u + 3), Y(0), 1.1 * U, 0, 7); g.fill(); });
      }
      else if (st === 'lens') {
        g.fillStyle = eyeCol; g.strokeStyle = ink; g.lineWidth = 3 * U;
        [[-12, .35], [12, -.35]].forEach(([u, r]) => { g.beginPath(); g.ellipse(X(u * (es > 1 ? 1.05 : 1)), Y(-5), 10.5 * U * es, 6.5 * U * es, r, 0, 7); g.fill(); g.stroke(); });
        g.fillStyle = 'rgba(255,255,255,.0)';
      }
      else if (st === 'visor') { g.fillStyle = eyeCol; [[-20, -4], [4, 20]].forEach(([a, b]) => { g.beginPath(); g.moveTo(X(a), Y(-9)); g.lineTo(X(b), Y(-6)); g.lineTo(X(b - 2), Y(-3)); g.lineTo(X(a + 2), Y(-4)); g.closePath(); g.fill(); }); }
      else if (st === 'tvisor') { g.fillStyle = eyeCol; g.fillRect(...R(-22, -12, 44, 8)); g.fillRect(...R(-4, -12, 8, 30)); }
      else if (st === 'dome') { g.fillStyle = '#1d1d26'; g.fillRect(...R(-24, -16, 48, 44)); g.fillStyle = '#3a3a44'; [-11, 11].forEach(u => g.fillRect(...R(u - 8, -10, 16, 12))); g.fillStyle = '#5b6070'; g.beginPath(); g.moveTo(X(-7), Y(10)); g.lineTo(X(7), Y(10)); g.lineTo(X(0), Y(26)); g.fill(); g.strokeStyle = '#8a8f9c'; g.lineWidth = .8 * U; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(X(i * 2.2), Y(13)); g.lineTo(X(i * 1.2), Y(23)); g.stroke(); } }
      else if (st === 'saw') { g.fillStyle = ink; [-11, 11].forEach(u => g.fillRect(...R(u - 4, -10, 8, 8))); g.fillStyle = '#fff'; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(X(-22 + i * 5.5), Y(10)); g.lineTo(X(-16.5 + i * 5.5), Y(10)); g.lineTo(X(-19.25 + i * 5.5), Y(20)); g.fill(); } g.fillStyle = ink; g.fillRect(...R(-24, 9, 48, 2)); }
    };
    const markPath = gg => { const n = Math.max(1, Math.round((L._markK ?? 1) * 5));   // flame-shaped mark licking up the left temple and brow; grows tongue by tongue as it spreads
      [[24, 1, 13], [27.5, -3, 16], [20.5, -10, 12], [25, -9, 14], [15.5, -14, 10]].slice(0, n).forEach(([u, v, hgt]) => { gg.beginPath(); gg.moveTo(X(u - 3.4), Y(v)); gg.quadraticCurveTo(X(u - 3.6), Y(v - hgt * .6), X(u + 1.5), Y(v - hgt)); gg.quadraticCurveTo(X(u + .6), Y(v - hgt * .45), X(u + 3.4), Y(v)); gg.closePath(); gg.fill(); gg.stroke(); }); };
    const map = canvasTex(S, g => {
      g.fillStyle = col(base); g.fillRect(0, 0, S, S);
      const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, 'rgba(255,255,255,.14)'); gr.addColorStop(.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
      if (L.head === 'cowl') { g.fillStyle = col(L.skin || '#f2c39b'); g.fillRect(...R(-20, 6, 40, 26)); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(...R(-20, 6, 40, 3)); }
      if (L.head === 'helmet') {
        const pl = col(L.plate || L.headColor);
        if (L.eyes === 'visor') { // Iron-Man-style faceplate: cheek cuts, chin, mouth slit
          g.fillStyle = pl; g.beginPath(); [[-20, -18], [20, -18], [22, 4], [14, 26], [-14, 26], [-22, 4]].forEach(([u, v], i) => i ? g.lineTo(X(u), Y(v)) : g.moveTo(X(u), Y(v))); g.closePath(); g.fill();
          g.strokeStyle = ink; g.lineWidth = 1.6 * U; g.stroke(); g.lineWidth = 1 * U; g.beginPath(); g.moveTo(X(-10), Y(15)); g.lineTo(X(10), Y(15)); g.stroke();
          g.beginPath(); g.moveTo(X(-22), Y(4)); g.lineTo(X(-10), Y(8)); g.moveTo(X(22), Y(4)); g.lineTo(X(10), Y(8)); g.stroke();
        } else { g.fillStyle = pl; g.fillRect(...R(-22, -18, 44, 46)); g.strokeStyle = ink; g.lineWidth = 2 * U; g.strokeRect(...R(-22, -18, 44, 46)); }
        if (L.helmetLetter) { g.fillStyle = '#ffffff'; g.strokeStyle = ink; g.lineWidth = .8 * U; g.font = `${11 * U}px Anton, Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(L.helmetLetter, X(0), Y(-24)); g.strokeText(L.helmetLetter, X(0), Y(-24)); }
      }
      if (L.helmTrim) {   // Magneto: the helmet's brow dips to a point between the eyes, a trim runs round the opening
        g.fillStyle = col(L.headColor); g.beginPath(); [[-23, -19], [23, -19], [23, -16], [2.4, -14], [0, -5], [-2.4, -14], [-23, -16]].forEach(([u, v], i) => i ? g.lineTo(X(u), Y(v)) : g.moveTo(X(u), Y(v))); g.closePath(); g.fill();
        g.lineJoin = 'round'; [[3.8, ink], [2.2, col(L.helmTrim)]].forEach(([w, c]) => { g.strokeStyle = c; g.lineWidth = w * U; g.beginPath(); [[-22, 28], [-22, -17], [-2.4, -14.5], [0, -5], [2.4, -14.5], [22, -17], [22, 28]].forEach(([u, v], i) => i ? g.lineTo(X(u), Y(v)) : g.moveTo(X(u), Y(v))); g.stroke(); }); }
      if (L.head === 'hood') {
        if (L.hoodMask) { // Doom: riveted iron mask filling the hood
          const mg = g.createLinearGradient(X(-20), 0, X(20), 0); mg.addColorStop(0, shade(L.skin, -.35)); mg.addColorStop(.45, shade(L.skin, .25)); mg.addColorStop(1, shade(L.skin, -.25));
          g.fillStyle = mg; g.fillRect(...R(-24, -20, 48, 52));
          g.fillStyle = 'rgba(0,0,0,.55)'; [-10, 10].forEach(u => g.fillRect(...R(u - 7, -8, 14, 6)));
          g.fillStyle = shade(L.skin, .4); g.fillRect(...R(-1.5, -4, 3, 14));
          g.fillStyle = ink; for (let i = -3; i <= 3; i++) g.fillRect(...R(i * 3.4 - .8, 16, 1.6, 8));
          g.fillStyle = shade(L.skin, .5); [[-17, -13], [17, -13], [-17, 4], [17, 4], [-17, 22], [17, 22]].forEach(([u, v]) => { g.beginPath(); g.arc(X(u), Y(v), 1.3 * U, 0, 7); g.fill(); });
          g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = .8 * U; g.strokeRect(...R(-20, -16, 40, 44)); g.beginPath(); g.moveTo(X(-20), Y(12)); g.lineTo(X(20), Y(12)); g.stroke();
        } else { g.fillStyle = col(L.skin || '#ddd'); g.fillRect(...R(-18, -14, 36, 40)); g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(...R(-18, -14, 36, 6));
          if (L.wrinkles) { g.strokeStyle = 'rgba(70,40,40,.6)'; g.lineWidth = .8 * U; [[-14, 2, -6, 6], [14, 2, 6, 6], [-10, 12, -4, 20], [10, 12, 4, 20], [-12, -6, -4, -4], [12, -6, 4, -4]].forEach(([a, b, c, d]) => { g.beginPath(); g.moveTo(X(a), Y(b)); g.lineTo(X(c), Y(d)); g.stroke(); }); } }
      }
      if (L.maskOpenJaw) { g.fillStyle = col(L.maskOpenJaw); g.fillRect(...R(-16, 8, 32, 22)); }
      if (L.webLines) { g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1.1 * U; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; g.beginPath(); g.moveTo(X(0), Y(2)); g.lineTo(X(Math.cos(a) * 46), Y(2 + Math.sin(a) * 46)); g.stroke(); } [8, 16, 25, 34].forEach(r => { g.beginPath(); for (let i = 0; i <= 12; i++) { const a = i / 12 * 6.2832, rr = r * (i % 1 ? 1 : .93); const px = X(Math.cos(a) * rr), py = Y(2 + Math.sin(a) * rr); i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); }); }
      if (L.tattoo) { g.strokeStyle = col(L.tattoo); g.lineWidth = 3.5 * U; g.lineCap = 'square'; [[-26, -24, -14, -8], [0, -30, 0, -16], [26, -24, 14, -8], [-26, 6, -12, 12], [26, 6, 12, 12], [0, 16, 0, 30]].forEach(([a, b, c, d]) => { g.beginPath(); g.moveTo(X(a), Y(b)); g.lineTo(X(c), Y(d)); g.stroke(); }); }
      if (L.marks) { g.fillStyle = col(L.marks); [-1, 1].forEach(s => { g.fillRect(...R(s * 14 - 7, 4, 14, 3)); g.fillRect(...R(s * 14 - 7, 10, 14, 3)); }); }
      if (L.whiskers) { g.fillStyle = '#3a2516'; [-1, 1].forEach(s => { for (let i = 0; i < 3; i++) g.fillRect(...R(s * 20 - 7, 4 + i * 5, 14, 2)); }); }
      if (L.chin) { g.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i < 5; i++) g.fillRect(...R(-10 + i * 5, 16, 2, 12)); }
      if (L.maskLower) { g.fillStyle = col(L.maskLower); g.fillRect(0, Y(4), S, S - Y(4)); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(...R(-2, 6, 4, 6)); }
      if (L.maskEyes) { g.fillStyle = col(L.maskEyes); g.fillRect(0, Y(-14), S, 14 * U); }
      if (L.eyePatch) { g.fillStyle = col(L.eyePatch); g.fillRect(...R(2, -14, 22, 16)); }
      if (isFace && !L.maskLower) { // nose shadow
        g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(...R(-1.5, 1, 3, 6)); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(...R(-3, 6.5, 6, 1.4));
      }
      paintEyes(g, false);
      // acting variants (power-up lines): eye centres per eye style, so a lid or tint lands on the eye that is drawn
      const EC = st === 'lens' ? [[-12, -5, 24, 15]] : st === 'big' ? [[-12, -4, 20, 18]] : [[-11, -6.5, 17, 14]], eyes = u0 => [[-Math.abs(u0[0]), u0[1], u0[2], u0[3]], [Math.abs(u0[0]), u0[1], u0[2], u0[3]]];
      const lidCol = (L.head === 'cowl' || openHelm) && L.skin ? L.skin : base, lid = ([u, v, w, h]) => { g.fillStyle = col(lidCol); g.fillRect(...R(u - w / 2, v - h / 2 - 1, w, h + 2)); g.strokeStyle = st === 'lens' ? '#ffffff' : ink; g.lineWidth = 1.9 * U; g.lineCap = 'round';
        g.beginPath(); g.arc(X(u), Y(v - 4), (w * .36) * U, .2 * Math.PI, .8 * Math.PI); g.stroke(); };
      if (L._closed || L._wink) eyes(EC[0]).forEach((e, i) => { if (L._closed || i === 1) lid(e); });
      if (L._pain && !L._closed) eyes(EC[0]).forEach(([u, v, w, h]) => {   // anime pain face: eyes squeezed shut as > <
        g.fillStyle = col(lidCol); g.fillRect(...R(u - w / 2, v - h / 2 - 1, w, h + 2)); g.strokeStyle = st === 'lens' ? '#ffffff' : ink; g.lineWidth = 2.1 * U; g.lineCap = 'round'; g.lineJoin = 'round';
        const d = u < 0 ? 1 : -1; g.beginPath(); g.moveTo(X(u - d * w * .32), Y(v - h * .3)); g.lineTo(X(u + d * w * .3), Y(v)); g.lineTo(X(u - d * w * .32), Y(v + h * .3)); g.stroke(); });
      if (L._tint && !L._closed && (st === 'dot' || st === 'sharingan' || st === 'ripple')) eyes(EC[0]).forEach(([u, v]) => { if ((L._wink || L._one) && u > 0) return;
        g.fillStyle = L._tint; g.beginPath(); g.ellipse(X(u), Y(v), 3.8 * U * 1.12, 4.6 * U * 1.32, 0, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.fillRect(...R(u - 3, v - 3.3, 2.2, 2.2)); });
      if (L.scarBrow && !L._mark) { g.fillStyle = L.scarBrow; g.strokeStyle = shade(L.scarBrow, -.3); g.lineWidth = .5 * U; g.beginPath(); g.ellipse(X(20), Y(-20), 5 * U, 4 * U, .4, 0, 7); g.fill(); g.stroke(); }   // Tanjiro's burn scar, before the Mark
      if (L._mark) { g.fillStyle = L._mark; g.strokeStyle = shade(L._mark, -.45); g.lineWidth = .7 * U; markPath(g); }
      if (isFace && !L.blindfold && !L.maskEyes && st !== 'big') { // angled brows: inner ends low = determined
        g.fillStyle = col(browCol); [-11, 11].forEach(u => { g.save(); g.translate(X(u), Y(-16)); const br = L._brow === 'angry' ? .42 : L._brow === 'pain' ? -.32 : .2; g.translate(0, (L._brow === 'pain' ? -2.5 : L._brow === 'angry' ? 1.2 : 0) * U); g.rotate(u < 0 ? br : -br); g.fillRect(-7.5 * U, -1.7 * U, 15 * U, 3.4 * U); g.restore(); });
      }
      if (L.closedEye) { const u = L.closedEye === 'left' ? 11 : -11; g.fillStyle = col(base); g.fillRect(...R(u - 8, -14, 16, 14)); g.strokeStyle = ink; g.lineWidth = 1.6 * U; g.beginPath(); g.moveTo(X(u - 6), Y(-6)); g.lineTo(X(u + 6), Y(-6)); g.stroke(); }   // Zoro: left eye shut since the timeskip
      if (L.scarEye === 1) { g.strokeStyle = '#8a1f24'; g.lineWidth = 1.4 * U; g.beginPath(); g.moveTo(X(11), Y(-21)); g.lineTo(X(12), Y(4)); g.stroke(); }   // one vertical scar through the left eye (Kakashi, Zoro)
      if (L.tearLines) { g.strokeStyle = 'rgba(60,30,40,.75)'; g.lineWidth = 1 * U; [-1, 1].forEach(s => { g.beginPath(); g.moveTo(X(s * 6), Y(-2)); g.lineTo(X(s * 8), Y(7)); g.stroke(); }); }   // Itachi's tear-trough lines
      if (L.thirdEye) { g.fillStyle = '#d4101f'; g.beginPath(); g.ellipse(X(0), Y(-20), 3.6 * U, 2.6 * U, 0, 0, 7); g.fill(); g.strokeStyle = ink; g.lineWidth = .4 * U; [1, 1.8, 2.6].forEach(r => { g.beginPath(); g.arc(X(0), Y(-20), r * U, 0, 7); g.stroke(); }); g.fillStyle = ink; g.beginPath(); g.arc(X(0), Y(-20), .6 * U, 0, 7); g.fill(); }   // Rinne Sharingan
      if (L.eyePatch2) { g.fillStyle = col(L.eyePatch2); g.fillRect(...R(-24, -14, 22, 16)); }
      if (L.facePaint) { g.fillStyle = col(L.facePaint); g.beginPath(); g.moveTo(X(-6), Y(-24)); g.lineTo(X(6), Y(-24)); g.lineTo(X(0), Y(-14)); g.fill(); [-1, 1].forEach(s => { g.beginPath(); g.moveTo(X(s * 14), Y(-2)); g.lineTo(X(s * 22), Y(0)); g.lineTo(X(s * 16), Y(6)); g.fill(); }); }   // Ahsoka's white face markings
      if (L.scarEye && L.scarEye !== 1) { g.strokeStyle = '#8a1f24'; g.lineWidth = 1.2 * U; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(X(7 + i * 3), Y(-20)); g.lineTo(X(9 + i * 3), Y(3)); g.stroke(); } }
      if (L.scarUnder) { g.strokeStyle = '#6b2a20'; g.lineWidth = .9 * U; g.beginPath(); g.moveTo(X(6), Y(2.5)); g.lineTo(X(16), Y(2.5)); g.stroke(); for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(X(8 + i * 3), Y(1)); g.lineTo(X(8 + i * 3), Y(4)); g.stroke(); } }
      if (L.blindfold) { g.fillStyle = col(L.blindfold); g.fillRect(0, Y(-14), S, 16 * U); }
      if (L.fangs) { // Venom: huge toothy maw and tongue
        g.fillStyle = ink; g.beginPath(); g.ellipse(X(0), Y(16), 22 * U, 9 * U, 0, 0, 7); g.fill();
        g.fillStyle = '#c8304a'; g.beginPath(); g.ellipse(X(4), Y(20), 7 * U, 4 * U, .2, 0, 7); g.fill();
        g.fillStyle = '#ffffff'; for (let i = 0; i < 9; i++) { const u = -19 + i * 4.75, top = 16 - 8.2 * Math.sqrt(Math.max(0, 1 - (u / 22) ** 2)), bot = 16 + 8.2 * Math.sqrt(Math.max(0, 1 - ((u + 2.4) / 22) ** 2));
          g.beginPath(); g.moveTo(X(u - 2), Y(top)); g.lineTo(X(u + 2), Y(top)); g.lineTo(X(u), Y(top + 6)); g.fill(); g.beginPath(); g.moveTo(X(u + .4), Y(bot)); g.lineTo(X(u + 4.4), Y(bot)); g.lineTo(X(u + 2.4), Y(bot - 5.5)); g.fill(); }
      }
      else if (L.grin) { g.fillStyle = '#b5121b'; g.beginPath(); g.moveTo(X(-17), Y(9)); g.quadraticCurveTo(X(0), Y(24), X(17), Y(9)); g.quadraticCurveTo(X(0), Y(17), X(-17), Y(9)); g.fill(); g.fillStyle = '#fff'; g.fillRect(...R(-9, 12.5, 18, 2)); }
      else if ((isFace || L.head === 'cowl') && !L.maskLower && L._mouth === 'shout') {   // battle cry: wide open mouth with tongue
        g.fillStyle = '#3a0c12'; g.beginPath(); g.moveTo(X(-8), Y(11)); g.quadraticCurveTo(X(0), Y(9), X(8), Y(11)); g.quadraticCurveTo(X(7), Y(24), X(0), Y(24.5)); g.quadraticCurveTo(X(-7), Y(24), X(-8), Y(11)); g.fill();
        g.fillStyle = '#d24a5a'; g.beginPath(); g.ellipse(X(0), Y(21.5), 4.6 * U, 2.4 * U, 0, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.fillRect(...R(-6, 11, 12, 2)); }
      else if ((isFace || L.head === 'cowl') && !L.maskLower && L._mouth === 'smile') {   // big open grin (D shape)
        g.fillStyle = '#3a0c12'; g.beginPath(); g.moveTo(X(-10), Y(11)); g.lineTo(X(10), Y(11)); g.quadraticCurveTo(X(9), Y(21), X(0), Y(21.5)); g.quadraticCurveTo(X(-9), Y(21), X(-10), Y(11)); g.fill();
        g.fillStyle = '#ffffff'; g.fillRect(...R(-9, 11, 18, 2.6)); g.fillStyle = '#d24a5a'; g.beginPath(); g.ellipse(X(0), Y(19), 4.5 * U, 2 * U, 0, 0, 7); g.fill(); }
      else if ((isFace || L.head === 'cowl') && !L.maskLower && L._mouth === 'grit') {   // clenched teeth (pain / strain)
        g.fillStyle = '#ffffff'; g.fillRect(...R(-8, 12, 16, 5)); g.strokeStyle = '#3a0c12'; g.lineWidth = 1.2 * U; g.strokeRect(...R(-8, 12, 16, 5));
        g.lineWidth = .7 * U; g.beginPath(); g.moveTo(X(-8), Y(14.5)); g.lineTo(X(8), Y(14.5)); for (let i = -1; i <= 1; i++) { g.moveTo(X(i * 4), Y(12)); g.lineTo(X(i * 4), Y(17)); } g.stroke(); }
      else if ((isFace || openHelm) && !L.maskLower && !L.beard) { g.fillStyle = 'rgba(70,20,26,.9)'; g.fillRect(...R(-6, 13.5, 12, 2.2)); g.fillRect(...R(-7.5, 14.6, 2, 1.6)); g.fillRect(...R(5.5, 14.6, 2, 1.6)); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(...R(-4, 17, 8, 1.4)); }
      bevel(g, S, .5);
    });
    const glows = st !== 'none' && ['glow', 'visor', 'tvisor', 'sharingan', 'ripple'].includes(st);
    const tintGlow = L._tint && !L._closed;
    const emissiveMap = glows || tintGlow || L._mark ? canvasTex(S, g => { g.fillStyle = '#000'; g.fillRect(0, 0, S, S); if (glows && !L._closed) paintEyes(g, true);
      if (L._mark) { g.fillStyle = '#a01020'; g.strokeStyle = '#000'; g.lineWidth = 0; g.shadowColor = '#ff2030'; g.shadowBlur = 18; markPath(g); g.shadowBlur = 0; }
      if (tintGlow) { const cs = st === 'lens' ? [[-12, -5], [12, -5]] : [[-11, -6.5], [11, -6.5]]; g.fillStyle = L._tint; g.shadowColor = L._tint; g.shadowBlur = 30; cs.forEach(([u, v]) => { if ((L._wink || L._one) && u > 0) return; g.beginPath(); g.ellipse(X(u), Y(v), 4.6 * U, 5.4 * U, 0, 0, 7); g.fill(); }); } }) : null;
    return { map, emissiveMap };
  }
  function chestTexture(L) {
    const S = 512, base = col(L.torso);
    const em = L.emblem, bare = L.skin && L.torso === L.skin;
    const k = S / 80, cx = S / 2, cy = S * .36;
    return canvasTex(S, g => {
      g.fillStyle = base; g.fillRect(0, 0, S, S);
      // cloth / muscle form: pec line + abs on bare chests, a soft centre seam and side shading on suits
      const sg = g.createLinearGradient(0, 0, S, 0); sg.addColorStop(0, 'rgba(0,0,0,.18)'); sg.addColorStop(.25, 'rgba(0,0,0,0)'); sg.addColorStop(.75, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,.18)'); g.fillStyle = sg; g.fillRect(0, 0, S, S);
      if (L.openShirt) { // open vest over a bare chest (Luffy)
        g.fillStyle = col(L.openShirt); g.beginPath(); g.moveTo(S * .28, 0); g.lineTo(S * .72, 0); g.lineTo(S * .62, S); g.lineTo(S * .38, S); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = S * .012; g.stroke();
      }
      if (bare || L.openShirt) {
        g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = S * .012; g.lineCap = 'round';
        if (!L.openShirt) { g.beginPath(); g.moveTo(S * .14, S * .42); g.quadraticCurveTo(S * .32, S * .5, S * .5, S * .42); g.quadraticCurveTo(S * .68, S * .5, S * .86, S * .42); g.stroke(); }
        g.beginPath(); g.moveTo(cx, S * .2); g.lineTo(cx, S * .95); g.stroke();
        for (let i = 0; i < 3; i++) { const y = S * (.58 + i * .12); g.beginPath(); g.moveTo(cx - S * .1, y); g.lineTo(cx + S * .1, y); g.stroke(); }
      } else { g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = S * .008; g.beginPath(); g.moveTo(cx, S * .55); g.lineTo(cx, S); g.stroke(); }
      if (L.scarX) { g.strokeStyle = '#8a3324'; g.lineWidth = S * .018; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - S * .1, S * .2); g.lineTo(cx + S * .1, S * .5); g.moveTo(cx + S * .1, S * .2); g.lineTo(cx - S * .1, S * .5); g.stroke(); }
      if (L.webLines) { g.strokeStyle = 'rgba(0,0,0,.42)'; g.lineWidth = S * .006; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * S, cy + Math.sin(a) * S); g.stroke(); } [.1, .2, .32, .46, .62].forEach(r => { g.beginPath(); g.arc(cx, cy, r * S, 0, 7); g.stroke(); }); }
      if (L.clouds) cloud(g, S * .3, S * .7, 14, L.clouds);
      if (L.chestBox) { const q = k * 1.1; g.fillStyle = '#2a2a33'; g.fillRect(cx - 16 * q, cy - 8 * q, 32 * q, 22 * q); g.strokeStyle = '#9aa3b5'; g.lineWidth = q; g.strokeRect(cx - 16 * q, cy - 8 * q, 32 * q, 22 * q); ['#ff3b3b', '#38f2ff', '#2cff6a'].forEach((c, i) => { g.fillStyle = c; g.fillRect(cx - 12 * q + i * 9 * q, cy - 2 * q, 6 * q, 6 * q); }); g.fillStyle = '#c7ccd6'; for (let i = 0; i < 4; i++) g.fillRect(cx - 12 * q + i * 7 * q, cy + 8 * q, 4 * q, 3 * q); }
      if (L.kanji) { // gi kanji patch (left chest)
        const x = S * .7, y = S * .3, r = S * .1; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#111'; g.lineWidth = S * .012; g.stroke(); g.lineWidth = S * .016; g.lineCap = 'square';
        g.beginPath(); g.moveTo(x - r * .55, y - r * .45); g.lineTo(x - r * .55, y + r * .5); g.moveTo(x - r * .8, y - r * .1); g.lineTo(x - r * .3, y - r * .1); g.moveTo(x - r * .1, y - r * .5); g.lineTo(x + r * .6, y - r * .5); g.moveTo(x + r * .25, y - r * .5); g.lineTo(x + r * .25, y + r * .1); g.moveTo(x - r * .1, y + r * .1); g.lineTo(x + r * .6, y + r * .1); g.rect(x, y + r * .25, r * .5, r * .35); g.stroke();
      }
      if (em && em.shape && em.shape !== 'none') {
        g.save(); g.translate(cx, cy); g.scale(k, k); if (em.glow) { g.shadowColor = em.color; g.shadowBlur = 16; }
        const P = pts => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); };
        g.strokeStyle = '#07060f'; g.lineWidth = 1.4; g.lineJoin = 'round';
        if (em.shape === 'circle') { g.fillStyle = em.color; g.beginPath(); g.arc(0, 0, 17, 0, 7); g.fill(); g.stroke(); g.fillStyle = em.fill || em.color; g.beginPath(); g.arc(0, 0, 12, 0, 7); g.fill(); if (em.glow) { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill(); } }
        if (em.shape === 'bolt') { g.fillStyle = em.fill || '#ffffff'; g.beginPath(); g.arc(0, 0, 17, 0, 7); g.fill(); g.strokeStyle = em.color; g.lineWidth = 3; g.stroke(); g.fillStyle = em.color; P([4, -15, -8, 2, -1, 2, -5, 15, 8, -3, 1, -3]); g.fill(); g.strokeStyle = '#07060f'; g.lineWidth = 1; g.stroke(); }
        if (em.shape === 'diamond') { g.fillStyle = em.color; P([0, 24, 27, -4, 18, -16, -18, -16, -27, -4]); g.fill(); g.stroke(); if (em.fill) { g.fillStyle = em.fill; P([0, 17, 20, -4, 14, -12, -14, -12, -20, -4]); g.fill(); }
          if (em.letter) { g.fillStyle = em.color; g.font = '26px Anton, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(em.letter, 0, 1); } }
        if (em.shape === 'oval') { g.fillStyle = em.color; g.beginPath(); g.ellipse(0, 0, 28, 16, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = em.fill || '#000';
          g.beginPath(); g.moveTo(-22, -2); g.quadraticCurveTo(-14, -12, -10, -4); g.lineTo(-5, -11); g.lineTo(-2, -5); g.lineTo(2, -5); g.lineTo(5, -11); g.lineTo(10, -4); g.quadraticCurveTo(14, -12, 22, -2); g.quadraticCurveTo(12, 2, 8, 10); g.quadraticCurveTo(3, 4, 0, 11); g.quadraticCurveTo(-3, 4, -8, 10); g.quadraticCurveTo(-12, 2, -22, -2); g.fill(); }
        if (em.shape === 'v') { g.fillStyle = em.color; P([-28, -14, -14, -14, 0, 8, 14, -14, 28, -14, 0, 22]); g.fill(); g.stroke(); }
        if (em.shape === 'star') { g.fillStyle = em.color; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 8 : 19, a = i / 10 * 6.2832 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); }
        if (em.shape === 'spider') { g.fillStyle = em.color; g.strokeStyle = em.color; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.ellipse(0, -5, 4, 5, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(0, 6, 5, 8, 0, 0, 7); g.fill();
          for (let i = 0; i < 4; i++) [-1, 1].forEach(s => { g.beginPath(); g.moveTo(0, -4 + i * 3); g.lineTo(s * 12, -10 + i * 6); g.lineTo(s * 18, -16 + i * 11); g.stroke(); }); }
        g.restore();
      }
      bevel(g, S, .5);
    });
  }
  function cloud(g, x, y, k, c) { g.fillStyle = c; g.strokeStyle = '#fff'; g.lineWidth = k * .8; g.beginPath(); g.arc(x - 2 * k, y, 2.2 * k, 0, 7); g.arc(x + 1 * k, y - 1.4 * k, 2.6 * k, 0, 7); g.arc(x + 3.6 * k, y + .3 * k, 2 * k, 0, 7); g.fill(); g.stroke(); }
  const checkTex = (a, b, nx, ny) => canvasTex(256, g => { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { g.fillStyle = col((i + j) % 2 ? a : b); g.fillRect(i * 256 / nx, j * 256 / ny, 256 / nx + 1, 256 / ny + 1); } });   // ichimatsu checks (Tanjiro's haori)
  const cloudTex = (base, c) => canvasTex(128, g => { g.fillStyle = col(base); g.fillRect(0, 0, 128, 128); cloud(g, 40, 40, 5, c); cloud(g, 92, 96, 5, c); });

  // ---------- build a fighter ----------
  function build(F) {
    const L = F.look, bulk = L.bulk || 1;
    const tw = 64 * bulk, td = 38 * bulk, th = 100, aw = 25 * bulk, lw = 30 * bulk;   // anime proportions: long legs (HIP), slim limbs
    const root = new T3.Group(), roll = new T3.Group(), body = new T3.Group();
    root.add(roll); roll.add(body); roll.position.y = 150; body.position.y = -150;
    const stub = (L.small || 1) < .7, l1 = stub ? 50 : 82, l2 = stub ? 52 : 84;                      // tiny characters (Grogu) keep stubby legs
    const R = { root, roll, body, L, bulk, tw, td, th, parts: {}, hip: l1 + l2 };
    const C = k => col(L[k] || '#888888');
    // torso (front = +x)
    const chestTex = chestTexture(L);
    const torsoMat = toon(C('torso')), front = toon('#ffffff', { map: chestTex });
    const torso = new T3.Group(); body.add(torso); R.torso = torso;
    const tb = box(td, th, tw, [front, torsoMat, torsoMat, torsoMat, torsoMat, torsoMat], 3.2, .4, .1, .24); tb.position.y = -th / 2; torso.add(tb);   // V-shaped chest → narrow waist
    torso.add(at(box(td * .92, 30, tw * .8, toon(C('leg')), 3, .46), 0, -th + 4, 0));                        // pelvis joins the legs smoothly
    [-1, 1].forEach(sz => torso.add(at(box(aw * 1.35, aw * 1.25, aw * 1.35, torsoMat, 3, .5), 0, -10, sz * (tw / 2 + aw * .3))));   // rounded shoulders
    const neckCol = L.head === 'face' || L.head === 'alien' || L.head === 'cowl' ? (L.skin || C('torso')) : (L.headColor || C('torso'));
    torso.add(at(box(17 * bulk, 24, 17 * bulk, toon(neckCol), 2.6, .5), 0, 8, 0));
    if (L.torso2 && L.torso2 !== L.torso) [-1, 1].forEach(sz => torso.add(at(box(td + 8, 16, 24 * bulk, toon(L.torso2)), 0, -6, sz * (tw / 2 - 6))));
    if (L.belt) { torso.add(at(box(td + 4, 12, tw + 4, toon(L.belt), 2), 0, -th + 10, 0)); torso.add(at(box(4, 10, 14, toon(shade(L.belt, .35)), 1.6), td / 2 + 3, -th + 10, 0));
      if (L.pouches) [-1, 1].forEach(sz => [0, 1, 2].forEach(i => torso.add(at(box(8, 12, 9, toon(shade(L.belt, -.15)), 1.6), td / 2 + 4, -th + 8, sz * (14 + i * 10))))); }
    if (L.collar) torso.add(at(box(td + 10, 12, tw * .8, toon(L.collar), 2), 0, -4, 0));
    if (L.cloak) { // open long coat: back + side panels and tails
      const cm = L.clouds ? toon('#ffffff', { map: cloudTex(L.cloak, L.clouds) }) : L.check ? toon('#ffffff', { map: checkTex(L.cloak, L.check, 4, 4) }) : toon(L.cloak);
      torso.add(at(box(6, th + 6, tw + 10, cm, 2.5), -td / 2 - 3, -th / 2, 0));
      [-1, 1].forEach(sz => torso.add(at(box(td + 6, th + 6, 6, cm, 2.5), 0, -th / 2, sz * (tw / 2 + 4))));
      R.tails = [];
      [[-td / 2 - 3, 0, tw + 8], [0, 1, 0]].forEach(() => {});
      const tail = new T3.Group(); tail.position.set(-td / 2 - 2, -th, 0); torso.add(tail); R.tails.push(tail);
      let p = tail; for (let i = 0; i < 3; i++) { const seg = new T3.Group(); seg.position.y = i ? -30 : 0; p.add(seg); seg.add(at(box(5, 30, tw + 8, cm, 2.2), 0, -15, 0)); R.tails.push(seg); p = seg; }
    }
    if (L.cape) {
      const cm = toon(L.cape); const cape = new T3.Group(); cape.position.set(-td / 2 - 4, -4, 0); torso.add(cape); R.cape = [];
      let p = cape; for (let i = 0; i < (L.capeLen || 5); i++) { const seg = new T3.Group(); seg.position.y = i ? -32 : 0; p.add(seg); seg.add(at(box(4, 32, tw * 1.12, cm, 2.2), 0, -16, 0)); R.cape.push(seg); p = seg; }
    }
    // head
    const head = new T3.Group(); head.position.y = 36; head.scale.setScalar(.8); torso.add(head); R.head = head;
    buildHead(R, head, L);
    // limbs: group pivot, upper box, child pivot, lower box, end
    const limb = (len1, len2, w, mat, endMat, endSize) => {
      const p1 = new T3.Group(), s1 = at(box(w * 1.06, len1 + 10, w * 1.06, mat, 3.2, .5, .16), 0, -len1 / 2, 0); p1.add(s1);       // muscle tapers to the joint
      const p2 = new T3.Group(), s2 = at(box(w * .98, len2 + 10, w * .98, mat, 3.2, .5, .3), 0, -len2 / 2, 0); p2.position.y = -len1; p1.add(p2); p2.add(s2);
      p2.add(box(w * .9, w * .9, w * .9, mat, 2.6, .5));                                                                               // smooth elbow / knee
      const end = new T3.Group(); end.position.y = -len2; p2.add(end);
      if (endMat) end.add(at(box(endSize * .92, endSize * 1.05, endSize * .86, endMat, 3, .44), 0, -endSize * .25, 0));
      return { p1, p2, end, s1, s2, len1, len2 };
    };
    R.legs = [1, -1].map(sz => { const l = limb(l1, l2, lw, toon(C('leg')), null, 0); l.p1.position.set(0, R.hip, sz * (lw / 2 + 2)); body.add(l.p1);
      l.end.add(at(box(44, 17, lw * .92, toon(C('foot')), 3, .45, 0, .1), 9, -3, 0)); if (L.knee) l.p2.add(at(box(8, 14, lw * .7, toon(L.knee), 2), lw / 2 + 3, 0, 0)); return l; });
    R.arms = [1, -1].map(sz => { const a = limb(58, 60, aw, L.check ? toon('#ffffff', { map: checkTex(L.cloak, L.check, 2, 3) }) : toon(C('arm')), toon(C('hand')), 23 * bulk); a.p1.position.set(0, -10, sz * (tw / 2 + aw / 2 + 2)); torso.add(a.p1); return a; });
    R.wpn = [];
    if (L.weapon) buildWeapon(R, R.arms[0].end, L.weapon, 0);
    if (L.weapon2) buildWeapon(R, R.arms[1].end, L.weapon2, 1);
    R.grip2h = L.grip === 'two' ? 24 : L.grip === 'staff' ? 46 : 0;          // off hand on the hilt: 22 below the lead hand, or across a saberstaff's centre
    if (L.mouthSword) {   // Zoro's Wado Ichimonji: white-wrapped hilt clenched in the teeth, blade out to the side
      const ms = new T3.Group(); ms.rotation.set(Math.PI / 2 - .12, 0, -.1); ms.position.set(33, -15, 0); R.head.add(ms); R.mouthSword = ms;
      ms.add(at(box(7, 30, 7, toon('#f4f2ec'), 2), 0, 14, 0)); ms.add(at(box(9, 4, 18, toon('#c9a441'), 1.5), 0, -2, 0));
      curvedBlade(ms, 136, 10, 4, toon(col(L.mouthSword.color || '#e6ecff')), -5, .03); }
    if (L.gauntlet) ['#ffd23f', '#ff3b3b', '#2f6bff', '#a855f7', '#2cff6a', '#ff8a1f'].forEach((c, i) => R.arms[1].end.add(at(box(5, 6, 5, flat(c), 1.2), 14 * bulk, -2 - (i % 3) * 7, -8 + Math.floor(i / 3) * 14)));
    if (L.hand && L.arm && L.hand !== L.arm && L.hand !== L.skin) R.arms.forEach(a => a.p2.add(at(box(aw * 1.12, 10, aw * 1.12, toon(L.hand), 2, .45), 0, -52, 0))); // glove cuffs
    if (L.foot && L.leg && L.foot !== L.leg && !L.shorts) R.legs.forEach(l => l.p2.add(at(box(lw * 1.1, 10, lw * 1.1, toon(L.foot), 2, .45), 0, -68, 0)));   // boot tops
    // ---- canon details (character audit) ----
    if (L.shorts) R.legs.forEach(l => { const sk = toon(L.skin || '#f2c39b'), lm = l.s2.material; l.p2.children.forEach(o => { if (o.isMesh && o.material === lm) o.material = sk; });
      l.p2.add(at(box(lw * 1.14, 12, lw * 1.14, toon(L.shorts), 2, .45), 0, 2, 0)); });                          // knee-length shorts: bare shins + rolled cuff (Luffy, Hulk)
    if (L.noArm) { const a = R.arms[L.noArm === 'right' ? 0 : 1]; a.p2.visible = false; a.s1.scale.y = .42; a.s1.position.y = -14; R.noArm = L.noArm; }   // Shanks: left arm lost to the Sea King
    if (L.gauntlet) { const a = R.arms[1], gm = toon('#e0b33a'); a.end.add(at(box(23 * bulk * 1.02, 23 * bulk * 1.15, 23 * bulk * .95, gm, 3, .44), 0, -6, 0)); a.p2.add(at(box(aw * 1.2, 26, aw * 1.2, gm, 2.4, .45), 0, -46, 0)); }   // the Infinity Gauntlet: left hand only
    if (L.glove) { const a = R.arms[0], gm = toon(L.glove); a.end.add(at(box(23 * bulk * 1.02, 23 * bulk * 1.12, 23 * bulk * .92, gm, 3, .44), 0, -6, 0)); a.p2.add(at(box(aw * 1.1, 9, aw * 1.1, gm, 2, .45), 0, -54, 0)); }   // Luke: one black glove over the prosthetic right hand
    if (L.vambrace) R.arms.forEach(a => a.p2.add(at(box(aw * 1.22, 34, aw * 1.22, toon(L.vambrace), 2.4, .45), 0, -36, 0)));
    if (L.gauntletPlate) R.arms.forEach(a => { a.p2.add(at(box(aw * 1.3, 40, aw * 1.3, toon(L.gauntletPlate), 2.4, .45), 0, -36, 0)); a.end.add(at(box(10, 8, 23 * bulk, toon(shade(L.gauntletPlate, .25)), 1.6), 10, -10, 0)); });
    if (L.trunks) { const tm = toon(L.trunks); torso.add(at(box(td * .98, 26, tw * .86, tm, 3, .46), 0, -th + 2, 0)); R.legs.forEach(l => l.p1.add(at(box(lw * 1.1, 16, lw * 1.1, tm, 2, .45), 0, -6, 0))); }
    if (L.skirt) torso.add(at(box(td + 16, 34, tw + 20, toon(L.skirt), 3, .4, .12), 0, -th - 10, 0));
    if (L.tunic) torso.add(at(box(td + 10, 46, tw + 12, toon(L.tunic), 3, .4, .08), 0, -th - 16, 0));
    if (L.stripes) [0, 1, 2, 3].forEach(i => torso.add(at(box(3, 6, tw * .8, toon(i % 2 ? '#f4f4f8' : L.stripes), 0), td / 2 + 1.5, -th + 34 - i * 6, 0)));
    if (L.spikes) { const sm = toon(L.spikes), sp = (par, x, y, z, rx, rz, h) => { const k = spike(9, h, sm); k.position.set(x, y, z); k.rotation.set(rx, 0, rz); par.add(k); };
      [-1, 1].forEach(sz => { for (let i = 0; i < 3; i++) sp(torso, -6 + i * 8, 2, sz * (tw / 2 + aw * .5), sz * (.5 + i * .25), -.2, 30 - i * 4); sp(torso, -td / 2, -20 - sz * 0, sz * 12, 0, 1.6, 26); });
      R.arms.forEach(a => { sp(a.p2, -aw / 2, -26, 0, 0, 1.9, 24); sp(a.p2, -aw / 2, -44, 0, 0, 1.9, 20); sp(a.end, 10, -2, 0, 0, -.9, 14); });
      R.legs.forEach(l => sp(l.p2, lw / 2, 0, 0, 0, -1.4, 20)); for (let i = 0; i < 4; i++) sp(torso, -td / 2 - 2, -14 - i * 22, 0, 0, 1.7, 22); }   // Doomsday's bone spurs
    if (L.board) { const bm = toon(L.board); const b = at(box(170, 6, 52, bm, 3, .5, .3), 14, -12, 0); body.add(b); R.board = b; }   // Silver Surfer's board under the feet
    if (L.tail) { const tm = toon(L.tail); const t0 = new T3.Group(); t0.position.set(-td / 2, R.hip + 6, 0); body.add(t0); R.tail = []; let pt = t0;
      for (let i = 0; i < 5; i++) { const sg = new T3.Group(); sg.position.y = i ? -34 : 0; sg.rotation.z = i ? -.18 : 1.1; pt.add(sg); sg.add(at(box(22 - i * 3, 36, 22 - i * 3, tm, 2.6, .5), 0, -17, 0)); const k = spike(6, 14, toon(L.tailSpike || '#f2efe8')); k.position.set(-10 + i, -14, 0); k.rotation.z = 1.6; sg.add(k); R.tail.push(sg); pt = sg; } }
    if (L.sheathBack) [-1, 1].forEach(sz => { const g2 = new T3.Group(); g2.position.set(-td / 2 - 4, -36, 0); g2.rotation.x = sz * .75; torso.add(g2); g2.add(at(box(6, 120, 9, toon('#16161d'), 1.6), 0, 10, 0)); g2.add(at(box(7, 24, 7, toon('#c8102e'), 1.6), 0, 80, 0)); });
    // markers
    R.mk = {}; const mk = (name, parent, x, y, z) => { const o = new T3.Object3D(); o.position.set(x, y, z); parent.add(o); R.mk[name] = o; };
    mk('hand', R.arms[0].end, 0, -4, 0); mk('hand2', R.arms[1].end, 0, -4, 0); mk('chest', torso, td / 2, -30, 0); mk('head', head, 0, 0, 0); mk('center', body, 0, 100, 0);
    return R;
  }
  function buildHead(R, head, L) {
    const hs = 62, hh = 58;
    const { map, emissiveMap } = faceTextures(L);
    const baseCol = L.head === 'face' || L.head === 'alien' ? L.skin : L.head === 'hood' ? '#05040a' : L.headColor;
    const side = toon(baseCol);
    R.blackTex = R.blackTex || canvasTex(4, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 4, 4); });
    const frontMat = toon('#ffffff', { map, emissiveMap: emissiveMap || R.blackTex, emissive: new T3.Color('#ffffff') });   // always has an emissive slot so acting variants swap textures only
    R.faceMat = frontMat; R.faceBase = { map, emissiveMap: emissiveMap || R.blackTex }; R.faces = {};
    let hx = hs, hy = hh, hz = hs;
    if (L.head === 'dome') { hx = 70; hy = 66; hz = 70; }
    if (L.head === 'helmet') { hx = 64; hy = 64; hz = 62; }
    const top = L.head === 'face' || L.head === 'alien' ? toon((L.hair && L.hair.style !== 'bald' && L.hair.color) || baseCol) : side;
    head.add(box(hx, hy, hz, [frontMat, side, top, side, side, side], 3.2, .5, .08, .26));   // soft skull, tapered anime chin
    const hc = toon((L.hair && L.hair.color) || '#111'); R.hairMat = hc; R.hairBase = hc.color.clone();
    const hairStyle = (L.hair && L.hair.style) || 'bald';
    const topY = hy / 2;
    if (L.head === 'face' || L.head === 'alien') {
      if (['short', 'long', 'slick', 'antenna', 'spiky', 'spiky-up', 'flame', 'tilted', 'twintails', 'pigtails', 'curl', 'undercut'].includes(hairStyle)) { // cap + back block
        head.add(at(box(hx + 10, 34, hz + 10, hc, 3.2, .5), -3, topY - 5, 0));
        head.add(at(box(18, hy * .78, hz + 6, hc, 3.2, .5, 0, .1), -hx / 2 + 1, topY - hy * .34, 0));
        if (hairStyle !== 'slick' && hairStyle !== 'curl' && hairStyle !== 'undercut') head.add(at(box(10, 12, hz + 6, hc), hx / 2 - 2, topY - 6, 0)); // fringe
        if (hairStyle === 'undercut') [-1, 1].forEach(sz => head.add(at(box(12, 16, hz * .46, hc, 2), hx / 2 - 1, topY - 9, sz * hz * .25)));   // Levi: centre-parted fringe over a shaved undercut
      }
      if (hairStyle === 'swept') {   // Tanjiro: combed back off the forehead, rough spikes at the crown and nape, brighter tips
        const tip = toon(L.hair.tip || L.hair.color), lock = (x, y, z, rx, rz, r, h) => { const s = spike(r, h, hc); s.position.set(x, y, z); s.rotation.set(rx, 0, rz); head.add(s); const k = spike(r * .5, h * .5, tip, 0); k.position.y = h * .52; s.add(k); };
        head.add(at(box(hx * .84, 20, hz + 6, hc, 3.2, .5), -8, topY - 1, 0)); head.add(at(box(18, hy * .7, hz + 6, hc, 3.2, .5, 0, .1), -hx / 2 + 1, topY - hy * .3, 0));
        for (let i = 0; i < 5; i++) { const z = -26 + i * 13; lock(16, topY + 1, z, z * .02, .42 + .22 * (i % 2), 13, 44 + 8 * (i % 2)); lock(-10, topY + 7, z * .9, z * .022, .95 + .12 * (i % 2), 14, 50); lock(-hx / 2 - 2, topY - 14 - 6 * (i % 2), z * .85, z * .01, 1.75, 11, 34); } }
      if (hairStyle === 'long') { const g = new T3.Group(); g.position.set(-hx / 2 - 4, topY - 6, 0); head.add(g); g.add(at(box(14, 96, hz + 4, hc), 0, -48, 0)); R.longHair = g; }
      if (hairStyle === 'slick') head.add(at(box(8, 8, hz * .6, hc), hx / 2 - 4, topY + 6, 6));
      if (hairStyle === 'curl') { head.add(at(box(8, 8, hz * .6, hc), hx / 2 - 4, topY + 6, 0)); const c = spike(6, 18, hc); c.position.set(hx / 2 + 3, topY - 4, 4); c.rotation.z = -2.6; head.add(c); }   // Superman's spit curl
      if (hairStyle === 'twintails' || hairStyle === 'pigtails') { R.twin = []; [-1, 1].forEach(sz => { const g2 = new T3.Group(); g2.position.set(-hx / 2 + 2, topY - (hairStyle === 'pigtails' ? 4 : 12), sz * (hz / 2 + 2)); head.add(g2); R.twin.push(g2);
        const len = hairStyle === 'pigtails' ? 70 : 104; g2.add(at(box(14, len, 14, hc, 3, .5), -4, -len / 2, sz * 4)); g2.add(at(box(9, 6, 16, toon(hairStyle === 'pigtails' ? '#111116' : '#e6ecff'), 1.5), 0, 0, 0));
        if (L.hair.tips) g2.add(at(box(15, 22, 15, toon(L.hair.tips[sz < 0 ? 0 : 1]), 3, .5), -4, -len + 10, sz * 4)); }); }   // Frieren's twin tails / Harley's dyed pigtails
      if (hairStyle === 'spiky') for (let i = 0; i < 9; i++) { const a = -1.25 + i * .31, s = spike(18, 52, hc); s.position.set(-4 + Math.sin(a * .6) * 6, topY + 4, Math.sin(a) * 30); s.rotation.set(Math.sin(a) * .9, 0, -.35 + Math.cos(a) * .1); head.add(s); }
      if (hairStyle === 'spiky-up') for (let i = 0; i < 6; i++) { const z = -26 + i * 10.4, s = spike(16, 62 - Math.abs(i - 2.5) * 7, hc); s.position.set(0, topY + 6, z); s.rotation.x = (i - 2.5) * .08; head.add(s); }
      if (hairStyle === 'flame') for (let i = 0; i < 7; i++) { const z = -30 + i * 10, s = spike(18, 96 - Math.abs(i - 3) * 14, hc); s.position.set(-6, topY + 4, z); s.rotation.set((i - 3) * .07, 0, .22); head.add(s); }
      if (hairStyle === 'tilted') for (let i = 0; i < 5; i++) { const s = spike(18, 62, hc); s.position.set(-4, topY + 4, -22 + i * 11); s.rotation.z = 1.0 + i * .05; head.add(s); }
      if (hairStyle === 'antenna') [-10, 12].forEach((z, i) => { const s = spike(5, 70, hc); s.position.set(2, topY + 8, z); s.rotation.x = (i ? -1 : 1) * .25; head.add(s); });
      if (L.ears === 'long') [-1, 1].forEach(sz => { const s = spike(9, 50, toon(L.skin)); s.position.set(-4, 2, sz * hz / 2); s.rotation.x = sz * 1.35; head.add(s); });
      if (L.earrings) [-1, 1].forEach(sz => { const e = new T3.Group(); e.position.set(4, -13, sz * (hz / 2 + 3)); head.add(e); e.add(at(box(9, 19, 2.5, toon('#f7f3e8'), 1.4, .1), 0, -10, 0)); e.add(at(box(6, 6, 3.4, toon(L.earrings), 0, .5), 0, -7, 0)); e.add(at(box(7, 1.6, 3.4, toon(L.earrings), 0, 0), 0, -15, 0)); });   // hanafuda cards: a red sun over the hills
      if (L.smallHorns) [-1, 1].forEach(sz => { const k = spike(7, 26, toon(L.smallHorns)); k.position.set(4, topY + 2, sz * 14); k.rotation.set(sz * .25, 0, -.3); head.add(k); });
      if (L.beard) head.add(at(box(12, 22, hz * .9, toon(L.beard)), hx / 2 + 2, -hy / 2 + 6, 0));
      if (L.headband) { head.add(at(box(hx + 6, 10, hz + 6, toon(L.headband), 2), 0, 20, 0)); head.add(at(box(4, 14, 26, toon("#c7ccd6"), 2), hx / 2 + 4, 20, 0)); }   // forehead, above the brows (was over the eyes)
      if (L.tiara) { head.add(at(box(6, 8, hz * .9, toon(L.tiara), 2), hx / 2 + 2, 14, 0)); head.add(at(spike(5, 14, toon(L.tiara), 1.5), hx / 2 + 3, 18, 0)); }
      if (L.blindfold) { R.blindMesh = at(box(hx + 6, 16, hz + 6, toon(L.blindfold), 2), 0, 6, 0); head.add(R.blindMesh); }
      if (L.hat === 'straw') { head.add(at(box(128, 5, 128, toon('#f1cf6b'), 2.5), 0, topY + 4, 0)); head.add(at(box(64, 26, 64, toon('#f1cf6b'), 2.5), 0, topY + 18, 0)); head.add(at(box(66, 8, 66, toon('#c8102e'), 2), 0, topY + 10, 0)); }
    }
    if (L.head === 'cowl' || L.head === 'mask') {
      const hm = toon(L.headColor);
      if (L.ears === 'pointy') [-1, 1].forEach(sz => head.add(at(spike(8, 36, hm), -2, topY, sz * 18)));
      if (L.ears === 'small') [-1, 1].forEach(sz => head.add(at(spike(7, 18, hm), 0, topY, sz * 20)));
      if (L.ears === 'fins') [-1, 1].forEach(sz => { const s = spike(8, 50, hm); s.position.set(-8, 8, sz * hz / 2); s.rotation.x = sz * 1.0; s.rotation.z = .5; head.add(s); });
      if (L.horns) [-1, 1].forEach(sz => { const s = spike(6, 30, toon(L.horns)); s.position.set(-6, 12, sz * hz / 2); s.rotation.x = sz * 1.1; s.rotation.z = .6; head.add(s); });
    }
    if (L.head === 'hood') { const hm = toon(L.headColor); head.add(at(box(72, 80, 80, hm, 3.2, .5, 0, .06), -14, 4, 0));
      if (L.hoodMask) {
        [-1, 1].forEach(sz => head.add(at(box(10, 62, 10, hm, 2.4, .5), hx / 2 - 6, 0, sz * (hz * .37 + 6)))); head.add(at(box(14, 12, hz * .9, hm, 2.4, .5), hx / 2 - 6, topY - 2, 0)); }   // Doom: the hood frames a steel mask that stands proud of it
      else head.add(at(box(20, 14, 58, hm, 2.6, .5), hx / 2 - 8, topY + 4, 0)); }   // one soft hood shell framing the face
    if (L.head === 'dome') { const hm = toon(L.headColor); head.add(at(box(hx * .7, 22, hz + 22, hm, 2.6, .5), -hx * .2, -hy / 2 + 4, 0)); }   // Vader: helmet flares out at the back and sides, no brim
    if (L.head === 'helmet') head.add(at(box(14, hy * .8, hz + 2, toon(L.headColor)), -hx / 2 + 4, -2, 0));
    if (L.head === 'chainsaw') { const bar = box(16, 110, 12, toon('#c7ccd6')); bar.position.set(8, topY + 52, 0); head.add(bar); for (let i = 0; i < 9; i++) [-1, 1].forEach(s => { const tooth = spike(4, 9, flat('#07060f'), 0); tooth.position.set(8 + s * 9, topY + 6 + i * 11, 0); tooth.rotation.z = -s * Math.PI / 2; head.add(tooth); }); }
    if (L.faceHorns) {
      const fm = toon(L.faceHorns);
      if (L.montrals) { [-1, 1].forEach(sz => { const s = spike(12, 76, fm); s.position.set(-2, topY - 4, sz * 18); s.rotation.x = -sz * .12; head.add(s); }); head.add(at(box(12, 80, 18, fm), -hx / 2 - 6, -20, 10)); }
      else if (L.hair && L.hair.style === 'long') [-1, 1].forEach(sz => { // big curved horns built from 3 blocks each
        const g = new T3.Group(); g.position.set(-4, topY - 6, sz * 26); g.rotation.z = .35; head.add(g); let p = g;
        [[16, 30, .55], [13, 30, .25], [10, 28, -.3]].forEach(([w, h, r], i) => { const s = new T3.Group(); s.position.y = i ? h : 0; s.rotation.x = sz * r; p.add(s); s.add(at(box(w, h + 4, w, fm, 2.2), 0, h / 2, 0)); p = s; });   // out from the sides, then up and back
      });
      else for (let i = 0; i < 6; i++) { const a = -2.5 + i * .4, s = spike(5, 16, fm, 1.6); s.position.set(Math.cos(a) * 20, topY - 2, Math.sin(a) * 22); head.add(s); }
    }
  }
  // Weapons hang off a WRIST pivot under the fist: the blade leaves the grip at an angle the pose controller sets every frame
  // (rest / guard / wind-up / extension, plus drag), instead of being a rigid extension of the forearm.
  const BLADE_LEN = { saber: 170, katana: 150, sword: 150, cleaver: 195, dagger: 70, kanabo: 195, axe: 125, staff: 172, tensa: 172, chokuto: 150, odm: 168, saberstaff: 184 };
  const GRIPPED = new Set(['saber', 'katana', 'sword', 'cleaver', 'dagger', 'kanabo', 'axe', 'staff', 'tensa', 'chokuto', 'odm', 'saberstaff']);
  function curvedBlade(g, len, w, d, mat, y0, sori) {   // katana-style blade with a gentle curve (sori): 4 segments, each turned a little
    let parent = g, segL = len / 4; const root = new T3.Group(); root.position.y = y0; parent.add(root); parent = root;
    for (let i = 0; i < 4; i++) { const sg = new T3.Group(); sg.position.y = i ? -segL : 0; sg.rotation.z = i ? sori : 0; parent.add(sg);
      sg.add(at(box(w * (1 - i * .06), segL + 2, d, mat, 1.2), 0, -segL / 2, 0)); parent = sg; }
    const tip = new T3.Group(); tip.position.y = -segL; parent.add(tip); return tip;
  }
  // ---- hand props: the item a move is done with (data/attacks.js prop:x). Built on first use; the barrel or edge runs
  // along the forearm (-y from the wrist), so a gun points wherever the arm points ----
  function buildProp(R, type) {
    R.props = R.props || {}; if (R.props[type]) return R.props[type];
    const mk = (i) => { const g = new T3.Group(); R.arms[i].end.add(g); g.visible = false; return g; }, out = [];
    if (type === 'pistols') [0, 1].forEach(i => { const g = mk(i), steel = toon('#2b2f38'), dark = toon('#14161c');   // a pair of big semi-autos
      g.add(at(box(10, 22, 13, dark, 2), 0, 2, 0)); g.add(at(box(11, 52, 15, steel, 1.5), 0, -22, 6)); g.add(at(box(5, 10, 5, toon('#8a8f99'), .8), 0, -50, 6));
      g.add(at(box(9, 7, 4, dark, 1), 0, -4, -6)); out.push(g); });
    else if (type === 'grenade') { const g = mk(0), olive = toon('#4b5a2c'), steel = toon('#8a8f99');                   // a "bouquet": three grenades tied together
      [[0, -14, 0], [-9, -6, 6], [9, -6, 6]].forEach(([x, y, z]) => { const b = new T3.Mesh(new T3.SphereGeometry(8, 10, 8), olive); b.position.set(x, y, z); g.add(b); g.add(at(box(4, 5, 4, steel, .6), x, y + 9, z)); });
      g.add(at(box(14, 3, 3, toon('#ff4fa0'), .5), 0, 0, 3)); out.push(g); }
    else if (type === 'batarang') { const g = mk(0), m = toon('#1a1b22');
      g.add(at(box(36, 4, 10, m, 1), 0, -12, 0)); [-1, 1].forEach(sx => g.add(at(box(10, 3, 9, m, .8), sx * 20, -8, 0))); out.push(g); }
    else if (type === 'popgun' || type === 'glovegun') { const g = mk(0), big = type === 'glovegun';                    // cartoon gun: fat barrel, a glove or a flag at the muzzle
      g.add(at(box(10, 20, 12, toon('#2a1838'), 1.5), 0, 2, 0)); g.add(at(box(16, big ? 70 : 50, 16, toon(big ? '#6a2bd6' : '#ff2b5c'), 1.5), 0, big ? -32 : -24, 5));
      if (big) g.add(at(box(26, 22, 22, toon('#ff2b3b'), 2), 0, -72, 5)); else g.add(at(box(14, 10, 3, toon('#ffe14a'), .6), 8, -54, 5)); out.push(g); }
    else if (type === 'mjolnir') { const g = mk(1), steel = toon('#8d939e'), dark = toon('#3a3f48'), lea = toon('#5a3a22');   // Mjolnir in the free hand: wrapped handle, strap, heavy head past the fist
      g.scale.setScalar(1.45); g.add(at(box(8, 46, 8, lea, 1.5), 0, -16, 0)); g.add(at(box(10, 6, 10, dark, 1), 0, 8, 0)); g.add(at(box(3, 18, 3, lea, .5), 0, 16, 0));
      g.add(at(box(40, 26, 26, steel, 3), 0, -48, 0)); [-1, 1].forEach(sx => g.add(at(box(4, 28, 28, dark, 1.5), sx * 19, -48, 0))); out.push(g); }
    R.props[type] = out; return out;
  }
  function buildWeapon(R, hand, wp, idx = 0) {
    const wrist = new T3.Group(); hand.add(wrist); const g = new T3.Group(); wrist.add(g); const c = col(wp.color);
    const W = { wrist, g, type: wp.type, len: BLADE_LEN[wp.type] || 150, grip: GRIPPED.has(wp.type), rev: wp.rev ?? (R.L.grip === 'rev' && !idx), col: c, glow: null };
    if (wp.short) W.len = 112;
    R.wpn[idx] = W; if (!idx) R.weapon = g;
    if (wp.type === 'tensa') {   // Tensa Zangetsu: all-black blade, manji (卍) guard, a short broken chain swinging from the pommel
      g.add(at(box(8, 30, 8, toon('#141418'), 2), 0, -2, 0));
      const gd = new T3.Group(); gd.position.y = -19; g.add(gd); gd.add(box(7, 6, 7, toon('#1c1c22'), 1));
      for (let k = 0; k < 4; k++) { const arm = new T3.Group(); arm.rotation.y = k * Math.PI / 2; gd.add(arm); arm.add(at(box(14, 5, 5, toon('#1c1c22'), 1), 9, 0, 0)); arm.add(at(box(5, 5, 10, toon('#1c1c22'), 1), 15, 0, 5)); }
      curvedBlade(g, 150, 12, 5, toon('#0b0b10', { emissive: new T3.Color('#2a0000'), emissiveIntensity: .25 }), -22, .025);
      const ch = new T3.Group(); ch.position.y = 14; g.add(ch); W.chain = []; let pc = ch;
      for (let k = 0; k < 5; k++) { const ln = new T3.Group(); ln.position.y = k ? 9 : 0; pc.add(ln); ln.add(at(box(k % 2 ? 3 : 6, 9, k % 2 ? 6 : 3, toon('#3a3a44'), 1), 0, 4.5, 0)); W.chain.push(ln); pc = ln; }
    }
    else if (wp.type === 'chokuto') {   // Kusanagi: straight chokutō, plain dark grip, almost no guard
      g.add(at(box(8, 32, 8, toon('#2b2238'), 2), 0, -2, 0)); g.add(at(box(9, 4, 11, toon('#3a3a44'), 1), 0, -19, 0)); g.add(at(box(4, 140, 10, toon(c), 1.2), 0, -91, 0));
    }
    else if (wp.type === 'odm') {   // Survey Corps ODM blade: trigger handle, long flat replaceable blade, no guard
      g.add(at(box(10, 34, 10, toon('#4a4f58'), 2), 0, -2, 0)); g.add(at(box(5, 12, 6, toon('#2a2d33'), 1), 7, -4, 0)); g.add(at(box(3, 150, 14, toon(c), .8), 0, -95, 2)); g.add(at(box(3.4, 150, 2, toon('#9aa3b5'), 0), 0, -95, 9));
    }
    else if (wp.type === 'saberstaff') {   // Maul: long hilt centred in the hand, a red blade out of each end
      g.add(at(box(9, 64, 9, toon('#2a2a30'), 2), 0, 0, 0)); [-1, 1].forEach(sg => { const bl = new T3.Mesh(new T3.BoxGeometry(10, 150, 10), flat('#ffffff')); bl.position.y = sg * 107; g.add(bl);
        const gl = new T3.Mesh(new T3.BoxGeometry(18, 156, 18), new T3.MeshBasicMaterial({ color: new T3.Color(c), transparent: true, opacity: .55 })); gl.position.y = sg * 107; g.add(gl); });
      W.glow = { col: c, ends: [[-32, -184], [32, 184]] };
    }
    else if (wp.type === 'katana') { g.add(at(box(8, 28, 8, toon(wp.hilt || '#2a1d14'), 2), 0, -3, 0)); g.add(at(box(10, 5, 24, toon(wp.tsuba || '#c9a441'), 2), 0, -19, 0)); curvedBlade(g, 136, 11, 4.5, toon(c), -22, .03); }
    else
    if (wp.type === 'saber') { const bl = W.len - 20; g.add(at(box(9, 30, 9, toon('#9aa3b5'), 2), 0, -6, 0)); const blade = new T3.Mesh(new T3.BoxGeometry(10, bl, 10), flat('#ffffff')); blade.position.y = -21 - bl / 2; g.add(blade); const glowB = new T3.Mesh(new T3.BoxGeometry(18, bl + 6, 18), new T3.MeshBasicMaterial({ color: new T3.Color(c), transparent: true, opacity: .55 })); glowB.position.y = -21 - bl / 2; g.add(glowB); W.glow = { col: c, ends: [[-20, -W.len]] }; if (!idx) R.blade = { col: c, len: W.len }; }
    else if (wp.type === 'sword') { g.add(at(box(8, 26, 8, toon('#2a1d14'), 2), 0, -4, 0)); g.add(at(box(8, 6, 24, toon('#c9a441'), 2), 0, -18, 0)); g.add(at(box(5, 140, 12, toon(c), 2), 0, -90, 0)); }
    else if (wp.type === 'cleaver') { g.add(at(box(8, 30, 8, toon('#e6ecff'), 2), 0, -6, 0)); g.add(at(box(6, 6, 30, toon('#c9a441'), 2), 0, -22, 0)); g.add(at(box(6, 170, 30, toon(c), 2.4), 0, -110, 8)); g.add(at(box(6.5, 170, 4, toon('#c7ccd6'), 0), 0, -110, 24)); }
    else if (wp.type === 'dagger') { g.add(at(box(7, 22, 7, toon('#1a1424'), 2), 0, -2, 0)); g.add(at(box(6, 5, 18, toon('#c9a441'), 2), 0, -14, 0)); g.add(at(box(4, 62, 10, toon(c), 2), 0, -46, 0)); }   // short daggers (Kamish's Wrath)
    else if (wp.type === 'kanabo') { g.add(at(box(9, 40, 9, toon('#2a1d14'), 2), 0, -10, 0)); g.add(at(box(22, 170, 22, toon(c), 2.5), 0, -110, 0)); for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; g.add(at(box(6, 6, 6, toon('#c7ccd6'), 0), Math.cos(a) * 13, -60 - i * 22, Math.sin(a) * 13)); } }   // spiked iron club (Kaido's Hassaikai)
    else if (wp.type === 'axe') { g.add(at(box(8, 130, 8, toon('#6b4a2a'), 2), 0, -50, 0)); g.add(at(box(8, 50, 44, toon(c), 2.5), 0, -100, 24)); }
    else if (wp.type === 'claws') for (let i = -1; i <= 1; i++) g.add(at(box(3, 64, 3, toon(c), 1.2), 0, -40, i * 8));
    else if (wp.type === 'staff') { g.add(at(box(10, 200, 10, toon('#6b4a2a'), 2), 0, -60, 0)); const gem = new T3.Mesh(new T3.IcosahedronGeometry(18, 0), flat(c)); gem.position.y = -172; g.add(gem); W.glow = { col: c, gem: -172 }; R.blade = { col: c, len: 172, gem: true }; }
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
  // ---------- real motion capture (CMU database via assets/mocap/lib.js + mocap.js) ----------
  // J: joint positions in the fighter's own space (rig units: x forward toward the opponent, y up from the floor, z side;
  // index 0 = +z side). Each bone is aimed along its real 3D direction; elbows and knees are true hinges (bend axis =
  // upper x lower bone), so the body moves exactly as the performer did, on this character's proportions.
  const _mv = a => new T3.Vector3(a[0], a[1], a[2]), _mq = new T3.Quaternion(), _mm = new T3.Matrix4();
  function _basis(Y, Zh) { const y = Y.clone().normalize(); let z = Zh.clone().addScaledVector(y, -Zh.dot(y));
    if (z.lengthSq() < 1e-8) { z = new T3.Vector3(0, 0, 1).addScaledVector(y, -y.z); } z.normalize(); return [new T3.Vector3().crossVectors(y, z), y, z]; }
  function _q(X, Y, Z) { _mm.makeBasis(X, Y, Z); return new T3.Quaternion().setFromRotationMatrix(_mm); }
  function _aimLimb(l, u, w, qInv, flip) {   // u: upper bone, w: lower bone; flip: knees (frame faces forward, bend is negative)
    const ul = u.clone().applyQuaternion(qInv), wl = w.clone().applyQuaternion(qInv), raw = new T3.Vector3().crossVectors(ul, wl), bend = ul.angleTo(wl);
    let z = raw.clone(); if (flip) z.negate();
    if (raw.length() < .03 * ul.length() * wl.length()) z = l._n ? l._n.clone() : new T3.Vector3(0, 0, 1); else z.normalize();
    if (l._n && bend < .3 && z.dot(l._n) < 0) z.negate(); l._n = z.clone();
    const [X, Y, Z] = _basis(ul.clone().negate(), z); l.p1.quaternion.copy(_q(X, Y, Z)); l.p2.rotation.set(0, 0, bend * (Z.dot(raw) >= 0 ? 1 : -1));
    return l.p1.quaternion.clone().multiply(new T3.Quaternion().setFromAxisAngle(new T3.Vector3(0, 0, 1), l.p2.rotation.z));
  }
  function applyMocap(R, J) {
    const g = k => _mv(J[k]);
    R.body.rotation.set(0, 0, 0);
    const P = g('P'), spine = g('NK').sub(P), qT = _q(..._basis(spine, g('S0').sub(g('S1')))), qP = _q(..._basis(spine, g('H0').sub(g('H1'))));
    // legs first (rig lengths), then put the hips at the height where the lower foot meets the floor (+ the performer's lift)
    const qI = new T3.Quaternion();
    const q2 = R.legs.map((l, i) => _aimLimb(l, g('K' + i).sub(g('H' + i)), g('A' + i).sub(g('K' + i)), qI, true));
    const footY = R.legs.map((l, i) => { const d = new T3.Vector3(0, -l.len1, 0).applyQuaternion(l.p1.quaternion).add(new T3.Vector3(0, -l.len2, 0).applyQuaternion(q2[i])); return d.y; });
    const lift = Math.max(0, Math.min(J.A0[1], J.A1[1]) - 6);
    const hipPt = J._abs ? g('H0').add(g('H1')).multiplyScalar(.5)   // physics ragdoll: the simulated hips, as they are (lying, airborne)
      : new T3.Vector3(Math.max(-30, Math.min(12, P.x * .25)), -Math.min(footY[0], footY[1]) + lift, P.z * .2);   // keep the lunge small: the engine owns spacing
    R.legs.forEach((l, i) => { if (l._z === undefined) l._z = l.p1.position.z; l.p1.position.copy(hipPt).add(new T3.Vector3(0, 0, l._z).applyQuaternion(qP)); });
    R.torso.quaternion.copy(qT); R.torso.position.copy(hipPt).add(new T3.Vector3(0, R.th, 0).applyQuaternion(qT));
    const qTi = qT.clone().invert();
    R.arms.forEach((a, i) => {
      const qa = _aimLimb(a, g('E' + i).sub(g('S' + i)), g('W' + i).sub(g('E' + i)), qTi, false);
      const h = g('F' + i).sub(g('W' + i)).applyQuaternion(qT.clone().multiply(qa).invert()); a.end.quaternion.copy(_q(..._basis(h.negate(), new T3.Vector3(0, 0, 1))));
    });
    R.legs.forEach((l, i) => { const ft = g('T' + i).sub(g('A' + i)).applyQuaternion(q2[i].clone().invert()); ft.y = Math.min(ft.y, 0);
      const x = ft.normalize(), y = new T3.Vector3(0, 1, 0).addScaledVector(x, -x.y).normalize(); l.end.quaternion.copy(_q(x, y, new T3.Vector3().crossVectors(x, y))); });
    const hd = g('HE').sub(g('NK')).applyQuaternion(qTi); R.head.quaternion.copy(_q(..._basis(hd, new T3.Vector3(0, 0, 1))));
  }
  function posePose(R, F, f, pose, t, opt) {
    const id = F.id || F.short, L = R.L;
    { const want = opt.prop || null;   // a move's prop replaces the sword in hand for as long as the move plays (Mjolnir goes in the free hand: the shield stays)
      if (want) buildProp(R, want);
      for (const k in (R.props || {})) R.props[k].forEach(g => { g.visible = k === want; });
      R.wpn.forEach(Wp => { if (Wp) Wp.wrist.visible = !want || want === 'mjolnir'; }); if (R.mouthSword) R.mouthSword.visible = !want || want === 'grenade'; }
    { // acting (power-up lines): face variant, hair tint, blade ignite
      const fc = opt.face, key = fc ? JSON.stringify(fc) : '';
      if (R.faceMat) { let v = R.faceBase; if (key) { v = R.faces[key] || (R.faces[key] = (() => { const ft = faceTextures(Object.assign({}, L, { _wink: fc.wink, _one: fc.one, _closed: fc.closed, _tint: fc.tint, _mark: fc.mark || L._mark, _markK: fc.mark ? fc.markK : L._markK, _pain: fc.pain, _brow: fc.brow, _mouth: fc.mouth }, fc.noBlind ? { blindfold: null } : {})); return { map: ft.map, emissiveMap: ft.emissiveMap || R.blackTex }; })()); }
        if (R.faceMat.map !== v.map) { R.faceMat.map = v.map; R.faceMat.emissiveMap = v.emissiveMap; R.faceMat.needsUpdate = true; } }
      if (R.blindMesh) R.blindMesh.visible = !(fc && fc.noBlind);   // Gojo pulls the blindfold off: the band goes, not just its texture
      if (R.hairMat) { const k = opt.hairTint ? opt.hairTint[1] : 0; R.hairMat.color.copy(R.hairBase); if (k > 0) R.hairMat.color.lerp(new T3.Color(opt.hairTint[0]), k);
        if (R.hairMat.emissive) R.hairMat.emissive.set(k > 0 ? opt.hairTint[0] : '#000000').multiplyScalar(.45 * k); }
      const pf = opt.puff || 0; R.torso.scale.set(1 + .55 * pf, 1 + .12 * pf, 1 + .7 * pf); R.arms.forEach(a => { a.p1.scale.set(1 + .9 * pf, 1 - .05 * pf, 1 + .9 * pf); });   // Gear Fourth "Boundman": inflated chest and arms
      const ig = opt.ignite ?? 1; R.wpn.forEach(Wp => { if (Wp && Wp.g) Wp.g.scale.set(1, Math.max(.04, ig), 1); }); }
    // every pose starts from the rest position: motion capture turns and shifts these joints on all axes, and the lines below only set
    // some of them, so without this a captured twist stays in the next hand-made pose (torso off the hips, head sideways)
    { const J = R.rest || (R.rest = [R.body, R.torso, R.head, ...R.legs.flatMap(l => [l.p1, l.p2, l.end]), ...R.arms.flatMap(a => [a.p1, a.p2, a.end])].map(o => [o, o.position.clone(), o.quaternion.clone()]));
      J.forEach(([o, p, q]) => { o.position.copy(p); o.quaternion.copy(q); }); }
    const yaw = opt.yaw ?? .62, spin = opt.spin || 0;
    R.root.rotation.set(0, (f > 0 ? -yaw : Math.PI + yaw) + spin * (f > 0 ? 1 : -1), 0);
    R.roll.rotation.z = -(opt.roll || 0);
    const sq = opt.squash || 1; R.root.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    // ---- body mechanics: the pose gives the key angles; this layer makes the whole body fight ----
    const ph = id.length * 1.37, lg = opt.lag || pose, fly = opt.fly ?? F.flies, calm = Math.abs(opt.roll || 0) > .3 || pose.crouch > 40 || pose.lean < -.3, grounded = !fly && !opt.silhouette && !calm;
    const vx = clamp3((opt.vx || 0) * (f > 0 ? 1 : -1), -2400, 2400);
    const reach = Math.max(pose.aL, pose.aR), strike = clamp3((reach - 1.1) / .55, 0, 1);              // how "thrown" a blow is
    const rearLead = clamp3((pose.aR - pose.aL) * .9, -1, 1);                                             // rear-hand blows rotate further
    const twist = clamp3(.16 + .32 * strike + .22 * rearLead + .05 * Math.sin(t * 1.3 + ph), -.5, .7);
    const bounce = grounded ? Math.abs(Math.sin(t * 5.9 + ph)) : 0;                                         // ~1.9 Hz stance bounce
    const shift = Math.sin(t * 2.9 + ph) * .035;                                                            // weight shifting foot to foot
    const moveLean = vx * .00016;                                                                           // lean into the run
    const follow = (lg.lean - pose.lean);                                                                   // body catches up late → head/limbs drag
    R.body.rotation.z = -(pose.lean + moveLean + shift * (grounded ? 1 : calm ? 0 : .3));
    R.body.rotation.y = -twist * .45;                                                                       // hips counter-rotate
    const breathe = Math.sin(t * 3.1 + ph) * 3, hip = R.hip - pose.crouch - (grounded ? 7 * bounce - 4 : 0);
    R.legs.forEach(l => { l.p1.position.y = hip; });
    const knee = grounded ? 1 - bounce : 0;                                                                 // knees flex with the bounce
    R.legs[0].p1.rotation.z = pose.lL + .05 * knee; R.legs[0].p2.rotation.z = pose.kL - .14 * knee + .4 * (lg.kL - pose.kL);
    R.legs[1].p1.rotation.z = pose.lR - .05 * knee; R.legs[1].p2.rotation.z = pose.kR - .12 * knee + .4 * (lg.kR - pose.kR);
    R.legs[0].p1.rotation.x = .1; R.legs[1].p1.rotation.x = -.1;                                           // stance width
    if (fly) { R.legs[0].p2.rotation.z += .12 * Math.sin(t * 2.3 + ph); R.legs[1].p2.rotation.z += .12 * Math.sin(t * 2.3 + ph + 1); }
    R.torso.position.y = hip + R.th + breathe;
    R.torso.rotation.y = twist * 1.45;                                                                      // shoulders drive the punch
    R.torso.rotation.x = .06 * Math.sin(t * 1.9 + ph);
    const tremble = (opt.aura || 0) > .85 ? Math.sin(t * 57) * .03 : 0;                                    // power-up strain
    const guardBob = .06 * Math.sin(t * 5.9 + ph + .6) * (1 - strike);
    R.arms[0].p1.rotation.z = pose.aL + guardBob + tremble; R.arms[0].p2.rotation.z = pose.eL + .55 * (lg.eL - pose.eL);
    R.arms[1].p1.rotation.z = pose.aR - guardBob - tremble; R.arms[1].p2.rotation.z = pose.eR + .55 * (lg.eR - pose.eR);
    R.arms[0].p1.rotation.x = .1 + .12 * (1 - strike); R.arms[1].p1.rotation.x = -(.1 + .12 * (1 - strike));  // arms off the body, tuck in when striking
    R.arms.forEach(a => { a.end.rotation.z = -.25 + .25 * strike; });
    // ---- sword hands: wrist angle per frame. Angles are absolute in the arm plane (0 = down, π/2 = forward, π = up).
    // rest: blade forward-low · guard: tip toward the opponent's eyes · wind-up: blade cocked back over the shoulder ·
    // strike: blade extends the arm's line · drag: the blade trails the hand while the arm accelerates, then whips through
    const mix = (a, b, k) => a + (b - a) * k;
    R.wpn.forEach((Wp, i) => { if (!Wp || !Wp.grip) return;
      const arm = R.arms[i], thF = arm.p1.rotation.z + arm.p2.rotation.z + arm.end.rotation.z;
      const th0 = i ? pose.aR + pose.eR : pose.aL + pose.eL, thL = i ? lg.aR + lg.eR : lg.aL + lg.eL;
      const drag = clamp3((thL - th0) * 1.15, -.95, .95), stk = clamp3(((i ? pose.aR : pose.aL) - 1.1) / .55, 0, 1);
      let thB, lo, hi;
      if (Wp.rev) { thB = thF - 2.6 + .4 * stk + .6 * drag; lo = -3.3; hi = -1.5; }                   // reverse grip (Ahsoka): blade runs back along the forearm
      else {
        const base = mix(1.15, 2.05, clamp3((thF - .6) / .8, 0, 1)), wind = thF + 1.0, ext = thF + .22;
        thB = mix(mix(base, wind, clamp3((thF - 2.5) / .5, 0, 1)), ext, stk) + drag; lo = -.45; hi = 2.3;
      }
      Wp.wrist.rotation.z = clamp3(thB - thF, lo, hi);
      if (Wp.chain) Wp.chain.forEach((ln, k) => { ln.rotation.z = (k ? .25 : Math.PI - (thF + Wp.wrist.rotation.z)) + .35 * drag * (k + 1) / 3 + .08 * Math.sin(t * 7 - k * .9); });   // chain hangs, swings with the cut
    });
    // ---- two-handed grip: true 3D IK. Take the hilt point (toward the pommel) in world space, bring it into the off shoulder's
    // frame, tilt the arm's swing plane (rotation.x) to contain it, then solve shoulder + elbow in that plane (2-link, law of cosines)
    if (R.arms[1].base) R.arms[1].p1.position.copy(R.arms[1].base);
    if (R.grip2h && R.wpn[0] && !calm && (opt.aura || 0) < .85) {
      R.root.updateMatrixWorld(true);
      const a1 = R.arms[1], l1 = a1.len1, l2 = a1.len2 + 6;
      a1.base = a1.base || a1.p1.position.clone(); a1.p1.position.copy(a1.base);
      const TW = R.wpn[0].g.localToWorld(new T3.Vector3(0, R.grip2h, 0)); a1.p1.parent.worldToLocal(TW); const T = TW.clone().sub(a1.p1.position);
      const over = T.length() - (l1 + l2 - 2);                                                           // out of reach: the shoulder protracts toward the hilt
      if (over > 0) { const dv = T.clone().normalize().multiplyScalar(Math.min(over, 34)); a1.p1.position.add(dv); T.sub(dv); }
      const r = Math.hypot(T.y, T.z), py = T.y > 0 ? r : -r, rx = Math.atan2(T.z / py, T.y / py);
      const d = clamp3(Math.hypot(T.x, py), Math.abs(l1 - l2) + 2, l1 + l2 - 1), e = Math.acos(clamp3((d * d - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1));
      const a = Math.atan2(T.x, -py) - Math.atan2(l2 * Math.sin(e), l1 + l2 * Math.cos(e));
      a1.p1.rotation.set(rx, 0, a); a1.p2.rotation.z = e;
      a1.end.rotation.z = 0;   // fist stays in line with the forearm, closed on the hilt
      if (window.__IKDBG) { R.root.updateMatrixWorld(true); const F2 = a1.end.localToWorld(new T3.Vector3(0, -6, 0)), T2 = R.wpn[0].g.localToWorld(new T3.Vector3(0, R.grip2h, 0)); window.__IKDBG.push(F2.distanceTo(T2).toFixed(1) + ' reach ' + d.toFixed(0) + '/' + Math.hypot(T.x, py).toFixed(0)); }
    }
    if (R.mouthSword) R.mouthSword.rotation.z = -.1 + .05 * Math.sin(t * 2.2 + ph);
    // rubber body (Luffy): a thrown arm really stretches out across the gap, thinning as it goes
    if (F.canon && F.canon.stretch) [[R.arms[0], pose.aL, pose.eL], [R.arms[1], pose.aR, pose.eR]].forEach(([a, sh, el]) => {
      const ext = clamp3((sh - 1.1) / .5, 0, 1) * clamp3(1 - Math.abs(el) / .6, 0, 1), k = 1 + (opt.stretch ?? 1.6) * ext * ext, th = 1 / Math.sqrt(k) * .25 + .75;
      a.s1.scale.set(th, k, th); a.s1.position.y = -a.len1 * k / 2; a.p2.position.y = -a.len1 * k;
      a.s2.scale.set(th, k, th); a.s2.position.y = -a.len2 * k / 2; a.end.position.y = -a.len2 * k; });                                       // fists turn over on impact
    R.head.rotation.z = Math.sin(t * 2.1 + ph) * .03 + pose.lean * .45 + follow * .9 + moveLean * .3 + (opt.headTilt || 0);      // eyes stay on target; head trails hits
    R.head.rotation.y = (f > 0 ? -1 : 1) * yaw * .38 - twist * .8;                                         // head counter-turns the torso
    if (opt.mocap && (opt.mocapW ?? 1) > 0) {   // blend: keep the procedural pose, apply the capture, slerp by weight
      const w = opt.mocapW ?? 1, objs = [R.body, R.torso, R.head, ...R.legs.flatMap(l => [l.p1, l.p2, l.end]), ...R.arms.flatMap(a => [a.p1, a.p2, a.end])];
      const keep = w < 1 ? objs.map(o => [o.quaternion.clone(), o.position.clone()]) : null;
      applyMocap(R, opt.mocap);
      if (keep) objs.forEach((o, i) => { o.quaternion.slerpQuaternions(keep[i][0], o.quaternion.clone(), w); o.position.lerpVectors(keep[i][1], o.position.clone(), w); });
    }
    if (R.cape) { const ck = 5 / R.cape.length; R.cape.forEach((sgm, i) => { sgm.rotation.z = (i ? 0 : -.18 + pose.lean * .5 - Math.abs(vx) * .00025) - (.05 + Math.sin(t * 6 - i * .9) * .09) * (i ? ck : .5); sgm.rotation.x = Math.sin(t * 4.3 - i) * .03 * i * ck; }); }
    if (R.tails) R.tails.forEach((sgm, i) => { sgm.rotation.z = i ? -(.04 + Math.sin(t * 6.5 - i) * .08) : -.12; });
    if (R.longHair) R.longHair.rotation.z = -.08 + Math.sin(t * 2.6) * .07;
  }
  function draw(ctx, F, x, y, s, f, pose, t, opt = {}) {
    const id = F.id || F.short;
    const R = models[id] || (models[id] = build(F));
    const L = R.L;
    posePose(R, F, f, pose, t, opt);
    // ---- slash arcs: re-pose the model at the past samples the engine passes (opt.swing, newest first), sample each blade's
    // tip and mid-point, then (after the model renders) fill the swept band as an anime smear
    let sweep = null;
    if (opt.swing && opt.swing.length && !opt.silhouette && !opt.prop && R.wpn.some(w => w && w.grip)) {
      const bandOf = () => { R.root.updateMatrixWorld(true); return R.wpn.map(Wp => { if (!Wp || !Wp.grip) return null; const tp = new T3.Vector3(0, -Wp.len, 0), md = new T3.Vector3(0, -Wp.len * .42, 0); Wp.g.localToWorld(tp); Wp.g.localToWorld(md); return [x + md.x * s, y - md.y * s, x + tp.x * s, y - tp.y * s]; }); };
      sweep = [bandOf()];
      for (const sm of opt.swing) { posePose(R, F, f, sm.pose, sm.t ?? t, { ...opt, ...sm }); sweep.push(bandOf()); }
      posePose(R, F, f, pose, t, opt);
    }
    scene.add(R.root);
    scene.overrideMaterial = opt.silhouette ? flat(opt.silhouette) : null;
    R.root.updateMatrixWorld(true);
    const m = ctx.getTransform(), zs = Math.hypot(m.a, m.b) * s;
    rim.color.set(opt.silhouette ? '#ffffff' : col(L.aura || F.color || '#ffffff')).lerp(new T3.Color('#ffffff'), .35);
    const [rd] = renderer(zs * SS);
    rd.render(scene, camera);
    scene.remove(R.root); scene.overrideMaterial = null;
    ctx.save(); if (opt.alpha !== undefined) ctx.globalAlpha *= opt.alpha; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(rd.domElement, x + FR.L * s, y - FR.T * s, FW * s, FH * s);
    ctx.restore();
    if (sweep) R.wpn.forEach((Wp, i) => { if (!Wp || !Wp.grip) return;
      const P = sweep.map(b => b[i]).filter(Boolean); if (P.length < 3) return;
      let path = 0; for (let k = 1; k < P.length; k++) path += Math.hypot(P[k][2] - P[k - 1][2], P[k][3] - P[k - 1][3]);
      const k0 = Math.min(1, Math.max(0, (path / s - 70) / 160)); if (window.__SWDBG) window.__SWDBG.push(Math.round(path / s)); if (k0 <= 0) return;          // only a fast cut leaves an arc
      const tint = Wp.glow ? Wp.glow.col : Wp.type === 'tensa' ? '#ff2a2a' : Wp.type === 'dagger' ? Wp.col : '#bfe3ff';
      ctx.save(); if (opt.alpha !== undefined) ctx.globalAlpha *= opt.alpha;
      const N = P.length, band = (w0, w1) => { ctx.beginPath(); for (let k = 0; k < N; k++) { const q = P[k], u = k / (N - 1), m = w0 + (w1 - w0) * u;   // band from the tip in toward the hilt, thinning with age
          const ix = q[2] + (q[0] - q[2]) * m, iy = q[3] + (q[1] - q[3]) * m; k ? ctx.lineTo(q[2], q[3]) : ctx.moveTo(q[2], q[3]); q.ix = ix; q.iy = iy; }
        for (let k = N - 1; k >= 0; k--) ctx.lineTo(P[k].ix, P[k].iy); ctx.closePath(); };
      const g = ctx.createLinearGradient(P[0][2], P[0][3], P[N - 1][2], P[N - 1][3]);
      g.addColorStop(0, tint); g.addColorStop(.55, tint + '88'.slice(0, 0)); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalCompositeOperation = Wp.type === 'tensa' ? 'source-over' : 'lighter';
      ctx.globalAlpha *= .55 * k0; ctx.fillStyle = Wp.type === 'tensa' ? '#140608' : g; band(1, .15); ctx.fill();          // outer sweep (Tensa's is black with a red edge)
      ctx.globalAlpha = (opt.alpha ?? 1) * .9 * k0; ctx.globalCompositeOperation = 'lighter';
      const g2 = ctx.createLinearGradient(P[0][2], P[0][3], P[N - 1][2], P[N - 1][3]); g2.addColorStop(0, '#ffffff'); g2.addColorStop(.5, Wp.type === 'tensa' ? '#ff3030' : tint); g2.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g2; band(.28, .03); ctx.fill();                                                                          // hot core along the edge
      ctx.lineWidth = 3 * s; ctx.strokeStyle = g2; ctx.beginPath(); P.forEach((q, k) => k ? ctx.lineTo(q[2], q[3]) : ctx.moveTo(q[2], q[3])); ctx.stroke();   // crisp leading edge
      ctx.restore(); });
    const P = o => { o.getWorldPosition(v3); return [x + v3.x * s, y - v3.y * s]; };
    const out = { hand: P(R.mk.hand), hand2: P(R.mk.hand2), chest: P(R.mk.chest), head: P(R.mk.head), center: P(R.mk.center) };
    if (!opt.silhouette) R.wpn.forEach(Wp => { const G = Wp && Wp.glow; if (!G) return;   // energy glow along every saber blade / staff gem, in 2D on top
      const SP2 = yy => { const v = new T3.Vector3(0, yy, 0); Wp.g.localToWorld(v); return [x + v.x * s, y - v.y * s]; };
      ctx.save(); if (opt.alpha !== undefined) ctx.globalAlpha *= opt.alpha; ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = G.col; ctx.shadowBlur = 30 * s; ctx.strokeStyle = G.col; ctx.globalAlpha *= .5; ctx.lineWidth = 14 * s; ctx.lineCap = 'round'; ctx.beginPath();
      if (G.gem !== undefined) { const [gx, gy] = SP2(G.gem); ctx.arc(gx, gy, 16 * s, 0, 7); } else G.ends.forEach(([y0, y1]) => { const a = SP2(y0), b = SP2(y1); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); });
      ctx.stroke(); ctx.restore(); });
    return out;
  }

  // =====================================================================
  //  WORLD: a real 3D battlefield (terrain, props, mountains, landmark) filmed by a perspective camera.
  //  The engine places fighters in world space and projects them with the same camera, so they keep
  //  real human scale against the landscape and the fight can travel, turn and fly across it.
  // =====================================================================
  const WORLD = { key: null };
  const wcam = new T3.PerspectiveCamera(46, 1080 / 1920, .3, 2000);
  let wscene = new T3.Scene();
  const WRS = .6;                                     // world renders at 60% size, upscaled (it is background)
  let wrd = null;
  const hashN = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vnoise = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    return (hashN(xi, zi) * (1 - u) + hashN(xi + 1, zi) * u) * (1 - v) + (hashN(xi, zi + 1) * (1 - u) + hashN(xi + 1, zi + 1) * u) * v; };
  function groundH(x, z) { const r = Math.hypot(x - 15, z - 10), k = Math.min(1, Math.max(0, (r - 55) / 70)); return k * k * (vnoise(x / 40, z / 40) * 26 + vnoise(x / 13, z / 13) * 6) - 1.5 * k; }
  function buildWorld(T, path) {
    wscene.clear(); const rand = (i) => hashN(i * 1.37, i * 2.11 + 7);
    const mix = (a, b, k) => '#' + new T3.Color(col(a)).lerp(new T3.Color(col(b)), k).getHexString();
    const fogC = new T3.Color(mix(T.ridge2, T.ridge1, .5)).lerp(new T3.Color(`rgb(${T.haze})`), .18);
    wscene.fog = new T3.Fog(fogC, 40, 330);
    wscene.add(new T3.HemisphereLight(new T3.Color(mix(T.ridge1, '#ffffff', .55)), new T3.Color(col(T.floor)), .75));
    const sun = new T3.DirectionalLight(new T3.Color(T.orbGlow || '#ffffff'), .9); sun.position.set(-40, 60, -80); wscene.add(sun);
    wscene.add(new T3.AmbientLight(0xffffff, .22));
    // ground: rolling terrain, flat where the fight travels; painted dirt/stone with a faint neon survey grid
    const gtex = canvasTex(1024, (g, S) => { g.fillStyle = mix(T.floor, T.ridge2, .55); g.fillRect(0, 0, S, S);
      for (let i = 0; i < 900; i++) { const x = rand(i) * S, y = rand(i + 999) * S, r = 6 + 40 * rand(i + 77); g.fillStyle = i % 3 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.08)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2; for (let i = 0; i < 40; i++) { let x = rand(i + 5) * S, y = rand(i + 6) * S; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 5; j++) { x += (rand(i * 9 + j) - .5) * 90; y += (rand(i * 7 + j + 3) - .5) * 90; g.lineTo(x, y); } g.stroke(); }
      g.strokeStyle = `rgba(${T.grid},.28)`; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * S / 4, 0); g.lineTo(i * S / 4, S); g.stroke(); g.beginPath(); g.moveTo(0, i * S / 4); g.lineTo(S, i * S / 4); g.stroke(); } });
    gtex.wrapS = gtex.wrapT = T3.RepeatWrapping; gtex.repeat.set(70, 70);
    const gg = new T3.PlaneGeometry(1400, 1400, 140, 140); gg.rotateX(-Math.PI / 2);
    const pa = gg.attributes.position; for (let i = 0; i < pa.count; i++) pa.setY(i, groundH(pa.getX(i), pa.getZ(i))); gg.computeVertexNormals();
    wscene.add(new T3.Mesh(gg, new T3.MeshLambertMaterial({ map: gtex })));
    const near = (x, z, r) => path.some(([px, pz]) => Math.hypot(x - px, z - pz) < r);
    const place = (m, x, z, y = 0) => { m.position.set(x, groundH(x, z) + y, z); wscene.add(m); return m; };
    // distant mountain ring (real parallax as the camera moves and turns)
    for (let i = 0; i < 46; i++) { const a = i / 46 * 6.2832 + rand(i) * .1, r = 420 + 160 * rand(i + 3), h = 90 + 200 * rand(i + 4), w = 90 + 120 * rand(i + 5);
      const m = new T3.Mesh(new T3.ConeGeometry(w, h, 5), toon(i % 2 ? T.ridge1 : T.ridge2)); m.rotation.y = rand(i + 6) * 3; place(m, 15 + Math.cos(a) * r, 10 + Math.sin(a) * r, h / 2 - 8); }
    // arena props: skyline-specific structures in the middle distance
    const kind = T.skyline;
    for (let i = 0; i < 70; i++) { const a = rand(i + 50) * 6.2832, r = 48 + 230 * Math.pow(rand(i + 51), .8), x = 15 + Math.cos(a) * r, z = 10 + Math.sin(a) * r; if (near(x, z, 40)) continue;
      const w = 6 + 12 * rand(i + 52), h = 10 + 45 * rand(i + 53), g = new T3.Group();
      if (kind === 'city') { const win = canvasTex(64, (q, S) => { q.fillStyle = col(T.bld); q.fillRect(0, 0, S, S); const [r0, g0, b0] = T.win || [255, 200, 120]; for (let y = 4; y < S; y += 10) for (let xx = 4; xx < S; xx += 9) if (hashN(xx + i, y) > .6) { q.fillStyle = `rgba(${r0},${g0},${b0},.9)`; q.fillRect(xx, y, 4, 5); } });
          win.wrapS = win.wrapT = T3.RepeatWrapping; win.repeat.set(Math.round(w / 5), Math.round(h / 6));
          const b = box(w, h, w * (.7 + .5 * rand(i + 54)), toon('#ffffff', { map: win, emissiveMap: win, emissive: new T3.Color('#ffffff'), emissiveIntensity: .55 }), .5); b.position.y = h / 2; b.rotation.z = (rand(i + 55) - .5) * .12; g.add(b);
          if (rand(i + 56) > .5) { const b2 = box(w * .6, h * .3, w * .5, toon(T.bld), .4); b2.position.set(w * .1, h + h * .12, 0); b2.rotation.z = .3; g.add(b2); } }
      else if (kind === 'pillars') { const c = new T3.Mesh(new T3.CylinderGeometry(w * .22, w * .26, h, 8), toon(T.ridge1)); c.position.y = h / 2; c.rotation.z = (rand(i + 57) - .5) * .25; g.add(c); const cap = box(w * .7, w * .14, w * .7, toon(T.bld), .4); cap.position.y = h; g.add(cap);
          const d = new T3.Mesh(new T3.SphereGeometry(w * 1.4, 8, 5), toon(T.ridge2)); d.scale.y = .25; g.add(d); }
      else if (kind === 'spires') { const sp = new T3.Mesh(new T3.ConeGeometry(w * .6, h, 5), toon(T.bld)); sp.rotation.x = Math.PI; sp.position.y = 18 + 30 * rand(i + 58) + h / 2; g.add(sp); const top = box(w * 1.1, w * .35, w * 1.1, toon(T.ridge1), .4); top.position.y = sp.position.y + h / 2; g.add(top); g.userData.bob = rand(i + 59) * 6; }
      else { const n = 2 + Math.floor(rand(i + 60) * 3); for (let k = 0; k < n; k++) { const ice = new T3.Mesh(new T3.ConeGeometry(w * (.25 + .2 * rand(i + k)), h * (.5 + .5 * rand(i + k + 9)), 4), toon('#bfe6ff', { emissive: new T3.Color('#2a6a9a'), emissiveIntensity: .4 })); ice.position.set((rand(i + k + 3) - .5) * w, h * .3, (rand(i + k + 4) - .5) * w); ice.rotation.set((rand(i + k + 5) - .5) * .5, 0, (rand(i + k + 6) - .5) * .5); g.add(ice); } }
      g.rotation.y = rand(i + 61) * 6.28; place(g, x, z); g.userData.occR = w * .9 + 2; }
    // GRAPPLE ANCHORS: when a fighter needs something to swing from (Levi's ODM gear, Spider-Man's webs, Batman's grapnel),
    // tall structures line the fight path close enough to hook — styled to the arena (towers, rock spires, ice spires, monoliths)
    WORLD.anchors = [];
    if (T.anchors && path.length > 1) {
      let acc = 0, side = 1;
      for (let q = 1; q < path.length; q++) { const [x0, z0] = path[q - 1], [x1, z1] = path[q], dl = Math.hypot(x1 - x0, z1 - z0); acc += dl; if (acc < 7 && q !== 1) continue; acc = 0;
        const ux = dl ? (x1 - x0) / dl : 1, uz = dl ? (z1 - z0) / dl : 0;
        for (const sd of [side, -side]) { const i = q * 2 + (sd > 0 ? 0 : 1), off = 10 + 4 * rand(i + 700), x = x1 - uz * off * sd, z = z1 + ux * off * sd;
          const w = 6 + 3 * rand(i + 701), h = 30 + 22 * rand(i + 702), g = new T3.Group();
          if (kind === 'city') { const win = canvasTex(64, (qq, S) => { qq.fillStyle = col(T.bld); qq.fillRect(0, 0, S, S); const [r0, g0, b0] = T.win || [255, 200, 120]; for (let y = 4; y < S; y += 10) for (let xx = 4; xx < S; xx += 9) if (hashN(xx + i, y) > .55) { qq.fillStyle = `rgba(${r0},${g0},${b0},${.5 + .5 * hashN(y, xx + i)})`; qq.fillRect(xx, y, 5, 6); } });
            win.wrapS = win.wrapT = T3.RepeatWrapping; win.repeat.set(Math.round(w / 4), Math.round(h / 5));
            const b = box(w, h, w, toon('#ffffff', { map: win, emissiveMap: win, emissive: new T3.Color('#ffffff'), emissiveIntensity: .5 }), .5); b.position.y = h / 2; g.add(b);
            const ledge = box(w + 1.2, .8, w + 1.2, toon(T.bld), .3); ledge.position.y = h * .62; g.add(ledge); const roof = box(w + .8, 1, w + .8, toon(T.bld), .3); roof.position.y = h + .5; g.add(roof); }
          else if (kind === 'ice') { const c = new T3.Mesh(new T3.ConeGeometry(w * .55, h * 1.15, 5), toon('#cfeaff', { emissive: new T3.Color('#2a6a9a'), emissiveIntensity: .35 })); c.position.y = h * .57; g.add(c); }
          else if (kind === 'pillars') { const c = new T3.Mesh(new T3.CylinderGeometry(w * .4, w * .55, h, 7), toon(T.ridge1)); c.position.y = h / 2; g.add(c); const cap = box(w * 1.3, 1.6, w * 1.3, toon(T.bld), .4); cap.position.y = h + .8; g.add(cap); }
          else { const c = box(w * .8, h, w * .8, toon(T.bld, { emissive: new T3.Color(`rgb(${T.haze})`), emissiveIntensity: .12 }), .4); c.position.y = h / 2; c.rotation.y = .3; g.add(c); }
          g.rotation.y = Math.atan2(ux, uz); place(g, x, z); g.userData.occR = w * .8 + 1.5;
          const gy = groundH(x, z), fx = x + uz * sd * (w / 2), fz = z - ux * sd * (w / 2);   // anchor points on the face toward the fight
          for (const hk of [.45, .65, .85]) WORLD.anchors.push([fx, gy + h * hk, fz]); }
        side = -side; }
    }
    // rocks and debris scattered across the battlefield (scale cues near the fighters)
    for (let i = 0; i < 140; i++) { const a = rand(i + 300) * 6.2832, r = 7 + 70 * rand(i + 301), x = 15 + Math.cos(a) * r, z = 10 + Math.sin(a) * r; if (near(x, z, 6)) continue;
      const sz = .3 + 1.6 * Math.pow(rand(i + 302), 2), m = new T3.Mesh(new T3.DodecahedronGeometry(sz, 0), toon(i % 3 ? T.ridge2 : T.ridge1)); m.scale.y = .6 + .4 * rand(i + 303); m.rotation.set(rand(i + 304) * 3, rand(i + 305) * 3, 0); place(m, x, z, sz * .25); if (sz > .9) m.userData.occR = sz + .8; }
    // landmark: the arena's centrepiece stands in the battlefield
    if (T.prop === 'shard') { const c = new T3.Mesh(new T3.OctahedronGeometry(3.2, 0), new T3.MeshBasicMaterial({ color: '#bff8ff' })); c.scale.y = 2.2; WORLD.spin = c; place(c, 22, -26, 9); c.userData.occR = 5; }
    WORLD.props = wscene.children.filter(o => o.userData.bob !== undefined);
    WORLD.occ = wscene.children.filter(o => o.userData.occR);
    WORLD.occ.forEach(o => o.traverse(m => { if (m.material) { m.material = m.material.clone(); m.material.transparent = true; m.userData.baseOp = m.material.opacity; } }));
  }
  function worldSetup(key, T, path) {
    if (!wrd) { wrd = new T3.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); wrd.setPixelRatio(1); wrd.setSize(Math.round(1080 * WRS), Math.round(1920 * WRS), false); }
    // one cached scene per location, so the fight can cut between battlefields without rebuilding
    const C = WORLD.cache || (WORLD.cache = {});
    if (!C[key]) { wscene = new T3.Scene(); WORLD.spin = null; buildWorld(T, path); C[key] = { scene: wscene, props: WORLD.props, occ: WORLD.occ, spin: WORLD.spin, anchors: WORLD.anchors }; }
    if (WORLD.key !== key) { const c = C[key]; wscene = c.scene; WORLD.props = c.props; WORLD.occ = c.occ; WORLD.spin = c.spin; WORLD.anchors = c.anchors; WORLD.key = key; }
  }
  // camera: position, look-at point, roll, vertical fov (deg)
  function worldCam(pos, look, roll = 0, fov = 46) { wcam.fov = fov; wcam.updateProjectionMatrix(); wcam.position.set(pos[0], pos[1], pos[2]); wcam.up.set(0, 1, 0); wcam.lookAt(look[0], look[1], look[2]); WORLD.look = look; wcam.rotateZ(roll); wcam.updateMatrixWorld(true); }
  const pv = new T3.Vector3();
  function worldProject(x, y, z) { pv.set(x, y, z); const d = -pv.clone().applyMatrix4(wcam.matrixWorldInverse).z; pv.project(wcam); return [(pv.x + 1) / 2 * 1080, (1 - pv.y) / 2 * 1920, d]; }
  const focalPx = () => 960 / Math.tan(wcam.fov * Math.PI / 360);
  function worldRender(ctx, t) {
    (WORLD.props || []).forEach(o => { o.position.y = groundH(o.position.x, o.position.z) + Math.sin(t * .7 + o.userData.bob) * 1.5; });
    if (WORLD.spin) WORLD.spin.rotation.y = t * .6;
    // anything standing between the camera and the fighters fades out so it never blocks the shot
    const cx = wcam.position.x, cz = wcam.position.z, lx = WORLD.look[0] - cx, lz = WORLD.look[2] - cz, L2 = lx * lx + lz * lz || 1;
    (WORLD.occ || []).forEach(o => { const u = Math.max(0, Math.min(1.1, ((o.position.x - cx) * lx + (o.position.z - cz) * lz) / L2)), dx = o.position.x - (cx + lx * u), dz = o.position.z - (cz + lz * u);
      const d = Math.hypot(dx, dz) - o.userData.occR, op = u >= 1.1 ? 1 : Math.max(0, Math.min(1, d / 5)); o.visible = op > .02;
      if (o.visible) o.traverse(m => { if (m.material) { m.material.opacity = op; m.material.depthWrite = op > .98; } }); });
    wrd.setClearColor(0x000000, 0); wrd.render(wscene, wcam);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(wrd.domElement, 0, 0, 1080, 1920); ctx.restore();
  }
  window.WORLD3D = { setup: worldSetup, cam: wcam, setCam: worldCam, project: worldProject, focal: focalPx, render: worldRender, anchors: () => WORLD.anchors || [], groundH, RIG_M: 1.85 / 345 };
  function clamp3(v, a, b) { return Math.max(a, Math.min(b, v)); }
  window.RIG3D = { draw, _models: () => models };
})();
