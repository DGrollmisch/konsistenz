// Trainingsplan und Steigerungslogik. Begründung: docs/STRATEGIE.md
export const DEFAULT_PLAN = [
  { id: 'a', name: 'Drücken & Rudern', items: [
    { ex: 'pushup', sets: 3 }, { ex: 'db_row', sets: 3 }, { ex: 'kb_goblet', sets: 3 },
    { ex: 'db_curl', sets: 2 }, { ex: 'db_triceps', sets: 2 }, { ex: 'plank', sets: 2 },
  ] },
  { id: 'b', name: 'Kettlebell & Rücken', items: [
    { ex: 'kb_swing', sets: 4 }, { ex: 'kb_press', sets: 3 }, { ex: 'db_bentrow', sets: 3 },
    { ex: 'pushup', sets: 2 }, { ex: 'superman', sets: 2 }, { ex: 'deadbug', sets: 2 },
  ] },
  { id: 'c', name: 'Brust, Arme & Rumpf', items: [
    { ex: 'db_floorpress', sets: 3 }, { ex: 'db_renegade', sets: 3 }, { ex: 'db_rdl', sets: 3 },
    { ex: 'pushup_diamond', sets: 2 }, { ex: 'db_reversefly', sets: 2 }, { ex: 'sideplank', sets: 2 },
  ] },
];

// Kleine Einheiten für zwischendurch. Reihum, damit der Rücken nicht zu kurz kommt.
export const SNACKS = [
  { name: 'Drück-Snack', ex: 'pushup' },
  { name: 'Rücken-Snack', ex: 'superman' },
  { name: 'Bauch-Snack', ex: 'plank' },
  { name: 'Ruder-Snack', ex: 'db_row' },
  { name: 'Rumpf-Snack', ex: 'birddog' },
];

const stepUp = (kg, weights, load) => {
  const higher = (weights || []).filter((w) => w > kg).sort((a, b) => a - b);
  if (higher.length) return higher[0];
  if (weights?.length) return null; // schwerstes vorhandenes Gewicht erreicht
  return kg + (load === 'kettlebell' ? 4 : 1);
};

// Doppelte Steigerung: erst Wiederholungen bis zum oberen Ende, dann mehr Gewicht.
// lastSets: Sätze der Übung vom letzten Trainingstag
export const nextTarget = (ex, lastSets, weights = []) => {
  const key = ex.metric === 'secs' ? 'secs' : 'reps';
  const valid = (lastSets || []).filter((s) => s[key] > 0);
  if (!valid.length) return { value: ex.lo, kg: ex.load ? (weights[0] ?? null) : null, why: 'Startwert' };
  const kg = ex.load ? Math.max(0, ...valid.map((s) => s.kg || 0)) || null : null;
  const atTop = valid.filter((s) => !ex.load || (s.kg || 0) === (kg || 0));
  const worst = Math.min(...atTop.map((s) => s[key]));
  const inc = key === 'secs' ? 5 : 1;
  if (worst >= ex.hi) {
    if (ex.load && kg) {
      const up = stepUp(kg, weights, ex.load);
      if (up) return { value: ex.lo, kg: up, why: 'Mehr Gewicht' };
    }
    return { value: worst + inc, kg, why: ex.load ? 'Schwerstes Gewicht erreicht, also langsamer oder öfter' : 'Schwerere Variante möglich' };
  }
  return { value: Math.max(ex.lo, worst + inc), kg, why: key === 'secs' ? '5 Sekunden mehr' : 'Eine mehr als zuletzt' };
};

// Nächste Einheit im Plan: die nach der zuletzt gemachten
export const nextWorkout = (plan, sessions) => {
  if (!plan.length) return null;
  const last = [...sessions].filter((s) => plan.some((p) => p.id === s.plan)).sort((a, b) => b.ts - a.ts)[0];
  if (!last) return plan[0];
  return plan[(plan.findIndex((p) => p.id === last.plan) + 1) % plan.length];
};

// Grobe Dauer: 40 s Arbeit und 60 s Pause pro Satz, einseitige Übungen etwas länger
export const estimateMinutes = (workout, exMap) =>
  Math.round(workout.items.reduce((sum, i) => sum + i.sets * (exMap.get(i.ex)?.side ? 115 : 100), 0) / 60);
