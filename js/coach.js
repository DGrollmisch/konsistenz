// Der Blick des Trainers auf die letzten Wochen, ohne KI und ohne Oberfläche.
// Alle Schwellen sind praktische Setzungen, begründet in docs/STRATEGIE.md.
import { MUSCLES, musclesOf, gearText, usable } from './catalog.js';
import { blocks, volumeByGroup, series, gains, inRange, muscleLoad, activeDays, lastDaySets } from './stats.js';
import { nextWorkout, nextTarget, prescribed, badForm, groupGear, reasonText, FEEL } from './plan.js';
import { GUIDE } from './guide.js';
import { weightsOf } from './plates.js';
import { dateKey, addDays, daysBetween } from './dates.js';

const REST_DAYS = 2; // ab so vielen Tagen gilt ein geforderter Muskel als erholt
const PAUSE = 10, LONG_PAUSE = 21;
export const names = (keys) => keys.map((k) => MUSCLES[k].name).join(', ').replace(/, ([^,]*)$/, ' und $1');
export const ago = (d) => (d === 0 ? 'heute' : d === 1 ? 'gestern' : `vor ${d} Tagen`);

// Trainings der letzten Zeit, neueste zuerst, mit den Muskeln, die wirklich gefordert waren
export const recentTrainings = (state, exMap, today = dateKey(), max = 8) => {
  const by = new Map();
  blocks(state.sets.filter((s) => s.date <= today)).filter((b) => b.kind === 'training').forEach((b) => by.set(b.date, [...(by.get(b.date) || []), ...b.sets]));
  return [...by].sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, max).map(([date, sets]) => {
    const v = volumeByGroup(sets, exMap), feels = sets.map((s) => s.feel).filter(Boolean);
    return {
      date, days: daysBetween(date, today), sets: sets.length,
      muscles: Object.entries(v).filter(([, n]) => n >= 1.5).sort((a, b) => b[1] - a[1]).map(([k]) => k),
      hard: feels.length > 0 && feels.filter((f) => f === 'schwer').length > feels.length / 2,
    };
  });
};

// Muskeln, die heute und gestern zusammen mindestens drei Sätze hatten, brauchen noch Pause
export const tiredMuscles = (state, exMap, today = dateKey()) =>
  Object.entries(volumeByGroup(inRange(state.sets, addDays(today, 1 - REST_DAYS), today), exMap)).filter(([, n]) => n >= 3).map(([k]) => k);

// Plateau: in den letzten drei Wochen trainiert, aber nicht besser als in den sechs Wochen davor
export const plateaus = (state, exMap, today = dateKey()) => {
  const cut = addDays(today, -20), sets = inRange(state.sets, addDays(today, -62), today), out = [];
  new Set(sets.map((s) => s.ex)).forEach((id) => {
    const ex = exMap.get(id);
    if (!ex) return;
    const { points, unit, label } = series(sets, ex);
    const old = points.filter((p) => p.date < cut), now = points.filter((p) => p.date >= cut);
    if (old.length < 3 || now.length < 3) return;
    const best = (l) => Math.max(...l.map((p) => p.score));
    const change = (best(now) / best(old) - 1) * 100;
    if (change > 1) return;
    const recent = sets.filter((s) => s.ex === id && s.date >= cut), feels = recent.map((s) => s.feel).filter(Boolean);
    const sleep = [...state.checkins].sort((a, b) => (a.id < b.id ? 1 : -1))[0];
    const [main] = musclesOf(ex)[0] || [];
    const load = main ? muscleLoad(state, exMap, cut, today)[main] : null;
    const advice = change < -5 ? 'Die Leistung sinkt. Nimm eine leichte Woche mit halb so vielen Sätzen und steig dann wieder ein.'
      : feels.filter((f) => f === 'schwer').length > feels.length / 2 ? 'Es fühlt sich meist zu schwer an. Eine leichte Woche hilft mehr als noch mehr Druck.'
      : sleep && daysBetween(sleep.id, today) < 15 && sleep.sleep <= 4 ? 'Dein Schlaf war laut Check-in schlecht. Setz zuerst dort an.'
      : main && load < MUSCLES[main].target * 0.7 ? `Der Reiz ist zu klein: etwa ${Math.round(load)} von ${MUSCLES[main].target} Sätzen pro Woche. Mach einen Satz mehr oder trainiere die Übung öfter.`
      : ex.up ? `Neuer Reiz statt mehr vom Gleichen: Probier ${exMap.get(ex.up).name}.`
      : 'Neuer Reiz: vier Wochen im anderen Wiederholungsbereich, oder senke drei bis vier Sekunden lang ab.';
    out.push({ ex: id, name: ex.name, change, best: best(now), unit, label, advice });
  });
  return out.sort((a, b) => a.change - b.change);
};

// Nach längerer Pause leichter einsteigen. Greift pro Übung.
export const easeIn = (target, ex, gapDays, weights = []) => {
  if (gapDays === null || gapDays < PAUSE) return target;
  const long = gapDays >= LONG_PAUSE;
  const lighter = target.kg ? [...weights].filter((w) => w < target.kg).sort((a, b) => b - a)[0] ?? (weights.length ? target.kg : Math.max(1, Math.floor(target.kg * (long ? 0.8 : 0.9)))) : null;
  return { value: long || target.kg ? Math.min(target.value, ex.lo) : Math.max(1, Math.round(target.value * 0.8)), kg: lighter, why: `Nach ${gapDays} Tagen Pause leichter einsteigen` };
};

const clampKg = (kg, weights) => (weights.length ? Math.max(Math.min(...weights), ...weights.filter((w) => w <= kg)) : kg);

// Vorgabe für eine Übung im Plan: erst die des Coachs, sonst aus der letzten Leistung
export const targetOf = (state, ex, item, skipSession = null, today = dateKey()) => {
  const sets = skipSession ? state.sets.filter((s) => s.session !== skipSession) : state.sets;
  const last = lastDaySets(sets, ex.id), weights = weightsOf(state.settings, ex);
  // Ein Gewicht, das sich nicht stecken lässt, wird auf das nächstleichtere gesetzt
  const fit = (t) => (t.kg ? { ...t, kg: clampKg(t.kg, weights) } : t);
  if (prescribed(item, sets)) return fit({ value: item.value, kg: item.kg ?? null, why: item.why || 'Vom Coach geplant' });
  return fit(easeIn(nextTarget(ex, last, weights, state.settings.equipment), ex, last.length ? daysBetween(last[0].date, today) : null, weights));
};

// Erinnerung fürs nächste Mal aus Rückmeldung und Notiz, ohne KI
export const appCue = (ex, sets, note) => {
  const g = GUIDE[ex.id], b = new Set(sets.flatMap((s) => s.because || [])), out = [];
  if (b.has('schmerz')) out.push('Letztes Mal hat es wehgetan. Mach die Übung nur, wenn die ersten Wiederholungen schmerzfrei sind.');
  if (b.has('unsauber') || sets.some((s) => s.feel === 'schwer' && s.because?.includes('technik'))) out.push(g ? `Technik zuerst. Typischer Fehler: ${g.f}` : 'Technik zuerst, langsam und sauber.');
  if (b.has('halb')) out.push('Nimm dir den vollen Weg vor, lieber mit weniger Wiederholungen.');
  if (b.has('schwung')) out.push(g ? `Ohne Schwung. ${g.t}` : 'Ohne Schwung, langsam ablassen.');
  if (b.has('muskel')) { const [m] = musclesOf(ex)[0] || []; out.push(m ? `Spür ${MUSCLES[m].name} arbeiten. Wenn nicht, nimm weniger Gewicht.` : 'Weniger Gewicht, bis du den richtigen Muskel spürst.'); }
  if (note?.text) out.push(`Deine Notiz: ${note.text}`);
  return out.join(' ');
};

// Claude ändert den Plan ohne Rückfrage. Deshalb gelten hier engere Grenzen als bei einem Vorschlag:
// höchstens ein Gewichtsschritt, ein Satz mehr, nichts steigern bei Schmerz oder unsauberer Technik, keine überlange Einheit.
export const guardPlan = (state, exMap, units) => state.plan.map((old) => {
  const u = units.find((x) => x.id === old.id);
  if (!u) return old;
  const seen = new Set(), at = Date.now();
  let items = u.items.filter((i) => { const ex = exMap.get(i.ex); if (!ex || !usable(ex, state.settings.equipment) || seen.has(i.ex)) return false;
    // Kurzhanteln haben Vorrang: Von selbst kommt keine neue Langhantel-Übung in den Plan
    if (ex.load === 'barbell' && !old.items.some((o) => o.ex === i.ex)) return false; seen.add(i.ex); return true; }).map((i) => {
    const ex = exMap.get(i.ex), last = lastDaySets(state.sets, ex.id), rule = targetOf(state, ex, { ex: i.ex }), was = old.items.find((o) => o.ex === i.ex);
    const weights = weightsOf(state.settings, ex), lastKg = Math.max(0, ...last.map((s) => s.kg || 0));
    const hold = last.some((s) => badForm(s) || s.because?.includes('schmerz'));
    const oneUp = weights.filter((w) => w > lastKg).sort((a, b) => a - b)[0] ?? lastKg;
    const maxKg = !ex.load || (!lastKg && !rule.kg) ? null : !lastKg ? rule.kg : hold ? Math.min(lastKg, rule.kg ?? lastKg) : Math.max(rule.kg || 0, lastKg, oneUp);
    const inc = ex.metric === 'secs' ? 10 : 2;
    return { ex: i.ex, sets: Math.max(1, Math.min(i.sets, was ? was.sets + 1 : 3, 5)), value: Math.max(1, Math.min(i.value, hold ? rule.value : Math.max(rule.value + inc, ex.lo))), kg: maxKg ? clampKg(Math.min(i.kg || rule.kg || 0, maxKg || Infinity), weights) || null : null, rest: i.rest, why: i.why, at };
  });
  if (items.length < 3) return old;
  const minutes = (l) => l.reduce((n, i) => n + i.sets * (exMap.get(i.ex).side ? 115 : 100), 0) / 60;
  while (minutes(items) > 38 && items.some((i) => i.sets > 2)) { const big = [...items].sort((a, b) => b.sets - a.sets)[0]; items = items.map((i) => (i === big ? { ...i, sets: i.sets - 1 } : i)); }
  return { ...old, items: groupGear(items, exMap) };
});

// Was sich wirklich geändert hat, aus dem Vergleich berechnet und nicht aus dem Text von Claude
export const diffPlan = (state, exMap, before, after) => after.flatMap((w) => {
  const old = before.find((b) => b.id === w.id);
  if (!old) return [`Neue Einheit ${w.name}.`];
  const show = (i) => { const ex = exMap.get(i.ex), t = targetOf(state, ex, i); return `${i.sets} × ${t.value}${ex.metric === 'secs' ? ' s' : ''}${t.kg ? `, ${gearText(ex, t.kg)}` : ''}`; };
  const out = [];
  old.items.forEach((i) => { if (exMap.has(i.ex) && !w.items.some((n) => n.ex === i.ex)) out.push(`${w.name}: ${exMap.get(i.ex).name} ist raus.`); });
  w.items.forEach((i) => {
    const o = old.items.find((x) => x.ex === i.ex), name = exMap.get(i.ex)?.name, why = i.why ? ` ${i.why.replace(/[.\s]*$/, '.')}` : '';
    if (!name) return;
    if (!o) out.push(`${w.name}: neu ${name}, ${show(i)}.${why}`);
    else if (show(o) !== show(i)) out.push(`${w.name}: ${name} ${show(i)} statt ${show(o)}.${why}`);
  });
  return out;
});

// Gesamturteil: Was heute dran ist und worauf zu achten ist
export const assess = (state, exMap, today = dateKey()) => {
  const trainings = recentTrainings(state, exMap, today), last = trainings[0] || null;
  const next = nextWorkout(state.plan, state.sessions);
  const tired = tiredMuscles(state, exMap, today);
  const planned = new Set((next?.items || []).map((i) => musclesOf(exMap.get(i.ex))[0]?.[0]).filter(Boolean));
  const clash = [...planned].filter((m) => tired.includes(m));
  const stuck = plateaus(state, exMap, today);
  const trend = gains(inRange(state.sets, addDays(today, -41), today), exMap);
  const mid = trend.length ? [...trend].sort((a, b) => a.pct - b.pct)[Math.floor(trend.length / 2)].pct : null;
  const hardRow = trainings.length >= 3 && trainings.slice(0, 3).every((t) => t.hard);
  const deload = hardRow || stuck.filter((p) => p.change < -5).length >= 2;

  let day;
  if (!last) day = { go: true, title: 'Bereit für dein erstes Training', text: 'Fang leicht an. Heute geht es um saubere Technik und darum, deine Startwerte zu finden.' };
  else if (last.days === 0) day = { go: false, title: 'Für heute reicht es', text: `Du hast heute schon trainiert${last.muscles.length ? `: ${names(last.muscles.slice(0, 3))}` : ''}. Jetzt zählen Essen und Schlaf.` };
  else if (last.days === 1 && clash.length) day = { go: false, title: 'Heute besser Pause', text: `Gestern waren ${names(last.muscles.slice(0, 3))} dran. ${names(clash.slice(0, 2))} ${clash.length > 1 ? 'brauchen' : 'braucht'} noch einen Tag. Ein lockerer Lauf oder ein Snack für andere Muskeln passt.` };
  else if (last.days >= LONG_PAUSE) day = { go: true, title: 'Willkommen zurück', text: `Dein letztes Training war ${ago(last.days)}. Die Vorgaben sind deutlich leichter. Kraft kommt nach einer Pause schneller zurück, als sie beim ersten Mal kam.` };
  else if (last.days >= PAUSE) day = { go: true, title: 'Heute wieder einsteigen', text: `Dein letztes Training war ${ago(last.days)}. Die Vorgaben sind etwas leichter als zuletzt.` };
  else day = { go: true, title: 'Heute ist Training dran', text: `Letztes Training ${ago(last.days)}${last.muscles.length ? `: ${names(last.muscles.slice(0, 3))}` : ''}. Du bist erholt.` };

  const notes = [];
  if (deload) notes.push({ kind: 'warn', title: 'Zeit für eine leichte Woche', text: hardRow ? 'Deine letzten drei Trainings waren überwiegend zu schwer. Mach eine Woche halb so viele Sätze mit gleichem Gewicht.' : 'Mehrere Übungen werden schwächer. Mach eine Woche halb so viele Sätze mit gleichem Gewicht.' });
  stuck.slice(0, 3).forEach((p) => notes.push({ kind: 'plateau', ex: p.ex, title: p.change < -5 ? `${p.name} geht zurück` : `Plateau bei ${p.name}`, text: `Seit drei Wochen nicht über deinem früheren Bestwert. ${p.advice}` }));
  if (mid !== null) notes.push(mid > 1
    ? { kind: 'good', title: 'Du wirst stärker', text: `In sechs Wochen im Mittel ${Math.round(mid)} Prozent mehr. Am deutlichsten bei ${trend[0].name}.` }
    : { kind: 'flat', title: 'Kaum Steigerung in sechs Wochen', text: 'Prüf zuerst die Regelmäßigkeit, dann Schlaf und Eiweiß, erst danach den Plan.' });
  const first = [...activeDays(state)].sort()[0];
  if (first && daysBetween(first, today) >= 13) {
    const load = muscleLoad(state, exMap, addDays(today, -13), today);
    const low = Object.entries(load).map(([k, v]) => [k, v / MUSCLES[k].target]).filter(([, h]) => h < 0.35).sort((a, b) => a[1] - b[1]).map(([k]) => k);
    if (low.length) notes.push({ kind: 'gap', title: 'Zu wenig trainiert', text: `In den letzten zwei Wochen kamen ${names(low.slice(0, 3))} zu kurz.` });
    const now = inRange(state.sets, addDays(today, -6), today).length, before = inRange(state.sets, addDays(today, -27), addDays(today, -7)).length / 3;
    if (before >= 8 && now > before * 1.6) notes.push({ kind: 'warn', title: 'Großer Sprung', text: `Diese Woche ${now} Sätze statt zuletzt ${Math.round(before)}. Steigere langsamer, damit Sehnen und Gelenke mitkommen.` });
  }
  // Gemeldete Schmerzen der letzten zwei Wochen gehen vor
  const pain = [...new Set(state.sets.filter((s) => s.date > addDays(today, -14) && s.date <= today && s.because?.includes('schmerz')).map((s) => s.ex))].filter((id) => exMap.has(id));
  pain.forEach((id) => notes.unshift({ kind: 'warn', ex: id, title: `Schmerz bei ${exMap.get(id).name}`, text: 'Lass die Übung aus oder tausche sie, bis sie schmerzfrei geht. Bleibt es oder strahlt es aus, lass es ärztlich ansehen.' }));
  const waist = state.checkins.map((c) => [c.id, parseFloat(String(c.waist || '').replace(',', '.')), parseFloat(String(c.weight || '').replace(',', '.'))]).filter(([, w, k]) => w > 40 && k > 30).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  if (waist.length >= 2) {
    // Ein Maßband streut um ein bis zwei Zentimeter, deshalb zählen erst Abstände von vier Wochen und mehr
    const end = waist.at(-1), start = waist.filter((x) => daysBetween(x[0], end[0]) >= 28).at(-1);
    if (start && daysBetween(end[0], today) < 42) {
      const dW = end[1] - start[1], dK = (end[2] / start[2] - 1) * 100;
      if (dW <= -2 && dK > -1) notes.push({ kind: 'good', title: 'Weniger Bauch bei gleichem Gewicht', text: 'Das spricht dafür, dass du Fett verlierst und Muskeln hältst oder aufbaust.' });
      else if (dW >= 2 && dK >= 1) notes.push({ kind: 'flat', title: 'Gewicht und Bauch nehmen zu', text: 'Ein Teil davon ist wahrscheinlich Fett. Iss etwas weniger, aber weiter genug Eiweiß.' });
      else if (dK >= 1 && dW < 2) notes.push({ kind: 'good', title: 'Mehr Gewicht, gleicher Bauch', text: 'Das passt zu Muskelaufbau. Mach so weiter.' });
    }
  }
  const kg = state.checkins.map((c) => [c.id, parseFloat(String(c.weight || '').replace(',', '.'))]).filter(([d, w]) => w > 30 && d >= addDays(today, -42)).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  if (kg.length >= 2 && daysBetween(kg[0][0], kg.at(-1)[0]) >= 14) {
    const perWeek = ((kg.at(-1)[1] / kg[0][1] - 1) * 100 * 7) / daysBetween(kg[0][0], kg.at(-1)[0]);
    if (perWeek < -0.75) notes.push({ kind: 'warn', title: 'Du nimmst schnell ab', text: 'So geht leicht auch Muskelmasse verloren. Iss etwas mehr, vor allem genug Eiweiß.' });
  }
  return { day, notes, last, trainings, tired, stuck, trend: mid, deload };
};

const number = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return n > 0 ? n : null; };
export const currentWeight = (state) => number([...state.checkins].sort((a, b) => (a.id < b.id ? 1 : -1)).find((c) => number(c.weight) > 30)?.weight);
export const ageOf = (profile, today = dateKey()) => (profile?.born > 1900 ? +today.slice(0, 4) - profile.born : null);
// Richtwert 1,6 g je kg. Bei hohem Gewicht zählt höchstens das Gewicht bei BMI 27, sonst würde er zu hoch.
export const proteinTarget = (state) => {
  const w = currentWeight(state), h = number(state.profile?.height);
  if (!w) return null;
  return Math.round((Math.min(w, h > 120 ? 27 * (h / 100) ** 2 : w) * 1.6) / 5) * 5;
};
export const profileBrief = (state, today = dateKey()) => {
  const p = state.profile || {};
  return { alter: ageOf(p, today), groesse_cm: number(p.height), gewicht_kg: currentWeight(state), trainingserfahrung: p.level || null, beschwerden: p.limits || null, persoenliches_ziel: p.wish || null, eiweiss_richtwert_g: proteinTarget(state) };
};

// Dasselbe Wissen in knapper Form für Claude
export const coachBrief = (state, exMap, today = dateKey()) => {
  const a = assess(state, exMap, today);
  return {
    letzte_trainings: a.trainings.map((t) => ({ vor_tagen: t.days, saetze: t.sets, muskeln: names(t.muscles), ueberwiegend_zu_schwer: t.hard })),
    rueckmeldungen_einheiten: [...state.sessions].filter((s) => s.feel || s.note).sort((x, y) => y.ts - x.ts).slice(0, 8).map((s) => ({ datum: s.date, einheit: s.name, gefuehl: FEEL[s.feel] || null, grund: reasonText(s.feel, s.because), notiz: s.note || '' })),
    rueckmeldungen_uebungen: state.sets.filter((s) => s.because?.length && s.date >= addDays(today, -27)).slice(-30).map((s) => [s.date, exMap.get(s.ex)?.name, s.feel, reasonText(s.feel, s.because)]),
    notizen_zu_uebungen: [...(state.notes || [])].filter((n) => n.date >= addDays(today, -41)).sort((x, y) => y.ts - x.ts).slice(0, 25).map((n) => ({ datum: n.date, uebung: exMap.get(n.ex)?.name, notiz: n.text, ...(n.answer ? { schon_beantwortet: n.answer } : {}) })),
    noch_nicht_erholt: names(a.tired), leistung_sechs_wochen_prozent: a.trend === null ? null : Math.round(a.trend * 10) / 10,
    plateaus: a.stuck.map((p) => ({ uebung: p.name, veraenderung_prozent: Math.round(p.change * 10) / 10, vermutung: p.advice })),
    leichte_woche_empfohlen: a.deload, hinweise: a.notes.map((n) => `${n.title}: ${n.text}`), heute: `${a.day.title}. ${a.day.text}`,
  };
};
