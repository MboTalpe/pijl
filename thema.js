// Licht of donker: volgt het toestel, tenzij er geschud is. Laadt voor het eerste beeld, zodat niets flitst.
(() => {
  const systeem = matchMedia('(prefers-color-scheme: dark)');
  const lees = () => { try { return localStorage.getItem('pijl-thema'); } catch { return null; } };
  let keuze = lees();
  const donker = () => keuze ? keuze === 'donker' : systeem.matches;
  const zet = () => {
    document.documentElement.dataset.thema = donker() ? 'donker' : 'licht';
    document.querySelector('meta[name=theme-color]').content = donker() ? '#000000' : '#ffffff';
  };
  window.wisselThema = () => {
    const nieuw = donker() ? 'licht' : 'donker';
    keuze = (nieuw === 'donker') === systeem.matches ? null : nieuw; // gelijk aan het toestel: weer gewoon volgen
    try { keuze ? localStorage.setItem('pijl-thema', keuze) : localStorage.removeItem('pijl-thema'); } catch { /* mag */ }
    zet();
  };
  systeem.addEventListener('change', zet);
  zet();
})();
