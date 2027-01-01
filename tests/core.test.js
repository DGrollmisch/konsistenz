import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, LEGACY_IDS, MUSCLES, byId, images, gearText } from '../js/catalog.js';
import { DEFAULT_PLAN, SNACKS, nextTarget, nextWorkout, estimateMinutes, groupGear, adaptWorkout, prescribed, suggestFeel } from '../js/plan.js';
import { migrateV2, parseBackup, makeBackup, okPlan, empty } from '../js/migrate.js';
import * as st from '../js/stats.js';
import * as geo from '../js/geo.js';
import * as co from '../js/coach.js';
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
  CATALOG.forEach((e) => { assert.ok(e.lo < e.hi, e.id); Object.keys(e.m).forEach((g) => assert.ok(MUSCLES[g], e.id)); });
  Object.values(LEGACY_IDS).forEach((id) => assert.ok(ex.has(id), id));
  SNACKS.forEach((s) => assert.ok(ex.has(s)));
  assert.ok(okPlan(DEFAULT_PLAN, new Set(ex.keys())));
  DEFAULT_PLAN.forEach((w) => { const m = estimateMinutes(w, ex); assert.ok(m >= 18 && m <= 24, `${w.name}: ${m}`); });
});

test('Ausgebauter Plan: Rücken mindestens wie Brust, kein Muskel vergessen', () => {
  const sets = DEFAULT_PLAN.flatMap((w) => w.items.flatMap((i) => Array.from({ length: 3 }, () => { const e = ex.get(i.ex); return { ex: i.ex, [e.metric]: e.lo }; })));
  const v = st.volumeByGroup(sets, ex);
  assert.ok(v.ruecken_o >= v.brust, JSON.stringify(v));
  Object.entries(v).filter(([m]) => m !== 'waden').forEach(([m, n]) => assert.ok(n >= MUSCLES[m].target * 0.5, `${m}: ${n}`));
});

test('Jede Übung hat eine Anleitung und vorhandene Bilder', async () => {
  const { GUIDE } = await import('../js/guide.js');
  const { access } = await import('node:fs/promises');
  for (const e of CATALOG) {
    const g = GUIDE[e.id];
    assert.ok(g && g.s.length === 3 && g.t && g.f && g.v, e.id);
    [e.up, e.down].filter(Boolean).forEach((id) => assert.ok(ex.has(id), `${e.id} -> ${id}`));
    for (const f of images(e)) await access(new URL(`../${f}`, import.meta.url));
  }
  assert.equal(Object.keys(GUIDE).length, CATALOG.length);
});

test('Rückmeldung steuert die nächste Vorgabe', () => {
  const curl = ex.get('db_curl'), push = ex.get('pushup');
  const w = [4, 6, 8];
  assert.equal(nextTarget(curl, [{ reps: 12, kg: 6, feel: 'leicht' }], w).kg, 8);
  assert.deepEqual([nextTarget(curl, [{ reps: 9, kg: 6, feel: 'schwer' }], w)].map((t) => [t.value, t.kg])[0], [9, 6]);
  assert.equal(nextTarget(curl, [{ reps: 5, kg: 6, feel: 'schwer' }], w).kg, 4);
  assert.equal(nextTarget(push, [{ reps: 10, feel: 'leicht' }]).value, 13);
  assert.equal(nextTarget(push, [{ reps: 4, feel: 'schwer' }]).swap, 'pushup_incline');
  assert.equal(nextTarget(push, [{ reps: 20 }]).swap, 'pushup_decline');
  assert.equal(nextTarget(push, [{ reps: 3 }]).value, 5);
  assert.equal(nextTarget(ex.get('squat'), [{ reps: 25 }], [], []).swap, undefined, 'ohne Kettlebell kein Goblet Squat');
});

test('Coach passt die Einheit an', () => {
  const plan = DEFAULT_PLAN[0], opt = { settings: { weights: { dumbbell: [4, 6], kettlebell: [12] }, equipment: ['dumbbell', 'kettlebell'] }, perWeek: {} };
  const run = (feel, reps = 10) => adaptWorkout(plan, plan.items, (i) => Array.from({ length: 2 }, () => ({ reps, secs: 40, kg: 4, feel })), ex, opt);
  const sum = (w) => w.items.reduce((a, i) => a + i.sets, 0);
  assert.equal(sum(run('passt').workout), sum(plan) + 1);
  assert.equal(sum(run('schwer').workout), sum(plan));
  assert.equal(run('schwer', 3).workout.items[0].ex, 'pushup_incline');
  assert.equal(sum(DEFAULT_PLAN[0]), 12, 'Vorlage bleibt unverändert');
  let w = plan; for (let i = 0; i < 40; i++) w = adaptWorkout(w, w.items, (k) => Array.from({ length: w.items[k].sets }, () => ({ reps: 9, secs: 35, kg: 4, feel: 'leicht' })), ex, opt).workout;
  assert.ok(estimateMinutes(w, ex) <= 34);
});

test('Muskelfigur: Farbe folgt den Wochensätzen, Laufen zählt für die Beine', () => {
  const sets = Array.from({ length: 10 }, (_, i) => set({ date: '2026-06-03', ex: 'pushup', reps: 10, id: `p${i}` }));
  const state = { ...empty(), sets, runs: [{ date: '2026-06-04', distance: 6000 }], settings: { goal: 3 } };
  const h = st.heatOf(st.muscleLoad(state, ex, '2026-06-01', '2026-06-07'));
  assert.equal(h.brust, 1); assert.equal(h.ruecken_o, 0); assert.equal(h.waden, 0.5);
  const month = st.heatOf(st.muscleLoad(state, ex, '2026-05-11', '2026-06-07'));
  assert.equal(month.brust, 0.25);
  const sc = st.scores(state, ex, '2026-06-20');
  assert.ok(sc.konsistenz > 0 && sc.konsistenz < 100 && sc.fortschritt === null);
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
  for (const f of (await readdir(new URL('../img/ex/', import.meta.url))).filter((n) => n.endsWith('.svg'))) assert.ok(sw.includes(f.replace('.svg', '')), f);
});

const training = (date, list, feel) => list.flatMap(([e, v, kg], i) => [0, 1, 2].map((n) => set({ id: `${date}${i}${n}`, date, ts: new Date(`${date}T10:00:00`).getTime() + (i * 3 + n) * 9e4, ex: e, reps: v, kg: kg ?? null, session: `s${date}`, feel })));
const mkState = (sets, extra = {}) => ({ ...empty(), sets, sessions: [], plan: DEFAULT_PLAN, settings: { goal: 3 }, ...extra });

test('Coach: Abstand und Muskeln des letzten Trainings', () => {
  const s = mkState(training('2026-06-10', [['pushup', 12], ['db_row', 10, 6], ['kb_goblet', 10, 8]]));
  const at = (d) => co.assess(s, ex, d);
  assert.equal(at('2026-06-10').day.go, false);
  assert.equal(at('2026-06-11').day.title, 'Heute besser Pause');
  assert.match(at('2026-06-11').day.text, /Brust/);
  assert.equal(at('2026-06-12').day.go, true);
  assert.ok(at('2026-06-12').last.muscles.includes('ruecken_o'));
  assert.equal(at('2026-06-22').day.title, 'Heute wieder einsteigen');
  assert.equal(at('2026-07-10').day.title, 'Willkommen zurück');
  assert.equal(co.assess(mkState([]), ex, '2026-06-10').day.go, true);
});

test('Coach: Plateau, Steigerung und leichte Woche', () => {
  const days = Array.from({ length: 18 }, (_, i) => addDays('2026-05-01', i * 3)), today = addDays(days.at(-1), 1);
  const flat = mkState(days.flatMap((d) => training(d, [['db_row', 10, 10]])));
  const p = co.plateaus(flat, ex, today);
  assert.equal(p[0].ex, 'db_row'); assert.ok(p[0].advice.length > 20);
  const up = mkState(days.flatMap((d, i) => training(d, [['pushup', 8 + i]])));
  assert.equal(co.plateaus(up, ex, today).length, 0);
  assert.ok(co.assess(up, ex, today).notes.some((n) => n.kind === 'good'));
  const hard = mkState(days.flatMap((d) => training(d, [['pushup', 10]], 'schwer')));
  assert.equal(co.assess(hard, ex, today).deload, true);
  assert.equal(co.plateaus(mkState(flat.sets.slice(0, 12)), ex, today).length, 0, 'zu wenig Daten, keine Aussage');
  assert.ok(JSON.stringify(co.coachBrief(flat, ex, today)).includes('Plateau'));
});

test('Coach: leichter Wiedereinstieg pro Übung', () => {
  const c = ex.get('db_curl'), t = { value: 12, kg: 10, why: '' };
  assert.equal(co.easeIn(t, c, 5, [8, 10]), t);
  assert.deepEqual([co.easeIn(t, c, 12, [8, 10]).kg, co.easeIn(t, c, 12, [8, 10]).value], [8, 8]);
  assert.equal(co.easeIn(t, c, 30, []).kg, 8);
  assert.equal(co.easeIn({ value: 20, kg: null }, ex.get('pushup'), 12).value, 16);
});

test('Vorgaben des Coachs gelten, bis die Übung gemacht wurde', () => {
  const item = { ex: 'db_curl', sets: 3, value: 12, kg: 4, at: 1000 };
  assert.equal(prescribed(item, [{ ex: 'db_curl', ts: 900 }]), true);
  assert.equal(prescribed(item, [{ ex: 'db_curl', ts: 1100 }]), false);
  assert.equal(prescribed({ ex: 'db_curl', sets: 2 }, []), false);
});

test('Coach: Schmerz und Begründungen landen im Befund', () => {
  const s = mkState(training('2026-06-10', [['pushup', 12]], 'schwer').map((x, i) => (i === 2 ? { ...x, because: ['schmerz'] } : x)), { sessions: [{ id: 'a', ts: 1, date: '2026-06-10', name: 'A', feel: 'schwer', because: ['muede'], note: 'Schulter steif' }] });
  assert.match(co.assess(s, ex, '2026-06-12').notes[0].title, /Schmerz/);
  const b = JSON.stringify(co.coachBrief(s, ex, '2026-06-12'));
  assert.ok(b.includes('Schulter steif') && b.includes('schlecht geschlafen') && b.includes('Schmerz'));
});

test('Schmerz: nie steigern, leichtere Variante anbieten', () => {
  const t = nextTarget(ex.get('pushup'), [{ reps: 20, feel: 'schwer', because: ['schmerz'] }]);
  assert.deepEqual([t.value, t.swap], [8, 'pushup_incline']);
  assert.equal(nextTarget(ex.get('db_row'), [{ reps: 12, kg: 8, feel: 'schwer', because: ['schmerz'] }], [4, 6, 8]).kg, 6);
});

test('Coach-Chat: Vorschläge werden geprüft und begrenzt', async () => {
  globalThis.localStorage = { getItem: () => 'sk-test' };
  const real = globalThis.fetch;
  let body;
  const reply = { antwort: 'Hier dein Plan.', saetze: [{ ex: 'pushup', value: 12, kg: null, daysAgo: 0 }, { ex: 'pushup', value: -1, kg: null, daysAgo: 0 }],
    plan: [{ name: 'A', uebungen: [{ ex: 'kb_goblet', saetze: 3, wert: 10, kg: 99, pause: 5, warum: 'x' }, { ex: 'db_row', saetze: 3, wert: 10, kg: 99, pause: 90, warum: 'x' }, { ex: 'pushup', saetze: 40, wert: 10, kg: null, pause: 60, warum: 'x' }] }] };
  globalThis.fetch = async (u, o) => { body = JSON.parse(o.body); return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(reply) }] })); };
  try {
    const { chat } = await import('../js/ai.js');
    const s = mkState(training('2026-06-10', [['db_row', 10, 6]]), { settings: { goal: 3, rest: 75, model: 'm', equipment: ['dumbbell', 'kettlebell'], weights: { dumbbell: [4, 6, 8], kettlebell: [] } } });
    const r = await chat(s, ex, [{ role: 'assistant', text: 'alt' }, { role: 'user', text: 'Plan bitte' }]);
    assert.deepEqual(r.plan[0].items.map((i) => [i.ex, i.kg, i.rest]), [['kb_goblet', 12, 20], ['db_row', 8, 90]]);
    assert.equal(r.sets.length, 1);
    assert.deepEqual(body.messages, [{ role: 'user', content: 'Plan bitte' }]);
    assert.ok(!body.system.includes('band_row') && body.system.includes('trainer_befund'));
  } finally { globalThis.fetch = real; }
});

test('Feine Gewichtsstufen: leichter Einstieg, sinnvolle Sprünge', () => {
  const w = Array.from({ length: 24 }, (_, i) => i + 2), row = ex.get('db_row');
  assert.equal(nextTarget(row, [], w).kg, 5);
  assert.equal(nextTarget(ex.get('db_lateral'), [], w).kg, 2);
  assert.equal(nextTarget(ex.get('kb_goblet'), [], [12, 14.5, 17, 19.5, 22]).kg, 12);
  assert.equal(nextTarget(ex.get('kb_goblet'), [{ reps: 15, kg: 12 }], [12, 14.5, 17, 19.5, 22]).kg, 14.5);
  assert.equal(nextTarget(row, [{ reps: 12, kg: 5 }], w).kg, 6);
  assert.equal(nextTarget(row, [{ reps: 12, kg: 15 }], w).kg, 17);
  assert.equal(nextTarget(row, [{ reps: 12, kg: 15, feel: 'leicht' }], w).kg, 18);
  assert.equal(nextTarget(row, [{ reps: 12, kg: 24, feel: 'leicht' }], w).kg, 25);
});

test('Gewichte: je Hantel angezeigt, beide Hanteln im Gesamtgewicht', () => {
  assert.equal(gearText(ex.get('db_rdl'), 8), '2 Hanteln, je 8 kg');
  assert.equal(gearText(ex.get('db_row'), 7.5), '1 Hantel, 7,5 kg');
  assert.equal(gearText(ex.get('kb_goblet'), 12), '1 Kettlebell, 12 kg');
  assert.equal(gearText(ex.get('pushup'), 0), '');
  const t = (e) => st.tonnage([{ ex: e, kg: 8, reps: 10 }], ex);
  assert.deepEqual([t('db_rdl'), t('db_triceps'), t('db_row'), t('db_lunge'), t('pushup')], [160, 80, 160, 320, 0]);
  CATALOG.filter((e) => !e.load).forEach((e) => assert.equal(e.n, 1, e.id));
});

test('Rückmeldung: Vorgabe und Ergebnis ergeben einen Vorschlag', () => {
  const p = ex.get('pushup'), f = (goal, ...r) => suggestFeel(p, r.map((reps) => ({ reps })), goal).feel;
  assert.equal(f(10, 8, 7), 'schwer');
  assert.equal(f(10, 10, 9), 'passt');
  assert.equal(f(10, 10, 6), 'schwer');
  assert.equal(f(10, 13, 14), 'leicht');
  assert.equal(f(10, 10, 10), null);
  assert.equal(suggestFeel(ex.get('plank'), [{ secs: 20 }], 40).feel, 'schwer');
  assert.equal(nextTarget(p, [{ reps: 5, feel: 'leicht' }]).value, 7, 'unter dem Bereich nicht stärker steigern');
});

test('Profil: Alter, Eiweiß und Bauchumfang', () => {
  const s = mkState([], { profile: { born: 1987, height: 180 }, checkins: [{ id: '2026-05-04', weight: '80', waist: '92' }, { id: '2026-06-08', weight: '80,2', waist: '89' }] });
  assert.equal(co.ageOf(s.profile, '2026-06-10'), 39);
  assert.equal(co.proteinTarget(s), 130);
  assert.equal(co.proteinTarget({ ...s, checkins: [{ id: '2026-06-08', weight: '130' }] }), 140);
  assert.ok(co.assess(s, ex, '2026-06-10').notes.some((n) => n.title === 'Weniger Bauch bei gleichem Gewicht'));
  assert.deepEqual(parseBackup(makeBackup(s)).data.profile, s.profile);
});

test('Sicherung enthält Plan, Chat, Einstellungen und nächste Einheit, aber keinen Schlüssel', () => {
  const s = mkState([], {
    profile: { born: 1987 }, settings: { goal: 4, rest: 90, favs: ['pushup'], equipment: ['dumbbell'], weights: { dumbbell: [2, 3], kettlebell: [12, 14.5] }, model: 'claude-opus-5-6', waist: true, apikey: 'sk-ant-x' },
    nextUp: { plan: 'a', items: [{ ex: 'pushup', sets: 3, value: 10 }] }, chat: [{ role: 'user', text: 'Hallo', ts: 5 }, { role: 'assistant', text: 'Hi', ts: 6, sets: [], plan: DEFAULT_PLAN }],
  });
  const { data } = parseBackup(makeBackup(s));
  assert.equal(data.settings.goal, 4); assert.equal(data.settings.apikey, undefined);
  assert.deepEqual(data.nextUp, s.nextUp); assert.equal(data.chat.length, 2); assert.deepEqual(data.chat[1].plan, DEFAULT_PLAN);
  assert.deepEqual(data.plan, DEFAULT_PLAN);
  // ältere Sicherung ohne diese Felder bleibt lesbar, Unsinn fällt weg
  const old = parseBackup(JSON.stringify({ app: 'konsistenz', version: 3, data: { sets: [], plan: DEFAULT_PLAN } })).data;
  assert.equal(old.settings, null); assert.deepEqual(old.chat, []);
  const bad = parseBackup(JSON.stringify({ app: 'konsistenz', version: 3, data: { settings: { goal: 'x', favs: 3, model: 'evil' }, chat: [{ role: 'system', text: 'x', ts: 1 }, 7], nextUp: { plan: 1 } } })).data;
  assert.equal(bad.settings, null); assert.equal(bad.chat.length, 0); assert.equal(bad.nextUp, null);
});

test('Technik: leicht mit Schwung ist kein Grund zu steigern', () => {
  const row = ex.get('db_row'), w = [4, 5, 6, 7];
  assert.equal(nextTarget(row, [{ reps: 12, kg: 5, feel: 'leicht' }], w).kg, 6);
  const t = nextTarget(row, [{ reps: 12, kg: 5, feel: 'leicht', because: ['schwung'] }], w);
  assert.deepEqual([t.value, t.kg], [12, 5]);
  assert.equal(nextTarget(row, [{ reps: 5, kg: 5, feel: 'schwer', because: ['unsauber'] }], w).kg, 4, 'unter dem Bereich trotzdem leichter');
});

test('Hinweis ohne KI nimmt Rückmeldung und Notiz auf', () => {
  const c = co.appCue(ex.get('db_row'), [{ because: ['schwung'] }], { text: 'Rechts wackelig' });
  assert.match(c, /Ohne Schwung/); assert.match(c, /Rechts wackelig/);
  assert.equal(co.appCue(ex.get('db_row'), [{}], null), '');
});

test('Automatische Planänderungen bleiben in engen Grenzen', () => {
  const sets = [...training(dateKey(), [['db_row', 12, 5]]), ...training(dateKey(), [['db_curl', 10, 6]]).map((s) => ({ ...s, id: `c${s.id}`, because: ['schwung'] }))];
  const s = mkState(sets, { settings: { goal: 3, rest: 75, equipment: ['dumbbell', 'kettlebell'], weights: { dumbbell: [4, 5, 6, 7, 8, 10], kettlebell: [12, 14.5] } } });
  const mk = (e, sets, value, kg) => ({ ex: e, sets, value, kg, rest: 60, why: 'x' });
  const out = co.guardPlan(s, ex, [{ id: 'a', items: [mk('db_row', 6, 30, 10), mk('db_curl', 3, 20, 10), mk('kb_goblet', 2, 10, 22), mk('band_row', 3, 10, null), mk('pushup', 3, 99, null), mk('pushup', 3, 9, null)] }]);
  const a = Object.fromEntries(out[0].items.map((i) => [i.ex, i]));
  assert.equal(a.db_row.kg, 6); assert.equal(a.db_row.sets, 3); assert.ok(a.db_row.value <= 14);
  assert.equal(a.db_curl.kg, 6, 'unsaubere Technik: kein schwereres Gewicht');
  assert.equal(a.kb_goblet.kg, 12); assert.equal(a.band_row, undefined, 'kein Band vorhanden');
  assert.equal(out[0].items.filter((i) => i.ex === 'pushup').length, 1);
  assert.equal(out[1], s.plan[1], 'nicht genannte Einheiten bleiben gleich');
  assert.equal(co.guardPlan(s, ex, [{ id: 'a', items: [mk('db_row', 2, 8, 5)] }])[0], s.plan[0], 'zu kurze Einheit wird verworfen');
  const d = co.diffPlan(s, ex, s.plan, out);
  assert.ok(d.some((x) => x.includes('ist raus')) && d.some((x) => x.includes('Rudern mit einer Hantel 3 ×')));
  assert.deepEqual(co.diffPlan(s, ex, s.plan, s.plan), []);
});

test('Auswertung: Claude bekommt Notizen, Antwort wird geprüft', async () => {
  globalThis.localStorage = { getItem: () => 'sk-test' };
  const real = globalThis.fetch; let body;
  globalThis.fetch = async (u, o) => { body = JSON.parse(o.body); return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ urteil: 'Gut', text: 't', hinweise: [{ ex: 'db_row', hinweis: 'Ellbogen zur Hüfte.', antwort: 'Ja.' }, { ex: 'plank', hinweis: 'x', antwort: '' }], einheiten: [] }) }] })); };
  try {
    const { review } = await import('../js/ai.js');
    const sets = training('2026-06-10', [['db_row', 10, 5]]), s = mkState(sets, { notes: [{ id: 'n', ts: 1, date: '2026-06-10', ex: 'db_row', session: 's2026-06-10', text: 'Muss der Ellbogen enger?' }], settings: { goal: 3, rest: 75, model: 'm', equipment: ['dumbbell'], weights: { dumbbell: [5], kettlebell: [] } } });
    const r = await review(s, ex, { id: 's2026-06-10', name: 'A', date: '2026-06-10', duration: 900 }, sets);
    assert.deepEqual(r.cues, [{ ex: 'db_row', text: 'Ellbogen zur Hüfte.', answer: 'Ja.' }]);
    assert.ok(body.messages[0].content.includes('Muss der Ellbogen enger?'));
  } finally { globalThis.fetch = real; }
});

test('Sicherung enthält Notizen und Hinweise', () => {
  const s = mkState([], { notes: [{ id: 'n', ts: 1, date: '2026-06-10', ex: 'pushup', session: null, text: 'Hände enger' }], cues: { pushup: { ts: 2, by: 'claude', text: 'x' }, weg: { ts: 2, text: 'x' } } });
  const { data } = parseBackup(makeBackup(s));
  assert.equal(data.notes.length, 1); assert.deepEqual(Object.keys(data.cues), ['pushup']);
});

test('Scheibenrechner: nur steckbare Gewichte', async () => {
  const { loads, weightsOf, platesText } = await import('../js/plates.js');
  // Beispielwerte, nicht die echte Ausstattung
  const one = loads(2, { 1: 4, 1.5: 4, 2.5: 4 }, 1), two = loads(2, { 1: 4, 1.5: 4, 2.5: 4 }, 2);
  assert.deepEqual([...two.keys()], [2, 4, 5, 7, 9, 10, 12]);
  assert.ok(one.has(22) && !two.has(22));
  assert.deepEqual(one.get(7), [2.5]); assert.deepEqual(two.get(7), [2.5], 'eine Scheibe statt 1 + 1,5');
  assert.equal(loads(2, { 1: 3 }, 1).size, 2, 'einzelne Scheibe ohne Gegenstück zählt nicht');
  const s = { weights: { dumbbell: [2, 3], kettlebell: [12] }, plates: { bars: { dumbbell: 2 }, stock: { 1: 4, 2.5: 4 } } };
  assert.deepEqual(weightsOf(s, ex.get('db_rdl')), [2, 4, 7, 9]);
  assert.deepEqual(weightsOf(s, ex.get('bb_rdl')), [], 'ohne Stangengewicht keine Langhantelgewichte');
  assert.deepEqual([...loads(0, { 1: 4 }, 2).keys()], [2], 'leere Stange ohne Eigengewicht ist kein Trainingsgewicht');
  assert.equal(platesText(s, ex.get('db_rdl'), 9), 'je Seite 2,5 + 1 kg');
  assert.deepEqual(weightsOf({ weights: s.weights }, ex.get('db_row')), [2, 3]);
  assert.equal(nextTarget(ex.get('bb_row'), []).kg, null);
  assert.equal(nextTarget(ex.get('db_rdl'), [{ reps: 12, kg: 4 }], weightsOf(s, ex.get('db_rdl'))).kg, 7);
});

test('Vorgabe wird auf ein steckbares Gewicht gesetzt', () => {
  const s = mkState(training(dateKey(), [['db_curl', 10, 11]]), { settings: { goal: 3, equipment: ['dumbbell'], weights: { dumbbell: [], kettlebell: [] }, plates: { bars: { dumbbell: 2 }, stock: { 1: 4, 2.5: 4 } } } });
  assert.equal(co.targetOf(s, ex.get('db_curl'), { ex: 'db_curl' }).kg, 9);
  assert.equal(co.targetOf(s, ex.get('db_press'), { ex: 'db_press', value: 8, kg: 6 }).kg, 4);
  const b = parseBackup(makeBackup(s)).data.settings;
  assert.deepEqual(b.plates, s.settings.plates);
});

test('Langhantel: ein Block, und nie von selbst neu im Plan', () => {
  const l = (e) => ({ ex: e, sets: 2 });
  assert.deepEqual(groupGear([l('pushup'), l('bb_rdl'), l('db_curl'), l('bb_row'), l('plank')], ex).map((i) => i.ex), ['pushup', 'bb_rdl', 'bb_row', 'db_curl', 'plank']);
  const s = mkState([], { settings: { goal: 3, rest: 75, equipment: ['dumbbell', 'barbell', 'kettlebell'], weights: { dumbbell: [5], kettlebell: [12] }, plates: { bars: { barbell: 0 }, stock: { 2.5: 8 } } } });
  const it = (e) => ({ ex: e, sets: 2, value: 8, kg: 5, rest: 60, why: 'x' });
  const out = co.guardPlan(s, ex, [{ id: 'a', items: [it('bb_rdl'), it('pushup'), it('db_row'), it('db_curl')] }]);
  assert.ok(!out[0].items.some((i) => i.ex.startsWith('bb_')));
});

test('Scheibensatz mit je vier Stück: Stufen für eine und zwei Hanteln', async () => {
  const { loads, platesText } = await import('../js/plates.js');
  const stock = { 1.25: 4, 1.5: 4, 2: 4, 2.5: 4 };
  assert.deepEqual([...loads(0, stock, 2).keys()], [2.5, 3, 4, 5, 5.5, 6.5, 7, 7.5, 8, 9, 9.5, 10.5, 11.5, 12, 14.5]);
  const one = [...loads(0, stock, 1).keys()];
  assert.equal(one[0], 2.5); assert.equal(one.at(-1), 29);
  const s = { weights: { dumbbell: [], kettlebell: [] }, plates: { bars: { dumbbell: 0, barbell: 0 }, stock } };
  assert.equal(platesText(s, ex.get('db_rdl'), 8), 'je Seite 2,5 + 1,5 kg');
  const { weightsOf } = await import('../js/plates.js');
  assert.equal(nextTarget(ex.get('db_rdl'), [{ reps: 12, kg: 8 }], weightsOf(s, ex.get('db_rdl'))).kg, 9);
  assert.equal(nextTarget(ex.get('db_lateral'), [], weightsOf(s, ex.get('db_lateral'))).kg, 2.5);
});
