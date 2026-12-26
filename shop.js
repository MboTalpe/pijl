// Scherm van de shop en alles wat gekochte spullen doen.
import { DAGBONUS, PAKKETTEN, WAREN, inWoorden, maakWinkel } from './winkel.js';
import { verschil } from './kern.js';
const el = id => document.getElementById(id), wortel = document.documentElement;
const opslag = (() => { try { return localStorage; } catch { return { getItem: () => null, setItem() {} }; } })();
const winkel = maakWinkel(opslag), vandaag = () => new Date().toLocaleDateString('sv');
const munten = n => n.toLocaleString('nl-BE') + ' coins';
const maak = (tag, klas, tekst) => { const e = document.createElement(tag); if (klas) e.className = klas; if (tekst != null) e.textContent = tekst; return e; };
const SVG = 'http://www.w3.org/2000/svg';
function pijltje(id) { const s = document.createElementNS(SVG, 'svg'), u = document.createElementNS(SVG, 'use'); s.setAttribute('viewBox', '-50 -50 100 100'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#s-' + id); s.append(u); return s; }

export function balk() { document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.body).backgroundColor; }
function pasToe() {
  el('vorm').setAttribute('href', '#s-' + (winkel.gekozen('skin') || 'gewoon'));
  wortel.dataset.achtergrond = winkel.gekozen('achtergrond');
  el('vip').hidden = !winkel.isAan('vip');
  balk();
}
function teken() {
  el('saldo').textContent = munten(winkel.coins);
  el('bonus').hidden = !winkel.bonusKan(vandaag());
  for (const w of WAREN) { const k = el('w-' + w.id), aan = winkel.isAan(w.id), heeft = winkel.heeft(w.id);
    k.setAttribute('aria-pressed', aan); k.querySelector('.stand').textContent = !heeft ? munten(w.prijs) : aan ? 'Aan' : 'Gekocht'; }
}
const zeg = t => { el('kassa').textContent = t; };
function koop(w) {
  const r = winkel.tik(w.id);
  if (r === 'te weinig') zeg(`Nog ${munten(w.prijs - winkel.coins)} tekort.`);
  else if (r === 'gekocht') zeg(w.id === 'reclame' ? 'Er was al geen reclame. Bedankt!' : `${w.naam} is van jou.`);
  else zeg(`${w.naam} staat ${r}.`);
  pasToe(); teken();
}
el('bonus').textContent = `Dagbonus: ${munten(DAGBONUS)}`;
el('bonus').addEventListener('click', () => { if (winkel.bonus(vandaag())) zeg('Tot morgen!'); teken(); });
for (const p of PAKKETTEN) { const k = maak('button', 'pak'); k.type = 'button'; k.id = 'p-' + p.id; k.append(maak('b', '', munten(p.coins)), maak('span', '', p.naam), maak('span', 'stand', p.prijs));
  k.addEventListener('click', () => { winkel.stort(p.id); zeg(`${munten(p.coins)} erbij. Aangerekend: €0,00.`); teken(); }); el('pakken').append(k); }
for (const w of WAREN) { const k = maak('button', 'ware ' + w.soort); k.type = 'button'; k.id = 'w-' + w.id;
  if (w.soort === 'skin') k.append(pijltje(w.id)); if (w.soort === 'achtergrond') { const v = maak('span', 'vlak'); v.dataset.kleur = w.id; k.append(v); }
  k.append(maak('b', '', w.naam)); if (w.uitleg) k.append(maak('span', 'uitleg', w.uitleg)); k.append(maak('span', 'stand')); k.addEventListener('click', () => koop(w)); el('rek-' + w.soort).append(k); }
el('naarshop').addEventListener('click', () => { zeg(''); teken(); el('shop').showModal(); });
el('shopsluit').addEventListener('click', () => el('shop').close());

let juist = false, aangekomen = false;
/** Elke beeldverversing: effecten die bij de huidige stand horen. */
export function effecten(u) {
  const naald = u.type === 'naald', scheef = naald && u.modus === 'live' ? Math.abs(verschil(0, u.hoek)) : 180;
  if (!juist && scheef <= 10) { juist = true; if (winkel.isAan('tril')) navigator.vibrate?.(60); } else if (scheef > 20) juist = false;
  const w = naald && winkel.isAan('woorden') ? inWoorden(u.hoek - u.roos) : ''; // hoek t.o.v. scherm + kijkrichting = windrichting
  if (el('woorden').textContent !== w) { el('woorden').textContent = w; el('woorden').hidden = !w; }
  if (u.code === 'ER') { if (!aangekomen) { aangekomen = true; if (winkel.isAan('regen')) regen(); } } else if (naald) aangekomen = false;
}
function regen() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < 45; i++) { const f = maak('i', 'frietje'); f.style.left = Math.random() * 100 + 'vw'; f.style.animationDelay = Math.random() * 1.8 + 's'; f.style.rotate = Math.random() * 360 + 'deg'; f.addEventListener('animationend', () => f.remove()); document.body.append(f); }
}
pasToe(); teken();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => setTimeout(balk));
