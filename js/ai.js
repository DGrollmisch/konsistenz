// Claude-Anbindung. Der Schlüssel bleibt auf dem Gerät und geht nur an api.anthropic.com.
import { MUSCLES, usable, musclesOf, gearText } from './catalog.js';
import { aiSummary, scores } from './stats.js';
import { reasonText, groupGear } from './plan.js';
import { coachBrief, profileBrief, targetOf } from './coach.js';
import { weightsOf } from './plates.js';
import { GUIDE } from './guide.js';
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

const ask = async ({ model, system, content, messages, schema, effort }) => {
  const key = getKey();
  if (!key) throw new Error('Kein API-Schlüssel hinterlegt.');
  let res;
  try {
    res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model, max_tokens: 16000, system, output_config: { effort, format: { type: 'json_schema', schema } }, messages: messages || [{ role: 'user', content }] }),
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
const exList = (exMap) => [...exMap.values()].map((e) => `${e.id}: ${e.name} (${e.metric === 'secs' ? 'Sekunden' : 'Wiederholungen'}${e.load ? `, ${gearText(e)}${e.n === 2 ? ', kg je Hantel' : ''}` : ''}; ${musclesOf(e).filter(([, v]) => v >= 0.5).map(([k]) => MUSCLES[k].name).join(', ')})`).join('\n');

const COACH = `Du bist ein erfahrener, nüchterner Krafttrainer und duzt. Ziel: Kraft und Muskelmasse wieder aufbauen, fitter werden und einen athletischen, ausgewogenen Körper bekommen, zu Hause mit Körpergewicht, Hanteln und Kettlebells. Einstieg nach längerer Pause mit wenig Gewicht. Rahmen: etwa drei Einheiten pro Woche mit je rund 30 Minuten, dazwischen kleine Snacks, dazu Laufen.
Grundsätze: rund 10 Sätze pro Muskelgruppe und Woche als Ziel, mindestens zweimal pro Woche jede Gruppe, Ziehen mindestens so viel wie Drücken, doppelte Steigerung (erst Wiederholungen, dann Gewicht).
Denke wie ein Personal Trainer, der die letzten Wochen kennt: Wie lange ist das letzte Training her, welche Muskeln waren dran und sind noch nicht erholt, wie verläuft die Leistung, wo steckt ein Plateau und woran liegt es wahrscheinlich? "trainer_befund" enthält diese Punkte bereits berechnet. Plane keine Hauptübung für Muskeln, die noch nicht erholt sind, und steige nach längerer Pause leichter ein. Bei einem Plateau nenne eine Ursache, die zu den Daten passt, und genau eine Änderung.\nBeurteile ehrlich Leistung und Konsistenz: lobe nur, was die Daten zeigen, und benenne, was fehlt. Die Rückmeldungen leicht, passt und schwer sind wichtig für die nächste Belastung. Übungen vier bis sechs Wochen beibehalten, damit Fortschritt messbar bleibt.\nAlle kg-Angaben gelten je Hantel oder Kettlebell, nie zusammen. Sag in Antworten immer, ob eine oder zwei Hanteln gemeint sind, etwa "2 Hanteln, je 8 kg".
Die Rückmeldung bedeutet: leicht = noch 4 oder mehr saubere Wiederholungen möglich, passt = noch 2 bis 3, schwer = höchstens noch 1, Vorgabe verfehlt oder Technik unsauber. Auf Zeit: leicht = 15 Sekunden mehr locker möglich, schwer = vorher abgebrochen. "ziel" ist die Vorgabe, "wert" das Geschaffte. Betrachte beides zusammen mit Grund, Technik und Notiz. Technikfehler sind unabhängig vom Gefühl: leicht mit Schwung oder halbem Weg ist kein Grund zu steigern.
Die Langhantel entsteht durch Verschrauben der beiden Hanteln, Umbauen ist sehr aufwendig. Nimm grundsätzlich Kurzhanteln. Langhantel nur, wenn zwei Kurzhanteln nachweislich zu leicht sind oder ausdrücklich danach gefragt wird, dann höchstens ein Block pro Einheit direkt hintereinander und am besten nur in einer Einheit der Woche. Auch Scheiben wechseln kostet Zeit: Lege Übungen mit ähnlichem Hantelgewicht nacheinander. Ist ihre Gewichtsliste leer, ist das Stangengewicht unbekannt, dann kg null.
Beschwerden gehen vor: Meide passende Übungen und biete eine Alternative. Alter und Größe sind nur Hintergrund, die tatsächliche Leistung zählt mehr. Aus dem Alter allein leitest du keine Einschränkung ab.
Stütze dich nur auf die Daten. Wenn sie für eine Aussage zu dünn sind, sag das. Keine Diagnosen. Bei Schmerzen, die bleiben oder ausstrahlen, an Arzt oder Physiotherapie verweisen. Schreibe kurz und klar, ohne Floskeln und ohne Markdown.`;

const context = (state, exMap, from, to) => JSON.stringify({ heute: dateKey(), person: profileBrief(state), trainingsziel_pro_woche: state.settings.goal, vorhandene_gewichte: { eine_hantel: weightsOf(state.settings, { load: 'dumbbell', n: 1 }), zwei_hanteln_je: weightsOf(state.settings, { load: 'dumbbell', n: 2 }), kettlebell: weightsOf(state.settings, { load: 'kettlebell' }), ...(state.settings.equipment.includes('barbell') ? { langhantel: weightsOf(state.settings, { load: 'barbell' }) } : {}) }, plan: state.plan, geraete: state.settings.equipment, trainer_befund: coachBrief(state, exMap), kennzahlen_0_bis_100: scores(state, exMap), muskeln: Object.fromEntries(Object.entries(MUSCLES).map(([k, g]) => [k, `${g.name}, Ziel ${g.target} Sätze`])), daten: aiSummary(state, exMap, from, to) });

export const analyse = async (state, exMap, from, to) => {
  const ids = [...new Set(state.sets.filter((s) => s.date >= from && s.date <= to).map((s) => s.ex))].filter((id) => exMap.has(id));
  const out = await ask({
    model: state.settings.model, effort: 'medium', system: COACH,
    content: `${context(state, exMap, from, to)}\n\nWerte den Zeitraum aus: Was ging voran, was stockt, was kommt zu kurz, und spielt die Verteilung über den Tag eine Rolle? "fazit" ist ein Satz. "grafiken" nennt bis zu zwei Übungs-IDs, deren Verlauf deine Aussage am besten zeigt.`,
    schema: obj({ fazit: str, fortschritte: list(str), baustellen: list(str), naechste_schritte: list(str), grafiken: list(ids.length ? { type: 'string', enum: ids } : str) }),
  });
  return { ...out, grafiken: out.grafiken.filter((id) => ids.includes(id)).slice(0, 2), from, to };
};

// Vorgeschlagene Mengen begrenzen: bekannte Übungen, sinnvolle Zahlen, vorhandene Gewichte, höchstens das Anderthalbfache des Bisherigen
const cleanItems = (list, exMap, state) => list.filter((e) => exMap.has(e.ex) && e.saetze >= 1 && e.saetze <= 6 && e.wert >= 1 && e.wert <= 180).slice(0, 9).map((e) => {
  const ex = exMap.get(e.ex), best = Math.max(0, ...state.sets.filter((s) => s.ex === e.ex).map((s) => s.kg || 0));
  const own = weightsOf(state.settings, ex);
  // Ohne Erfahrungswert bleibt es beim leichten Einstieg
  let kg = ex.load && e.kg > 0 ? (best ? Math.min(e.kg, best * 1.5) : Math.min(e.kg, ex.load === 'kettlebell' ? 12 : ex.load === 'barbell' ? (own.length ? 10 : 0) : 8)) || null : null;
  if (kg && own.length) kg = Math.max(...own.filter((w) => w <= kg), Math.min(...own));
  return { ex: e.ex, sets: e.saetze, value: e.wert, kg, rest: Math.min(240, Math.max(20, e.pause || state.settings.rest)), why: e.warum };
});
const itemSchema = (exMap) => obj({ ex: { type: 'string', enum: [...exMap.keys()] }, saetze: { type: 'integer' }, wert: { type: 'integer' }, kg: { type: ['number', 'null'] }, pause: { type: 'integer' }, warum: str });

// Gespräch mit dem Coach. Er kann antworten, gemachte Sätze erkennen und einen kompletten Plan vorschlagen.
// messages: [{ role: 'user' | 'assistant', text }]
export const chat = async (state, all, messages) => {
  const exMap = available(state, all), to = dateKey();
  const recent = messages.slice(-16);
  while (recent[0]?.role === 'assistant') recent.shift();
  const out = await ask({
    model: state.settings.model, effort: 'medium',
    system: `${COACH}

Du chattest mit dem Menschen in der App. Antworte in "antwort" kurz, meist unter 100 Wörtern, und stelle höchstens eine Rückfrage. Fehlen dir wichtige Angaben wie vorhandene Gewichte oder Beschwerden, frag danach.

"saetze": nur wenn jemand schreibt, was er gerade oder früher gemacht hat. "3x12" sind drei Einträge mit je 12. Gewicht in kg pro Hantel oder Kettlebell, sonst null. daysAgo 0 heißt heute. Erfinde keine Zahlen und trage nichts zweimal ein, was im Gespräch schon vorkam. Sonst leer.

"plan": nur wenn ein neuer oder geänderter Trainingsplan gewünscht oder klar nötig ist, dann immer vollständig zum Abarbeiten: alle Einheiten der Woche in sinnvoller Reihenfolge, je Übung Sätze, "wert" als Wiederholungen oder Sekunden, kg (null ohne Gewicht), Pause in Sekunden und ein kurzer Grund. Grobübungen zuerst. Etwa 100 Sekunden pro Satz einrechnen. Wähle Gewichte aus den vorhandenen, bei Unbekanntem leicht. Danach steigert die App selbst anhand der Rückmeldungen. Die App zeigt Sätze und Plan zum Bestätigen an, behaupte also nicht, sie seien schon übernommen. Sonst leer.

Verfügbare Übungen:
${exList(exMap)}

Aktuelle Daten:
${context(state, all, addDays(to, -55), to)}`,
    messages: recent.map((m) => ({ role: m.role, content: m.text })),
    schema: obj({
      antwort: str,
      saetze: list(obj({ ex: { type: 'string', enum: [...all.keys()] }, value: { type: 'number' }, kg: { type: ['number', 'null'] }, daysAgo: { type: 'integer' } })),
      plan: list(obj({ name: str, uebungen: list(itemSchema(exMap)) })),
    }),
  });
  const at = Date.now();
  const plan = out.plan.slice(0, 7).map((w, i) => ({ id: `ki_${at}_${i}`, name: w.name, items: groupGear(cleanItems(w.uebungen, exMap, state), exMap).map((x) => ({ ...x, at })) })).filter((w) => w.items.length);
  return {
    text: out.antwort,
    sets: out.saetze.filter((s) => all.has(s.ex) && s.value > 0 && s.value <= 3600 && s.daysAgo >= 0 && s.daysAgo <= 31 && (s.kg === null || (s.kg >= 0 && s.kg <= 300))).slice(0, 60),
    plan: okPlan(plan, new Set(exMap.keys())) ? plan : null,
  };
};

// Läuft nach jedem Training von selbst: Urteil, Hinweis je Übung fürs nächste Mal, Antworten auf Fragen, angepasster Plan
export const review = async (state, all, session, sets) => {
  const exMap = available(state, all), to = dateKey();
  const done = [...new Set(sets.map((s) => s.ex))];
  const heute = done.map((id) => { const ex = all.get(id), mine = sets.filter((s) => s.ex === id), last = mine.at(-1); return { ex: id, uebung: ex.name, saetze: mine.map((s) => ({ ziel: s.goal || null, geschafft: s.secs || s.reps, kg: s.kg })), gefuehl: last.feel || null, gruende: reasonText(last.feel, last.because), notiz: state.notes.find((n) => n.session === session.id && n.ex === id)?.text || null, schon_geantwortet: state.notes.find((n) => n.session === session.id && n.ex === id)?.answer || null }; });
  const plan = state.plan.map((w) => ({ id: w.id, name: w.name, uebungen: w.items.filter((i) => all.has(i.ex)).map((i) => { const t = targetOf(state, all.get(i.ex), i); return { ex: i.ex, saetze: i.sets, wert: t.value, kg: t.kg, pause: i.rest || state.settings.rest, grund: t.why }; }) }));
  const out = await ask({
    model: state.settings.model, effort: 'medium',
    system: `${COACH}

Du wertest ein gerade beendetes Training aus. Deine Änderungen werden ohne Rückfrage übernommen, also ändere nur, was die Daten, Rückmeldungen oder Notizen begründen, und steigere vorsichtig.

"urteil": eine kurze Überschrift. "text": höchstens 90 Wörter. Geh zuerst auf die Notiz zur ganzen Einheit ein und beantworte Fragen darin, im Zusammenhang mit früheren Einträgen und dem Verlauf. Sag dann klar, ob der Plan bleibt oder was sich warum ändert.

"hinweise": genau einer für jede Übung, die heute gemacht wurde. "hinweis" wird vor dem nächsten Mal bei dieser Übung angezeigt: höchstens zwei kurze Sätze, direkt an die Person, konkret auf ihre Notiz, ihre Rückmeldung und das Ergebnis bezogen. Sag, worauf sie diesmal achten soll, und erinnere an das, was letztes Mal nicht klappte. Kein allgemeines Lob. "antwort" beantwortet eine Frage aus der Notiz zu dieser Übung in höchstens drei Sätzen, sonst leer. Notizen sind Beobachtungen der Person. Leicht mit unsauberer Technik heißt nicht zu leicht.

"einheiten": nur Einheiten, die du ändern willst, dann mit allen Übungen dieser Einheit in Reihenfolge. Leer, wenn der Plan so bleiben soll. Die App hat bereits nach fester Regel angepasst, das steht im Plan. Weiche davon nur mit gutem Grund ab. Übungen vier bis sechs Wochen beibehalten, außer bei Schmerz, falscher Schwierigkeit oder Plateau. 4 bis 7 Übungen, höchstens 34 Minuten bei etwa 100 Sekunden pro Satz. Nicht erholte Muskeln beachten. "warum" ist ein kurzer Satz.

Verfügbare Übungen:
${exList(exMap)}`,
    content: `${context(state, all, addDays(to, -41), to)}\n\nDieses Training (${session.name}, ${session.date}, ${Math.round((session.duration || 0) / 60)} Minuten): ${JSON.stringify(heute)}\n\nRückmeldung zur ganzen Einheit: ${JSON.stringify({ gefuehl: session.feel || null, gruende: reasonText(session.feel, session.because), notiz: session.note || '' })}\n\nAktueller Plan mit Vorgaben fürs nächste Mal: ${JSON.stringify(plan)}`,
    schema: obj({
      urteil: str, text: str,
      hinweise: list(obj({ ex: { type: 'string', enum: done }, hinweis: str, antwort: str })),
      einheiten: list(obj({ id: { type: 'string', enum: state.plan.map((w) => w.id) }, uebungen: list(itemSchema(exMap)) })),
    }),
  });
  return {
    urteil: out.urteil, text: out.text,
    cues: out.hinweise.filter((h) => done.includes(h.ex) && h.hinweis.trim()).map((h) => ({ ex: h.ex, text: h.hinweis.trim().slice(0, 400), answer: h.antwort.trim().slice(0, 600) })),
    units: out.einheiten.map((u) => ({ id: u.id, items: cleanItems(u.uebungen, exMap, state) })),
  };
};

// Mitten im Training: eine Übung, sofort eine Antwort. Ändert den Plan nicht, das macht erst die Auswertung am Ende.
export const askExercise = async (state, all, session, id, sets, note) => {
  const ex = all.get(id), last = sets.at(-1), to = dateKey();
  const history = state.sets.filter((s) => s.ex === id && s.session !== session.id).sort((a, b) => a.ts - b.ts).slice(-15).map((s) => [s.date, s.secs || s.reps, s.kg, s.feel || null]);
  const out = await ask({
    model: state.settings.model, effort: 'low',
    system: `${COACH}\n\nDie Person trainiert gerade und schreibt dir zu einer einzelnen Übung. "antwort": höchstens drei kurze Sätze. Beantworte die Frage oder geh auf die Beobachtung ein, im Zusammenhang mit früheren Notizen und dem Verlauf, und sag, was sie in den übrigen Sätzen heute tun soll. "naechstes_mal": ein kurzer Hinweis, der vor dieser Übung beim nächsten Training angezeigt wird. Der Plan wird erst nach dem Training angepasst, kündige also keine Planänderung als erledigt an.`,
    content: JSON.stringify({ heute: to, person: profileBrief(state), uebung: ex.name, geraet: gearText(ex), bereich: [ex.lo, ex.hi], tempo_und_technik: GUIDE[id] ? { tempo: GUIDE[id].t, fehler: GUIDE[id].f } : null, saetze_heute: sets.map((s) => ({ ziel: s.goal || null, geschafft: s.secs || s.reps, kg: s.kg })), gefuehl: last?.feel || null, gruende: reasonText(last?.feel, last?.because), notiz: note, verlauf: history, fruehere_notizen: state.notes.filter((n) => n.ex === id && n.session !== session.id).slice(-8).map((n) => [n.date, n.text, n.answer || null]) }),
    schema: obj({ antwort: str, naechstes_mal: str }),
  });
  return { answer: out.antwort.trim().slice(0, 600), cue: out.naechstes_mal.trim().slice(0, 400) };
};
