// Verborgen spelletje: vijf keer op de pijl tikken en de pijl wordt een slang die frietjes eet.
import { maakSlang, veldmaat } from './slang.js';
import { maak2d } from './teken2d.js';
import { maak3d } from './teken3d.js';
const el = id => document.getElementById(id);
const venster = el('spel'), veld = el('veld'), score = el('score'), record = el('record'), hint = el('hint'), opnieuw = el('opnieuw');
const VEEG = 22;   // px
const toetsen = { ArrowUp: 'op', ArrowDown: 'neer', ArrowLeft: 'links', ArrowRight: 'rechts', KeyW: 'op', KeyS: 'neer', KeyA: 'links', KeyD: 'rechts' }; // e.code: plaats op het toetsenbord, dus ook ZQSD
let bord = el('bord'), slang = null, frame = 0, vorige = 0, over = 0, vinger = null;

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
let schilder = null;
function kiesSchilder() { // 3D als het kan, anders plat
  if (schilder) return;
  try { schilder = maak3d(bord); } catch (e) { console.warn('3D lukt niet:', e); const vers = bord.cloneNode(); bord.replaceWith(vers); bord = vers; }   // een doek met WebGL kan niet meer plat
  schilder ??= maak2d(bord);
  venster.classList.toggle('plat', schilder.plat);
}
function teken(t) {
  const { fase } = slang, f = fase === 'bezig' || fase === 'pauze' ? Math.min(1, over / slang.tempo) : 1, stijl = getComputedStyle(venster);
  schilder.teken(slang, t, f, { naam: el('vorm').getAttribute('href'), voor: stijl.color, achter: stijl.backgroundColor });
}
function pas() { // enkel de maat; een lopend spel houdt zijn vakjes, ook als je de gsm draait
  const r = veld.getBoundingClientRect(), v = venster.getBoundingClientRect();
  schilder.pas({ x: r.x - v.x, y: r.y - v.y, breed: r.width, hoog: r.height });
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
  const t = performance.now(), rad = hoek * Math.PI / 180;
  kiesSchilder();
  slang = maakSlang(...veldmaat(veld.clientWidth, veld.clientHeight * schilder.rek, schilder.kort));
  over = 0; vinger = null; vorige = t;
  pas(); schilder.nieuw(slang, Math.atan2(Math.sin(rad), Math.cos(rad)), t);   // kortste draai
  tekst(); bord.focus({ preventScroll: true });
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
  frame = requestAnimationFrame(lus);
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
new ResizeObserver(() => { if (venster.open && schilder) pas(); }).observe(veld);
