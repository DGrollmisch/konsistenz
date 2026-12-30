// Laufaufzeichnung. Lebt außerhalb der Oberfläche, damit Tabwechsel sie nicht stoppt.
import { useState, useEffect } from '../vendor/preact.js';
import * as native from './native.js';
import { cleanTrack, trackDistance } from './geo.js';
import { setKv, put, get, newId } from './store.js';
import { dateKey } from './dates.js';

let cur = null; // { status, startedAt, accum, segStart, points, error }
let watch = null, tick = null, lock = null, saved = 0, brk = false;
const subs = new Set();
const emit = () => subs.forEach((f) => f({}));

export const elapsed = (r = cur) => (r ? r.accum + (r.status === 'active' ? (Date.now() - r.segStart) / 1000 : 0) : 0);
export const useRun = () => { const [, f] = useState(); useEffect(() => { subs.add(f); return () => subs.delete(f); }, []); return cur; };

const add = (p) => {
  const last = cur.points[cur.points.length - 1];
  if (last && p.t <= last.t) return;
  cur.points.push(brk ? { ...p, brk: true } : p); brk = false;
};
const persist = (force) => { if (force || Date.now() - saved > 10000) { saved = Date.now(); setKv('activeRun', cur && { ...cur, points: [...cur.points], accum: elapsed(), segStart: Date.now() }); } };

const loop = () => {
  if (native.run) native.run.points(cur.points.at(-1)?.t || cur.startedAt).forEach(add);
  const c = cleanTrack(cur.points);
  cur.distance = trackDistance(c); cur.clean = c;
  persist(); emit();
};
const listen = () => {
  if (native.run) { if (!native.run.active()) native.run.start(); }
  else {
    if (!navigator.geolocation) { cur.error = 'Dieses Gerät liefert kein GPS.'; return; }
    watch = navigator.geolocation.watchPosition(
      ({ coords: c, timestamp }) => { if (!cur) return; cur.error = null; add({ lat: c.latitude, lon: c.longitude, t: Math.round(timestamp), acc: Math.round(c.accuracy) }); },
      (e) => { if (cur) { cur.error = e.code === 1 ? 'Standortzugriff ist nicht erlaubt. Bitte in den Einstellungen des Browsers freigeben.' : 'Noch kein GPS-Signal.'; emit(); } },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 15000 });
    navigator.wakeLock?.request('screen').then((l) => { lock = l; }, () => {});
  }
  tick = setInterval(loop, 1000);
};
const quiet = () => {
  clearInterval(tick); tick = null;
  if (native.run) native.run.stop();
  if (watch !== null) navigator.geolocation.clearWatch(watch);
  watch = null; lock?.release?.(); lock = null;
};

export const start = () => { const now = Date.now(); cur = { status: 'active', startedAt: now, accum: 0, segStart: now, points: [], clean: [], distance: 0, error: null }; brk = false; listen(); persist(true); emit(); };
export const pause = () => { loop(); cur.accum = elapsed(); cur.status = 'paused'; quiet(); persist(true); emit(); };
export const resume = () => { cur.status = 'active'; cur.segStart = Date.now(); brk = true; listen(); emit(); };
export const finish = async () => {
  if (cur.status === 'active') pause();
  const run = { id: newId(), ts: cur.startedAt, startedAt: cur.startedAt, date: dateKey(cur.startedAt), distance: cur.distance, duration: cur.accum, points: cur.clean, note: '' };
  cur = null; await put('runs', run); await setKv('activeRun', null); emit();
  return run;
};
export const discard = () => { quiet(); cur = null; setKv('activeRun', null); emit(); };

// Nach Absturz oder Neuladen: Lauf wiederherstellen. Läuft der Android-Dienst noch, geht es nahtlos weiter.
export const recover = () => {
  const a = get().activeRun;
  if (!a || cur) return;
  cur = { ...a, clean: [], error: null };
  if (a.status === 'active' && native.run?.active()) { listen(); loop(); return; }
  cur.status = 'paused'; cur.clean = cleanTrack(cur.points); cur.distance = trackDistance(cur.clean); emit();
};
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && cur?.status === 'active' && !native.run) navigator.wakeLock?.request('screen').then((l) => { lock = l; }, () => {});
});
