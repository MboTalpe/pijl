// Herkent twee keer schudden: vier harde rukken, telkens in de andere richting, kort na elkaar.
// Een ruk = m/s2 zonder zwaartekracht. Wandelen blijft daar ruim onder.
export const SCHUD = { drempel: 15, rukken: 4, venster: 1600, minTussen: 50, rust: 1500 };
export function maakSchud(actie) {
  let rukken = [], laatste = null, stilTot = 0, zw = null;
  return ({ acceleration: a, accelerationIncludingGravity: g }, t) => {
    let v = a && [a.x, a.y, a.z];
    if (!v || v.some(n => typeof n !== 'number')) { // geen gyroscoop: zwaartekracht zelf uitfilteren
      if (!g || [g.x, g.y, g.z].some(n => typeof n !== 'number')) return;
      const w = [g.x, g.y, g.z]; zw = zw ? zw.map((z, i) => z * .9 + w[i] * .1) : w; v = w.map((n, i) => n - zw[i]);
    }
    if (t < stilTot || Math.hypot(...v) < SCHUD.drempel) return;
    rukken = rukken.filter(r => t - r < SCHUD.venster);
    if (rukken.length && (laatste[0] * v[0] + laatste[1] * v[1] + laatste[2] * v[2] >= 0 || t - rukken.at(-1) < SCHUD.minTussen)) return;
    rukken.push(t); laatste = v;
    if (rukken.length >= SCHUD.rukken) { rukken = []; laatste = null; stilTot = t + SCHUD.rust; actie(); }
  };
}
