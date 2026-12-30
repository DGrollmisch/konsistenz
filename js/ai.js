// Claude-Anbindung. Der Schlüssel bleibt auf dem Gerät und geht nur an api.anthropic.com.
import { MUSCLES, usable, musclesOf } from './catalog.js';
import { aiSummary, scores } from './stats.js';
import { nextWorkout, nextTarget } from './plan.js';
import { okPlan } from './migrate.js';
import { dateKey, addDays } from './dates.js';

const KEY = 'konsistenz_apikey';
export const getKey = () => localStorage.getItem(KEY) || '';
export const setKey = (k) => (k ? localStorage.setItem(KEY, k) : localStorage.removeItem(KEY));
export const MODELS = [['claude-opus-5-6', 'Opus 5.6 (gründlich)'], ['claude-sonnet-5-6', 'Sonnet 5.6 (günstiger)'], ['claude-haiku-5-5', 'Haiku 5.5 (am günstigsten)']];

const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const list = (items) => ({ type: 'array', items });
const str = { type: 'string' };

const ERRORS = {
  401: 'Der API-Schlüssel wird nicht akzeptiert. Bitte in den Einstellungen prüfen.',
  404: 'Das gewählte Modell ist nicht verfügbar. Bitte in den Einstellungen ein anderes wählen.',
  429: 'Zu viele Anfragen. Bitte kurz warten.', 529: 'Claude ist gerade überlastet. Bitte gleich noch einmal versuchen.',
};

const ask = async ({ model, system, content, schema, effort }) => {
  const key = getKey();
  if (!key) throw new Error('Kein API-Schlüssel hinterlegt.');
  let res;
  try {
    res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model, max_tokens: 16000, system, output_config: { effort, format: { type: 'json_schema', schema } }, messages: [{ role: 'user', content }] }),
      signal: AbortSignal.timeout(180000),
    });
  } catch (e) { throw new Error(e.name === 'TimeoutError' ? 'Claude hat zu lange gebraucht.' : 'Keine Verbindung zu Claude. Bist du offline?'); }
  if (!res.ok) {
    const detail = await res.json().then((j) => j.error?.message, () => '');
    throw new Error(ERRORS[res.status] || `Fehler ${res.status}: ${detail || 'unbekannt'}`);
  }
  const data = await res.json();
  if (data.stop_reason !== 'end_turn') throw new Error('Claude hat keine vollständige Antwort geliefert. Bitte noch einmal versuchen.');
  try { return JSON.parse(data.content.filter((b) => b.type === 'text').at(-1).text); } catch { throw new Error('Die Antwort war nicht lesbar. Bitte noch einmal versuchen.'); }
};

const available = (state, exMap) => new Map([...exMap].filter(([, e]) => usable(e, state.settings.equipment)));
const exList = (exMap) => [...exMap.values()].map((e) => `${e.id}: ${e.name} (${e.metric === 'secs' ? 'Sekunden' : 'Wiederholungen'}${e.load ? ', mit kg' : ''}; ${musclesOf(e).filter(([, v]) => v >= 0.5).map(([k]) => MUSCLES[k].name).join(', ')})`).join('\n');

export const parseEntry = async (text, exMap, model) => {
  const out = await ask({
    model, effort: 'low',
    system: `Du wandelst kurze deutsche Trainingsnotizen in einzelne Sätze um. "3x12" sind drei Einträge mit je 12. Gewicht in kg pro Hantel oder Kettlebell, sonst null. Nimm die Übung, die am besten passt. Fehlt die Variante, nimm die Grundform. Erfinde keine Zahlen: Was keine Übung aus der Liste ist oder keine Anzahl hat, kommt wörtlich in "unklar". daysAgo ist 0 für heute, 1 für gestern.\n\nÜbungen:\n${exList(exMap)}`,
    content: text,
    schema: obj({ saetze: list(obj({ ex: { type: 'string', enum: [...exMap.keys()] }, value: { type: 'number' }, kg: { type: ['number', 'null'] }, daysAgo: { type: 'integer' } })), unklar: list(str) }),
  });
  return {
    sets: out.saetze.filter((s) => exMap.has(s.ex) && s.value > 0 && s.value <= 3600 && s.daysAgo >= 0 && s.daysAgo <= 31 && (s.kg === null || (s.kg >= 0 && s.kg <= 300))).slice(0, 60),
    unclear: out.unklar,
  };
};

const COACH = `Du bist ein erfahrener, nüchterner Krafttrainer und duzt. Ziel: Muskelmasse wieder aufbauen und fitter werden, zu Hause mit Körpergewicht, Hanteln und Kettlebells. Einstieg nach längerer Pause mit wenig Gewicht. Rahmen: etwa drei Einheiten pro Woche mit je rund 30 Minuten, dazwischen kleine Snacks, dazu Laufen.
Grundsätze: rund 10 Sätze pro Muskelgruppe und Woche als Ziel, mindestens zweimal pro Woche jede Gruppe, Ziehen mindestens so viel wie Drücken, doppelte Steigerung (erst Wiederholungen, dann Gewicht).
Beurteile ehrlich Leistung und Konsistenz: lobe nur, was die Daten zeigen, und benenne, was fehlt. Die Rückmeldungen leicht, passt und schwer sind wichtig für die nächste Belastung. Übungen vier bis sechs Wochen beibehalten, damit Fortschritt messbar bleibt.\nStütze dich nur auf die Daten. Wenn sie für eine Aussage zu dünn sind, sag das. Keine Diagnosen. Bei Schmerzen, die bleiben oder ausstrahlen, an Arzt oder Physiotherapie verweisen. Schreibe kurz und klar, ohne Floskeln und ohne Markdown.`;

const context = (state, exMap, from, to) => JSON.stringify({ heute: dateKey(), trainingsziel_pro_woche: state.settings.goal, vorhandene_gewichte: state.settings.weights, plan: state.plan, geraete: state.settings.equipment, kennzahlen_0_bis_100: scores(state, exMap), muskeln: Object.fromEntries(Object.entries(MUSCLES).map(([k, g]) => [k, `${g.name}, Ziel ${g.target} Sätze`])), daten: aiSummary(state, exMap, from, to) });

export const analyse = async (state, exMap, from, to) => {
  const ids = [...new Set(state.sets.filter((s) => s.date >= from && s.date <= to).map((s) => s.ex))].filter((id) => exMap.has(id));
  const out = await ask({
    model: state.settings.model, effort: 'medium', system: COACH,
    content: `${context(state, exMap, from, to)}\n\nWerte den Zeitraum aus: Was ging voran, was stockt, was kommt zu kurz, und spielt die Verteilung über den Tag eine Rolle? "fazit" ist ein Satz. "grafiken" nennt bis zu zwei Übungs-IDs, deren Verlauf deine Aussage am besten zeigt.`,
    schema: obj({ fazit: str, fortschritte: list(str), baustellen: list(str), naechste_schritte: list(str), grafiken: list(ids.length ? { type: 'string', enum: ids } : str) }),
  });
  return { ...out, grafiken: out.grafiken.filter((id) => ids.includes(id)).slice(0, 2), from, to };
};

export const advise = async (state, all, question) => {
  const exMap = available(state, all);
  const to = dateKey();
  const planSchema = list(obj({ name: str, uebungen: list(obj({ ex: { type: 'string', enum: [...exMap.keys()] }, saetze: { type: 'integer' } })) }));
  const out = await ask({
    model: state.settings.model, effort: 'medium', system: COACH,
    content: `${context(state, all, addDays(to, -55), to)}\n\nVerfügbare Übungen:\n${exList(exMap)}\n\nFrage: ${question}\n\nAntworte in höchstens 150 Wörtern. Fülle "plan" nur, wenn eine Änderung des Trainingsplans gefragt oder klar sinnvoll ist, dann mit dem vollständigen neuen Plan. Sonst bleibt "plan" leer.`,
    schema: obj({ antwort: str, plan: planSchema }),
  });
  const plan = out.plan.map((w, i) => ({ id: `ki_${Date.now()}_${i}`, name: w.name, items: w.uebungen.map((u) => ({ ex: u.ex, sets: u.saetze })) }));
  return { text: out.antwort, plan: okPlan(plan, new Set(exMap.keys())) ? plan : null };
};

// Nach dem Training: ehrliche Einschätzung und die nächste Einheit mit konkreten Vorgaben
export const debrief = async (state, all, sum) => {
  const exMap = available(state, all), to = dateKey(), next = nextWorkout(state.plan, state.sessions);
  const basis = next.items.map((i) => { const ex = all.get(i.ex); const last = state.sets.filter((s) => s.ex === i.ex).sort((a, b) => a.ts - b.ts); const day = last.at(-1)?.date; const t = nextTarget(ex, last.filter((s) => s.date === day), ex.load ? state.settings.weights[ex.load] : [], state.settings.equipment); return { ex: i.ex, saetze: i.sets, wert: t.value, kg: t.kg, grund: t.why }; });
  const heute = sum.sets.map((s) => ({ uebung: all.get(s.ex)?.name, wert: s.secs || s.reps, kg: s.kg, gefuehl: s.feel || null }));
  const out = await ask({
    model: state.settings.model, effort: 'medium', system: COACH,
    content: `${context(state, all, addDays(to, -41), to)}\n\nGerade beendet (${sum.name}, ${Math.round(sum.duration / 60)} Minuten): ${JSON.stringify(heute)}\n\nNächste Einheit "${next.name}" nach der festen Regel der App: ${JSON.stringify(basis)}\n\nVerfügbare Übungen:\n${exList(exMap)}\n\n"urteil" ist eine kurze Überschrift, "text" höchstens 80 Wörter zu Leistung und Konsistenz. "einheit" ist die nächste Einheit: 4 bis 7 Übungen, höchstens 34 Minuten bei etwa 100 Sekunden pro Satz. Weiche von der Regel nur mit gutem Grund ab und steigere vorsichtig. "wert" sind Wiederholungen oder Sekunden, "warum" ein kurzer Satz.`,
    schema: obj({ urteil: str, text: str, einheit: list(obj({ ex: { type: 'string', enum: [...exMap.keys()] }, saetze: { type: 'integer' }, wert: { type: 'integer' }, kg: { type: ['number', 'null'] }, warum: str })) }),
  });
  // Vorschläge begrenzen: nur bekannte Übungen, sinnvolle Mengen, höchstens anderthalbfaches bisheriges Gewicht
  const items = out.einheit.filter((e) => exMap.has(e.ex) && e.saetze >= 1 && e.saetze <= 5 && e.wert >= 1 && e.wert <= 180).slice(0, 8).map((e) => {
    const ex = exMap.get(e.ex), best = Math.max(0, ...state.sets.filter((s) => s.ex === e.ex).map((s) => s.kg || 0));
    return { ex: e.ex, sets: e.saetze, value: e.wert, kg: ex.load && e.kg > 0 ? (best ? Math.min(e.kg, best * 1.5) : e.kg) : null, why: e.warum };
  });
  return { urteil: out.urteil, text: out.text, next: items.length >= 3 ? { id: next.id, name: next.name, items } : null };
};
