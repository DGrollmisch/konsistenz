// Reine Auswertungsfunktionen, ohne Oberfläche und ohne Speicher.
import { MUSCLES } from './catalog.js';
import { dateKey, addDays, weekStart, daysBetween } from './dates.js';

const sum = (a, f) => a.reduce((s, v) => s + f(v), 0);
export const valueOf = (s) => (s.secs > 0 ? s.secs : s.reps || 0);
export const e1rm = (kg, reps) => kg * (1 + Math.min(reps, 20) / 30);
// Insgesamt bewegtes Gewicht: beide Hanteln und beide Seiten zählen. Nur hier wird zusammengerechnet.
export const tonnage = (sets, exMap) => sum(sets, (s) => { const ex = exMap.get(s.ex); return ex?.load && s.kg > 0 && s.reps > 0 ? s.kg * (ex.n || 1) * s.reps * (ex.side ? 2 : 1) : 0; });
export const inRange = (list, from, to) => list.filter((r) => r.date >= from && r.date <= to);

// Ein sehr kurzer Satz zählt anteilig, sonst würden fünf Mini-Sätze wie fünf volle aussehen.
export const credit = (s, ex) => (ex ? Math.min(1, valueOf(s) / ex.lo) : 0);

export const volumeByGroup = (sets, exMap) => {
  const out = Object.fromEntries(Object.keys(MUSCLES).map((g) => [g, 0]));
  sets.forEach((s) => {
    const ex = exMap.get(s.ex);
    const c = credit(s, ex);
    Object.entries(ex?.m || {}).forEach(([g, share]) => { if (g in out) out[g] += c * share; });
  });
  return out;
};

// Zusammenhängende Blöcke: höchstens 20 Minuten zwischen zwei Sätzen.
// Ab 6 Sätzen oder mit gestartetem Plan gilt ein Block als Training, sonst als Snack.
export const blocks = (sets, gapMin = 20) => {
  const out = [];
  const add = (s) => {
    const last = out[out.length - 1];
    const same = last && last.date === s.date &&
      ((s.session && s.session === last.session) || (!s.session && !last.session && s.ts - last.end <= gapMin * 6e4));
    if (same) { last.end = s.ts; last.sets.push(s); }
    else out.push({ start: s.ts, end: s.ts, date: s.date, session: s.session || null, exact: s.exact !== false, sets: [s] });
  };
  const sorted = [...sets].sort((a, b) => a.ts - b.ts);
  sorted.filter((s) => s.session).sort((a, b) => (a.session < b.session ? -1 : a.session > b.session ? 1 : a.ts - b.ts)).forEach(add);
  sorted.filter((s) => !s.session).forEach(add);
  return out.map((b) => ({ ...b, kind: b.session || b.sets.length >= 6 ? 'training' : 'snack' })).sort((a, b) => a.start - b.start);
};

// Laufen zählt als leichte Beinarbeit: ein Satz je 2 km für Waden und Oberschenkel, je 4 km fürs Gesäß. Grobe Setzung.
export const runVolume = (runs) => {
  const km = sum(runs, (r) => r.distance) / 1000;
  return { waden: km / 2, quadrizeps: km / 4, beinbeuger: km / 4, gesaess: km / 4 };
};

// Sätze pro Muskel und Woche im Zeitraum, Laufen eingerechnet. Kürzere Zeiträume als eine Woche zählen als ganze.
export const muscleLoad = (state, exMap, from, to) => {
  const weeks = Math.max(1, (daysBetween(from, to) + 1) / 7);
  const v = volumeByGroup(inRange(state.sets, from, to), exMap), r = runVolume(inRange(state.runs, from, to));
  return Object.fromEntries(Object.entries(v).map(([k, n]) => [k, (n + (r[k] || 0)) / weeks]));
};
// 0 = blass, 1 = Wochenziel erreicht
export const heatOf = (load) => Object.fromEntries(Object.entries(load).map(([k, n]) => [k, Math.min(1, n / MUSCLES[k].target)]));

// Vier Kennzahlen, je 0 bis 100. Ohne genug Daten null.
export const scores = (state, exMap, today = dateKey()) => {
  const first = [...activeDays(state)].sort()[0];
  if (!first) return { konsistenz: null, fortschritt: null, balance: null };
  const from = first > addDays(today, -27) ? first : addDays(today, -27);
  const days = daysBetween(from, today) + 1;
  const sets = inRange(state.sets, from, today);
  const trained = new Set(blocks(sets).filter((b) => b.kind === 'training').map((b) => b.date)).size;
  const goal = Math.max(1, (state.settings.goal * days) / 7);
  const g = gains(sets, exMap);
  const heat = Object.values(heatOf(muscleLoad(state, exMap, from, today)));
  return {
    konsistenz: days < 7 ? null : Math.round(Math.min(1, trained / goal) * 100),
    // Anteil der Übungen, die im Zeitraum besser geworden sind
    fortschritt: g.length ? Math.round((g.filter((x) => x.pct > 1).length / g.length) * 100) : null,
    balance: days < 7 ? null : Math.round((sum(heat, (h) => h) / heat.length) * 100),
    trained, goal: Math.round(goal), from,
  };
};

export const activeDays = (state) => {
  const days = new Set();
  ['sets', 'runs', 'activities', 'sessions'].forEach((k) => state[k].forEach((r) => days.add(r.date)));
  return days;
};

// Wochenserie statt Tagesserie: Ruhetage gehören zum Plan. Die laufende Woche bricht die Serie nicht.
export const weekStreak = (state, goal, today = dateKey()) => {
  const perWeek = new Map();
  blocks(state.sets).filter((b) => b.kind === 'training').forEach((b) => {
    const w = weekStart(b.date);
    if (!perWeek.has(w)) perWeek.set(w, new Set());
    perWeek.get(w).add(b.date);
  });
  const hit = (w) => (perWeek.get(w)?.size || 0) >= goal;
  let w = weekStart(today);
  let n = hit(w) ? 1 : 0;
  for (w = addDays(w, -7); hit(w); w = addDays(w, -7)) n++;
  return n;
};

export const weekSummary = (state, exMap, key = dateKey()) => {
  const from = weekStart(key), to = addDays(from, 6);
  const sets = inRange(state.sets, from, to);
  const bl = blocks(sets);
  return {
    from, to, sets: sets.length, volume: volumeByGroup(sets, exMap),
    trainings: new Set(bl.filter((b) => b.kind === 'training').map((b) => b.date)).size,
    snacks: bl.filter((b) => b.kind === 'snack').length,
    km: sum(inRange(state.runs, from, to), (r) => r.distance) / 1000,
  };
};

// Ein Punkt pro Trainingstag. unit sagt, was 'score' bedeutet.
export const series = (sets, ex) => {
  const mine = sets.filter((s) => s.ex === ex.id && valueOf(s) > 0);
  const weighted = !!ex.load && mine.some((s) => s.kg > 0);
  const days = new Map();
  mine.forEach((s) => {
    if (weighted && !(s.kg > 0)) return;
    const score = weighted ? e1rm(s.kg, s.reps || 1) : valueOf(s);
    const d = days.get(s.date) || { date: s.date, score: 0, total: 0, sets: 0, kg: 0, best: 0 };
    d.score = Math.max(d.score, ex.metric === 'secs' ? valueOf(s) : score);
    d.kg = Math.max(d.kg, s.kg || 0);
    d.best = Math.max(d.best, valueOf(s));
    d.total += valueOf(s);
    d.sets++;
    days.set(s.date, d);
  });
  return {
    unit: ex.metric === 'secs' ? 'Sek.' : weighted ? 'kg' : 'Wdh.',
    label: ex.metric === 'secs' ? 'Längster Satz' : weighted ? (ex.n === 2 ? 'Geschätzte Maximalkraft je Hantel' : 'Geschätzte Maximalkraft') : 'Bester Satz',
    points: [...days.values()].sort((a, b) => (a.date < b.date ? -1 : 1)),
  };
};

// Steigerung im Zeitraum: Schnitt der ersten gegen Schnitt der zweiten Hälfte der Trainingstage.
// Unter 4 Tagen gibt es keine Aussage.
export const gains = (sets, exMap) => {
  const out = [];
  new Set(sets.map((s) => s.ex)).forEach((id) => {
    const ex = exMap.get(id);
    if (!ex) return;
    const { points, unit, label } = series(sets, ex);
    if (points.length < 4) return;
    const mid = Math.floor(points.length / 2);
    const avg = (a) => sum(a, (p) => p.score) / a.length;
    const before = avg(points.slice(0, mid)), after = avg(points.slice(-mid));
    out.push({ ex: id, name: ex.name, unit, label, before, after, pct: ((after - before) / before) * 100, days: points.length });
  });
  return out.sort((a, b) => b.pct - a.pct);
};

// Ist dieser Satz eine neue Bestleistung gegenüber allen früheren? Der allererste Satz zählt nicht.
export const isRecord = (set, earlier, ex) => {
  const old = earlier.filter((s) => s.ex === set.ex && s.id !== set.id);
  if (!old.length) return false;
  const score = (s) => (ex.load && ex.metric === 'reps' ? (s.kg > 0 ? e1rm(s.kg, s.reps || 1) : 0) : valueOf(s) * (ex.load ? 1 + (s.kg || 0) / 1000 : 1));
  return score(set) > Math.max(...old.map(score)) + 1e-9;
};

export const weeksBetween = (from, to) => {
  const out = [];
  for (let w = weekStart(from); w <= to; w = addDays(w, 7)) out.push(w);
  return out;
};

export const hourHistogram = (sets) => {
  const h = Array(24).fill(0);
  sets.filter((s) => s.exact !== false).forEach((s) => h[new Date(s.ts).getHours()]++);
  return h;
};

export const lastDaySets = (sets, exId, before = null) => {
  const mine = sets.filter((s) => s.ex === exId && (!before || s.date < before));
  if (!mine.length) return [];
  const date = mine.reduce((m, s) => (s.date > m ? s.date : m), '');
  return mine.filter((s) => s.date === date).sort((a, b) => a.ts - b.ts);
};

// Kompakte Zusammenfassung für die KI: Summen statt Rohdaten, keine GPS-Punkte, keine Fotos.
export const aiSummary = (state, exMap, from, to) => {
  const sets = inRange(state.sets, from, to);
  const bl = blocks(sets);
  const r1 = (n) => Math.round(n * 10) / 10;
  return {
    zeitraum: { von: from, bis: to, tage: daysBetween(from, to) + 1 },
    wochen: weeksBetween(from, to).map((w) => {
      const s = weekSummary({ sets, runs: inRange(state.runs, from, to) }, exMap, w);
      return { ab: w, trainings: s.trainings, snacks: s.snacks, saetze: s.sets, saetzeProMuskel: Object.fromEntries(Object.entries(s.volume).map(([g, v]) => [g, r1(v)])), laufKm: r1(s.km) };
    }),
    bloecke: { training: bl.filter((b) => b.kind === 'training').length, snack: bl.filter((b) => b.kind === 'snack').length },
    uebungen: [...new Set(sets.map((s) => s.ex))].filter((id) => exMap.has(id)).map((id) => {
      const s = series(sets, exMap.get(id));
      const step = Math.max(1, Math.ceil(s.points.length / 12));
      return { id, name: exMap.get(id).name, kennzahl: `${s.label} (${s.unit})`, verlauf: s.points.filter((_, i) => i % step === 0 || i === s.points.length - 1).map((p) => [p.date, r1(p.score), p.sets]) };
    }),
    steigerungen: gains(sets, exMap).map((g) => ({ uebung: g.name, prozent: r1(g.pct), trainingstage: g.days })),
    rueckmeldungen: sets.filter((s) => s.feel).slice(-40).map((s) => [s.date, exMap.get(s.ex)?.name, s.feel]),
    laeufe: inRange(state.runs, from, to).slice(-40).map((r) => ({ datum: r.date, km: r1(r.distance / 1000), minuten: r1(r.duration / 60) })),
    befinden: state.checkins.filter((c) => c.id >= weekStart(from) && c.id <= to).map((c) => ({ woche: c.id, gewicht: c.weight || null, energie: c.energy, schlaf: c.sleep, motivation: c.motivation })),
  };
};
