// Nach jedem Training: Die App gibt sofort Hinweise und passt an. Claude wertet danach von selbst aus
// und verfeinert beides. Ohne Netz oder bei Fehlern bleibt das Training in der Warteschlange.
import * as ai from './ai.js';
import { get, exercises, setKv } from './store.js';
import { appCue, diffPlan, guardPlan } from './coach.js';
import { dateKey } from './dates.js';

const MAX_AUTO = 3;
let running = false;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const logEntry = (entry) => {
  const old = get().changes.find((c) => c.session === entry.session);
  setKv('changes', [{ ...old, ...entry, before: old?.before ?? entry.before }, ...get().changes.filter((c) => c.session !== entry.session)].sort((a, b) => b.ts - a.ts).slice(0, 12));
};

// Direkt beim Beenden, ohne Netz. before: Plan vor der Anpassung
export const startReview = (session, sets, before, list) => {
  const base = get().plan, state = get(), map = exercises(), cues = { ...state.cues };
  new Set(sets.map((s) => s.ex)).forEach((id) => {
    const note = state.notes.find((n) => n.session === session.id && n.ex === id);
    // Hat der Coach im Training schon geantwortet, bleibt sein Hinweis stehen
    if (cues[id]?.st === session.ts && cues[id].by === 'claude') return;
    cues[id] = { ts: Date.now(), st: session.ts, by: 'app', text: appCue(map.get(id), sets.filter((s) => s.ex === id), note) };
  });
  setKv('cues', cues);
  logEntry({ ts: session.ts, session: session.id, name: session.name, list, before, base, by: 'app' });
  setKv('reviews', { ...state.reviews, queue: [...state.reviews.queue.filter((q) => q.id !== session.id), { id: session.id, tries: 0, open: true, at: Date.now() }] });
};

// Knopf in der Zusammenfassung: sofort auswerten, auch ein zweites Mal nach einer Ergänzung
export const sendNow = (id) => {
  const r = get().reviews;
  setKv('reviews', { ...r, error: null, queue: [...r.queue.filter((q) => q.id !== id), { id, tries: 0, open: false, at: Date.now() }] });
  return process(true);
};

// Frage zu einer Übung mitten im Training
export const askAbout = async (session, ex, text) => {
  saveNote(ex, text, session.id);
  const state = get(), sets = state.sets.filter((s) => s.session === session.id && s.ex === ex).sort((a, b) => a.ts - b.ts);
  const res = await ai.askExercise(state, exercises(), session, ex, sets, text);
  setKv('notes', get().notes.map((n) => (n.session === session.id && n.ex === ex ? { ...n, answer: res.answer } : n)));
  if (res.cue) setKv('cues', { ...get().cues, [ex]: { ts: Date.now(), st: session.ts, by: 'claude', text: res.cue, answer: res.answer } });
};

// Die Rückmeldung zur Einheit ist fertig, ab jetzt darf ausgewertet werden
export const release = (id) => {
  const r = get().reviews;
  if (!r.queue.some((q) => q.id === id)) return;
  setKv('reviews', { ...r, queue: r.queue.map((q) => (q.id === id ? { ...q, open: false } : q)) });
  process();
};

export const hasKey = () => !!ai.getKey();
export const canReview = () => !!ai.getKey() && get().settings.autoReview !== false;

export const process = async (force = false) => {
  if (running || !ai.getKey() || (!force && !canReview()) || (!force && navigator.onLine === false)) return;
  running = true;
  try {
    for (;;) {
      const state = get(), r = state.reviews;
      // „open“ heißt, die Zusammenfassung ist noch offen. Nach 15 Minuten gilt sie als verlassen.
      const job = r.queue.find((q) => (force || q.tries < MAX_AUTO) && (!q.open || Date.now() - (q.at || 0) > 9e5));
      if (!job) return;
      const session = state.sessions.find((s) => s.id === job.id), sets = state.sets.filter((s) => s.session === job.id).sort((a, b) => a.ts - b.ts);
      const drop = () => { const now = get().reviews; return { ...now, queue: now.queue.filter((q) => q.id !== job.id) }; };
      if (!session || !sets.length) { setKv('reviews', drop()); continue; }
      setKv('reviews', { ...r, busy: true, error: null });
      try {
        const map = exercises(), planBefore = state.plan, entry = state.changes.find((c) => c.session === job.id);
        // Zweite Auswertung derselben Einheit: vom Stand vor der ersten ausgehen, sonst würde doppelt gesteigert
        const again = entry?.base && entry.after && same(entry.after, planBefore);
        const from = again ? { ...state, plan: entry.base } : state;
        const res = await ai.review(from, map, session, sets);
        const now = get(), cues = { ...now.cues };
        res.cues.forEach((c) => { if (!(cues[c.ex]?.st > session.ts)) cues[c.ex] = { ts: Date.now(), st: session.ts, by: 'claude', text: c.text, answer: c.answer }; });
        setKv('cues', cues);
        setKv('notes', now.notes.map((n) => { const c = n.session === job.id && res.cues.find((x) => x.ex === n.ex); return c?.answer && !n.answer ? { ...n, answer: c.answer } : n; }));
        // Nur anpassen, wenn du den Plan inzwischen nicht selbst geändert hast und es das neueste Training ist
        const newest = !now.sessions.some((s) => s.ts > session.ts), free = now.plan === planBefore && newest;
        let list = now.changes.find((c) => c.session === job.id)?.list || [];
        let after = null;
        if (free && again && !res.units.length) { setKv('plan', entry.base); list = entry.ruleList || list; }
        if (free && res.units.length) {
          const plan = guardPlan({ ...now, plan: from.plan }, map, res.units);
          after = plan;
          const before = now.changes.find((c) => c.session === job.id)?.before || planBefore;
          list = diffPlan(now, map, before, plan);
          setKv('plan', plan); setKv('nextUp', null);
        }
        logEntry({ ts: session.ts, session: job.id, name: session.name, title: res.urteil, text: res.text, list, ruleList: entry?.ruleList || entry?.list || [], by: 'claude', before: planBefore, after, adjusted: !!after && !same(after, from.plan), kept: !free, undone: false });
        setKv('reviews', { ...drop(), busy: false, error: null, fresh: job.id });
      } catch (e) {
        const n = get().reviews;
        setKv('reviews', { ...n, busy: false, error: e.message, queue: n.queue.map((q) => (q.id === job.id ? { ...q, tries: q.tries + 1 } : q)) });
        return;
      }
    }
  } finally { running = false; }
};

export const dismiss = () => setKv('reviews', { ...get().reviews, fresh: null });
export const undoChange = (entry) => {
  setKv('plan', entry.before); setKv('nextUp', null);
  setKv('changes', get().changes.map((c) => (c.session === entry.session ? { ...c, undone: true } : c)));
};

// Notiz je Übung. Im Training eine pro Einheit, sonst frei.
export const saveNote = (ex, text, session = null) => {
  const notes = get().notes, old = session && notes.find((n) => n.session === session && n.ex === ex);
  const rest = notes.filter((n) => n !== old);
  if (!text.trim()) { if (old) setKv('notes', rest); return; }
  setKv('notes', [...rest, { ...(old || { id: crypto.randomUUID?.() || `${Date.now()}${ex}`, ts: Date.now(), date: dateKey(), ex, session }), text }]);
};

// Beim Öffnen, bei neuer Verbindung und beim Zurückkehren nachholen
export const watch = () => {
  setKv('reviews', { ...get().reviews, busy: false });
  addEventListener('online', () => process());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') process(); });
  process();
};
