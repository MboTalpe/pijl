// Rekenkern: puur rekenwerk, geen scherm of sensoren. Bij twijfel altijd een melding, nooit een hoek.
export const GRENS = {
  locatieMaxLeeftijd: 30_000,        // ms, toestel met kompas (wandelen)
  locatieMaxLeeftijdVast: 180_000,   // ms, toestel zonder kompas (laptop)
  kompasMaxLeeftijd: 1_500,          // ms
  kompasMaxFout: 25,                 // graden, zoals iOS die zelf opgeeft
  maxHoekfout: 20,                   // graden fout door onzekere locatie
  puntFout: 30,                      // m onzekerheid op de plek van een restaurant
  aardFout: 0.006,                   // bol tegenover echte aardvorm
  maxHelling: 65,                    // graden
  dataMaxDagen: 90,
  binnenkortDagen: 14,
  declinatie: 2.6,                   // magnetisch -> geografisch noord, Belgie eind 2026
};
const R = 6371008.8, rad = Math.PI / 180;
export const norm = h => ((h % 360) + 360) % 360;
export const verschil = (van, naar) => norm(naar - van + 180) - 180; // kortste draai, -180..180

export function afstand(a, b) { // komt enkel in Premium op het scherm
  const s = Math.sin((b[0] - a[0]) * rad / 2) ** 2 +
    Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin((b[1] - a[1]) * rad / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
export function peiling(a, b) {
  const dl = (b[1] - a[1]) * rad, p = a[0] * rad, q = b[0] * rad;
  return norm(Math.atan2(Math.sin(dl) * Math.cos(q),
    Math.cos(p) * Math.sin(q) - Math.sin(p) * Math.cos(q) * Math.cos(dl)) / rad);
}
export function inGebied(p, ringen) {
  let binnen = false;
  for (const r of ringen) for (let i = 1; i < r.length; i++) {
    const a = r[i - 1], b = r[i];
    if ((a[0] > p[0]) !== (b[0] > p[0]) &&
        p[1] < (b[1] - a[1]) * (p[0] - a[0]) / (b[0] - a[0]) + a[1]) binnen = !binnen;
  }
  return binnen;
}
export function afstandTotLijn(p, segmenten) {
  const kx = Math.cos(p[0] * rad) * R * rad, ky = R * rad; let min = Infinity;
  for (const [a0, a1, b0, b1] of segmenten) {
    const ax = (a1 - p[1]) * kx, ay = (a0 - p[0]) * ky, dx = (b1 - a1) * kx, dy = (b0 - a0) * ky;
    const l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0;
    min = Math.min(min, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return min;
}
/** Kijkrichting van de BOVENKANT VAN HET SCHERM t.o.v. geografisch noord.
 *  kop = magnetische richting van de bovenkant van het toestel. null = te schuin om te vertrouwen. */
export function kijkrichting({ kop, beta, gamma, schermhoek = 0 }) {
  if (![kop, beta, gamma, schermhoek].every(Number.isFinite)) return null;
  const a = -kop * rad, b = beta * rad, g = gamma * rad;
  if (Math.cos(b) * Math.cos(g) < Math.cos(GRENS.maxHelling * rad)) return null;
  const y = [-Math.cos(b) * Math.sin(a), Math.cos(b) * Math.cos(a)];           // bovenkant toestel (oost, noord)
  const x = [Math.cos(a) * Math.cos(g) - Math.sin(a) * Math.sin(b) * Math.sin(g),
             Math.sin(a) * Math.cos(g) + Math.cos(a) * Math.sin(b) * Math.sin(g)]; // rechterkant toestel
  const s = schermhoek * rad, o = x[0] * Math.sin(s) + y[0] * Math.cos(s), n = x[1] * Math.sin(s) + y[1] * Math.cos(s);
  return norm(Math.atan2(o, n) / rad + GRENS.declinatie);
}
const M = (code, titel, doe) => ({ type: 'melding', code, titel, doe });

/** locatie: {lat,lon,nauwkeurig,tijd,snelheid} | null ; locatieFout: 'geweigerd'|'weg'|null
 *  kompas: {soort:'live',kop,beta,gamma,schermhoek,fout,tijd} | {soort:'geen'} | {soort:'geweigerd'} | null */
export function bepaal({ veilig = true, locatie, locatieFout, kompas, data, nu }) {
  if (!veilig) return M('ONVEILIG', 'Beveiligde link nodig', 'Open de app via een adres dat met https begint.');
  if (!data?.RESTAURANTS?.length || !data.BELGIE?.length || !data.NL_GRENS?.length || !Number.isFinite(Date.parse(data.DATUM)))
    return M('GEEN_DATA', 'Restaurantlijst ontbreekt', 'Maak verbinding met internet en open de app opnieuw.');
  const dagen = (nu - Date.parse(data.DATUM)) / 864e5;
  if (dagen > GRENS.dataMaxDagen) return M('DATA_OUD', 'Restaurantlijst is verouderd', 'Maak verbinding met internet en open de app opnieuw.');
  if (dagen < -1) return M('KLOK', 'De klok van je toestel klopt niet', 'Zet datum en tijd op automatisch.');
  if (locatieFout === 'geweigerd') return M('LOCATIE_GEWEIGERD', 'Ik mag je locatie niet zien', 'Sta locatie toe voor deze site in je instellingen.');
  if (locatieFout) return M('LOCATIE_WEG', 'Geen locatie', 'Ga naar buiten of zet locatie aan.');
  if (!locatie) return M('LOCATIE_ZOEKEN', 'Locatie zoeken', 'Even geduld.');
  if (!kompas) return M('KOMPAS_ZOEKEN', 'Kompas zoeken', 'Hou je toestel even stil.');
  if (kompas.soort === 'geweigerd') return M('KOMPAS_GEWEIGERD', 'Ik mag je kompas niet gebruiken', 'Sluit de app, open ze opnieuw en tik op Sta toe.');
  const { lat, lon, nauwkeurig, tijd, snelheid } = locatie;
  if (![lat, lon, nauwkeurig, tijd].every(Number.isFinite) || nauwkeurig < 0 || Math.abs(lat) > 90 || Math.abs(lon) > 180)
    return M('LOCATIE_WEG', 'Geen bruikbare locatie', 'Ga naar buiten of zet locatie aan.');
  const live = kompas.soort === 'live', oud = nu - tijd;
  if (oud > (live ? GRENS.locatieMaxLeeftijd : GRENS.locatieMaxLeeftijdVast) || oud < -5000)
    return M('LOCATIE_OUD', 'Je locatie is verouderd', 'Wacht even of ga naar een open plek.');
  const p = [lat, lon];
  // onzekerheid groeit met de tijd sinds de laatste meting
  const v = Number.isFinite(snelheid) && snelheid > 0 ? Math.max(snelheid, 2) : 2;
  const a = nauwkeurig + (live ? v * Math.max(0, oud) / 1000 : 0);
  if (!inGebied(p, data.BELGIE)) return M('BUITEN', 'Hier ken ik de weg niet', 'De app werkt voorlopig enkel in België.');

  const lijst = data.RESTAURANTS.map(r => [afstand(p, r), r]).sort((x, y) => x[0] - y[0]);
  const [d, doel] = lijst[0], marge = 2 * a + 2 * GRENS.puntFout + GRENS.aardFout * d;
  // Kan een niet-nagekeken Nederlands restaurant de echte dichtstbijzijnde zijn?
  if (afstandTotLijn(p, data.NL_GRENS) <= d + marge)
    return M('GRENS_NL', 'Hier ben ik niet zeker', 'De lijst aan de overkant van de Nederlandse grens is nog niet nagekeken.');
  if (dagen > GRENS.binnenkortDagen && (data.BINNENKORT ?? []).some(r => afstand(p, r) <= d + marge))
    return M('BINNENKORT', 'Hier ben ik niet zeker', 'Hier opent een nieuw restaurant. De lijst moet eerst vernieuwd worden.');
  const sin = (a + GRENS.puntFout) / d;
  if (!(sin <= Math.sin(GRENS.maxHoekfout * rad))) {
    if (a <= 20) return M('ER', 'Het moet hier zijn', 'Kijk even om je heen.');
    return M('LOCATIE_ONNAUWKEURIG', 'Je locatie is niet precies genoeg', live ? 'Ga naar een open plek en wacht even.' : 'Zet wifi aan en wacht even.');
  }
  if (lijst[1] && lijst[1][0] - d <= marge)
    return M('TWIJFEL', 'Twee even goede richtingen', live ? 'Wandel een stukje verder, dan weet ik het zeker.' : 'Ik kan hier niet eerlijk kiezen.');
  const richting = peiling(p, doel);
  if (!live) return { type: 'naald', modus: 'noord', hoek: richting, roos: 0, doel, meters: rond(d, nauwkeurig) };

  if (!Number.isFinite(kompas.tijd) || nu - kompas.tijd > GRENS.kompasMaxLeeftijd)
    return M('KOMPAS_STIL', 'Je kompas reageert niet', 'Sluit de app en open ze opnieuw.');
  if (kompas.fout != null && !(kompas.fout >= 0 && kompas.fout <= GRENS.kompasMaxFout))
    return M('KOMPAS_KALIBREREN', 'Je kompas is in de war', 'Ga weg van metaal en draai je gsm in een 8.');
  const kijk = kijkrichting(kompas);
  if (kijk === null) return M('SCHUIN', 'Hou je gsm wat platter', 'Zoals een echt kompas.');
  return { type: 'naald', modus: 'live', hoek: norm(richting - kijk), roos: norm(-kijk), doel, meters: rond(d, nauwkeurig) };
}
/** Afstand in vogelvlucht (Premium), niet preciezer afgerond dan de locatie toelaat. */
export const rond = (d, a) => { const s = a <= 20 ? 10 : a <= 60 ? 50 : 100; return Math.round(d / s) * s; };
/** Volgende doorlopende hoek, zodat de naald nooit de lange weg rond draait. */
export const volg = (vorige, doel) => vorige == null ? doel : vorige + verschil(norm(vorige), doel);
