import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, LEGACY_IDS, GROUPS, byId } from '../js/catalog.js';
import { DEFAULT_PLAN, SNACKS, nextTarget, nextWorkout, estimateMinutes } from '../js/plan.js';
import { migrateV2, parseBackup, makeBackup, okPlan, empty } from '../js/migrate.js';
import * as st from '../js/stats.js';
import * as geo from '../js/geo.js';
import { addDays, weekStart, dateKey } from '../js/dates.js';

const ex = byId();
const set = (o) => ({ id: Math.random().toString(36), ts: new Date(`${o.date}T10:00:00`).getTime(), exact: true, reps: null, secs: null, kg: null, src: 'app', ...o });

const old = () => ({
  pushupDays: {
    '2026-05-01': { sets: [{ reps: 20, ts: 1777629600000 }, { reps: 15, ts: 1777640000000 }], done: false },
    '2026-05-02': { sets: [10, 12], done: true },
    '2026-05-03': { sets: [], done: true },
  },
  workouts: [
    { id: 'w_1', date: '2026-05-04', templateId: 'a', startedAt: 1777896000000, duration: 1800, done: true, note: '', exercises: [
      { exerciseId: 'pu', name: 'Push-ups', note: 'gut', sets: [{ reps: '18', weight: null, rpe: 8 }, { reps: '', weight: null, rpe: 7 }] },
      { exerciseId: 'bc', name: 'Bizeps-Curls Hantel', note: '', sets: [{ reps: 10, weight: '12,5', rpe: 7 }] },
      { exerciseId: 'pl', name: 'Plank', note: '', sets: [{ reps: '45s', weight: null, rpe: 7 }, { reps: '50', weight: null, rpe: 7 }] },
      { exerciseId: 'ex_99', name: 'Meine Übung', note: '', sets: [{ reps: 9, weight: '', rpe: 7 }] },
    ] },
  ],
  runs: [{ id: 'r_1', date: '2026-05-05', startedAt: 1777982400000, distance: 5000, duration: 1700, points: [{ lat: 52, lon: 13, t: 1 }], maxSpeed: 4, note: '' }],
  manualActivities: [{ id: 'm_1', date: '2026-05-06', ts: 1778061600000, name: 'Klimmzüge', reps: '3x8' }],
  checkIns: [{ weekStart: '2026-05-04', weight: '80', energy: 6, sleep: 7, motivation: 8, note: 'ok', photoData: 'data:image/png;base64,x' }],
  templates: [{ id: 'a', name: 'Push & Arme', exercises: [] }], personalRecords: {},
});

test('Katalog, Plan und Snacks passen zusammen', () => {
  assert.equal(new Set(CATALOG.map((e) => e.id)).size, CATALOG.length);
  CATALOG.forEach((e) => { assert.ok(e.lo < e.hi, e.id); Object.keys(e.m).forEach((g) => assert.ok(GROUPS[g], e.id)); });
  Object.values(LEGACY_IDS).forEach((id) => assert.ok(ex.has(id), id));
  SNACKS.forEach((s) => assert.ok(ex.has(s.ex)));
  assert.ok(okPlan(DEFAULT_PLAN, new Set(ex.keys())));
  DEFAULT_PLAN.forEach((w) => { const m = estimateMinutes(w, ex); assert.ok(m >= 22 && m <= 33, `${w.name}: ${m}`); });
});

test('Plan deckt Rücken mindestens so stark ab wie Brust', () => {
  const sets = DEFAULT_PLAN.flatMap((w) => w.items.flatMap((i) => Array.from({ length: i.sets }, () => { const e = ex.get(i.ex); return { ex: i.ex, [e.metric]: e.lo }; })));
  const v = st.volumeByGroup(sets, ex);
  assert.ok(v.ruecken >= v.brust, JSON.stringify(v));
  Object.entries(v).forEach(([g, n]) => assert.ok(n >= 6, `${g}: ${n}`));
});

test('Alte Daten werden vollständig übernommen', () => {
  const m = migrateV2(old());
  assert.equal(m.sets.filter((s) => s.id.startsWith('v2_pu_')).reduce((a, s) => a + s.reps, 0), 57);
  assert.equal(m.sets.find((s) => s.reps === 20).exact, true);
  assert.equal(m.sets.find((s) => s.date === '2026-05-02').exact, false);
  assert.ok(m.activities.some((a) => a.date === '2026-05-03'));
  const w = m.sets.filter((s) => s.session === 'v2_w_1');
  assert.equal(w.length, 5);
  assert.deepEqual([w[0].ex, w[0].reps, w[0].rpe, w[0].note], ['pushup', 18, 8, 'gut']);
  assert.equal(w[1].kg, 12.5);
  assert.deepEqual(w.filter((s) => s.ex === 'plank').map((s) => s.secs), [45, 50]);
  assert.equal(m.custom[0].name, 'Meine Übung');
  assert.equal(m.runs[0].distance, 5000);
  assert.equal(m.runs[0].points.length, 1);
  assert.equal(m.checkins[0].photoData, 'data:image/png;base64,x');
  assert.deepEqual(migrateV2(old()), m, 'gleiche IDs bei Wiederholung');
});

test('Sicherung: alt und neu lesbar, Unsinn wird abgelehnt', () => {
  const { data } = parseBackup(JSON.stringify(old()));
  const again = parseBackup(makeBackup(data));
  assert.deepEqual(again.data, JSON.parse(JSON.stringify(data)));
  assert.equal(again.skipped, 0);
  ['', 'null', '[]', '{}', '{"app":"konsistenz","version":9}'].forEach((t) => assert.throws(() => parseBackup(t)));
  const bad = JSON.stringify({ app: 'konsistenz', version: 3, data: { ...empty(), sets: [{ id: 'x' }, null, set({ id: 'ok', date: '2026-01-01', ex: 'pushup', reps: 5 })] } });
  const r = parseBackup(bad);
  assert.equal(r.data.sets.length, 1); assert.equal(r.skipped, 2);
});

test('Doppelte Steigerung', () => {
  const curl = ex.get('db_curl');
  assert.equal(nextTarget(curl, []).value, curl.lo);
  assert.deepEqual(nextTarget(curl, [{ reps: 10, kg: 10 }, { reps: 9, kg: 10 }]), { value: 10, kg: 10, why: 'Eine mehr als zuletzt' });
  assert.equal(nextTarget(curl, [{ reps: 15, kg: 10 }, { reps: 15, kg: 10 }], [8, 10, 12.5]).kg, 12.5);
  assert.equal(nextTarget(curl, [{ reps: 15, kg: 12.5 }], [8, 10, 12.5]).kg, 12.5);
  assert.equal(nextTarget(ex.get('plank'), [{ secs: 40 }]).value, 45);
  assert.equal(nextWorkout(DEFAULT_PLAN, [{ plan: 'a', ts: 1 }, { plan: 'c', ts: 2 }]).id, 'a');
});

test('Blöcke und Snacks', () => {
  const d = '2026-06-01', t = new Date(`${d}T08:00:00`).getTime();
  const near = Array.from({ length: 6 }, (_, i) => set({ date: d, ts: t + i * 12e4, ex: 'pushup', reps: 10 }));
  const later = set({ date: d, ts: t + 4 * 36e5, ex: 'pushup', reps: 10 });
  const b = st.blocks([later, ...near]);
  assert.deepEqual(b.map((x) => [x.kind, x.sets.length]), [['training', 6], ['snack', 1]]);
});

test('Wochenserie und Volumen', () => {
  const today = '2026-06-18';
  const mk = (date) => set({ date, ex: 'pushup', reps: 10, session: `s${date}` });
  const sets = ['2026-06-01', '2026-06-03', '2026-06-08', '2026-06-10', '2026-06-15'].map(mk);
  const state = { ...empty(), sets };
  assert.equal(st.weekStreak(state, 2, today), 2);
  assert.equal(st.weekStreak(state, 1, today), 3);
  assert.equal(st.volumeByGroup([{ ex: 'pushup', reps: 4 }], ex).brust, 0.5);
});

test('Steigerungen und Bestleistungen', () => {
  const sets = [10, 11, 14, 15].map((reps, i) => set({ date: addDays('2026-06-01', i * 3), ex: 'pushup', reps }));
  const [g] = st.gains(sets, ex);
  assert.equal(g.before, 10.5); assert.equal(g.after, 14.5);
  assert.equal(st.gains(sets.slice(0, 3), ex).length, 0);
  assert.ok(st.isRecord(set({ date: '2026-07-01', ex: 'pushup', reps: 16 }), sets, ex.get('pushup')));
  assert.ok(!st.isRecord(set({ date: '2026-07-01', ex: 'pushup', reps: 15 }), sets, ex.get('pushup')));
  const sum = st.aiSummary({ ...empty(), sets }, ex, '2026-06-01', '2026-06-30');
  assert.ok(sum.uebungen[0].verlauf.length === 4 && !JSON.stringify(sum).includes('photo'));
});

test('Wochenbeginn und Zeitumstellung', () => {
  assert.equal(weekStart('2026-10-25'), '2026-10-19');
  assert.equal(addDays('2026-10-24', 2), '2026-10-26');
  assert.equal(dateKey(new Date(2026, 0, 1, 0, 5)), '2026-01-01');
});

test('Laufstrecke: Zittern, Sprünge und Pausen', () => {
  const step = 10 / 111195; // etwa 10 m Breite
  const pts = Array.from({ length: 301 }, (_, i) => ({ lat: 52 + i * step, lon: 13, t: i * 3500, acc: 5 }));
  const c = geo.cleanTrack(pts);
  assert.ok(Math.abs(geo.trackDistance(c) - 3000) < 5);
  const sp = geo.splits(c);
  assert.equal(sp.length >= 2, true); assert.ok(Math.abs(sp[0] - 350) < 2);
  const still = Array.from({ length: 100 }, (_, i) => ({ lat: 52 + (i % 2) * 1e-5, lon: 13, t: i * 1000, acc: 8 }));
  assert.equal(geo.trackDistance(geo.cleanTrack(still)), 0);
  const jump = [pts[0], { ...pts[1], lat: 53 }, pts[1]];
  assert.ok(geo.trackDistance(geo.cleanTrack(jump)) < 11);
  const paused = [pts[0], pts[1], { ...pts[100], brk: true }, { ...pts[101] }];
  assert.ok(Math.abs(geo.trackDistance(geo.cleanTrack(paused)) - 20) < 1);
  assert.equal(geo.toGpx({ ts: 1, date: '2026-01-01', duration: 5, points: paused }).split('<trkseg>').length, 3);
});

test('Service Worker speichert jede Datei der App', async () => {
  const { readFile, readdir } = await import('node:fs/promises');
  const sw = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
  for (const f of await readdir(new URL('../js/', import.meta.url))) assert.ok(sw.includes(`'${f.replace('.js', '')}'`), f);
});
