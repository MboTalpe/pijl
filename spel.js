// Verborgen spelletje: vijf keer op de pijl tikken en de pijl wordt een slang die frietjes eet.
import { maakSlang, veldmaat } from './slang.js';
const el = id => document.getElementById(id);
const venster = el('spel'), veld = el('veld'), bord = el('bord'), ctx = bord.getContext('2d'), score = el('score'), record = el('record'), hint = el('hint'), opnieuw = el('opnieuw');
const INTRO = 550, VEEG = 22;   // ms, px
const toetsen = { ArrowUp: 'op', ArrowDown: 'neer', ArrowLeft: 'links', ArrowRight: 'rechts', KeyW: 'op', KeyS: 'neer', KeyA: 'links', KeyD: 'rechts' }; // e.code: plaats op het toetsenbord, dus ook ZQSD
let slang = null, vak = 0, frame = 0, vorige = 0, over = 0, begin = 0, hoek0 = 0, vinger = null;

let beste = (() => { try { const n = Number(localStorage.getItem('pijl-slang')); return Number.isSafeInteger(n) && n > 0 ? n : 0; } catch { return 0; } })();
const frietjes = n => n === 1 ? '1 frietje' : `${n} frietjes`;
export const speelt = () => venster.open;

// ---------- tekst
function tekst() {
  const { fase, score: n } = slang, uit = fase === 'dood' || fase === 'gewonnen', veeg = matchMedia('(pointer: coarse)').matches;
  let nieuw = false;
  if (n > beste) { beste = n; nieuw = true; try { localStorage.setItem('pijl-slang', n); } catch { /* mag */ } }
  if (nieuw) slang.nieuwRecord = true;
  score.textContent = frietjes(n);
  record.textContent = beste ? `Record: ${beste}` : '';
  hint.textContent = fase === 'klaar' ? (veeg ? 'Veeg om te sturen' : 'Stuur met de pijltjestoetsen')
    : fase === 'pauze' ? (veeg ? 'Pauze. Veeg om verder te spelen' : 'Pauze. Druk op een pijltje om verder te spelen')
    : fase === 'gewonnen' ? 'Alles op! Je hebt gewonnen.' : uit ? (slang.nieuwRecord ? 'Nieuw record!' : 'Botsing!') : '';
  if (uit && opnieuw.hidden) { opnieuw.hidden = false; opnieuw.focus({ preventScroll: true }); } else if (!uit) opnieuw.hidden = true;
}

// ---------- tekenen
const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
function verf(voor) { // dezelfde skins als de pijl
  const h = slang.rijen * vak, b = slang.kolommen * vak, loop = (g, s) => { for (const [p, k] of s) g.addColorStop(p, k); return g; };
  switch (el('vorm').getAttribute('href')) {
    case '#s-friet': return { vul: '#F8C93A', rand: '#C98A12' };
    case '#s-ketchup': return { vul: '#D7261E' };
    case '#s-regenboog': return { vul: loop(ctx.createLinearGradient(0, 0, 0, h), [[0, '#E5352B'], [.2, '#F58A1F'], [.4, '#F4CC22'], [.6, '#3BA64A'], [.8, '#2B72D9'], [1, '#8A3FC4']]) };
    case '#s-goud': return { vul: loop(ctx.createLinearGradient(0, 0, b, h), [[0, '#FFF0A8'], [.3, '#E3B02C'], [.5, '#FFE68A'], [.75, '#B8821A'], [1, '#EBC04A']]), rand: '#8F6412' };
    default: return { vul: voor };
  }
}
function tekenFriet([k, r], schaal = 1) {
  ctx.save(); ctx.translate((k + .5) * vak, (r + .5) * vak); ctx.scale(vak * schaal, vak * schaal);
  ctx.lineWidth = .035; ctx.fillStyle = '#F8C93A'; ctx.strokeStyle = '#C98A12';
  for (const [x, top, kantel] of [[-.2, -.32, -.16], [.2, -.34, .16], [-.07, -.44, -.05], [.08, -.4, .06]]) {
    ctx.save(); ctx.translate(x, .1); ctx.rotate(kantel); ctx.beginPath(); ctx.rect(-.06, top - .1, .12, .3 - top); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  ctx.fillStyle = '#D7261E'; ctx.strokeStyle = '#8E1510';
  ctx.beginPath(); ctx.moveTo(-.33, -.08); ctx.quadraticCurveTo(0, .1, .33, -.08); ctx.lineTo(.24, .43); ctx.lineTo(-.24, .43); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
function tekenSlang(f, voor) {
  const { lijf, staart, richting, fase } = slang, { vul, rand } = verf(voor), p = v => [(v[0] + .5) * vak, (v[1] + .5) * vak];
  const gestart = staart || slang.gegeten;
  const kop = p(gestart ? mix(lijf[1], lijf[0], f) : lijf[0]), voorkant = [kop[0] + richting[0] * vak * .25, kop[1] + richting[1] * vak * .25], punten = [voorkant, kop, ...lijf.slice(1).map(p)];   // steel loopt door tot in de punt
  if (staart) punten.push(p(mix(staart, lijf.at(-1), f)));
  const steel = () => { ctx.beginPath(); punten.forEach((q, i) => i ? ctx.lineTo(...q) : ctx.moveTo(...q)); ctx.stroke(); };
  // de kop is die van de pijl: zelfde vorm, zonder steel
  const punt = () => { ctx.save(); ctx.translate(...kop); ctx.rotate(Math.atan2(richting[0], -richting[1])); ctx.scale(vak, vak);
    ctx.beginPath(); for (const [x, y] of [[0, -.5], [.58, .13], [.38, .32], [0, -.1], [-.38, .32], [-.58, .13]]) ctx.lineTo(x, y); ctx.closePath(); ctx.restore(); };
  ctx.save();
  if (fase === 'dood') ctx.globalAlpha = .45;
  ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
  if (rand) { ctx.strokeStyle = rand; ctx.lineWidth = vak * .4; steel(); punt(); ctx.lineWidth = vak * .08; ctx.stroke(); }
  ctx.strokeStyle = vul; ctx.lineWidth = vak * .32; steel(); ctx.fillStyle = vul; punt(); ctx.fill();
  ctx.restore();
}
function teken(t) {
  const { kolommen, rijen, friet, gegeten, fase } = slang, dpr = bord.width / (kolommen * vak), f = fase === 'bezig' || fase === 'pauze' ? Math.min(1, over / slang.tempo) : 1;
  const voor = getComputedStyle(venster).color, intro = 1 - (1 - Math.min(1, (t - begin) / INTRO)) ** 3;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, kolommen * vak, rijen * vak);
  if (friet) tekenFriet(friet, intro);
  if (gegeten && f < .5) tekenFriet(gegeten);
  if (intro < 1 && fase === 'klaar') { // de grote pijl krimpt tot slang
    const x = (slang.lijf[0][0] + .5) * vak, y = (slang.lijf[0][1] + 2) * vak, s = 1 + 1.2 * (1 - intro);
    ctx.translate(x, y); ctx.rotate(hoek0 * (1 - intro)); ctx.scale(s, s); ctx.translate(-x, -y);
  }
  tekenSlang(f, voor);
}
function pas() { // enkel de maat; een lopend spel houdt zijn vakjes, ook als je de gsm draait
  if (!slang) return;
  const { kolommen: k, rijen: r } = slang, dpr = devicePixelRatio || 1;
  vak = Math.max(4, Math.floor(Math.min((veld.clientWidth - 4) / k, (veld.clientHeight - 4) / r)));
  bord.style.width = k * vak + 4 + 'px'; bord.style.height = r * vak + 4 + 'px';   // + 2 px rand aan elke kant
  bord.width = Math.round(k * vak * dpr); bord.height = Math.round(r * vak * dpr);
  teken(performance.now());
}

// ---------- spel
function lus(t) {
  frame = requestAnimationFrame(lus);
  const dt = Math.min(100, Math.max(0, t - vorige)); vorige = t;   // een hapering mag geen sprong geven
  if (slang.fase === 'bezig') {
    over += dt;
    while (slang.fase === 'bezig' && over >= slang.tempo) { const n = slang.score; over -= slang.tempo; slang.stap(); if (slang.score !== n || slang.fase !== 'bezig') tekst(); }
  }
  teken(t);
}
function nieuw(hoek = 0) {
  slang = maakSlang(...veldmaat(veld.clientWidth, veld.clientHeight));
  over = 0; vinger = null;
  hoek0 = Math.atan2(Math.sin(hoek * Math.PI / 180), Math.cos(hoek * Math.PI / 180));   // kortste draai
  begin = matchMedia('(prefers-reduced-motion: reduce)').matches ? -INTRO : performance.now();
  tekst(); pas(); bord.focus({ preventScroll: true });
}
function stuur(naam) {
  const voor = slang.fase;
  if (voor === 'klaar') over = slang.tempo;   // meteen vertrekken
  slang.stuur(naam);
  if (slang.fase !== voor) tekst();
}
function pauzeer() { if (venster.open && slang?.fase === 'bezig') { slang.pauzeer(); tekst(); } }

/** hoek: hoe de pijl nu staat, in graden, zodat de slang daaruit vertrekt. */
export function startSpel(hoek) {
  if (venster.open) return;
  venster.showModal(); nieuw(hoek);
  vorige = performance.now(); frame = requestAnimationFrame(lus);
}
venster.addEventListener('close', () => cancelAnimationFrame(frame));
el('spelsluit').addEventListener('click', () => venster.close());
opnieuw.addEventListener('click', () => nieuw());
venster.addEventListener('keydown', e => {
  const naam = toetsen[e.code];
  if (!naam || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault(); if (!e.repeat) stuur(naam);
});
venster.addEventListener('pointerdown', e => { if (e.isPrimary && !e.target.closest('button')) vinger = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
venster.addEventListener('pointermove', e => {
  if (vinger?.id !== e.pointerId) return;
  const dx = e.clientX - vinger.x, dy = e.clientY - vinger.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < VEEG) return;
  vinger.x = e.clientX; vinger.y = e.clientY;   // blijven vegen zonder los te laten mag ook
  stuur(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'rechts' : 'links') : dy > 0 ? 'neer' : 'op');
});
for (const s of ['pointerup', 'pointercancel']) venster.addEventListener(s, e => { if (vinger?.id === e.pointerId) vinger = null; });
document.addEventListener('visibilitychange', () => { if (document.hidden) pauzeer(); });
addEventListener('blur', pauzeer);
new ResizeObserver(() => { if (venster.open) pas(); }).observe(veld);
