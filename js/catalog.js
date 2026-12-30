// Übungskatalog. Jede Variante ist eine eigene Übung, damit Verläufe vergleichbar bleiben.
// metric: 'reps' | 'secs'   load: null | 'dumbbell' | 'kettlebell'
// m: Muskelgruppen mit Anteil pro Satz (1 = direkt, 0.5 = mitbeteiligt)
// Reihenfolge und Farben sind auf Unterscheidbarkeit geprüft (auch bei Farbfehlsichtigkeit)
export const GROUPS = {
  brust: { name: 'Brust', color: '#e5484d', target: 10 },
  ruecken: { name: 'Rücken', color: '#3987e5', target: 10 },
  beine: { name: 'Beine & Hüfte', color: '#c98500', target: 8 },
  arme: { name: 'Arme', color: '#8f6be8', target: 10 },
  schulter: { name: 'Schultern', color: '#e0672a', target: 8 },
  bauch: { name: 'Bauch', color: '#199e70', target: 8 },
};

const x = (id, name, emoji, fam, load, m, lo, hi, extra = {}) =>
  ({ id, name, emoji, fam, load, m, lo, hi, metric: 'reps', side: false, ...extra });
const T = { metric: 'secs' };
const S = { side: true };

export const CATALOG = [
  // Liegestütze
  x('pushup', 'Liegestütze', '💥', 'Liegestütze', null, { brust: 1, arme: 0.5, schulter: 0.5 }, 8, 20, { tip: 'Körper bleibt ein Brett, Brust bis knapp über den Boden.' }),
  x('pushup_knee', 'Liegestütze auf Knien', '🌱', 'Liegestütze', null, { brust: 1, arme: 0.5 }, 8, 20, { tip: 'Hüfte gestreckt lassen.' }),
  x('pushup_incline', 'Liegestütze erhöht', '🪜', 'Liegestütze', null, { brust: 1, arme: 0.5 }, 8, 20, { tip: 'Hände auf Bank oder Tisch. Leichter als am Boden.' }),
  x('pushup_wide', 'Liegestütze breit', '🦅', 'Liegestütze', null, { brust: 1, schulter: 0.5 }, 8, 20),
  x('pushup_diamond', 'Diamant-Liegestütze', '💎', 'Liegestütze', null, { arme: 1, brust: 0.5 }, 6, 15, { tip: 'Hände eng unter der Brust, Ellbogen nah am Körper.' }),
  x('pushup_decline', 'Liegestütze Füße hoch', '🚀', 'Liegestütze', null, { brust: 1, schulter: 0.5, arme: 0.5 }, 6, 15),
  x('pike', 'Pike-Liegestütze', '⛰️', 'Liegestütze', null, { schulter: 1, arme: 0.5 }, 6, 12, { tip: 'Hüfte hoch, Kopf Richtung Boden.' }),
  // Hanteln
  x('db_floorpress', 'Bodendrücken', '🏋️', 'Hanteln', 'dumbbell', { brust: 1, arme: 0.5 }, 8, 12, { tip: 'Rückenlage, Oberarme kurz ablegen, dann drücken.' }),
  x('db_row', 'Einarmiges Rudern', '🚣', 'Hanteln', 'dumbbell', { ruecken: 1, arme: 0.5 }, 8, 12, { ...S, tip: 'Aufstützen, Ellbogen Richtung Hüfte ziehen.' }),
  x('db_bentrow', 'Vorgebeugtes Rudern', '🛶', 'Hanteln', 'dumbbell', { ruecken: 1, arme: 0.5 }, 8, 12, { tip: 'Rücken gerade, Hüfte weit nach hinten.' }),
  x('db_renegade', 'Renegade Row', '🥷', 'Hanteln', 'dumbbell', { ruecken: 1, bauch: 0.5 }, 6, 10, { ...S, tip: 'Hüfte bleibt parallel zum Boden.' }),
  x('db_reversefly', 'Reverse Fly', '🪽', 'Hanteln', 'dumbbell', { schulter: 1, ruecken: 0.5 }, 10, 15, { tip: 'Leicht anfangen, Schulterblätter zusammenführen.' }),
  x('db_press', 'Schulterdrücken Hantel', '🙌', 'Hanteln', 'dumbbell', { schulter: 1, arme: 0.5 }, 8, 12),
  x('db_lateral', 'Seitheben', '✈️', 'Hanteln', 'dumbbell', { schulter: 1 }, 10, 15),
  x('db_curl', 'Bizeps-Curls', '💪', 'Hanteln', 'dumbbell', { arme: 1 }, 8, 15),
  x('db_hammer', 'Hammercurls', '🔨', 'Hanteln', 'dumbbell', { arme: 1 }, 8, 15),
  x('db_triceps', 'Trizeps über Kopf', '🎯', 'Hanteln', 'dumbbell', { arme: 1 }, 8, 15),
  x('db_kickback', 'Trizeps-Kickback', '🦵', 'Hanteln', 'dumbbell', { arme: 1 }, 10, 15),
  x('db_rdl', 'Rumänisches Kreuzheben', '🏗️', 'Hanteln', 'dumbbell', { beine: 1, ruecken: 0.5 }, 8, 12, { tip: 'Hüfte zurück, Knie leicht gebeugt, Rücken lang.' }),
  x('db_lunge', 'Ausfallschritte', '🚶', 'Hanteln', 'dumbbell', { beine: 1 }, 8, 12, S),
  // Kettlebell
  x('kb_swing', 'Kettlebell Swings', '🔔', 'Kettlebell', 'kettlebell', { beine: 1, ruecken: 0.5 }, 12, 20, { tip: 'Kraft kommt aus der Hüfte, Arme führen nur.' }),
  x('kb_goblet', 'Goblet Squat', '🏆', 'Kettlebell', 'kettlebell', { beine: 1, bauch: 0.5 }, 8, 15),
  x('kb_deadlift', 'Kettlebell Kreuzheben', '⚓', 'Kettlebell', 'kettlebell', { beine: 1, ruecken: 0.5 }, 8, 15),
  x('kb_row', 'Kettlebell Rudern', '🚤', 'Kettlebell', 'kettlebell', { ruecken: 1, arme: 0.5 }, 8, 12, S),
  x('kb_press', 'Kettlebell Schulterdrücken', '🗽', 'Kettlebell', 'kettlebell', { schulter: 1, arme: 0.5 }, 5, 10, S),
  x('kb_cleanpress', 'Clean & Press', '⚡', 'Kettlebell', 'kettlebell', { schulter: 1, beine: 0.5, arme: 0.5 }, 5, 8, S),
  x('kb_snatch', 'Kettlebell Snatch', '🌪️', 'Kettlebell', 'kettlebell', { schulter: 0.5, beine: 1, ruecken: 0.5 }, 5, 10, S),
  x('kb_carry', "Farmer's Carry", '🧳', 'Kettlebell', 'kettlebell', { ruecken: 0.5, bauch: 1, arme: 0.5 }, 30, 60, T),
  x('kb_sldl', 'Einbeiniges Kreuzheben', '🦩', 'Kettlebell', 'kettlebell', { beine: 1, ruecken: 0.5 }, 6, 10, S),
  x('kb_twist', 'Russian Twist', '🌀', 'Kettlebell', 'kettlebell', { bauch: 1 }, 12, 24),
  // Rücken ohne Gerät
  x('superman', 'Superman', '🦸', 'Rücken & Bauch', null, { ruecken: 1 }, 8, 15, { tip: 'Oben zwei Sekunden halten, Blick zum Boden.' }),
  x('birddog', 'Bird Dog', '🐕', 'Rücken & Bauch', null, { ruecken: 0.5, bauch: 0.5 }, 8, 12, S),
  x('pullup', 'Klimmzüge', '🧗', 'Rücken & Bauch', null, { ruecken: 1, arme: 0.5 }, 3, 10),
  x('plank', 'Plank', '🪵', 'Rücken & Bauch', null, { bauch: 1 }, 30, 60, T),
  x('sideplank', 'Seitstütz', '📐', 'Rücken & Bauch', null, { bauch: 1 }, 20, 45, { ...T, ...S }),
  x('hollow', 'Hollow Hold', '🍌', 'Rücken & Bauch', null, { bauch: 1 }, 20, 45, T),
  x('deadbug', 'Dead Bug', '🪲', 'Rücken & Bauch', null, { bauch: 1 }, 8, 12, { ...S, tip: 'Unterer Rücken bleibt am Boden.' }),
  x('dip', 'Dips', '🪑', 'Rücken & Bauch', null, { arme: 1, brust: 0.5 }, 6, 15),
];

export const FAMILIES = ['Liegestütze', 'Hanteln', 'Kettlebell', 'Rücken & Bauch', 'Eigene'];

export const byId = (custom = []) => {
  const map = new Map(CATALOG.map((e) => [e.id, e]));
  custom.forEach((e) => map.set(e.id, e));
  return map;
};

// Farbe einer Übung = Farbe ihrer Hauptmuskelgruppe
export const mainGroup = (ex) =>
  Object.entries(ex?.m || {}).sort((a, b) => b[1] - a[1])[0]?.[0] || 'bauch';

// Übungs-IDs der alten App (v2) -> neuer Katalog
export const LEGACY_IDS = {
  pu: 'pushup', pu2: 'pushup', sp: 'kb_press', bc: 'db_curl', tk: 'db_kickback', pp: 'pike', pl: 'plank',
  sw: 'kb_swing', gs: 'kb_goblet', cp: 'kb_cleanpress', sn: 'kb_snatch', fc: 'kb_carry',
  db: 'deadbug', hh: 'hollow', rt: 'kb_twist', sp2: 'sideplank', bd: 'birddog',
  kd: 'kb_deadlift', br: 'db_bentrow', rr: 'db_renegade', hl: 'hollow', sl: 'kb_sldl',
};
