// Übungskatalog. Jede Variante ist eine eigene Übung, damit Verläufe vergleichbar bleiben.
// m: Muskeln mit Anteil pro Satz (1 = Hauptarbeit, 0.5 = hilft mit, 0.25 = hält stabil)
// n: Anzahl der Hanteln oder Kettlebells. kg gilt immer für EIN Gerät, nie für beide zusammen.
// eq: Gerät   load: 'dumbbell' | 'barbell' | 'kettlebell', wenn ein Gewicht notiert wird   up/down: schwerere/leichtere Variante
// target: Ziel-Sätze pro Woche. Praktische Setzung rund um die etwa 10 Sätze aus der ACSM-Empfehlung.
export const MUSCLES = {
  brust: { name: 'Brust', target: 10, view: 'front' },
  schulter_v: { name: 'Vordere Schulter', target: 8, view: 'front' },
  schulter_h: { name: 'Hintere Schulter', target: 6, view: 'back' },
  trizeps: { name: 'Trizeps', target: 8, view: 'back' },
  bizeps: { name: 'Bizeps', target: 8, view: 'front' },
  unterarme: { name: 'Unterarme', target: 4, view: 'front' },
  trapez: { name: 'Nacken und Trapez', target: 6, view: 'back' },
  ruecken_o: { name: 'Oberer Rücken und Lat', target: 10, view: 'back' },
  ruecken_u: { name: 'Unterer Rücken', target: 6, view: 'back' },
  bauch: { name: 'Gerader Bauch', target: 8, view: 'front' },
  bauch_s: { name: 'Seitlicher Bauch', target: 6, view: 'front' },
  gesaess: { name: 'Gesäß', target: 8, view: 'back' },
  quadrizeps: { name: 'Vorderer Oberschenkel', target: 8, view: 'front' },
  beinbeuger: { name: 'Hinterer Oberschenkel', target: 8, view: 'back' },
  waden: { name: 'Waden', target: 6, view: 'back' },
};

export const EQUIPMENT = { dumbbell: 'Hanteln', barbell: 'Langhantel (aus den Hanteln verbunden)', kettlebell: 'Kettlebell', band: 'Bänder', bar: 'Klimmzugstange' };

const x = (id, name, fam, eq, m, lo, hi, extra = {}) =>
  ({ id, name, fam, eq, load: ['dumbbell', 'barbell', 'kettlebell'].includes(eq) ? eq : null, m, lo, hi, n: 1, metric: 'reps', side: false, ...extra });
const T = { metric: 'secs' };
const S = { side: true };
const P = 'Liegestütze', H = 'Hanteln', LH = 'Langhantel', K = 'Kettlebell', R = 'Rücken ohne Gerät', B = 'Bauch und Rumpf', L = 'Beine ohne Gerät', G = 'Bänder';
export const FAMILIES = [P, H, LH, K, R, B, L, G, 'Eigene'];

export const CATALOG = [
  x('pushup_incline', 'Liegestütze erhöht', P, null, { brust: 1, trizeps: 0.5, schulter_v: 0.5, bauch: 0.25 }, 8, 20, { up: 'pushup' }),
  x('pushup_knee', 'Liegestütze auf Knien', P, null, { brust: 1, trizeps: 0.5, schulter_v: 0.5 }, 8, 20, { up: 'pushup' }),
  x('pushup', 'Liegestütze', P, null, { brust: 1, trizeps: 0.5, schulter_v: 0.5, bauch: 0.25 }, 8, 20, { down: 'pushup_incline', up: 'pushup_decline' }),
  x('pushup_wide', 'Breite Liegestütze', P, null, { brust: 1, schulter_v: 0.5, trizeps: 0.25, bauch: 0.25 }, 8, 20, { down: 'pushup_incline', up: 'pushup_decline' }),
  x('pushup_close', 'Enge Liegestütze', P, null, { trizeps: 1, brust: 1, schulter_v: 0.5, bauch: 0.25 }, 6, 15, { down: 'pushup_knee', up: 'pushup_diamond' }),
  x('pushup_diamond', 'Diamant-Liegestütze', P, null, { trizeps: 1, brust: 0.5, schulter_v: 0.5, bauch: 0.25 }, 6, 15, { down: 'pushup_close' }),
  x('pushup_decline', 'Liegestütze, Füße erhöht', P, null, { brust: 1, schulter_v: 1, trizeps: 0.5, bauch: 0.25 }, 6, 15, { down: 'pushup' }),
  x('pushup_explosive', 'Explosive Liegestütze', P, null, { brust: 1, trizeps: 0.5, schulter_v: 0.5 }, 4, 8, { down: 'pushup' }),
  x('pike', 'Pike-Liegestütze', P, null, { schulter_v: 1, trizeps: 0.5, trapez: 0.25 }, 6, 12, { down: 'pushup' }),
  x('dip', 'Dips am Stuhl', P, null, { trizeps: 1, brust: 0.5, schulter_v: 0.5 }, 6, 15, { down: 'pushup_close' }),

  x('db_row', 'Rudern mit einer Hantel', H, 'dumbbell', { ruecken_o: 1, bizeps: 0.5, schulter_h: 0.5, trapez: 0.25 }, 8, 12, S),
  x('db_bentrow', 'Rudern vorgebeugt mit zwei Hanteln', H, 'dumbbell', { ruecken_o: 1, bizeps: 0.5, schulter_h: 0.5, trapez: 0.5, ruecken_u: 0.5 }, 8, 12, { n: 2, down: 'db_row' }),
  x('db_reversefly', 'Reverse Fly', H, 'dumbbell', { schulter_h: 1, ruecken_o: 0.5, trapez: 0.5 }, 10, 15, { n: 2 }),
  x('db_floorpress', 'Bodendrücken', H, 'dumbbell', { brust: 1, trizeps: 0.5, schulter_v: 0.5 }, 8, 12, { n: 2 }),
  x('db_press', 'Schulterdrücken', H, 'dumbbell', { schulter_v: 1, trizeps: 0.5, trapez: 0.25 }, 8, 12, { n: 2 }),
  x('db_lateral', 'Seitheben', H, 'dumbbell', { schulter_v: 1, trapez: 0.25 }, 10, 15, { n: 2 }),
  x('db_curl', 'Bizeps-Curls', H, 'dumbbell', { bizeps: 1, unterarme: 0.5 }, 8, 15, { n: 2 }),
  x('db_hammer', 'Hammercurls', H, 'dumbbell', { bizeps: 1, unterarme: 1 }, 8, 15, { n: 2 }),
  x('db_concentration', 'Konzentrationscurls', H, 'dumbbell', { bizeps: 1, unterarme: 0.25 }, 8, 15, S),
  x('db_triceps', 'Trizepsstrecken über Kopf', H, 'dumbbell', { trizeps: 1 }, 8, 15),
  x('db_kickback', 'Trizeps-Kickback', H, 'dumbbell', { trizeps: 1 }, 10, 15, S),
  x('db_rdl', 'Rumänisches Kreuzheben', H, 'dumbbell', { beinbeuger: 1, gesaess: 1, ruecken_u: 0.5, unterarme: 0.25 }, 8, 12, { n: 2 }),
  x('db_lunge', 'Ausfallschritte', H, 'dumbbell', { quadrizeps: 1, gesaess: 0.5, beinbeuger: 0.5 }, 8, 12, { ...S, n: 2, down: 'squat', up: 'db_split' }),
  x('db_split', 'Bulgarische Kniebeuge', H, 'dumbbell', { quadrizeps: 1, gesaess: 1, beinbeuger: 0.25 }, 6, 12, { ...S, n: 2, down: 'db_lunge' }),
  x('db_shrug', 'Schulterheben', H, 'dumbbell', { trapez: 1, unterarme: 0.5 }, 10, 15, { n: 2 }),
  x('db_renegade', 'Rudern im Liegestütz', H, 'dumbbell', { ruecken_o: 1, bauch_s: 0.5, bauch: 0.5, bizeps: 0.5 }, 6, 10, { ...S, n: 2, down: 'db_row' }),

  // Aus zwei Hanteln verschraubt. Nur Übungen, bei denen eine gelöste Verbindung nicht über Kopf oder Brust gefährlich wird.
  x('bb_row', 'Rudern mit Langhantel', LH, 'barbell', { ruecken_o: 1, bizeps: 0.5, schulter_h: 0.5, trapez: 0.5, ruecken_u: 0.5 }, 8, 12, { down: 'db_row' }),
  x('bb_rdl', 'Rumänisches Kreuzheben mit Langhantel', LH, 'barbell', { beinbeuger: 1, gesaess: 1, ruecken_u: 0.5, unterarme: 0.25 }, 8, 12, { down: 'db_rdl' }),
  x('bb_bridge', 'Beckenheben mit Langhantel', LH, 'barbell', { gesaess: 1, beinbeuger: 0.5 }, 8, 15, { down: 'bridge' }),
  x('bb_curl', 'Bizeps-Curls mit Langhantel', LH, 'barbell', { bizeps: 1, unterarme: 0.5 }, 8, 12, { down: 'db_curl' }),

  x('kb_swing', 'Kettlebell Swings', K, 'kettlebell', { gesaess: 1, beinbeuger: 1, ruecken_u: 0.5, unterarme: 0.25 }, 12, 20),
  x('kb_goblet', 'Goblet Squat', K, 'kettlebell', { quadrizeps: 1, gesaess: 0.5, bauch: 0.25 }, 8, 15, { down: 'squat', up: 'db_split' }),
  x('kb_deadlift', 'Kettlebell Kreuzheben', K, 'kettlebell', { beinbeuger: 1, gesaess: 1, ruecken_u: 0.5 }, 8, 15, { up: 'kb_sldl' }),
  x('kb_row', 'Rudern mit Kettlebell', K, 'kettlebell', { ruecken_o: 1, bizeps: 0.5, schulter_h: 0.5, trapez: 0.25 }, 8, 12, S),
  x('kb_press', 'Kettlebell Schulterdrücken', K, 'kettlebell', { schulter_v: 1, trizeps: 0.5, bauch_s: 0.25 }, 5, 10, S),
  x('kb_cleanpress', 'Clean & Press', K, 'kettlebell', { schulter_v: 1, gesaess: 0.5, beinbeuger: 0.5, trizeps: 0.5 }, 5, 8, { ...S, down: 'kb_press' }),
  x('kb_snatch', 'Kettlebell Snatch', K, 'kettlebell', { gesaess: 1, beinbeuger: 0.5, schulter_v: 0.5, trapez: 0.5 }, 5, 10, { ...S, down: 'kb_swing' }),
  x('kb_carry', 'Schweres Tragen', K, 'kettlebell', { unterarme: 1, trapez: 1, bauch_s: 0.5 }, 30, 60, { ...T, ...S }),
  x('kb_sldl', 'Einbeiniges Kreuzheben', K, 'kettlebell', { beinbeuger: 1, gesaess: 1, ruecken_u: 0.25 }, 6, 10, { ...S, down: 'kb_deadlift' }),
  x('kb_twist', 'Russian Twist', K, 'kettlebell', { bauch_s: 1, bauch: 0.5 }, 12, 24),

  x('superman', 'Superman', R, null, { ruecken_u: 1, gesaess: 0.5, ruecken_o: 0.25 }, 8, 15, { up: 'ytw' }),
  x('ytw', 'Y-Heben in Bauchlage', R, null, { trapez: 1, schulter_h: 1, ruecken_o: 0.5, ruecken_u: 0.25 }, 8, 15, { down: 'superman' }),
  x('snowangel', 'Schneeengel in Bauchlage', R, null, { ruecken_o: 0.5, schulter_h: 1, trapez: 0.5, ruecken_u: 0.5 }, 8, 15, { down: 'superman' }),
  x('birddog', 'Bird Dog', R, null, { ruecken_u: 0.5, gesaess: 0.5, bauch: 0.5 }, 8, 12, S),
  x('pullup', 'Klimmzüge', R, 'bar', { ruecken_o: 1, bizeps: 0.5, unterarme: 0.5, schulter_h: 0.25 }, 3, 10),

  x('plank', 'Unterarmstütz', B, null, { bauch: 1, bauch_s: 0.25 }, 30, 60, { ...T, up: 'hollow' }),
  x('sideplank', 'Seitstütz', B, null, { bauch_s: 1, gesaess: 0.25 }, 20, 45, { ...T, ...S }),
  x('hollow', 'Hollow Hold', B, null, { bauch: 1 }, 20, 45, { ...T, down: 'plank' }),
  x('deadbug', 'Dead Bug', B, null, { bauch: 1, bauch_s: 0.25 }, 8, 12, { ...S, up: 'hollow' }),
  x('crunch', 'Crunches', B, null, { bauch: 1 }, 12, 25, { up: 'hollow' }),

  x('squat', 'Kniebeugen', L, null, { quadrizeps: 1, gesaess: 0.5 }, 12, 25, { up: 'kb_goblet' }),
  x('bridge', 'Beckenheben', L, null, { gesaess: 1, beinbeuger: 0.5 }, 12, 20, { up: 'bridge_single' }),
  x('bridge_single', 'Beckenheben einbeinig', L, null, { gesaess: 1, beinbeuger: 0.5, bauch_s: 0.25 }, 8, 15, { ...S, down: 'bridge' }),
  x('calf', 'Wadenheben', L, null, { waden: 1 }, 12, 25),

  x('band_row', 'Rudern mit Band', G, 'band', { ruecken_o: 1, bizeps: 0.5, schulter_h: 0.5 }, 10, 20),
  x('band_pulldown', 'Latziehen mit Band', G, 'band', { ruecken_o: 1, bizeps: 0.5 }, 10, 20),
  x('band_facepull', 'Face Pull mit Band', G, 'band', { schulter_h: 1, trapez: 0.5, ruecken_o: 0.5 }, 12, 20),
  x('band_apart', 'Band auseinanderziehen', G, 'band', { schulter_h: 1, trapez: 0.5 }, 12, 25),
];

// Zeichnungen in img/ex: Start- und Endposition. Enge Liegestütze nutzen die normale Ansicht.
const NO_IMG = new Set(['db_renegade', 'kb_cleanpress', 'kb_snatch']);
const HOLD = new Set(['plank', 'sideplank', 'hollow', 'kb_carry']);
export const images = (ex) => {
  if (!ex || ex.fam === 'Eigene' || NO_IMG.has(ex.id)) return [];
  return HOLD.has(ex.id) ? [`./img/ex/${ex.id}_b.svg`] : [`./img/ex/${ex.id}_a.svg`, `./img/ex/${ex.id}_b.svg`];
};

// Gewicht so, wie man es in die Hand nimmt: "2 Hanteln, je 8 kg"
const fmtKg = (kg) => String(Math.round(kg * 100) / 100).replace('.', ',');
export const gearText = (ex, kg = null) => {
  if (!ex?.load) return '';
  const two = ex.n === 2;
  const what = ex.load === 'barbell' ? 'Langhantel' : ex.load === 'kettlebell' ? (two ? '2 Kettlebells' : '1 Kettlebell') : two ? '2 Hanteln' : '1 Hantel';
  return kg ? `${what}, ${two ? 'je ' : ''}${fmtKg(kg)} kg` : what;
};
export const kgShort = (ex, kg) => (kg ? `${ex?.n === 2 ? '2 × ' : ''}${fmtKg(kg)} kg` : '');

export const byId = (custom = []) => {
  const map = new Map(CATALOG.map((e) => [e.id, e]));
  custom.forEach((e) => map.set(e.id, e));
  return map;
};

export const usable = (ex, equipment) => !ex.eq || equipment.includes(ex.eq);
export const musclesOf = (ex) => Object.entries(ex?.m || {}).filter(([k]) => MUSCLES[k]).sort((a, b) => b[1] - a[1]);
export const mainMuscle = (ex) => musclesOf(ex)[0]?.[0] || null;

// Übungs-IDs der alten App (v2) -> neuer Katalog
export const LEGACY_IDS = {
  pu: 'pushup', pu2: 'pushup', sp: 'kb_press', bc: 'db_curl', tk: 'db_kickback', pp: 'pike', pl: 'plank',
  sw: 'kb_swing', gs: 'kb_goblet', cp: 'kb_cleanpress', sn: 'kb_snatch', fc: 'kb_carry',
  db: 'deadbug', hh: 'hollow', rt: 'kb_twist', sp2: 'sideplank', bd: 'birddog',
  kd: 'kb_deadlift', br: 'db_bentrow', rr: 'db_renegade', hl: 'hollow', sl: 'kb_sldl',
};
