// Scheibenrechner: welche Gewichte sich mit den vorhandenen Scheiben wirklich stecken lassen.
// Beide Seiten einer Stange sind immer gleich beladen, zwei Hanteln immer gleich schwer.
const r2 = (n) => Math.round(n * 100) / 100;

// bar: Gewicht der leeren Stange, stock: { kg: Anzahl }, bars: wie viele gleiche Stangen gleichzeitig
// Ergebnis: Gesamtgewicht je Stange -> Scheiben je Seite, mit möglichst wenigen Scheiben
export const loads = (bar, stock, bars = 1) => {
  let sums = new Map([[0, []]]);
  Object.entries(stock).map(([kg, n]) => [parseFloat(kg), Math.floor(n / (2 * bars))]).filter(([kg, n]) => kg > 0 && n > 0).sort((a, b) => b[0] - a[0]).forEach(([kg, n]) => {
    const next = new Map(sums);
    sums.forEach((list, s) => { for (let i = 1; i <= Math.min(n, 10); i++) { const t = r2(s + i * kg), l = [...list, ...Array(i).fill(kg)]; if (!next.has(t) || next.get(t).length > l.length) next.set(t, l); } });
    sums = next;
  });
  return new Map([...sums].map(([s, l]) => [r2(bar + 2 * s), l]).filter(([t]) => t > 0).sort((a, b) => a[0] - b[0]));
};

const cache = new WeakMap();
const table = (settings, load, n) => {
  const p = settings.plates, bar = p?.bars?.[load];
  if (!p || typeof bar !== 'number' || !Object.values(p.stock || {}).some((c) => c > 0)) return null;
  if (!cache.has(p)) cache.set(p, {});
  const c = cache.get(p), k = `${load}${n}`;
  return (c[k] ??= loads(bar, p.stock, n));
};

export const hasPlates = (settings, load) => !!table(settings, load, 1);

// Mögliche Gewichte je Gerät für eine Übung. Ohne Angaben zu den Scheiben gilt die Liste aus den Einstellungen.
export const weightsOf = (settings, ex) => {
  if (!ex?.load) return [];
  const t = table(settings, ex.load, ex.n || 1);
  return t ? [...t.keys()] : settings.weights?.[ex.load] || [];
};

const de = (n) => String(n).replace('.', ',');
// "je Seite 2,5 + 1 kg", leer wenn unbekannt
export const platesText = (settings, ex, kg) => {
  const l = ex?.load && kg ? table(settings, ex.load, ex.n || 1)?.get(r2(kg)) : null;
  return l ? (l.length ? `je Seite ${l.map(de).join(' + ')} kg` : 'nur die leere Stange') : '';
};
