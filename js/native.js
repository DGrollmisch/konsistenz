// Brücke zur Android-App. Im normalen Browser ist N null und alles läuft ohne sie.
const N = globalThis.KonsistenzNative || null;
export const isNative = !!N;
const parse = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };

// Einträge aus dem Widget. Sie bleiben dort liegen, bis ack() sie bestätigt.
export const takePending = () => (N ? parse(N.pending(), []) : []);
export const ack = (ids) => { if (N && ids.length) N.ack(JSON.stringify(ids)); };
export const publish = (config) => { if (N) N.publish(JSON.stringify(config)); };
// Tipp auf das Übungsbild im Widget: diese Anleitung öffnen
export const takeOpen = () => (N?.takeOpen ? N.takeOpen() : '') || null;
export const pinWidget = () => (N ? N.pinWidget() : false);

export const run = N && {
  start: () => N.runStart(), stop: () => N.runStop(), active: () => N.runActive(),
  points: (since) => parse(N.runPoints(String(since)), []),
};

export const saveFile = (name, mime, content) => {
  if (N) { N.saveFile(name, mime, content); return; }
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};
export const buzz = (p) => { try { navigator.vibrate?.(p); } catch { /* egal */ } };
