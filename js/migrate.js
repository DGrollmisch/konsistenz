// Umwandlung der alten Daten (localStorage 'konsistenz_v2') und Prüfung von Importdateien.
// Alles hier ist rein und deterministisch: gleiche Eingabe, gleiche IDs. Mehrfacher Import erzeugt keine Dubletten.
import { LEGACY_IDS, CATALOG } from './catalog.js';
import { dateKey } from './dates.js';

export const VERSION = 3;
export const STORES = ['sets', 'sessions', 'runs', 'activities', 'checkins'];
export const empty = () => ({ sets: [], sessions: [], runs: [], activities: [], checkins: [], custom: [], plan: null, profile: null, settings: null, nextUp: null, chat: [], notes: [], cues: {} });

const isKey = (k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k);
const numOf = (v) => {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  const m = String(v ?? '').trim().replace(',', '.').match(/^\d+(\.\d+)?$/);
  return m ? parseFloat(m[0]) : null;
};
// "45s", "10min", "1:30" -> Sekunden
const secsOf = (v) => {
  const s = String(v ?? '').trim().toLowerCase().replace(',', '.');
  let m = s.match(/^(\d+(?:\.\d+)?)\s*(s|sek|sec|sekunden)\.?$/); if (m) return Math.round(+m[1]);
  m = s.match(/^(\d+(?:\.\d+)?)\s*(m|min|minuten)\.?$/); if (m) return Math.round(+m[1] * 60);
  m = s.match(/^(\d+):(\d{2})$/); if (m) return +m[1] * 60 + +m[2];
  return null;
};
const noon = (date) => new Date(`${date}T12:00:00`).getTime();
const slug = (s) => String(s || 'uebung').toLowerCase().replace(/[^a-z0-9äöüß]+/g, '_').slice(0, 40);

export const migrateV2 = (old) => {
  const out = empty();
  const known = new Map(CATALOG.map((e) => [e.id, e]));
  const custom = new Map();
  const templates = Array.isArray(old.templates) ? old.templates : [];
  const tplEx = new Map(templates.flatMap((t) => (t.exercises || []).map((e) => [e.id, e])));

  // Alte Übung zuordnen. Umbenannte oder eigene Übungen bleiben als eigene Übung erhalten.
  const legacyNames = {
    pu: 'Push-ups', pu2: 'Push-ups', sp: 'Schulterdrücken Kettlebell', bc: 'Bizeps-Curls Hantel', tk: 'Trizeps Kickback Hantel',
    pp: 'Pike Push-ups', pl: 'Plank', sw: 'Kettlebell Swings', gs: 'Goblet Squat', cp: 'Clean & Press einarmig', sn: 'KB Snatch',
    fc: "Farmer's Carry", db: 'Dead Bug', hh: 'Hollow Hold', rt: 'Russian Twist KB', sp2: 'Side Plank', bd: 'Bird Dog',
    kd: 'KB Deadlift', br: 'Bent-over Row Hantel', rr: 'Renegade Row', hl: 'Hang & Hollow', sl: 'Single-leg Deadlift',
  };
  const mapEx = (id, name, timed) => {
    if (LEGACY_IDS[id] && (!name || name === legacyNames[id])) return known.get(LEGACY_IDS[id]);
    const label = name || tplEx.get(id)?.name || 'Übung';
    const cid = `c_${id}_${slug(label)}`;
    if (!custom.has(cid)) {
      custom.set(cid, {
        id: cid, name: label, fam: 'Eigene', eq: null, load: tplEx.get(id)?.usesWeight ? 'dumbbell' : null,
        m: {}, lo: timed ? 20 : 8, hi: timed ? 60 : 12, metric: timed ? 'secs' : 'reps', side: false,
      });
    }
    return custom.get(cid);
  };

  Object.entries(old.pushupDays || {}).forEach(([date, day]) => {
    if (!isKey(date) || !day) return;
    const sets = Array.isArray(day.sets) ? day.sets : [];
    sets.forEach((s, i) => {
      const reps = numOf(typeof s === 'object' && s ? s.reps : s);
      if (!reps) return;
      const ts = typeof s === 'object' && s?.ts > 0 ? s.ts : 0;
      out.sets.push({ id: `v2_pu_${date}_${ts || 'x'}_${i}`, ts: ts || noon(date) + i * 1000, exact: !!ts, date, ex: 'pushup', reps, secs: null, kg: null, src: 'v2' });
    });
    // Haken ohne eingetragene Sätze: als aktiver Tag behalten
    if (day.done && !sets.length) out.activities.push({ id: `v2_done_${date}`, ts: noon(date), exact: false, date, name: 'Liegestütze (abgehakt)', detail: '' });
  });

  (old.workouts || []).forEach((w) => {
    if (!isKey(w?.date)) return;
    const ts = w.startedAt || noon(w.date);
    const sid = `v2_${w.id}`;
    let n = 0;
    if (w.done) (w.exercises || []).forEach((log, li) => (log.sets || []).forEach((s, si) => {
      const secs = secsOf(s.reps);
      const reps = secs ? null : numOf(s.reps);
      if (!secs && !reps) return;
      const ex = mapEx(log.exerciseId, log.name, !!secs);
      // Einheit passt nicht zur Übung (z. B. Zahl bei Plank): alte App meinte dort Sekunden
      const timed = ex.metric === 'secs';
      out.sets.push({
        id: `${sid}_${li}_${si}`, ts: ts + n++ * 1000, exact: false, date: w.date, ex: ex.id,
        reps: timed ? null : (reps ?? secs), secs: timed ? (secs ?? reps) : null,
        kg: numOf(s.weight), rpe: s.rpe && s.rpe !== 7 ? s.rpe : null, // 7 war vorausgefüllt
        src: 'v2', session: sid, ...(log.note && si === 0 ? { note: log.note } : {}),
      });
    }));
    if (w.done) out.sessions.push({ id: sid, ts, date: w.date, plan: null, name: templates.find((t) => t.id === w.templateId)?.name || 'Workout', duration: w.duration || 0, note: w.note || '' });
  });

  (old.runs || []).forEach((r) => {
    if (!r?.id) return;
    const ts = r.startedAt || (isKey(r.date) ? noon(r.date) : null);
    if (!ts) return;
    out.runs.push({ ...r, id: String(r.id), ts, date: r.startedAt ? dateKey(new Date(r.startedAt)) : r.date, distance: numOf(r.distance) || 0, duration: numOf(r.duration) || 0, points: Array.isArray(r.points) ? r.points : [] });
  });
  (old.manualActivities || []).forEach((a) => {
    if (!isKey(a?.date)) return;
    out.activities.push({ id: `v2_${a.id}`, ts: a.ts || noon(a.date), exact: !!a.ts, date: a.date, name: a.name || 'Aktivität', detail: a.reps || '' });
  });
  (old.checkIns || []).forEach((c) => { if (isKey(c?.weekStart)) out.checkins.push({ ...c, id: c.weekStart }); });
  out.custom = [...custom.values()];
  return out;
};

const okSet = (s) => s && typeof s.id === 'string' && isKey(s.date) && s.ts > 0 && typeof s.ex === 'string' && (s.reps > 0 || s.secs > 0);
const okDated = (r) => r && typeof r.id === 'string' && isKey(r.date) && r.ts > 0;
const checks = {
  sets: okSet, sessions: okDated, activities: okDated,
  runs: (r) => okDated(r) && r.distance >= 0 && r.duration >= 0 && Array.isArray(r.points),
  checkins: (c) => c && isKey(c.id) && c.weekStart === c.id,
};
const okExercise = (e) => e && typeof e.id === 'string' && typeof e.name === 'string' && ['reps', 'secs'].includes(e.metric) && e.lo > 0 && e.hi >= e.lo && e.m && typeof e.m === 'object';
export const okPlan = (p, ids) => Array.isArray(p) && p.length > 0 && p.every((w) =>
  typeof w.id === 'string' && typeof w.name === 'string' && Array.isArray(w.items) && w.items.length > 0 &&
  w.items.every((i) => ids.has(i.ex) && i.sets >= 1 && i.sets <= 10));

// Nur bekannte Einstellungen mit gültigen Werten übernehmen
const cleanSettings = (s) => {
  if (!s || typeof s !== 'object') return null;
  const o = {}, nums = (a) => Array.isArray(a) && a.every((n) => typeof n === 'number' && n > 0 && n <= 300), strs = (a) => Array.isArray(a) && a.every((x) => typeof x === 'string');
  if (Number.isInteger(s.goal) && s.goal >= 1 && s.goal <= 7) o.goal = s.goal;
  if (s.rest >= 10 && s.rest <= 600) o.rest = s.rest;
  if (strs(s.favs) && s.favs.length) o.favs = s.favs;
  if (strs(s.equipment)) o.equipment = s.equipment;
  if (nums(s.weights?.dumbbell) && nums(s.weights?.kettlebell)) o.weights = { dumbbell: s.weights.dumbbell, kettlebell: s.weights.kettlebell };
  const p = s.plates, ok = (o2, hi) => o2 && typeof o2 === 'object' && Object.values(o2).every((n) => n === null || (typeof n === 'number' && n >= 0 && n <= hi));
  if (p && ok(p.bars, 50) && ok(p.stock, 100)) o.plates = { bars: p.bars, stock: p.stock };
  if (/^claude-[a-z0-9-]+$/.test(s.model || '')) o.model = s.model;
  if (typeof s.autoReview === 'boolean') o.autoReview = s.autoReview;
  if (typeof s.waist === 'boolean') o.waist = s.waist;
  return Object.keys(o).length ? o : null;
};

// Liest eine Sicherungsdatei (alt oder neu). Wirft bei falschem Format, zählt übersprungene Einträge.
export const parseBackup = (text) => {
  let raw;
  try { raw = JSON.parse(text); } catch { throw new Error('Die Datei ist kein gültiges JSON.'); }
  if (!raw || typeof raw !== 'object') throw new Error('Das ist keine Konsistenz-Sicherung.');
  let data;
  if (raw.app === 'konsistenz' && raw.version === VERSION) data = { ...empty(), ...raw.data };
  else if (raw.app === 'konsistenz') throw new Error('Diese Sicherung stammt aus einer neueren App-Version.');
  else if (raw.pushupDays && Array.isArray(raw.workouts)) data = migrateV2(raw);
  else throw new Error('Das ist keine Konsistenz-Sicherung.');
  const out = empty();
  let skipped = 0;
  STORES.forEach((k) => (Array.isArray(data[k]) ? data[k] : []).forEach((r) => (checks[k](r) ? out[k].push(r) : skipped++)));
  out.custom = (Array.isArray(data.custom) ? data.custom : []).filter((e) => okExercise(e) || (skipped++, false));
  const ids = new Set([...CATALOG, ...out.custom].map((e) => e.id));
  out.plan = okPlan(data.plan, ids) ? data.plan : null;
  out.nextUp = data.nextUp && typeof data.nextUp.plan === 'string' && okPlan([{ id: 'x', name: 'x', items: data.nextUp.items }], ids) ? data.nextUp : null;
  out.settings = cleanSettings(data.settings);
  out.chat = (Array.isArray(data.chat) ? data.chat : []).filter((m) => m && ['user', 'assistant'].includes(m.role) && typeof m.text === 'string' && m.ts > 0)
    .map((m) => ({ ...m, sets: Array.isArray(m.sets) ? m.sets.filter((s) => s && ids.has(s.ex) && s.value > 0) : [], plan: okPlan(m.plan, ids) ? m.plan : null }));
  out.notes = (Array.isArray(data.notes) ? data.notes : []).filter((n) => n && typeof n.id === 'string' && typeof n.ex === 'string' && typeof n.text === 'string' && isKey(n.date) && n.ts > 0);
  out.cues = Object.fromEntries(Object.entries(data.cues && typeof data.cues === 'object' ? data.cues : {}).filter(([k, c]) => ids.has(k) && typeof c?.text === 'string' && c.ts > 0));
  const pr = data.profile;
  out.profile = pr && typeof pr === 'object' && !Array.isArray(pr) ? pr : null;
  return { data: out, skipped };
};

// Alles außer dem API-Schlüssel, der liegt getrennt und bleibt auf dem Gerät
export const makeBackup = (state) => JSON.stringify({
  app: 'konsistenz', version: VERSION, exportedAt: new Date().toISOString(),
  data: { ...Object.fromEntries(STORES.map((k) => [k, state[k]])), custom: state.custom, plan: state.plan, profile: state.profile || null, settings: state.settings || null, nextUp: state.nextUp || null, chat: state.chat || [], notes: state.notes || [], cues: state.cues || {} },
});
