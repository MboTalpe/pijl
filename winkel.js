// De shop: nepgeld, er wordt nooit iets aangerekend. Alles staat enkel op dit toestel.
export const PAKKETTEN = [
  { id: 'klein', naam: 'Handvol', coins: 100, prijs: '€1,99' },
  { id: 'menu', naam: 'Menu', coins: 550, prijs: '€8,99' },
  { id: 'emmer', naam: 'Emmer', coins: 1500, prijs: '€19,99' },
];
export const DAGBONUS = 50;
export const WAREN = [
  { id: 'friet', soort: 'skin', naam: 'Frietje', prijs: 100 },
  { id: 'ketchup', soort: 'skin', naam: 'Ketchup', prijs: 150 },
  { id: 'pixel', soort: 'skin', naam: 'Pixel', prijs: 250 },
  { id: 'regenboog', soort: 'skin', naam: 'Regenboog', prijs: 400 },
  { id: 'goud', soort: 'skin', naam: 'Goud', prijs: 1500 },
  { id: 'mayo', soort: 'achtergrond', naam: 'Mayonaise', prijs: 120 },
  { id: 'augurk', soort: 'achtergrond', naam: 'Augurk', prijs: 120 },
  { id: 'nacht', soort: 'achtergrond', naam: 'Middernacht', prijs: 180 },
  { id: 'tril', soort: 'extra', naam: 'Trillen', uitleg: 'Je gsm trilt als je de juiste kant op kijkt. Enkel Android.', prijs: 200 },
  { id: 'woorden', soort: 'extra', naam: 'Richting in woorden', uitleg: 'Bijvoorbeeld: zuidwest.', prijs: 150 },
  { id: 'regen', soort: 'extra', naam: 'Frietregen', uitleg: 'Als je aankomt.', prijs: 300 },
  { id: 'vip', soort: 'extra', naam: 'VIP-badge', uitleg: 'Doet niets. Staat wel mooi.', prijs: 2000 },
  { id: 'reclame', soort: 'extra', naam: 'Geen reclame', uitleg: 'Weg met alle reclame.', prijs: 500 },
];
const LEEG = () => ({ coins: 0, bezit: [], aan: [], bonus: '' });
const heel = n => Number.isSafeInteger(n) && n >= 0;
/** opslag: {getItem,setItem}. Kapotte of vreemde inhoud wordt genegeerd. */
export function maakWinkel(opslag) {
  let s = LEEG();
  try { const l = JSON.parse(opslag.getItem('pijl-winkel')), ken = i => WAREN.some(w => w.id === i);
    if (l && heel(l.coins)) { const bezit = [...new Set((l.bezit ?? []).filter(ken))]; s = { coins: l.coins, bezit, aan: (l.aan ?? []).filter(i => bezit.includes(i)), bonus: String(l.bonus ?? '') }; } } catch { s = LEEG(); }
  const bewaar = () => { try { opslag.setItem('pijl-winkel', JSON.stringify(s)); } catch { /* mag */ } };
  const ware = id => { const w = WAREN.find(w => w.id === id); if (!w) throw Error('onbekend: ' + id); return w; };
  const zet = (w, aan) => { s.aan = s.aan.filter(i => i !== w.id && !(aan && w.soort !== 'extra' && ware(i).soort === w.soort)); if (aan) s.aan.push(w.id); };
  return {
    get coins() { return s.coins; }, heeft: id => s.bezit.includes(id), isAan: id => s.aan.includes(id),
    gekozen: soort => s.aan.find(i => ware(i).soort === soort) ?? '',
    bonusKan: dag => s.bonus !== dag,
    bonus(dag) { if (s.bonus === dag) return false; s.bonus = dag; s.coins += DAGBONUS; bewaar(); return true; },
    stort(id) { const p = PAKKETTEN.find(p => p.id === id); if (!p) throw Error('onbekend: ' + id); s.coins += p.coins; bewaar(); return p; },
    /** 'gekocht' | 'te weinig' | 'aan' | 'uit' */
    tik(id) { const w = ware(id);
      if (!s.bezit.includes(id)) { if (s.coins < w.prijs) return 'te weinig'; s.coins -= w.prijs; s.bezit.push(id); zet(w, true); bewaar(); return 'gekocht'; }
      const aan = !s.aan.includes(id); zet(w, aan); bewaar(); return aan ? 'aan' : 'uit'; },
  };
}
export const inWoorden = graden => ['noord', 'noordoost', 'oost', 'zuidoost', 'zuid', 'zuidwest', 'west', 'noordwest'][Math.round((((graden % 360) + 360) % 360) / 45) % 8];
