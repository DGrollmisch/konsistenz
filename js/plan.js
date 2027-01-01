// Trainingsplan und Coach-Logik ohne KI. Begründung: docs/STRATEGIE.md
import { weightsOf } from './plates.js';
import { CATALOG, musclesOf, MUSCLES, usable, gearText } from './catalog.js';

// Einstieg mit zwei Sätzen pro Übung. Der Coach baut nach jeder gut verkrafteten Einheit aus (adaptPlan).
const w = (id, name, list) => ({ id, name, items: list.map((ex) => ({ ex, sets: 2 })) });
export const DEFAULT_PLAN = [
  w('a', 'Brust und Rücken', ['pushup', 'db_row', 'kb_goblet', 'db_curl', 'db_triceps', 'plank']),
  w('b', 'Schultern und Rückseite', ['kb_deadlift', 'db_press', 'db_bentrow', 'pushup_close', 'superman', 'sideplank']),
  w('c', 'Ganzer Körper', ['db_floorpress', 'kb_row', 'db_lunge', 'db_reversefly', 'db_hammer', 'deadbug']),
];
export const MAX_SETS = 4;
export const MAX_MINUTES = 34;

export const SNACKS = ['pushup', 'superman', 'plank', 'db_row', 'ytw', 'bridge', 'birddog'];

export const FEEL = { leicht: 'Zu leicht', passt: 'Genau richtig', schwer: 'Zu schwer' };

// Woran es lag. Gespeichert am letzten Satz der Übung und an der Einheit.
export const REASONS = {
  leicht: { gewicht: 'Gewicht zu klein', fit: 'Guter Tag' },
  schwer: { gewicht: 'Gewicht zu hoch', kraft: 'Muskel war fertig', puste: 'Außer Puste', muede: 'Müde oder schlecht geschlafen' },
};
// Technik ist unabhängig vom Gefühl: Auch „leicht“ kann heißen, dass die Ausführung nicht gestimmt hat.
export const TECHNIQUE = { unsauber: 'Unsicher bei der Technik', halb: 'Nicht den vollen Weg', schwung: 'Mit Schwung', muskel: 'Falschen Muskel gespürt' };
const LEGACY = { leicht: { technik: 'Technik sitzt' }, schwer: { technik: 'Technik unsicher' } };
export const badForm = (s) => !!s.because?.some((k) => TECHNIQUE[k] || (k === 'technik' && s.feel === 'schwer'));
export const reasonText = (feel, list) => (list || []).map((k) => (k === 'schmerz' ? 'Hat wehgetan' : REASONS[feel]?.[k] || TECHNIQUE[k] || LEGACY[feel]?.[k])).filter(Boolean).join(', ');

// Was die drei Antworten bedeuten. Gefragt wird nach den Wiederholungen, die noch gegangen wären.
export const FEEL_HINT = {
  reps: { leicht: 'noch 4 oder mehr', passt: 'noch 2 bis 3', schwer: 'höchstens noch 1' },
  secs: { leicht: '15 s mehr wären locker', passt: '5 bis 15 s mehr', schwer: 'Haltung gab nach' },
  all: { leicht: 'hätte locker mehr gekonnt', passt: 'gefordert, aber sauber', schwer: 'musste abbrechen oder schludern' },
};
// Vorschlag aus dem Vergleich von Vorgabe und Ergebnis. Ersetzt die eigene Einschätzung nicht.
export const suggestFeel = (ex, sets, goal) => {
  if (!goal || !sets.length) return null;
  const secs = ex.metric === 'secs', vals = sets.map((s) => (secs ? s.secs : s.reps)), tol = secs ? 5 : 1, unit = (n) => (secs ? 'Sekunden' : n === 1 ? 'Wiederholung' : 'Wiederholungen');
  const maybe = ' Oder lag es an der Technik? Dann gib das unten an.';
  const miss = vals.map((v) => goal - v);
  if (miss[0] >= tol && vals.length > 1) return { feel: 'schwer', text: `Schon im ersten Satz ${miss[0] === 1 ? 'fehlte' : 'fehlten'} ${miss[0]} ${unit(miss[0])}. Das spricht für zu schwer.${maybe}` };
  if (Math.max(...miss) > tol) return { feel: 'schwer', text: `Dir fehlten bis zu ${Math.max(...miss)} ${unit(2)} zur Vorgabe. Das spricht für zu schwer.${maybe}` };
  if (miss.at(-1) > 0) return { feel: 'passt', text: 'Nur am Ende fehlte ein wenig. Das ist normal und spricht für genau richtig.' };
  if (vals.every((v) => v - goal >= 3 * tol)) return { feel: 'leicht', text: `Du lagst in jedem Satz deutlich über der Vorgabe. Das spricht für zu leicht, wenn jede Wiederholung sauber war.` };
  return { feel: null, text: 'Vorgabe geschafft. Jetzt zählt, wie viel noch gegangen wäre.' };
};

// Vorgaben aus einem Plan gelten, bis die Übung seitdem gemacht wurde. Danach steigert die App selbst weiter.
export const prescribed = (item, sets) => item.value > 0 && !(item.at && sets.some((s) => s.ex === item.ex && s.ts > item.at));

const keyOf = (ex) => (ex.metric === 'secs' ? 'secs' : 'reps');
// Leichter Einstieg: das schwerste vorhandene Gewicht bis zum Richtwert, sonst das leichteste
const GENTLE = new Set(['db_reversefly', 'db_lateral', 'db_kickback']);
export const startWeight = (ex, weights = []) => {
  if (!ex.load) return 0;
  // Gewicht der verbundenen Stange unbekannt: nichts erfinden
  if (ex.load === 'barbell' && !weights.length) return null;
  const want = ex.load === 'barbell' ? 10 : ex.load === 'kettlebell' ? 8 : GENTLE.has(ex.id) ? 2 : 5;
  return weights.length ? Math.max(Math.min(...weights), ...weights.filter((w) => w <= want)) : want;
};

const step = (kg, weights, load, dir, by = 1) => {
  const list = [...(weights || [])].sort((a, b) => a - b);
  if (list.length) return (dir > 0 ? list.find((x) => x > kg && x >= kg * by) ?? list.filter((x) => x > kg).at(-1) : list.filter((x) => x < kg).at(-1)) ?? null;
  const next = kg + dir * (load === 'kettlebell' ? 4 : 1);
  return next > 0 ? next : null;
};

// Vorgabe für das nächste Mal aus den Sätzen vom letzten Tag und der Rückmeldung dazu.
// swap: vorgeschlagene schwerere oder leichtere Variante
export const nextTarget = (ex, lastSets, weights = [], equipment = null) => {
  const key = keyOf(ex);
  const valid = (lastSets || []).filter((s) => s[key] > 0);
  if (!valid.length) return { value: ex.lo, kg: ex.load ? startWeight(ex, weights) : null, why: ex.load ? 'Zum Kennenlernen: ein leichtes Gewicht' : 'Zum Kennenlernen' };
  const kg = ex.load ? Math.max(0, ...valid.map((s) => s.kg || 0)) || null : null;
  const top = valid.filter((s) => !ex.load || (s.kg || 0) === (kg || 0));
  const worst = Math.min(...top.map((s) => s[key]));
  // Wer die Untergrenze verfehlt, bekommt trotz „leicht“ nicht mehr aufgeladen
  const said = [...valid].reverse().find((s) => s.feel)?.feel || 'passt';
  const feel = said === 'leicht' && worst < ex.lo ? 'passt' : said;
  const inc = key === 'secs' ? 5 : 1;
  const variant = (id) => { const v = CATALOG.find((e) => e.id === id); return v && (!equipment || usable(v, equipment)) ? id : null; };
  // Ein Sprung von etwa 8 Prozent passt dazu, wieder unten im Bereich anzufangen. War es leicht, darf es mehr sein.
  const harder = (why) => {
    const up = ex.load && kg ? step(kg, weights, ex.load, 1, feel === 'leicht' ? 1.15 : 1.08) : null;
    if (up) return { value: ex.lo, kg: up, why: `${why}, also mehr Gewicht` };
    const v = variant(ex.up);
    if (v) return { value: worst, kg, swap: v, why: `${why}, Zeit für eine schwerere Variante` };
    return { value: worst + inc, kg, why: `${why}, also langsamer absenken und eine mehr` };
  };

  if (valid.some((s) => s.because?.includes('schmerz'))) {
    const v = variant(ex.down), less = kg ? step(kg, weights, ex.load, -1) ?? kg : null;
    return { value: ex.lo, kg: less, ...(v ? { swap: v } : {}), why: 'Schmerz gemeldet, nur machen, wenn es heute schmerzfrei geht' };
  }
  // Erst sauber, dann mehr. Gilt auch, wenn es leicht war.
  if (valid.some(badForm) && worst >= ex.lo) return { value: Math.min(worst, ex.hi), kg, why: 'Erst die Technik, deshalb gleiche Vorgabe' };
  if (feel === 'schwer') {
    if (worst >= ex.lo) return { value: worst, kg, why: 'War schwer, also noch einmal gleich' };
    const down = ex.load && kg ? step(kg, weights, ex.load, -1) : null;
    if (down) return { value: ex.lo, kg: down, why: 'War zu schwer, also weniger Gewicht' };
    const v = variant(ex.down);
    if (v) return { value: ex.lo, kg, swap: v, why: 'War zu schwer, also eine leichtere Variante' };
    return { value: Math.max(1, worst - inc), kg, why: 'War zu schwer, also etwas weniger' };
  }
  if (feel === 'leicht') {
    if (worst >= ex.hi || (ex.load && kg && worst >= (ex.lo + ex.hi) / 2)) return harder('War leicht');
    const value = Math.min(ex.hi, worst + 3 * inc);
    return { value, kg, why: value === ex.hi ? 'War leicht, also bis ans obere Ende' : 'War leicht, also deutlich mehr' };
  }
  if (worst >= ex.hi) return harder('Oberes Ende erreicht');
  return { value: Math.max(Math.min(ex.lo, worst + 2 * inc), worst + inc), kg, why: key === 'secs' ? '5 Sekunden mehr als zuletzt' : 'Eine mehr als zuletzt' };
};

// Nächste Einheit im Plan: die nach der zuletzt gemachten
export const nextWorkout = (plan, sessions) => {
  if (!plan.length) return null;
  const last = [...sessions].filter((s) => plan.some((p) => p.id === s.plan)).sort((a, b) => b.ts - a.ts)[0];
  if (!last) return plan[0];
  return plan[(plan.findIndex((p) => p.id === last.plan) + 1) % plan.length];
};

// Umbauen zwischen Kurz- und Langhantel ist mühsam: Langhantel-Übungen stehen als ein Block hintereinander
export const groupGear = (items, exMap) => {
  const bb = items.filter((i) => exMap.get(i.ex)?.load === 'barbell');
  if (bb.length < 2) return items;
  const first = items.indexOf(bb[0]);
  return [...items.slice(0, first).filter((i) => !bb.includes(i)), ...bb, ...items.slice(first).filter((i) => !bb.includes(i))];
};

// Grobe Dauer: 40 s Arbeit und 60 s Pause pro Satz, einseitige Übungen etwas länger
export const estimateMinutes = (workout, exMap) =>
  Math.round(workout.items.reduce((sum, i) => sum + i.sets * (exMap.get(i.ex)?.side ? 115 : 100), 0) / 60);

// Nach dem Training: Einheit für das nächste Mal anpassen und jede Änderung begründen.
// items: Übungen der gemachten Einheit, setsOf(i): deren Sätze, perWeek: aktuelle Wochensätze pro Muskel
export const adaptWorkout = (workout, items, setsOf, exMap, { settings, perWeek }) => {
  const changes = [];
  let easy = 0, hard = 0, rated = 0;
  const next = workout.items.map((it) => ({ ...it }));
  items.forEach((it, i) => {
    const ex = exMap.get(it.ex), sets = setsOf(i);
    if (!ex || !sets.length) return;
    const feel = [...sets].reverse().find((s) => s.feel)?.feel;
    if (feel) { rated++; if (feel === 'leicht') easy++; if (feel === 'schwer') hard++; }
    const slot = next.findIndex((n) => n.ex === it.ex);
    const t = nextTarget(ex, sets, weightsOf(settings, ex), settings.equipment);
    if (t.swap && slot >= 0 && !next.some((n) => n.ex === t.swap)) {
      next[slot] = { ex: t.swap, sets: next[slot].sets, ...(next[slot].rest ? { rest: next[slot].rest } : {}) };
      changes.push(`${exMap.get(t.swap).name} statt ${ex.name}. ${t.why}.`);
    } else changes.push(`${ex.name}: ${t.value}${ex.metric === 'secs' ? ' Sekunden' : ' Wiederholungen'}${t.kg ? `, ${gearText(ex, t.kg)}` : ''}. ${t.why}.`);
  });
  const complete = items.every((it, i) => setsOf(i).length >= it.sets);
  if (hard > rated / 2) {
    const big = next.filter((n) => n.sets > 2).sort((a, b) => b.sets - a.sets)[0];
    if (big) { big.sets--; changes.push(`Ein Satz weniger bei ${exMap.get(big.ex).name}, weil das meiste schwer war.`); }
  } else if (complete && rated) {
    // Ausbauen, wo der Hauptmuskel seinem Wochenziel am weitesten hinterherhinkt
    const need = (n) => { const [m] = musclesOf(exMap.get(n.ex))[0] || []; return m ? (perWeek[m] || 0) / MUSCLES[m].target : 9; };
    const cap = easy > rated / 2 ? MAX_SETS : 3;
    const grow = next.filter((n) => n.sets < cap && need(n) < 1).sort((a, b) => a.sets - b.sets || need(a) - need(b))[0];
    if (grow) {
      grow.sets++;
      if (estimateMinutes({ items: next }, exMap) > MAX_MINUTES) grow.sets--;
      else changes.push(`Ein Satz mehr bei ${exMap.get(grow.ex).name}, um den Muskel öfter zu treffen.`);
    }
  }
  return { workout: { ...workout, items: next }, changes };
};
