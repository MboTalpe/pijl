// Premium: toont hoeveel meter het nog is. Een grap, er wordt nergens echt betaald.
const lees = () => { try { return localStorage.getItem('pijl-premium') === 'ja'; } catch { return false; } };
let aan = typeof localStorage === 'undefined' ? false : lees();
export const isPremium = () => aan;
export function wissel() {
  aan = !aan;
  try { aan ? localStorage.setItem('pijl-premium', 'ja') : localStorage.removeItem('pijl-premium'); } catch { /* mag */ }
  return aan;
}
export function maakSlot(actie, { keer = 5, pauze = 1500 } = {}) {
  let n = 0, laatste = -Infinity;
  return t => { n = t - laatste > pauze ? 1 : n + 1; laatste = t; if (n === keer) { n = 0; actie(); } };
}
