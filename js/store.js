// Zustand im Speicher, dauerhaft in IndexedDB. Die alten Daten in localStorage werden nur gelesen, nie verändert.
import { useState, useEffect } from '../vendor/preact.js';
import { STORES, empty, migrateV2, parseBackup } from './migrate.js';
import { DEFAULT_PLAN, startWeight } from './plan.js';
import { byId } from './catalog.js';
import { weightsOf } from './plates.js';
import { dateKey } from './dates.js';
import { valueOf } from './stats.js';
import * as native from './native.js';

const OLD_KEY = 'konsistenz_v2';
export const DEFAULT_SETTINGS = {
  goal: 3,
  favs: ['pushup', 'db_row', 'db_curl', 'kb_goblet', 'superman', 'plank', 'kb_swing', 'pushup_close'],
  equipment: ['dumbbell', 'kettlebell'],
  // Hantel in 1-kg-Schritten, Kettlebell in 2,5-kg-Schritten. Beides in den Einstellungen änderbar.
  weights: { dumbbell: Array.from({ length: 24 }, (_, i) => i + 2), kettlebell: [12, 14.5, 17, 19.5, 22] },
  // Ein Scheibensatz mit je vier Stück. Die Stangen wiegen zusammen höchstens 0,5 kg und zählen deshalb nicht mit.
  plates: { bars: { dumbbell: 0, barbell: 0 }, stock: { 1.25: 4, 1.5: 4, 2: 4, 2.5: 4 } },
  rest: 75,
  model: 'claude-opus-5-6',
};

let db;
let state = null;
const subs = new Set();
const errorSubs = new Set();
const emit = () => { subs.forEach((f) => f(state)); schedulePublish(); };
const fail = (e) => { console.error(e); errorSubs.forEach((f) => f(`Speichern fehlgeschlagen: ${e?.message || e}`)); };
export const onError = (f) => { errorSubs.add(f); return () => errorSubs.delete(f); };

const open = () => new Promise((res, rej) => {
  const r = indexedDB.open('konsistenz', 1);
  r.onupgradeneeded = () => {
    STORES.forEach((s) => r.result.createObjectStore(s, { keyPath: 'id' }));
    r.result.createObjectStore('kv');
  };
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
const tx = (stores, fn) => new Promise((res, rej) => {
  const t = db.transaction(stores, 'readwrite');
  fn(t);
  t.oncomplete = () => res();
  t.onerror = t.onabort = () => rej(t.error);
});
const readAll = (s) => new Promise((res, rej) => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const readKv = (k) => new Promise((res, rej) => { const r = db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export const get = () => state;
export const exercises = () => byId(state.custom);

export const load = async () => {
  db = await open();
  // Übernahme und Merker in derselben Transaktion: entweder ganz oder gar nicht
  if (!(await readKv('migrated'))) {
    const raw = localStorage.getItem(OLD_KEY);
    const old = raw ? migrateV2(JSON.parse(raw)) : empty();
    await tx([...STORES, 'kv'], (t) => {
      STORES.forEach((s) => old[s].forEach((r) => t.objectStore(s).put(r)));
      t.objectStore('kv').put(old.custom, 'custom');
      t.objectStore('kv').put({ at: Date.now(), sets: old.sets.length, runs: old.runs.length }, 'migrated');
    });
  }
  const lists = await Promise.all(STORES.map(readAll));
  const [custom, plan, settings, activeRun, session, nextUp, chat, profile, notes, cues, reviews, changes] = await Promise.all(['custom', 'plan', 'settings', 'activeRun', 'session', 'nextUp', 'chat', 'profile', 'notes', 'cues', 'reviews', 'changes'].map(readKv));
  state = {
    ...Object.fromEntries(STORES.map((s, i) => [s, lists[i]])),
    custom: custom || [], plan: plan || DEFAULT_PLAN, settings: { ...DEFAULT_SETTINGS, ...settings },
    activeRun: activeRun || null, session: session || null, nextUp: nextUp || null, chat: chat || [], profile: profile || {},
    notes: notes || [], cues: cues || {}, reviews: { queue: [], ...reviews }, changes: changes || [],
  };
  // Die zuerst geschätzten Kettlebell-Stufen durch die richtigen ersetzen, selbst eingetragene bleiben
  if (state.settings.weights.kettlebell?.join() === '12,15,18,21,24') setSettings({ weights: { ...state.settings.weights, kettlebell: DEFAULT_SETTINGS.weights.kettlebell } });
  // Angaben aus dem ersten Scheibenformular kannten 1,25 kg noch nicht und sind überholt
  if (!('1.25' in (state.settings.plates?.stock || {}))) setSettings({ plates: DEFAULT_SETTINGS.plates });
  navigator.storage?.persist?.().catch(() => {});
  await drainWidget();
  emit();
};

export const useStore = () => {
  const [s, set] = useState(state);
  useEffect(() => { subs.add(set); set(state); return () => subs.delete(set); }, []);
  return s;
};

export const put = (store, recs) => {
  const list = [].concat(recs);
  const ids = new Set(list.map((r) => r.id));
  state = { ...state, [store]: [...state[store].filter((r) => !ids.has(r.id)), ...list] };
  emit();
  return tx([store], (t) => list.forEach((r) => t.objectStore(store).put(r))).catch(fail);
};
export const del = (store, id) => {
  state = { ...state, [store]: state[store].filter((r) => r.id !== id) };
  emit();
  return tx([store], (t) => t.objectStore(store).delete(id)).catch(fail);
};
export const setKv = (key, value) => {
  state = { ...state, [key]: value };
  emit();
  return tx(['kv'], (t) => t.objectStore('kv').put(value, key)).catch(fail);
};
export const setSettings = (patch) => setKv('settings', { ...state.settings, ...patch });

export const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

export const makeSet = (exId, value, kg, extra = {}) => {
  const ex = exercises().get(exId);
  const ts = extra.ts || Date.now();
  return {
    id: newId(), ts, exact: true, date: dateKey(ts), ex: exId,
    reps: ex.metric === 'reps' ? value : null, secs: ex.metric === 'secs' ? value : null,
    kg: ex.load && kg > 0 ? kg : null, src: 'app', ...extra,
  };
};

// Widget-Einträge holen: erst sicher speichern, dann im Widget löschen
let draining = false;
export const drainWidget = async () => {
  if (draining || !state) return 0;
  draining = true;
  try {
    const pending = native.takePending();
    const map = exercises();
    const good = pending.filter((p) => p.id && p.ts > 0 && p.value > 0 && map.has(p.ex));
    if (good.length) {
      const recs = good.map((p) => makeSet(p.ex, p.value, p.kg, { id: p.id, ts: p.ts, src: 'widget' }));
      await tx(['sets'], (t) => recs.forEach((r) => t.objectStore('sets').put(r)));
      const ids = new Set(recs.map((r) => r.id));
      state = { ...state, sets: [...state.sets.filter((s) => !ids.has(s.id)), ...recs] };
      native.ack([...ids]);
      emit();
    }
    return good.length;
  } catch (e) { fail(e); return 0; } finally { draining = false; }
};

export const lastSet = (exId) => state.sets.reduce((m, s) => (s.ex === exId && (!m || s.ts > m.ts) ? s : m), null);
export const startKg = (ex) => startWeight(ex, weightsFor(ex)) ?? 0;
export const weightsFor = (ex) => weightsOf(state.settings, ex);

let timer;
function schedulePublish() {
  if (!native.isNative || !state) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    const map = exercises();
    const today = dateKey();
    native.publish({
      at: Date.now(),
      today,
      exercises: state.settings.favs.filter((id) => map.has(id)).map((id) => {
        const ex = map.get(id), last = lastSet(id);
        return {
          id, name: ex.name, metric: ex.metric, load: ex.load, n: ex.n || 1,
          done: state.sets.filter((s) => s.ex === id && s.date === today).length,
          value: last ? valueOf(last) : ex.lo, kg: last?.kg ?? startKg(ex),
          weights: weightsFor(ex),
        };
      }),
    });
  }, 300);
}

// Import ergänzt vorhandene Daten. Gleiche IDs werden ersetzt, nichts wird gelöscht.
export const importBackup = async (text) => {
  const { data, skipped } = parseBackup(text);
  const custom = [...state.custom.filter((c) => !data.custom.some((d) => d.id === c.id)), ...data.custom];
  const settings = { ...state.settings, ...data.settings }, have = new Set(state.chat.map((m) => `${m.ts}${m.role}`));
  const chat = [...state.chat, ...data.chat.filter((m) => !have.has(`${m.ts}${m.role}`))].sort((a, b) => a.ts - b.ts).slice(-60);
  const notes = [...state.notes.filter((n) => !data.notes.some((d) => d.id === n.id)), ...data.notes], cues = { ...state.cues };
  Object.entries(data.cues).forEach(([k, c]) => { if (!(cues[k]?.ts > c.ts)) cues[k] = c; });
  await tx([...STORES, 'kv'], (t) => {
    t.objectStore('kv').put(settings, 'settings');
    t.objectStore('kv').put(chat, 'chat');
    t.objectStore('kv').put(notes, 'notes');
    t.objectStore('kv').put(cues, 'cues');
    if (data.nextUp) t.objectStore('kv').put(data.nextUp, 'nextUp');
    STORES.forEach((s) => data[s].forEach((r) => t.objectStore(s).put(r)));
    t.objectStore('kv').put(custom, 'custom');
    if (data.plan) t.objectStore('kv').put(data.plan, 'plan');
    if (data.profile) t.objectStore('kv').put(data.profile, 'profile');
  });
  const merged = {};
  STORES.forEach((s) => { const ids = new Set(data[s].map((r) => r.id)); merged[s] = [...state[s].filter((r) => !ids.has(r.id)), ...data[s]]; });
  state = { ...state, ...merged, custom, plan: data.plan || state.plan, profile: data.profile || state.profile, settings, chat, notes, cues, nextUp: data.nextUp || state.nextUp };
  emit();
  return { sets: data.sets.length, runs: data.runs.length, checkins: data.checkins.length, skipped };
};
