// Premium: toont hoeveel meter het nog is. Een grap, er wordt nergens echt betaald.
const lees = () => { try { return localStorage.getItem('pijl-premium') === 'ja'; } catch { return false; } };
let aan = typeof localStorage === 'undefined' ? false : lees();
export const isPremium = () => aan;
export function wissel() {
  aan = !aan;
  try { aan ? localStorage.setItem('pijl-premium', 'ja') : localStorage.removeItem('pijl-premium'); } catch { /* mag */ }
  return aan;
}
export function maakSlot(actie, { keer = 15, tik = 500, pauze = 1500, vast = 2000 } = {}) {
  let n = 0, neer = null, laatste = -Infinity, klok = null;
  return {
    neer(t) { if (t - laatste > pauze) n = 0; neer = t; clearTimeout(klok); klok = setTimeout(() => { if (n === keer) actie(); n = 0; neer = null; }, vast); },
    op(t) { clearTimeout(klok); if (neer === null) return; n = t - neer < tik ? n + 1 : 0; neer = null; laatste = t; },
    weg() { clearTimeout(klok); neer = null; n = 0; },
  };
}
