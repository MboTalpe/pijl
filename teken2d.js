// Reserve voor toestellen zonder WebGL2: dezelfde slang, plat getekend.
const INTRO = 550, el = id => document.getElementById(id), mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
export function maak2d(bord) {
  const ctx = bord.getContext('2d'); let slang = null, vak = 0, begin = 0, hoek0 = 0, ruimte = null;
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
  function maat() {
    const { kolommen: k, rijen: r } = slang, dpr = devicePixelRatio || 1;
    vak = Math.max(4, Math.floor(Math.min((ruimte.breed - 4) / k, (ruimte.hoog - 4) / r)));
    bord.style.width = k * vak + 4 + 'px'; bord.style.height = r * vak + 4 + 'px';   // + 2 px rand aan elke kant
    bord.width = Math.round(k * vak * dpr); bord.height = Math.round(r * vak * dpr);
  }
  return {
    plat: true, kort: 13, rek: 1,
    pas(r) { ruimte = r; if (slang) maat(); },
    nieuw(s, hoek, t) { slang = s; hoek0 = hoek; begin = matchMedia('(prefers-reduced-motion: reduce)').matches ? -INTRO : t; maat(); },
    teken(s, t, f, { voor }) {
      const { kolommen, rijen, friet, gegeten, fase } = slang, dpr = bord.width / (kolommen * vak), intro = 1 - (1 - Math.max(0, Math.min(1, (t - begin) / INTRO))) ** 3;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, kolommen * vak, rijen * vak);
      if (friet) tekenFriet(friet, intro);
      if (gegeten && f < .5) tekenFriet(gegeten);
      if (intro < 1 && fase === 'klaar') { // de grote pijl krimpt tot slang
        const x = (slang.lijf[0][0] + .5) * vak, y = (slang.lijf[0][1] + 2) * vak, s = 1 + 1.2 * (1 - intro);
        ctx.translate(x, y); ctx.rotate(hoek0 * (1 - intro)); ctx.scale(s, s); ctx.translate(-x, -y);
      }
      tekenSlang(f, voor);
    },
  };
}
