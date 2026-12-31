// Tekent het spel in 3D met WebGL2, zonder bibliotheek. Krijgt enkel de slang uit slang.js; de regels zitten daar.
import { BLOK_F, BLOK_V, GROTER_F, KLEINER_F, SCHADUW_F, SCHADUW_V, SLOT_F, VLAK_V } from './shaders.js';
const SCHADUW = 2048, MAAT = 20, INTRO = 1100, { PI, min, max, sin, cos, exp, abs, hypot, random } = Math;
const mix = (a, b, f) => a + (b - a) * f, klem = (x, a = 0, b = 1) => min(b, max(a, x)), glad = x => { x = klem(x); return x * x * (3 - 2 * x); };
const veer = x => x >= 1 ? 1 : 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;   // schiet even door, dan rust

// ---------- wiskunde (matrices per kolom)
const maal = (a, b) => { const r = new Float32Array(16); for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) r[k * 4 + i] = a[i] * b[k * 4] + a[4 + i] * b[k * 4 + 1] + a[8 + i] * b[k * 4 + 2] + a[12 + i] * b[k * 4 + 3]; return r; };
const norm = v => { const l = hypot(...v) || 1; return v.map(x => x / l); }, kruis = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], punt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function kijk(oog, doel, boven = [0, 1, 0]) { const z = norm(oog.map((o, i) => o - doel[i])), x = norm(kruis(boven, z)), y = kruis(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -punt(x, oog), -punt(y, oog), -punt(z, oog), 1]); }
const qMaal = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qAs = (x, y, z, h) => { const s = sin(h / 2); return [x * s, y * s, z * s, cos(h / 2)]; }, STIL = [0, 0, 0, 1];
const qDraai = (q, v) => { const u = kruis(q, v).map((c, i) => c + q[3] * v[i]), w = kruis(q, u); return v.map((c, i) => c + 2 * w[i]); };

// ---------- kleur
const lineair = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
const hex = h => [1, 3, 5].map(i => lineair(parseInt(h.slice(i, i + 2), 16) / 255));
const lees = s => { const n = s.match(/[\d.]+/g); return n && n.length >= 3 ? n.slice(0, 3).map(x => lineair(x / 255)) : [0, 0, 0]; };
const meng = (a, b, f) => a.map((x, i) => mix(x, b[i], f)), keer = (a, f) => a.map(x => x * f);
const boog = h => [0, 1, 2].map(i => klem(abs(((h * 6 + [0, 4, 2][i]) % 6 + 6) % 6 - 3) - 1)).map(x => .02 + .93 * x * x);
const ROOD = hex('#E0201A'), GEEL = hex('#FFC629'), WIT = [.95, .95, .95], ZWART = [.012, .012, .014];
/** skin -> kleur en stof van blok i (0 = kop, 1 = staart). stof = [ruw, metaal, licht, parelmoer] */
function skin(naam, i, voor, t) {
  switch (naam) {
    case '#s-friet': return [meng(GEEL, hex('#F2A20C'), i * .5), [.32, 0, .06, 0]];
    case '#s-ketchup': return [meng(ROOD, hex('#8E0E0A'), i * .5), [.12, 0, .04, 0]];
    case '#s-regenboog': return [boog(i * .85 + t * .12), [.22, 0, .22, 0]];
    case '#s-goud': return [hex('#FFC84A'), [.2, 1, .03, 0]];
    default: return [voor[1] > .4 ? keer(voor, .4) : meng(voor, [.5, .5, .5], .02), [.16, 0, voor[1] > .4 ? .12 : 0, .85]];
  }
}

// ---------- vormen: hoekteken + normaal, de shader maakt er een blok op maat van
function kubus(stap) {
  const lijn = []; for (let i = 0; i <= stap; i++) lijn.push([-1, i / stap - 1]); for (let i = 0; i <= stap; i++) lijn.push([1, i / stap]);
  const v = [], idx = [], n = lijn.length;
  for (let as = 0; as < 3; as++) for (const kant of [-1, 1]) {
    const basis = v.length / 6;
    for (const [hy, sy] of lijn) for (const [hx, sx] of lijn) { const h = [], m = []; h[as] = kant; h[(as + 1) % 3] = hx; h[(as + 2) % 3] = hy; m[as] = kant; m[(as + 1) % 3] = sx; m[(as + 2) % 3] = sy; v.push(...h, ...norm(m)); }
    for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) { const a = basis + y * n + x, b = a + 1, c = a + n, d = c + 1; idx.push(...(kant > 0 ? [a, b, d, a, d, c] : [a, d, b, a, c, d])); }
  }
  return { v, idx };
}
function pijlkop() { // dezelfde omtrek als de pijl in de app, met een korte steel en een ronde rand
  const o = [[0, -.6], [.56, -.02], [.36, .19], [.15, -.03], [.15, .42], [-.15, .42], [-.15, -.03], [-.36, .19], [-.56, -.02]], v = [], idx = [], rand = [];
  o.forEach((p, i) => { // met de klok mee gezien van boven: buitenkant ligt links van de looprichting
    const a = o[(i + 8) % 9], b = o[(i + 1) % 9], uit = (s, e) => Math.atan2(-(e[0] - s[0]), e[1] - s[1]), h1 = uit(a, p); let dh = uit(p, b) - h1; dh = Math.atan2(sin(dh), cos(dh));
    for (const f of dh > 0 ? [0, .25, .5, .75, 1] : [0, 1]) rand.push([p, h1 + dh * f]);
  });
  const ringen = []; for (const y of [1, -1]) for (const f of y > 0 ? [PI / 2, PI / 3, PI / 6, 0] : [0, PI / 6, PI / 3, PI / 2]) ringen.push([y, f]);
  for (const [y, f] of ringen) for (const [p, h] of rand) v.push(p[0], y, p[1], cos(h) * cos(f), y * sin(f), sin(h) * cos(f));
  const n = rand.length;
  for (let r = 0; r < ringen.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n, c = a + n, d = b + n; idx.push(a, b, d, a, d, c); }
  for (const y of [1, -1]) { const b = v.length / 6; for (const p of o) v.push(p[0], y, p[1], 0, y, 0); for (const d of [[0, 1, 2], [0, 2, 3], [0, 6, 7], [0, 7, 8], [0, 3, 6], [3, 4, 5], [3, 5, 6]]) idx.push(...(y > 0 ? [d[0], d[2], d[1]] : d).map(i => b + i)); }
  return { v, idx };
}

/** Geeft null als het toestel geen WebGL2 heeft. */
export function maak3d(bord) {
  const gl = bord.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const rustig = matchMedia('(prefers-reduced-motion: reduce)');
  let G = null;   // alles wat op de videokaart staat; na verlies opnieuw gemaakt

  // ---------- videokaart
  function programma(v, f) {
    const p = gl.createProgram();
    for (const [soort, bron] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(soort); gl.shaderSource(s, bron); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error('shader: ' + gl.getShaderInfoLog(s)); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error('programma: ' + gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) ?? 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  function groep({ v, idx }, plaats) {
    const vao = gl.createVertexArray(), buf = gl.createBuffer(), data = new Float32Array(plaats * MAAT); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, MAAT * 4, i * 16); gl.vertexAttribDivisor(2 + i, 1); }
    gl.bindVertexArray(null);
    return { vao, buf, data, n: 0, plaats, idx: idx.length };
  }
  const zet = (g, p, half, r, q, kleur, [ruw, metaal, licht, parel], vloer = 0, taps = 0) => {
    if (g.n >= g.plaats) return;
    const d = g.data, o = g.n++ * MAAT, k = min(r, half[0], half[1], half[2]);
    d[o] = p[0]; d[o + 1] = p[1]; d[o + 2] = p[2]; d[o + 3] = k; d[o + 4] = half[0]; d[o + 5] = half[1]; d[o + 6] = half[2]; d[o + 7] = taps; d[o + 8] = q[0]; d[o + 9] = q[1]; d[o + 10] = q[2]; d[o + 11] = q[3];
    d[o + 12] = kleur[0]; d[o + 13] = kleur[1]; d[o + 14] = kleur[2]; d[o + 15] = ruw; d[o + 16] = metaal; d[o + 17] = licht; d[o + 18] = parel; d[o + 19] = vloer;
  };
  function tex(w, h, intern, formaat, type, { data = null, filter = gl.LINEAR, mip = false } = {}) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, intern, w, h, 0, formaat, type, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
  }
  function doek(w, h, { diepte = false, mip = false } = {}) {
    const f = gl.createFramebuffer(), t = tex(w, h, G.hdr ? gl.RGBA16F : gl.RGBA8, gl.RGBA, G.hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, { mip }); let d = null;
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (diepte) { d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); }
    return { f, t, d, w, h };
  }
  function start() {
    // allebei opvragen: de ene geeft recht op 16-bits kleur op pc's, de andere op gsm's
    const ext = [gl.getExtension('EXT_color_buffer_float'), gl.getExtension('EXT_color_buffer_half_float')];
    G = { hdr: ext.some(Boolean), doeken: null };
    G.schaduwP = programma(SCHADUW_V, SCHADUW_F); G.blokP = programma(BLOK_V, BLOK_F); G.kleinerP = programma(VLAK_V, KLEINER_F); G.groterP = programma(VLAK_V, GROTER_F); G.slotP = programma(VLAK_V, SLOT_F);
    G.fijn = groep(kubus(3), 800); G.tegels = groep(kubus(1), 520); G.kop = groep(pijlkop(), 1); G.leeg = gl.createVertexArray();
    G.schaduwT = tex(SCHADUW, SCHADUW, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    G.schaduwF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, G.schaduwF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, G.schaduwT, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    if (G.hdr) { const d = doek(4, 4); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) G.hdr = false; gl.deleteFramebuffer(d.f); gl.deleteTexture(d.t); }
    G.gloedT = null; gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
  }
  function maakDoeken() {
    const w = bord.width, h = bord.height, oud = G.doeken;
    if (oud) { for (const d of [oud.beeld, oud.spiegel, ...oud.bloei]) { gl.deleteFramebuffer(d.f); gl.deleteTexture(d.t); if (d.d) gl.deleteRenderbuffer(d.d); } gl.deleteFramebuffer(oud.ms.f); gl.deleteRenderbuffer(oud.ms.k); gl.deleteRenderbuffer(oud.ms.d); }
    const soort = G.hdr ? gl.RGBA16F : gl.RGBA8, scherpte = min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, soort, gl.SAMPLES)?.[0] ?? 0), ms = { f: gl.createFramebuffer(), k: gl.createRenderbuffer(), d: gl.createRenderbuffer() };
    gl.bindFramebuffer(gl.FRAMEBUFFER, ms.f);
    gl.bindRenderbuffer(gl.RENDERBUFFER, ms.k); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, scherpte, soort, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, ms.k);
    gl.bindRenderbuffer(gl.RENDERBUFFER, ms.d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, scherpte, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, ms.d);
    const deel = n => [max(1, w >> n), max(1, h >> n)];
    G.doeken = { ms, beeld: doek(w, h), spiegel: doek(...deel(1), { diepte: true, mip: true }), bloei: [1, 2, 3, 4, 5].map(n => doek(...deel(n))) };
  }

  // ---------- toestand van het beeld
  let schaal = min(devicePixelRatio || 1, 2), vak = null, camera = null, vorigeT = 0, slang = null, hoekKop = 0, golven = [], stukken = [], schok = 0, klap = 0, laatsteScore = 0, laatsteFase = '', opgegeten = null, frietT = 0, frietSleutel = '', hap = -9, volg = [0, 0];
  let metingen = [], vorigeMeting = null, vast = false;
  const plaats = ([k, r]) => [k - (slang.kolommen - 1) / 2, r - (slang.rijen - 1) / 2];

  function pas(ruimte) { // ruimte: waar het speelveld moet passen, in px binnen het venster
    vak = { ...ruimte, w: max(1, bord.clientWidth), h: max(1, bord.clientHeight) };
    const w = max(1, Math.round(vak.w * schaal)), h = max(1, Math.round(vak.h * schaal));
    if (bord.width !== w || bord.height !== h) { bord.width = w; bord.height = h; if (G?.doeken && !gl.isContextLost()) maakDoeken(); }
    camera = null;
  }
  function richtCamera() { // zoek de afstand waarop het hele speelveld precies in de ruimte past
    const b = slang.kolommen / 2 + .75, d = slang.rijen / 2 + .75, helling = vak.hoog > vak.breed ? 1.02 : .92, verhouding = vak.w / vak.h, f = 3.1;
    const hoeken = []; for (const x of [-b, b]) for (const z of [-d, d]) for (const y of [-.4, .6]) hoeken.push([x, y, z]);
    const kant = [0, sin(helling), cos(helling)], doos = a => { const m = kijk(kant.map(c => c * a), [0, 0, 0]), o = [9, 9, -9, -9];
      for (const [x, y, z] of hoeken) { const w = -(m[2] * x + m[6] * y + m[10] * z + m[14]); if (w < .5) return null; const sx = (m[0] * x + m[4] * y + m[8] * z + m[12]) * f / verhouding / w, sy = (m[1] * x + m[5] * y + m[9] * z + m[13]) * f / w; o[0] = min(o[0], sx); o[1] = min(o[1], sy); o[2] = max(o[2], sx); o[3] = max(o[3], sy); } return o; };
    let dicht = 1, ver = 400; for (let i = 0; i < 40; i++) { const m = (dicht + ver) / 2, o = doos(m); if (o && (o[2] - o[0]) / 2 * vak.w <= vak.breed && (o[3] - o[1]) / 2 * vak.h <= vak.hoog) ver = m; else dicht = m; }
    const o = doos(ver), mx = (vak.x + vak.breed / 2) / vak.w * 2 - 1, my = 1 - (vak.y + vak.hoog / 2) / vak.h * 2;
    camera = { afstand: ver, kant, helling, f, verhouding, dx: mx - (o[0] + o[2]) / 2, dy: my - (o[1] + o[3]) / 2, mx, my };
  }
  function nieuw(s, hoek) { slang = s; golven = []; stukken = []; schok = klap = laatsteScore = 0; laatsteFase = s.fase; opgegeten = null; frietSleutel = ''; hap = -9; hoekKop = 0; volg = [0, 0]; camera = null; nieuw.hoek = -hoek; }
  const spat = (p, n, kracht, kleuren, licht) => { for (let i = 0; i < n; i++) { const a = random() * 2 * PI, k = kracht * (.35 + random() * .65); stukken.push({ p: [p[0] + cos(a) * .15, .35 + random() * .3, p[1] + sin(a) * .15], v: [cos(a) * k * .6, k * (.9 + random() * .7), sin(a) * k * .6], q: STIL, as: norm([random() - .5, random() - .5, random() - .5]), w: 4 + random() * 10, half: Array(3).fill(.05 + random() * .06), r: .02, kleur: kleuren[i % kleuren.length], stof: [.3, 0, licht, 0], leven: .9 + random() * .7, t: 0 }); } };
  const golf = (p, t, sterk, kleur) => { golven.push({ p, t, sterk, kleur }); if (golven.length > 5) golven.shift(); };
  function hoogte(x, z, t) { let y = 0; for (const g of golven) { const oud = (t - g.t) / 1000, d = hypot(x - g.p[0], z - g.p[1]) - oud * 11; y += g.sterk * exp(-d * d * .9 - oud * 1.7); } return y; }

  // ---------- beeld opbouwen
  function bouw(t, dt, f, naam, voor, achter) {
    const { fijn, tegels, kop } = G, { kolommen: K, rijen: R, lijf, staart, richting, fase, friet, gegeten } = slang, tijd = t / 1000, sinds = t - nieuw.t, intro = rustig.matches ? 1 : klem(sinds / INTRO), start = 1 - (1 - intro) ** 3;
    fijn.n = tegels.n = kop.n = 0;
    const donker = achter[0] + achter[1] + achter[2] < .7, licht = [];   // licht: [x, z, kleur, schaduw, straal]
    // spelgebeurtenissen
    const kv = lijf[0], vorigeKop = staart || gegeten ? lijf[1] : kv, kp = plaats([mix(vorigeKop[0], kv[0], f), mix(vorigeKop[1], kv[1], f)]);
    if (slang.score !== laatsteScore) { laatsteScore = slang.score; opgegeten = gegeten; }
    if (opgegeten && f >= .45) { const p = plaats(opgegeten); opgegeten = null; hap = t; golf(p, t, .42, GEEL); if (!rustig.matches) klap = 1; spat(p, 22, 4.2, [GEEL, GEEL, ROOD], .5); }
    const n = lijf.length, uit = fase === 'dood';
    if (fase !== laatsteFase) {
      if (uit) { golf(kp, t, .8, ROOD); schok = rustig.matches ? 0 : 1; }
      if (fase === 'gewonnen') for (let i = 0; i < 6; i++) { const p = [(random() - .5) * K, (random() - .5) * R]; golf(p, t, .5, GEEL); spat(p, 40, 7, [GEEL, ROOD, boog(random()), boog(random())], .6); }
    }
    // tegels
    const tegel = [meng(achter, voor, donker ? .012 : .07), meng(achter, voor, donker ? .035 : .17)], bx = (K - 1) / 2, bz = (R - 1) / 2;
    for (let r = 0; r < R; r++) for (let k = 0; k < K; k++) {
      const x = k - bx, z = r - bz, h = hoogte(x, z, t), op = glad(intro * 2.4 - hypot(x, z) / (K + R) * 2.6);
      let kleur = tegel[(k + r) & 1]; if (h > .01 && golven.length) kleur = meng(kleur, golven.at(-1).kleur, min(.85, h * 2.2));
      zet(tegels, [x, h - .15 - (1 - op) * 2.5, z], [.485 * op, .15, .485 * op], .045, STIL, kleur, [donker ? .3 : .42, 0, h > .01 ? h * 1.2 : 0, 0], 1);
    }
    zet(tegels, [0, -.42, 0], [(K / 2 + .62) * start, .16, (R / 2 + .62) * start], .08, STIL, meng(achter, voor, donker ? .1 : .6), [.35, 0, 0, 0]);
    // rand
    const randKleur = donker ? meng(achter, voor, .06) : meng(voor, achter, .03), stof = [.2, 0, 0, donker ? .3 : .1];
    for (let i = 0; i < 2 * (K + R) + 4; i++) {
      const L = K + 2, zijde = i < L ? [i - bx - 1, -bz - .9] : i < 2 * L ? [i - L - bx - 1, bz + .9] : i < 2 * L + R ? [-bx - .9, i - 2 * L - bz] : [bx + .9, i - 2 * L - R - bz];
      const x = klem(zijde[0], -bx - .9, bx + .9), z = zijde[1], op = veer(klem(intro * 2 - (i % 7) / 9)), h = hoogte(x, z, t);
      zet(fijn, [x, h + .02 + (op - 1) * 1.2, z], [abs(x) > bx + .8 ? .36 : .47, .27 * max(op, .01), abs(z) > bz + .8 ? .36 : .47], .07, STIL, randKleur, stof);
    }
    // slang
    const doel = Math.atan2(-richting[0], -richting[1]), dh = Math.atan2(sin(doel - hoekKop), cos(doel - hoekKop)), helt = klem(dh, -1, 1) * .3; hoekKop += dh * (1 - exp(-dt * 22));
    const groot = 1 + 3.2 * (1 - glad(intro)), happen = exp(-(((t - hap) / 1000 - .06) ** 2) * 90) * .22, blokken = [];
    for (let i = n - 1; i >= 1; i--) {
      const nu = lijf[i], van = lijf[i + 1] ?? staart, p = plaats(van && (staart || gegeten) ? [mix(van[0], nu[0], f), mix(van[1], nu[1], f)] : nu), a = i / max(n - 1, 1);
      const kern = (t - hap) / 1000 * 16 - i, slik = exp(-kern * kern * .5) * .13, groei = !van && gegeten ? glad(f) : 1, op = veer(klem(intro * 2.2 - .7 - min(i, 4) * .12)), h = max(.001, (mix(.4, .27, a ** 1.6) + slik) * groei * op), y = hoogte(p[0], p[1], t) + h + .03 + sin(tijd * 5 - i * .9) * .018;
      const [kleur, st] = skin(naam, a, voor, tijd); blokken.push({ p: [p[0], y, p[1]], half: [h, h, h], r: .085, q: STIL, kleur, stof: st });
    }
    const [kk, ks] = skin(naam, 0, voor, tijd), wip = sin(tijd * 5) * .018, ky = hoogte(kp[0], kp[1], t) + .36 * groot + .05 + wip + (1 - glad(intro)) * 2;
    const kq = qMaal(qAs(0, 1, 0, hoekKop + (1 - glad(intro)) * (nieuw.hoek + 2 * PI)), qMaal(qAs(0, 0, 1, helt), qAs(1, 0, 0, happen * .8)));
    const kopstuk = { kop: true, p: [kp[0], ky, kp[1]], s: groot * (1 + happen), q: kq, kleur: kk, stof: ks };
    if (uit && laatsteFase !== 'dood') { // uit elkaar knallen
      for (const b of [...blokken, kopstuk]) { const a = random() * 2 * PI, k = 1.5 + random() * 3; stukken.push({ ...b, v: [cos(a) * k - richting[0] * 2, 4 + random() * 5, sin(a) * k - richting[1] * 2], as: norm([random() - .5, random() - .5, random() - .5]), w: 3 + random() * 7, leven: 1e9, t: 0, zwaar: true }); }
      spat(kp, 30, 6, [kk, voor, ROOD], .3);
    }
    laatsteFase = fase;
    const zetKop = k => {
      const s = k.s, p = k.p; zet(kop, p, [s, .3 * s, s], .075 * s, k.q, k.kleur, k.stof); kop.data[3] = .075 * s; for (const i of [4, 6]) kop.data[i] = s + .075 * s;
      const plek3 = v => qDraai(k.q, v.map(c => c * s)).map((c, i) => c + p[i]);
      for (const x of [-.2, .2]) { zet(fijn, plek3([x, .34, -.2]), [.105 * s, .1 * s, .115 * s], .035 * s, k.q, WIT, [.2, 0, .12, 0]); zet(fijn, plek3([x, .39, -.27]), [.055 * s, .07 * s, .06 * s], .02 * s, k.q, ZWART, [.08, 0, 0, 0]); }
      licht.push([p[0], p[2], k.kleur, 1, .55 * s]);
    };
    if (!uit) { for (const b of blokken) { zet(fijn, b.p, b.half, b.r, b.q, b.kleur, b.stof); licht.push([b.p[0], b.p[2], b.kleur, b.half[0] / .4, .5]); } zetKop(kopstuk); }
    // losse stukken
    const gx = bx + .5, gz = bz + .5;
    stukken = stukken.filter(s => (s.t += dt) < s.leven);
    for (const s of stukken) {
      const h = s.kop ? .3 : s.half[1]; s.v[1] -= 16 * dt; for (let i = 0; i < 3; i++) s.p[i] += s.v[i] * dt;
      if (abs(s.p[0]) < gx + .8 && abs(s.p[2]) < gz + .8 && s.p[1] < h && s.p[1] > -.6) { s.p[1] = h; s.v[1] = abs(s.v[1]) > 1 ? -s.v[1] * .42 : 0; s.v[0] *= .72; s.v[2] *= .72; s.w *= .55; }
      if (s.zwaar) for (const [i, g] of [[0, gx], [2, gz]]) if (abs(s.p[i]) > g - h) { s.p[i] = Math.sign(s.p[i]) * (g - h); s.v[i] *= -.5; }
      s.q = qMaal(qAs(...s.as, s.w * dt), s.q); const l = hypot(...s.q); s.q = s.q.map(c => c / l);
      if (s.kop) { zetKop(s); continue; }
      const m = klem((s.leven - s.t) * 3); zet(fijn, s.p, s.half.map(c => c * m), s.r, s.q, s.kleur, s.stof); if (s.zwaar && s.p[1] < 1.5) licht.push([s.p[0], s.p[2], s.kleur, .8, .5]);
    }
    // frietjes
    const bak = (v, s, y0) => {
      const [x, z] = plaats(v), q = qAs(0, 1, 0, tijd * 1.1), y = hoogte(x, z, t) + y0, in3 = c => qDraai(q, c.map(w => w * s)).map((w, i) => w + [x, y, z][i]);
      zet(fijn, in3([0, .24, 0]), [.27 * s, .24 * s, .2 * s], .04 * s, q, ROOD, [.28, 0, .1, 0], 0, .16);
      for (const [a, b, l] of [[-.2, .06, .2], [-.1, -.08, .29], [-.02, .08, .24], [.07, -.06, .32], [.13, .07, .22], [.21, -.03, .25]]) zet(fijn, in3([a, .42 + l * .55, b]), [.05 * s, l * s, .05 * s], .014 * s, qMaal(q, qAs(0, 0, 1, -a * .7)), GEEL, [.4, 0, .28, 0]);
      licht.push([x, z, keer(GEEL, 1.6), .7 * s, .6]);
    };
    if (friet) { const sleutel = friet + ''; if (sleutel !== frietSleutel) { frietSleutel = sleutel; frietT = max(t, nieuw.t + (rustig.matches ? 0 : 500)); } const s = veer(klem((t - frietT) / 420)); if (t > frietT) bak(friet, max(.01, s) * 1.28, .1 + sin(tijd * 3) * .05); }
    if (opgegeten) bak(opgegeten, 1.28 * (1 - f), .1);
    golven = golven.filter(g => t - g.t < 3000);
    return { licht, donker, kp, start };
  }
  /** Kaart van het veld: zachte schaduw (a) en gekleurd licht (rgb) onder alles wat erop staat. */
  function gloed(licht, sterk) {
    const w = (slang.kolommen + 2) * 3, h = (slang.rijen + 2) * 3, n = w * h * 4;
    if (!G.gloedT || G.gloedW !== w || G.gloedH !== h) { if (G.gloedT) gl.deleteTexture(G.gloedT); G.gloedT = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE); G.gloedW = w; G.gloedH = h; G.som = new Float32Array(n); G.bytes = new Uint8Array(n); }
    const d = G.som; d.fill(0);
    for (const [x, z, c, zwart, straal] of licht) { const cx = (x + slang.kolommen / 2 + 1) * 3 - .5, cy = (z + slang.rijen / 2 + 1) * 3 - .5, m = min(9, Math.ceil(straal * 9)), v = 1 / (straal * straal * 9);
      for (let y = max(0, Math.ceil(cy - m)); y <= min(h - 1, cy + m); y++) for (let q = max(0, Math.ceil(cx - m)); q <= min(w - 1, cx + m); q++) { const r2 = ((q - cx) ** 2 + (y - cy) ** 2) * v, o = (y * w + q) * 4, a = exp(-r2 * 1.1) * zwart, g = exp(-r2 * .28) * sterk; d[o] = max(d[o], c[0] * g); d[o + 1] = max(d[o + 1], c[1] * g); d[o + 2] = max(d[o + 2], c[2] * g); d[o + 3] = max(d[o + 3], a); } }
    for (let i = 0; i < n; i++) G.bytes[i] = min(255, d[i] * 255);
    gl.bindTexture(gl.TEXTURE_2D, G.gloedT); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, G.bytes);
  }

  // ---------- tekenen
  const schets = g => { if (!g.n) return; gl.bindVertexArray(g.vao); gl.drawElementsInstanced(gl.TRIANGLES, g.idx, gl.UNSIGNED_SHORT, 0, g.n); };
  const bind = (eenheid, t) => { gl.activeTexture(gl.TEXTURE0 + eenheid); gl.bindTexture(gl.TEXTURE_2D, t); };
  function vlak(p, doelF, w, h, t) { gl.bindFramebuffer(gl.FRAMEBUFFER, doelF); gl.viewport(0, 0, w, h); if (t) { bind(0, t.t); gl.uniform1i(p.u.u_t, 0); gl.uniform2f(p.u.u_px, 1 / t.w, 1 / t.h); } gl.drawArrays(gl.TRIANGLES, 0, 3); }

  function meet(dt) { // te traag? dan minder pixels, maar enkel als dat ook echt helpt
    if (vast || dt > .25) return;
    metingen.push(dt); if (metingen.length < 45) return;
    const m = metingen.sort((a, b) => a - b)[22]; metingen = [];
    if (vorigeMeting && m > vorigeMeting.m * .88) { schaal = vorigeMeting.schaal; vast = true; pas(vak); return; }
    if (m > .022 && schaal > .8) { vorigeMeting = { m, schaal }; schaal = max(.8, schaal * .78); pas(vak); } else vast = m <= .022;
  }
  function teken(s, t, f, { naam, voor, achter }) {
    if (gl.isContextLost() || !vak) return;
    if (!G) start();
    const echt = max(0, t - vorigeT) / 1000, dt = min(.05, echt); vorigeT = t; if (s.fase === 'bezig') meet(echt);
    if (!G.doeken) maakDoeken(); if (!camera) richtCamera();
    voor = lees(voor); achter = lees(achter);
    const { licht, donker, kp, start: intro } = bouw(t, dt, f, naam, voor, achter), { doeken: D, blokP: B } = G, w = bord.width, h = bord.height;
    for (const g of [G.fijn, G.tegels, G.kop]) { gl.bindBuffer(gl.ARRAY_BUFFER, g.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, g.data, 0, g.n * MAAT); }
    gl.activeTexture(gl.TEXTURE0); gloed(licht, donker ? .5 : .3);

    // camera: beweegt licht mee, trilt bij een klap
    schok *= exp(-dt * 4.5); klap *= exp(-dt * 7); const rust = rustig.matches ? 0 : 1, glijd = 1 - exp(-dt * 3); volg = [mix(volg[0], kp[0] * rust, glijd), mix(volg[1], kp[1] * rust, glijd)];
    const c = camera, beef = i => (sin(t * .071 + i * 2) + sin(t * .113 + i * 5)) * .22 * schok, zwaai = (1 - intro), hel = c.helling + zwaai * .5, zij = volg[0] * .004 + sin(t * .0004) * .008 * rust, a = c.afstand * (1 - klap * .022 + zwaai * .25);
    const doel = [volg[0] * .02 + beef(0), 0, volg[1] * .02 + beef(1)], oog = [doel[0] + sin(zij) * cos(hel) * a, sin(hel) * a, doel[2] + cos(zij) * cos(hel) * a], na = max(.5, a - 30), ver = a + 30;
    const P = new Float32Array([c.f / c.verhouding, 0, 0, 0, 0, c.f, 0, 0, -c.dx, -c.dy, -(ver + na) / (ver - na), -1, 0, 0, -2 * ver * na / (ver - na), 0]), beeld = maal(P, kijk(oog, doel));
    const zon = norm([-.5, 1, .28]), straal = hypot(slang.kolommen, slang.rijen) / 2 + 1.6, L = maal(new Float32Array([1 / straal, 0, 0, 0, 0, 1 / straal, 0, 0, 0, 0, -1 / 40, 0, 0, 0, 0, 1]), kijk(zon.map(x => x * 30), [0, 0, 0]));
    L[14] -= .25;   // diepte rond het midden

    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.schaduwF); gl.viewport(0, 0, SCHADUW, SCHADUW); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(G.schaduwP.p); gl.uniformMatrix4fv(G.schaduwP.u.u_licht, false, L);
    schets(G.fijn); schets(G.kop);

    gl.useProgram(B.p); const u = B.u, v3 = (n, x) => gl.uniform3f(u[n], ...x), tint = meng([1, 1, 1], achter, donker ? 0 : .35);
    gl.uniformMatrix4fv(u.u_beeld, false, beeld); gl.uniformMatrix4fv(u.u_licht, false, L); v3('u_zon', zon);
    v3('u_zonkleur', donker ? [1.15, 1.08, 1] : [.76, .73, .68]); v3('u_lucht', donker ? [.2, .23, .34] : keer(tint, .36)); v3('u_grond', donker ? [.05, .05, .09] : keer(tint, .2));
    v3('u_lampA', donker ? [.9, 1, 1.5] : [1.9, 1.9, 2]); v3('u_lampB', donker ? [1.2, .85, .85] : [1.6, 1.5, 1.3]); gl.uniform1f(u.u_glans, donker ? .5 : .2);
    gl.uniform2f(u.u_veld, slang.kolommen + 2, slang.rijen + 2); gl.uniform2f(u.u_scherm, w, h); gl.uniform1i(u.u_schaduw, 0); gl.uniform1i(u.u_gloed, 1); gl.uniform1i(u.u_reflectie, 2);
    bind(0, G.schaduwT); bind(1, G.gloedT); bind(2, null); gl.clearColor(0, 0, 0, 0);
    // spiegelbeeld in de vloer
    gl.bindFramebuffer(gl.FRAMEBUFFER, D.spiegel.f); gl.viewport(0, 0, D.spiegel.w, D.spiegel.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform1f(u.u_spiegel, -1); gl.uniform3f(u.u_oog, oog[0], -oog[1], oog[2]); gl.frontFace(gl.CW); schets(G.fijn); schets(G.kop); gl.frontFace(gl.CCW);
    bind(2, D.spiegel.t); gl.generateMipmap(gl.TEXTURE_2D);
    // het echte beeld
    gl.bindFramebuffer(gl.FRAMEBUFFER, D.ms.f); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform1f(u.u_spiegel, 1); gl.uniform3f(u.u_oog, ...oog); schets(G.fijn); schets(G.kop); schets(G.tegels);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, D.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, D.beeld.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, D.ms.f); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);

    // gloed en afwerking
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(G.leeg); gl.useProgram(G.kleinerP.p);
    D.bloei.forEach((d, i) => { gl.uniform1f(G.kleinerP.u.u_drempel, i ? 0 : G.hdr ? .95 : .85); vlak(G.kleinerP, d.f, d.w, d.h, i ? D.bloei[i - 1] : D.beeld); });
    gl.useProgram(G.groterP.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = D.bloei.length - 1; i > 0; i--) vlak(G.groterP, D.bloei[i - 1].f, D.bloei[i - 1].w, D.bloei[i - 1].h, D.bloei[i]); gl.disable(gl.BLEND);
    const S = G.slotP; gl.useProgram(S.p); bind(1, D.bloei[0].t); gl.uniform1i(S.u.u_bloei, 1); gl.uniform3f(S.u.u_achter, ...achter); gl.uniform3f(S.u.u_tint, ...(donker ? [.03, .032, .045] : [0, 0, 0])); gl.uniform1f(S.u.u_kracht, donker ? .16 : .05); gl.uniform1f(S.u.u_donker, donker ? 1 : 0); gl.uniform2f(S.u.u_midden, (c.mx + 1) / 2, (c.my + 1) / 2); gl.uniform2f(S.u.u_scherm, w, h);
    vlak(S, null, w, h, D.beeld);
  }
  bord.addEventListener('webglcontextlost', e => { e.preventDefault(); G = null; });   // komt terug: teken() maakt alles opnieuw
  start();
  return { plat: false, kort: 11, rek: 1.1, pas, teken, nieuw(s, hoek, t) { nieuw.t = t; nieuw(s, hoek); } };
}
