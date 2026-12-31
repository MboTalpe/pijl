// Spelregels van Snake: puur rekenwerk, geen scherm. Een vakje = [kolom, rij], rij 0 is bovenaan.
export const TEMPO = { start: 190, min: 95, perFriet: 4 };  // ms per vakje
export const RICHTING = { op: [0, -1], neer: [0, 1], links: [-1, 0], rechts: [1, 0] };
const LENGTE = 4, WACHTRIJ = 2;
const gelijk = (a, b) => a[0] === b[0] && a[1] === b[1];
const tegen = (a, b) => a[0] === -b[0] && a[1] === -b[1];

/** toeval: () => [0,1), enkel anders in tests. fase: 'klaar' | 'bezig' | 'pauze' | 'dood' | 'gewonnen' */
export function maakSlang(kolommen, rijen, toeval = Math.random) {
  const x = Math.floor(kolommen / 2), y = Math.floor((rijen - LENGTE) / 2);
  let lijf = Array.from({ length: LENGTE }, (_, i) => [x, y + i]);   // kop eerst, wijst omhoog zoals de pijl
  let richting = RICHTING.op, rij = [], fase = 'klaar', score = 0, friet = null, staart = null, gegeten = null;
  const legFriet = () => {
    const bezet = new Set(lijf.map(v => v[1] * kolommen + v[0])), vrij = [];
    for (let i = 0; i < kolommen * rijen; i++) if (!bezet.has(i)) vrij.push(i);
    const i = vrij[Math.floor(toeval() * vrij.length)];
    friet = vrij.length ? [i % kolommen, Math.floor(i / kolommen)] : null;
  };
  legFriet();
  return {
    kolommen, rijen,
    get lijf() { return lijf; }, get richting() { return richting; }, get fase() { return fase; }, get score() { return score; }, get friet() { return friet; },
    /** Vakje dat de staart net verliet, en frietje dat net gegeten is: nodig om vloeiend te tekenen. */
    get staart() { return staart; }, get gegeten() { return gegeten; },
    get tempo() { return Math.max(TEMPO.min, TEMPO.start - score * TEMPO.perFriet); },
    stuur(naam) {
      const r = RICHTING[naam];
      if (fase === 'dood' || fase === 'gewonnen') return;
      if (fase === 'klaar' && tegen(r, richting)) { lijf.reverse(); richting = r; }   // de eerste veeg mag elke kant op
      fase = 'bezig';
      const vorige = rij.at(-1) ?? richting;
      if (rij.length < WACHTRIJ && !gelijk(r, vorige) && !tegen(r, vorige)) rij.push(r);
    },
    pauzeer() { if (fase === 'bezig') fase = 'pauze'; },
    stap() {
      if (fase !== 'bezig') return;
      richting = rij.shift() ?? richting;
      const kop = [lijf[0][0] + richting[0], lijf[0][1] + richting[1]], eet = friet !== null && gelijk(kop, friet);
      const blijft = eet ? lijf : lijf.slice(0, -1);   // het vakje van de staart komt vrij, tenzij hij groeit
      if (kop[0] < 0 || kop[1] < 0 || kop[0] >= kolommen || kop[1] >= rijen || blijft.some(v => gelijk(v, kop))) { fase = 'dood'; return; }
      staart = eet ? null : lijf.at(-1); gegeten = eet ? friet : null;
      lijf = [kop, ...blijft];
      if (eet) { score++; legFriet(); if (!friet) fase = 'gewonnen'; }
    },
  };
}
/** Speelveld dat de ruimte vult: `kort` vakjes op de korte kant, nooit meer dan 22 op de lange. */
export function veldmaat(breed, hoog, kort = 13) {
  const vak = Math.max(1, Math.min(breed, hoog)) / kort, lang = n => Math.max(kort, Math.min(22, Math.floor(n / vak)));
  return breed < hoog ? [kort, lang(hoog)] : [lang(breed), kort];
}
