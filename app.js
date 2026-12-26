// Scherm en sensoren. Wat er getoond wordt, beslist kern.js.
import * as data from './data.js';
import { bepaal, volg } from './kern.js';
import { maakSchud } from './schud.js';

const el = id => document.getElementById(id);
const pijl = el('pijl'), noord = el('noord'), titel = el('titel'), doe = el('doe'), knop = el('knop'), bron = el('bron');
let locatie = null, locatieFout = null, kompas = null, getoond = null, vorigeFrame = 0;

// ---------- locatie
const opties = { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 };
function raak(p) {
  if (locatie && p.timestamp < locatie.tijd) return;
  locatieFout = null;
  locatie = { lat: p.coords.latitude, lon: p.coords.longitude, nauwkeurig: p.coords.accuracy, snelheid: p.coords.speed, tijd: p.timestamp };
}
function mis(e) {
  if (e.code === 1) { locatie = null; locatieFout = 'geweigerd'; }
  else if (!locatie) locatieFout = 'weg';   // een oude locatie vervalt vanzelf in kern.js
}
function startLocatie() {
  if (!navigator.geolocation) { locatieFout = 'weg'; return; }
  navigator.geolocation.watchPosition(raak, mis, opties);
  // watchPosition zwijgt vaak als je stilstaat; vraag daarom zelf een verse plek
  setInterval(() => { if (!document.hidden) navigator.geolocation.getCurrentPosition(raak, mis, opties); }, 8_000);
}

// ---------- kompas
const isGsm = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const schermhoek = () => screen.orientation?.angle ?? ((window.orientation ?? 0) + 360) % 360;
function draai(e) {
  const ios = typeof e.webkitCompassHeading === 'number';
  if (!ios && !(e.absolute === true && typeof e.alpha === 'number')) return; // relatieve hoek of leeg: onbruikbaar
  kompas = {
    soort: 'live', kop: ios ? e.webkitCompassHeading : 360 - e.alpha, beta: e.beta, gamma: e.gamma,
    schermhoek: schermhoek(), fout: ios ? (e.webkitCompassAccuracy ?? NaN) : null, tijd: Date.now(),
  };
}
async function startKompas() {
  // iPhone: beide vragen in dezelfde tik; een weigering van beweging kost enkel het schudden
  try { window.DeviceMotionEvent?.requestPermission?.().catch(() => {}); } catch { /* mag mislukken */ }
  const D = window.DeviceOrientationEvent;
  if (!D) { kompas = { soort: 'geen' }; return; }
  if (typeof D.requestPermission === 'function') {
    let antwoord; try { antwoord = await D.requestPermission(); } catch { antwoord = 'denied'; }
    if (antwoord !== 'granted') { kompas = { soort: isGsm ? 'geweigerd' : 'geen' }; return; }
  }
  addEventListener('deviceorientationabsolute', draai);
  addEventListener('deviceorientation', draai);
  setTimeout(() => { kompas ??= { soort: 'geen' }; }, 3_000);
}

// ---------- scherm
function toon(u, t) {
  const naald = u.type === 'naald';
  if (naald) {
    const d = volg(getoond, u.hoek);
    getoond = getoond == null ? d : getoond + (d - getoond) * (1 - Math.exp(-(t - vorigeFrame) / 90));
    pijl.style.transform = `rotate(${getoond}deg)`;
  } else getoond = null;
  pijl.toggleAttribute('hidden', !naald);
  noord.hidden = !(naald && u.modus === 'noord');
  const a = naald ? '' : u.titel, b = naald ? '' : u.doe;
  if (titel.textContent !== a) titel.textContent = a;
  if (doe.textContent !== b) doe.textContent = b;
}
function lus(t) {
  toon(bepaal({ veilig: isSecureContext, locatie, locatieFout, kompas, data, nu: Date.now() }), t);
  vorigeFrame = t;
  requestAnimationFrame(lus);
}
async function wakker() { try { await navigator.wakeLock?.request('screen'); } catch { /* mag mislukken */ } }

function begin() {
  const schud = maakSchud(window.wisselThema);   // pas hier, zodat de 8-beweging vooraf niet meetelt
  addEventListener('devicemotion', e => schud(e, performance.now()));
  document.body.classList.remove('vraag');
  knop.hidden = true; bron.hidden = true;
  wakker();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wakker(); });
  requestAnimationFrame(t => { vorigeFrame = t; lus(t); });
}
knop.addEventListener('click', () => {
  startKompas(); startLocatie();
  if (/Android/i.test(navigator.userAgent)) {
    // Android zegt niet of het kompas goed staat, dus eerst laten kalibreren
    document.body.classList.add('vraag');
    titel.textContent = 'Draai je gsm een paar keer in een 8'; doe.textContent = 'Zo staat je kompas juist.';
    knop.textContent = 'Klaar'; bron.hidden = true;
    knop.addEventListener('click', begin, { once: true });
  } else begin();
}, { once: true });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
