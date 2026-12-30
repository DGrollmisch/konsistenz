// Claude-Anbindung. Der Schlüssel bleibt auf dem Gerät und geht nur an api.anthropic.com.
import { GROUPS } from './catalog.js';
import { aiSummary } from './stats.js';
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

const exList = (exMap) => [...exMap.values()].map((e) => `${e.id}: ${e.name} (${e.metric === 'secs' ? 'Sekunden' : 'Wiederholungen'}${e.load ? ', mit kg' : ''})`).join('\n');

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

const COACH = `Du bist ein erfahrener, nüchterner Krafttrainer und duzt. Ziel: Muskelmasse wieder aufbauen und fitter werden, zu Hause mit Körpergewicht, Hanteln und Kettlebells. Rahmen: etwa drei Einheiten pro Woche mit je rund 30 Minuten, dazwischen kleine Snacks, dazu Laufen.
Grundsätze: rund 10 Sätze pro Muskelgruppe und Woche als Ziel, mindestens zweimal pro Woche jede Gruppe, Ziehen mindestens so viel wie Drücken, doppelte Steigerung (erst Wiederholungen, dann Gewicht).
Stütze dich nur auf die Daten. Wenn sie für eine Aussage zu dünn sind, sag das. Keine Diagnosen. Bei Schmerzen, die bleiben oder ausstrahlen, an Arzt oder Physiotherapie verweisen. Schreibe kurz und klar, ohne Floskeln und ohne Markdown.`;

const context = (state, exMap, from, to) => JSON.stringify({ heute: dateKey(), trainingsziel_pro_woche: state.settings.goal, vorhandene_gewichte: state.settings.weights, plan: state.plan, muskelgruppen: Object.fromEntries(Object.entries(GROUPS).map(([k, g]) => [k, `${g.name}, Ziel ${g.target} Sätze`])), daten: aiSummary(state, exMap, from, to) });

export const analyse = async (state, exMap, from, to) => {
  const ids = [...new Set(state.sets.filter((s) => s.date >= from && s.date <= to).map((s) => s.ex))].filter((id) => exMap.has(id));
  const out = await ask({
    model: state.settings.model, effort: 'medium', system: COACH,
    content: `${context(state, exMap, from, to)}\n\nWerte den Zeitraum aus: Was ging voran, was stockt, was kommt zu kurz, und spielt die Verteilung über den Tag eine Rolle? "fazit" ist ein Satz. "grafiken" nennt bis zu zwei Übungs-IDs, deren Verlauf deine Aussage am besten zeigt.`,
    schema: obj({ fazit: str, fortschritte: list(str), baustellen: list(str), naechste_schritte: list(str), grafiken: list(ids.length ? { type: 'string', enum: ids } : str) }),
  });
  return { ...out, grafiken: out.grafiken.filter((id) => ids.includes(id)).slice(0, 2), from, to };
};

export const advise = async (state, exMap, question) => {
  const to = dateKey();
  const planSchema = list(obj({ name: str, uebungen: list(obj({ ex: { type: 'string', enum: [...exMap.keys()] }, saetze: { type: 'integer' } })) }));
  const out = await ask({
    model: state.settings.model, effort: 'medium', system: COACH,
    content: `${context(state, exMap, addDays(to, -55), to)}\n\nVerfügbare Übungen:\n${exList(exMap)}\n\nFrage: ${question}\n\nAntworte in höchstens 150 Wörtern. Fülle "plan" nur, wenn eine Änderung des Trainingsplans gefragt oder klar sinnvoll ist, dann mit dem vollständigen neuen Plan. Sonst bleibt "plan" leer.`,
    schema: obj({ antwort: str, plan: planSchema }),
  });
  const plan = out.plan.map((w, i) => ({ id: `ki_${Date.now()}_${i}`, name: w.name, items: w.uebungen.map((u) => ({ ex: u.ex, sets: u.saetze })) }));
  return { text: out.antwort, plan: okPlan(plan, new Set(exMap.keys())) ? plan : null };
};
