const pad = (n) => String(n).padStart(2, '0');
// Lokales Datum, nicht UTC
export const dateKey = (d = new Date()) => {
  const t = d instanceof Date ? d : new Date(d);
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
};
export const parseKey = (key) => new Date(`${key}T12:00:00`);
export const addDays = (key, n) => { const d = parseKey(key); d.setDate(d.getDate() + n); return dateKey(d); };
export const weekStart = (key) => { const d = parseKey(key); return addDays(key, -((d.getDay() + 6) % 7)); };
export const daysBetween = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 864e5);
const f = (o) => (key) => parseKey(key).toLocaleDateString('de-DE', o);
export const fmtLong = f({ weekday: 'long', day: 'numeric', month: 'long' });
export const fmtShort = f({ day: 'numeric', month: 'numeric' });
export const fmtMid = f({ weekday: 'short', day: 'numeric', month: 'short' });
export const fmtTime = (ts) => new Date(ts).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
export const fmtDur = (s) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = Math.floor(s % 60);
  return h ? `${h}:${pad(m)}:${pad(r)}` : `${m}:${pad(r)}`;
};
export const fmtPace = (secPerKm) =>
  (!isFinite(secPerKm) || secPerKm <= 0 ? '–' : `${Math.floor(secPerKm / 60)}:${pad(Math.floor(secPerKm % 60))}`);
export const num = (n, d = 1) => Number(n).toLocaleString('de-DE', { maximumFractionDigits: d });
