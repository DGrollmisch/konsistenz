import { useState, useEffect, useMemo, useRef } from '../vendor/preact.js';
import { html, I, TextField, soft, Body, Thumb, fmtSet, toast, Picker, Back, Sheet } from './ui.js';
import { useStore, exercises, put, del, setKv, makeSet, lastSet, weightsFor, startKg, newId, get } from './store.js';
import { nextTarget, nextWorkout, adaptWorkout, estimateMinutes, SNACKS, DEFAULT_PLAN, FEEL, FEEL_HINT, REASONS, TECHNIQUE, suggestFeel } from './plan.js';
import { usable, gearText, kgShort } from './catalog.js';
import { blocks, weekSummary, weekStreak, isRecord, lastDaySets, valueOf, muscleLoad, heatOf, volumeByGroup, tonnage } from './stats.js';
import { dateKey, addDays, daysBetween, fmtLong, fmtTime, num, fmtDur } from './dates.js';
import { ExerciseSheet, MuscleInfo, Lesson } from './views-learn.js';
import { assess, targetOf } from './coach.js';
import { platesText } from './plates.js';
import { startReview, release, sendNow, askAbout, hasKey, canReview, process, dismiss, undoChange, saveNote } from './review.js';
import { GUIDE } from './guide.js';
import { buzz } from './native.js';

const kgStep = (ex, kg, dir) => {
  const list = [...weightsFor(ex)].sort((a, b) => a - b);
  if (list.length) return dir > 0 ? list.find((w) => w > kg) ?? kg : list.filter((w) => w < kg).at(-1) ?? kg;
  return Math.max(0, kg + dir * (ex.load === 'kettlebell' ? 2 : 1));
};
const inc = (ex) => (ex.metric === 'secs' ? 5 : 1);
const undo = (rec) => ({ label: 'Rückgängig', run: () => del('sets', rec.id) });

const log = (state, exId, value, kg, extra) => {
  const ex = exercises().get(exId);
  const rec = makeSet(exId, value, kg, extra);
  const record = isRecord(rec, state.sets, ex);
  put('sets', rec);
  buzz(record ? [40, 60, 40, 60, 90] : 35);
  if (record || !extra?.session) toast(record ? `Bestleistung: ${ex.name}, ${fmtSet(rec)}!` : `${ex.name}: ${fmtSet(rec)}`, undo(rec));
  return rec;
};

// Links Übung, Mitte Menge, rechts Eintragen. Gleicher Aufbau wie das Widget.
const Logger = ({ state }) => {
  const map = exercises();
  const favs = state.settings.favs.filter((id) => map.has(id));
  const [id, setId] = useState(favs[0] || 'pushup');
  const [amounts, setAmounts] = useState({}), [dir, setDir] = useState(0), [hit, setHit] = useState(0), [pick, setPick] = useState(false), [info, setInfo] = useState(null);
  const ex = map.get(id) || map.get('pushup'), last = lastSet(ex.id);
  const a = amounts[ex.id] || { value: last ? valueOf(last) : ex.lo, kg: last?.kg ?? startKg(ex) };
  const setA = (p) => setAmounts({ ...amounts, [ex.id]: { ...a, ...p } });
  const move = (d) => { const i = favs.indexOf(id); setDir(d); setId(favs[(i + d + favs.length) % favs.length] || id); buzz(8); };
  return html`<section class="logger" aria-label="Schnell eintragen">
    <div class="pickcol"><div class="what"><span class="slide" key=${id} style=${`--dir:${dir * 20}px;display:grid;justify-items:center;gap:2px`}><button aria-label=${`Anleitung zu ${ex.name}`} onClick=${() => setInfo(ex.id)}><${Thumb} ex=${ex} size=${62} /></button><button class="choose" aria-label=${`${ex.name}, andere Übung wählen`} onClick=${() => setPick(true)}>${soft(ex.name)}<span>Alle Übungen</span></button></span></div>
      <button class="arrow" aria-label="Vorige Übung" onClick=${() => move(-1)}><${I} n="up" /></button><button class="arrow" aria-label="Nächste Übung" onClick=${() => move(1)}><${I} n="down" /></button></div>
    <div class=${`amounts ${ex.load ? 'two' : ''}`}><div class="amount"><button class="arrow" aria-label="Weniger" onClick=${() => setA({ value: Math.max(1, a.value - inc(ex)) })}><${I} n="minus" /></button><span class="big num">${a.value}<span class="unit">${ex.metric === 'secs' ? 'Sekunden' : ex.side ? 'je Seite' : 'Wdh.'}</span></span><button class="arrow" aria-label="Mehr" onClick=${() => setA({ value: a.value + inc(ex) })}><${I} n="plus" /></button></div>
      ${ex.load && html`<div class=${`amount kg ${ex.n === 2 ? 'pair' : ''}`}><button class="arrow" aria-label="Leichter" onClick=${() => setA({ kg: kgStep(ex, a.kg, -1) })}><${I} n="minus" /></button><span class="big num">${num(a.kg, 2)}<span class="unit">${ex.n === 2 ? 'kg je Hantel' : 'kg'}</span></span><button class="arrow" aria-label="Schwerer" onClick=${() => setA({ kg: kgStep(ex, a.kg, 1) })}><${I} n="plus" /></button></div>`}</div>
    <button class=${`go ${hit ? 'hit' : ''}`} key=${`go${hit}`} aria-label=${`${ex.name} eintragen`} onClick=${() => { log(state, ex.id, a.value, a.kg); setHit(hit + 1); }}><span><${I} n="check" /></span></button>
    ${pick && html`<${Picker} onClose=${() => setPick(false)} onInfo=${setInfo} onPick=${(v) => { setId(v); setPick(false); }} />`}
    ${info && html`<${ExerciseSheet} id=${info} onClose=${() => setInfo(null)} onAll=${() => { setInfo(null); setPick(true); }} />`}
  </section>`;
};

const EditSet = ({ rec, onClose }) => {
  const ex = exercises().get(rec.ex);
  const [v, setV] = useState(String(valueOf(rec))), [kg, setKg] = useState(String(rec.kg ?? '').replace('.', ',')), [time, setTime] = useState(fmtTime(rec.ts)), [date, setDate] = useState(rec.date);
  const save = () => {
    const value = parseInt(v, 10), k = parseFloat(kg.replace(',', '.'));
    if (!(value > 0) || !date || date > dateKey()) { toast('Bitte Menge und Datum prüfen.'); return; }
    const moved = date !== rec.date || time !== fmtTime(rec.ts);
    put('sets', { ...rec, [ex.metric]: value, kg: k > 0 ? k : null, ...(moved ? { date, ts: new Date(`${date}T${time || '12:00'}:00`).getTime(), exact: true } : {}) });
    onClose();
  };
  return html`<${Sheet} title=${ex.name} onClose=${onClose}><div class="card stack">
    <label class="field">${ex.metric === 'secs' ? 'Sekunden' : 'Wiederholungen'}<input inputmode="numeric" value=${v} onInput=${(e) => setV(e.target.value)} /></label>
    ${ex.load && html`<label class="field">${ex.n === 2 ? 'Gewicht je Hantel in kg' : 'Gewicht in kg'}<input inputmode="decimal" value=${kg} onInput=${(e) => setKg(e.target.value)} /></label>`}
    <label class="field">Datum<input type="date" max=${dateKey()} value=${date} onInput=${(e) => setDate(e.target.value)} /></label>
    <label class="field">Uhrzeit<input type="time" value=${time} onInput=${(e) => setTime(e.target.value)} /></label>
    <button class="btn main" onClick=${save}>Speichern</button>
    <button class="btn danger" onClick=${() => { del('sets', rec.id); onClose(); toast('Satz gelöscht', { label: 'Rückgängig', run: () => put('sets', rec) }); }}>Satz löschen</button></div><//>`;
};

export const DayList = ({ sets, title }) => {
  const [edit, setEdit] = useState(null);
  const map = exercises();
  return html`<section class="sec"><h2>${title}</h2>${blocks(sets).reverse().map((b) => html`<div style="margin-top:10px">
    <p class="small mute">${b.exact ? `${fmtTime(b.start)}${b.end - b.start > 6e4 ? ` bis ${fmtTime(b.end)}` : ''}` : 'ohne genaue Uhrzeit'} · ${b.kind === 'training' ? 'Training' : 'Snack'}</p>
    ${b.sets.map((s) => { const ex = map.get(s.ex); return html`<button class="set" onClick=${() => ex && setEdit(s)}><span class="grow">${ex?.name || s.ex}</span><span class="num"><b>${fmtSet(s)}</b></span></button>`; })}</div>`)}
    ${edit && html`<${EditSet} rec=${edit} onClose=${() => setEdit(null)} />`}</section>`;
};

// Nächste Einheit samt Vorgaben. Ein von Claude geplantes Training hat Vorrang, solange es zur Reihenfolge passt.
const upcoming = (state) => {
  const w = nextWorkout(state.plan, state.sessions);
  return state.nextUp?.plan === w.id ? { ...w, items: state.nextUp.items, byClaude: true } : w;
};
const targetFor = targetOf;
const fmtTarget = (ex, t) => `${t.value}${ex.metric === 'secs' ? ' s' : ''}${t.kg ? ` mit ${kgShort(ex, t.kg)}` : ''}`;

export const Today = ({ go }) => {
  const state = useStore(), map = exercises(), today = dateKey();
  const [sel, setSel] = useState(null), [info, setInfo] = useState(null);
  const sets = state.sets.filter((s) => s.date === today).sort((a, b) => a.ts - b.ts), from = addDays(today, -6);
  const load = useMemo(() => muscleLoad(state, map, from, today), [state.sets, state.runs, state.custom, today]);
  const week = useMemo(() => weekSummary(state, map, today), [state.sets, state.runs, state.custom, today]);
  const streak = useMemo(() => weekStreak(state, state.settings.goal, today), [state.sets, state.settings.goal, today]);
  const next = upcoming(state), day = useMemo(() => assess(state, map, today).day, [state.sets, state.sessions, state.plan, state.custom, today]);
  // Snack: passt zum Gerät, liegt am längsten zurück, gleichstand nach Bedarf des Hauptmuskels
  const snack = map.get(SNACKS.filter((id) => usable(map.get(id), state.settings.equipment)).map((id) => ({ id, at: lastSet(id)?.ts || 0 })).sort((a, b) => a.at - b.at)[0].id);
  const st = nextTarget(snack, lastDaySets(state.sets, snack.id, today), weightsFor(snack), state.settings.equipment);
  return html`<div>
    <div class="row between"><div><p class="mute small">${fmtLong(today)}</p><h1>${sets.length ? `${sets.length} ${sets.length === 1 ? 'Satz' : 'Sätze'} heute` : 'Heute noch nichts'}</h1></div><button class="icon" aria-label="Einstellungen" onClick=${() => go('settings')}><${I} n="gear" /></button></div>
    <div style="margin-top:14px"><${Body} heat=${heatOf(load)} h=${262} sel=${sel} onPick=${(m) => setSel(sel === m ? null : m)} /></div>
    <div class="row between small mute" style="margin-top:8px"><span>Letzte 7 Tage. Tippe auf einen Muskel.</span><span class="row" style="gap:6px"><span class="legend" role="img" aria-label="Blass heißt wenig, rot heißt Wochenziel erreicht"></span>Ziel</span></div>
    ${sel && html`<${MuscleInfo} m=${sel} load=${load} sets=${state.sets.filter((s) => s.date >= from)} onOpen=${setInfo} />`}
    <${CoachReview} state=${state} go=${go} />
    <${Logger} state=${state} />
    ${state.session ? html`<div class="card row between"><h2>${state.session.name} läuft</h2><button class="btn main" onClick=${() => go('session')}>Weiter</button></div>`
    : html`<div class="card"><h2>${day.title}</h2><p class="small mute" style="margin:4px 0 14px">${day.text}</p><div class="row between"><div><h3>${next.name}</h3><p class="small mute">${day.go ? '' : 'Als Nächstes, '}etwa ${estimateMinutes(next, map)} Minuten${next.byClaude ? ', von Claude geplant' : ''}</p></div>
      ${html`<button class=${`btn ${day.go ? 'main' : ''}`} onClick=${() => { begin(next); go('session'); }}>${day.go ? 'Starten' : 'Trotzdem'}</button>`}</div>
      <div class="row" style="justify-content:space-between;margin-top:12px;gap:2px">${next.items.map((i) => map.has(i.ex) && html`<button aria-label=${`${map.get(i.ex).name}, Anleitung`} onClick=${() => setInfo(i.ex)}><${Thumb} ex=${map.get(i.ex)} /></button>`)}</div></div>`}
    <div class="card row"><button aria-label="Anleitung" onClick=${() => setInfo(snack.id)}><${Thumb} ex=${snack} /></button><div class="grow"><h2>${snack.name}</h2><p class="small mute">Für zwischendurch: ${fmtTarget(snack, st)}</p></div><button class="btn" onClick=${() => log(state, snack.id, st.value, st.kg)}>Gemacht</button></div>
    <p class="small mute" style="margin-top:16px">Diese Woche ${week.trainings} von ${state.settings.goal} Trainings und ${week.snacks} ${week.snacks === 1 ? 'Snack' : 'Snacks'}${week.km ? `, ${num(week.km)} km gelaufen` : ''}.${streak > 1 ? ` ${streak} Wochen in Folge am Ziel.` : ''}</p>
    ${sets.length > 0 && html`<${DayList} sets=${sets} title="Heute eingetragen" />`}
    ${state.activities.filter((a) => a.date === today).map((a) => html`<p class="card">${a.name} ${a.detail}</p>`)}
    ${info && html`<${ExerciseSheet} id=${info} onClose=${() => setInfo(null)} />`}
  </div>`;
};

export const begin = (workout) => setKv('session', { id: newId(), plan: workout.id, name: workout.name, ts: Date.now(), items: workout.items.map((i) => ({ ...i })) });

// Woran lag es? Mehrere Gründe möglich
const Reasons = ({ label, options, value = [], onChange }) => html`<div style="margin-top:10px"><p class="small mute">${label}</p><div class="chips">${Object.entries(options).map(([k, l]) => html`<button class=${value.includes(k) ? 'on' : ''} aria-pressed=${value.includes(k)} onClick=${() => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k])}>${l}</button>`)}</div></div>`;

// Einschätzung mit klaren Kriterien. Schmerz ist eine eigene Angabe und hängt nicht an leicht oder schwer.
const Feel = ({ q, hint, sug, rec, onChange, technique }) => {
  const [help, setHelp] = useState(false), because = rec.because || [], pain = because.includes('schmerz');
  const keep = because.filter((k) => k === 'schmerz' || TECHNIQUE[k]), only = because.filter((k) => k !== 'schmerz'), set = (group, v) => onChange({ because: [...because.filter((k) => !group[k]), ...v] });
  return html`<div style="margin:10px 0 4px"><p style="font-weight:600;font-size:15px">${q}</p>${sug && html`<p class="small mute" style="margin-top:2px">${sug.text}</p>`}
    <div class="feel" style="margin-top:10px">${Object.entries(FEEL).map(([k, l]) => html`<button class=${`${rec.feel === k ? 'on' : ''} ${!rec.feel && sug?.feel === k ? 'sug' : ''}`} aria-pressed=${rec.feel === k} onClick=${() => onChange({ feel: k, because: keep })}>${l}<span>${hint[k]}</span></button>`)}</div>
    ${REASONS[rec.feel] && html`<${Reasons} label="Woran lag es?" options=${REASONS[rec.feel]} value=${because.filter((k) => REASONS[rec.feel][k])} onChange=${(v) => set(REASONS[rec.feel], v)} />`}
    ${technique && rec.feel && html`<${Reasons} label="War an der Technik etwas?" options=${TECHNIQUE} value=${because.filter((k) => TECHNIQUE[k])} onChange=${(v) => set(TECHNIQUE, v)} />`}
    <div class="row between"><button class="link small" onClick=${() => setHelp(true)}>Wie entscheide ich das?</button><label class="row small" style="min-height:44px;gap:8px"><input type="checkbox" style="width:20px;height:20px;accent-color:var(--red)" checked=${pain} onChange=${(e) => onChange({ because: e.target.checked ? [...only, 'schmerz'] : only })} />Hat wehgetan</label></div>
    ${pain && html`<p class="small bad">Mach diese Übung heute nicht weiter. Beim nächsten Mal wird sie leichter, und nur wenn sie schmerzfrei geht.</p>`}
    ${help && html`<${Lesson} id="gefuehl" onClose=${() => setHelp(false)} />`}</div>`;
};

// Was der Coach vor dieser Übung sagt. Ohne eigenen Hinweis der typische Fehler aus der Anleitung.
const Cue = ({ state, ex }) => {
  const c = state.cues[ex.id], g = GUIDE[ex.id];
  const text = c?.text || (g ? `Achte darauf: ${g.f}` : '');
  return (text || c?.answer) && html`<div class="cue"><h3>${c?.text ? 'Dein Coach erinnert dich' : 'Häufiger Fehler'}</h3>${text && html`<p>${c?.text ? text : g.f}</p>`}${c?.answer && html`<p style="margin-top:8px"><b>Zu deiner Frage:</b> ${c.answer}</p>`}</div>`;
};
const Note = ({ state, ex, session, canAsk }) => {
  const old = state.notes.find((n) => n.session === session.id && n.ex === ex.id);
  const [open, setOpen] = useState(!!old), [busy, setBusy] = useState(false), [err, setErr] = useState(null), [asked, setAsked] = useState(old?.answer ? old.text : null);
  const ask = async () => { const t = get().notes.find((n) => n.session === session.id && n.ex === ex.id)?.text; if (!t) return; setBusy(true); setErr(null); try { await askAbout(session, ex.id, t); setAsked(t); } catch (e) { setErr(e.message); } setBusy(false); };
  if (!open) return html`<button class="link small" onClick=${() => setOpen(true)}>Notiz oder Frage</button>`;
  return html`<div style="margin-top:10px"><label class="field">Notiz oder Frage zu dieser Übung<${TextField} area live style="min-height:60px" placeholder="Rechts wackelig. Müssen die Ellbogen enger?" value=${old?.text || ''} onSave=${(t) => saveNote(ex.id, t, session.id)} /></label>
    ${hasKey() && canAsk && html`<button class="btn" style="margin-top:8px" disabled=${busy || !old?.text?.trim() || asked === old?.text} onClick=${ask}>${busy ? 'Coach antwortet …' : asked && asked === old?.text ? 'Beantwortet' : 'Coach jetzt fragen'}</button>`}
    ${err && html`<p class="bad small" style="margin-top:6px">${err}</p>`}${old?.answer && !busy && html`<div class="cue"><h3>Dein Coach</h3><p>${old.answer}</p></div>`}</div>`;
};

const SessionItem = ({ state, session, item, idx, onLogged, onInfo }) => {
  const ex = exercises().get(item.ex);
  const done = state.sets.filter((s) => s.session === session.id && s.item === idx).sort((a, b) => a.ts - b.ts);
  const target = useMemo(() => targetFor(state, ex, item, session.id), [ex.id]);
  const [v, setV] = useState(target.value), [kg, setKg] = useState(target.kg ?? startKg(ex)), [swap, setSwap] = useState(false), [look, setLook] = useState(null);
  const patch = (p) => setKv('session', { ...session, items: session.items.map((it, i) => (i === idx ? { ...it, ...p } : it)) });
  const full = done.length >= item.sets, feel = done.at(-1)?.feel;
  const sug = full ? suggestFeel(ex, done, done[0].goal) : null, last = done.at(-1);
  const cell = (val, unit, less, more, l1, l2) => html`<button class="step" aria-label=${l1} onClick=${less}><${I} n="minus" /></button><span class="num grow" style="text-align:center;font-size:20px;font-weight:650">${val}<span class="unit" style="margin-top:2px">${unit}</span></span><button class="step" aria-label=${l2} onClick=${more}><${I} n="plus" /></button>`;
  return html`<section class="card"><div class="row"><button aria-label=${`Anleitung zu ${ex.name}`} onClick=${onInfo}><${Thumb} ex=${ex} size=${60} /></button><div class="grow"><h2>${ex.name}</h2><p class="small mute">${item.sets} Sätze mit ${target.value}${ex.metric === 'secs' ? ' Sekunden' : ' Wiederholungen'}${ex.side ? ' je Seite' : ''}</p>${ex.load && html`<p class="small"><b>${gearText(ex, target.kg || startKg(ex))}</b>${platesText(state.settings, ex, target.kg) && html`<span style="display:block">${platesText(state.settings, ex, target.kg)}</span>`}</p>`}<p class="small mute">${item.rest || state.settings.rest} s Pause</p><p class="small mute">${target.why}</p></div></div>
    <${Cue} state=${state} ex=${ex} />
    <div class="row" style="gap:18px"><button class="link small" onClick=${onInfo}>Anleitung</button>${!done.length && html`<button class="link small" onClick=${() => setSwap(true)}>Tauschen</button>`}</div>
    ${done.map((s, i) => html`<div class="set"><span class="grow mute">Satz ${i + 1}</span><b class="num">${fmtSet(s)}</b><button class="icon" style="margin-right:-12px" aria-label=${`Satz ${i + 1} löschen`} onClick=${() => del('sets', s.id)}><${I} n="close" /></button></div>`)}
    ${!full ? html`<div class="row" style="gap:0;margin-top:4px">${cell(v, ex.metric === 'secs' ? 'Sekunden' : 'Wdh.', () => setV(Math.max(1, v - inc(ex))), () => setV(v + inc(ex)), 'Weniger', 'Mehr')}${ex.load && cell(num(kg, 2), ex.n === 2 ? 'kg je Hantel' : 'kg', () => setKg(kgStep(ex, kg, -1)), () => setKg(kgStep(ex, kg, 1)), 'Leichter', 'Schwerer')}
      <button class="ok" style="margin-left:8px" aria-label=${`Satz ${done.length + 1} eintragen`} onClick=${() => { log(state, ex.id, v, kg, { session: session.id, item: idx, goal: target.value }); onLogged(); }}><${I} n="check" /></button></div>${platesText(state.settings, ex, kg) && kg !== target.kg ? html`<p class="small mute" style="text-align:center">${num(kg, 2)} kg: ${platesText(state.settings, ex, kg)}</p>` : ''}`
    : html`<${Feel} q=${ex.metric === 'secs' ? 'Wie lange hättest du noch sauber halten können?' : 'Wie viele saubere Wiederholungen wären noch gegangen?'} hint=${FEEL_HINT[ex.metric]} sug=${sug} rec=${last} technique onChange=${(p) => put('sets', { ...last, ...p })} /><button class="link small" onClick=${() => patch({ sets: item.sets + 1 })}>Noch ein Satz</button>`}
    <${Note} key=${ex.id} state=${state} ex=${ex} session=${session} canAsk=${done.length > 0} />
    ${swap && html`<${Picker} title="Übung tauschen" onInfo=${setLook} onClose=${() => setSwap(false)} onPick=${(id) => { patch({ ex: id, value: null, kg: null, why: null, at: null }); setSwap(false); }} />`}
    ${look && html`<${ExerciseSheet} id=${look} onClose=${() => setLook(null)} />`}
  </section>`;
};

// Rückblick nach dem Training: was gearbeitet hat, was sich ändert, dazu auf Wunsch Claude
// Ergebnis der automatischen Auswertung, auf der Startseite und im Plan
export const ChangeEntry = ({ c, latest }) => html`<div>${c.title && html`<h3>${c.title}</h3>`}${c.text && html`<p class="small" style="margin-top:4px">${c.text}</p>`}
  ${c.kept && html`<p class="small mute" style="margin-top:6px">Den Plan habe ich gelassen, weil du ihn inzwischen selbst geändert oder schon wieder trainiert hast.</p>`}
  ${c.by === 'claude' && !c.kept && !c.undone && html`<p class="small" style="margin-top:8px"><b>${c.adjusted ? 'Das ändere ich am Plan:' : 'Der Plan bleibt so. Fürs nächste Mal gilt:'}</b></p>`}${c.list?.length ? html`<ul class="small">${c.list.map((x) => html`<li>${x}</li>`)}</ul>` : html`<p class="small mute" style="margin-top:6px">Der Plan bleibt, wie er ist.</p>`}
  ${c.undone ? html`<p class="small mute">Rückgängig gemacht.</p>` : latest && c.before && c.list?.length > 0 && html`<button class="link small" onClick=${() => { undoChange(c); toast('Plan von vor dem Training wiederhergestellt'); }}>Änderungen rückgängig machen</button>`}</div>`;

const CoachReview = ({ state, go }) => {
  const r = state.reviews, c = r.fresh && state.changes.find((x) => x.session === r.fresh), waiting = r.queue.filter((q) => !q.open);
  if (r.busy) return html`<div class="card"><h2>Dein Coach wertet das Training aus</h2><p class="small mute">Das dauert meist unter einer Minute. Du kannst die App schließen, dann geht es beim nächsten Öffnen weiter.</p></div>`;
  if (c) return html`<div class="card"><h2 style="margin-bottom:8px">Dein Coach zu: ${c.name}</h2><${ChangeEntry} c=${c} latest=${state.changes[0] === c} /><div class="row" style="margin-top:8px"><button class="btn grow" onClick=${() => go('plan')}>Plan ansehen</button><button class="btn main grow" onClick=${dismiss}>Verstanden</button></div></div>`;
  if (waiting.length && canReview()) return html`<div class="card"><h2>Auswertung steht noch aus</h2><p class="small mute">${r.error || 'Sie startet, sobald du Internet hast.'}</p><button class="btn" style="margin-top:10px" onClick=${() => process(true)}>Jetzt versuchen</button></div>`;
  return null;
};

const Summary = ({ sum, go }) => {
  const state = useStore(), map = exercises();
  const v = volumeByGroup(sum.sets, map), heat = Object.fromEntries(Object.entries(v).map(([k, n]) => [k, n / 3]));
  // Rückmeldung zur ganzen Einheit, sofort gespeichert
  const rec = state.sessions.find((x) => x.id === sum.id) || {};
  const save = (p) => put('sessions', { ...rec, ...p });
  const r = state.reviews, entry = state.changes.find((c) => c.session === sum.id), done = entry?.by === 'claude';
  const key = JSON.stringify([rec.feel, rec.because, rec.note]), [sent, setSent] = useState(null);
  // Beim Verlassen startet die Auswertung von selbst. Wurde nach dem Senden etwas ergänzt, geht auch das mit.
  const leave = useRef(); leave.current = () => (sent && sent !== key && canReview() ? sendNow(sum.id) : release(sum.id));
  useEffect(() => () => leave.current(), []);
  return html`<div><h1>Geschafft</h1><p class="mute">${sum.sets.length} ${sum.sets.length === 1 ? 'Satz' : 'Sätze'} in ${Math.max(1, Math.round(sum.duration / 60))} ${sum.duration < 90 ? 'Minute' : 'Minuten'}${tonnage(sum.sets, map) ? `, zusammen ${num(tonnage(sum.sets, map), 0)} kg bewegt` : ''}</p>
    <div style="margin-top:16px"><${Body} heat=${heat} h=${230} /></div>
    <section class="sec"><${Feel} q="Wie war das Training insgesamt?" hint=${FEEL_HINT.all} rec=${rec} onChange=${save} />
      <label class="field" style="margin-top:12px">Was ist dir aufgefallen?<${TextField} area live style="min-height:84px" value=${rec.note || ''} placeholder="Linke Schulter war steif. Soll ich die Pausen verlängern?" onSave=${(note) => put('sessions', { ...get().sessions.find((x) => x.id === sum.id), note })} /></label>
      ${hasKey() && html`<button class="btn main wide" style="margin-top:10px" disabled=${r.busy || (done && sent === key)} onClick=${() => { setSent(key); sendNow(sum.id); }}>${r.busy ? 'Coach liest mit …' : done ? (sent === key ? 'Vom Coach ausgewertet' : 'Ergänzung an den Coach schicken') : 'An den Coach schicken'}</button>`}
      ${r.error && !r.busy && html`<p class="bad small" style="margin-top:8px">${r.error}</p>`}</section>
    ${done && !r.busy && html`<section class="card"><${ChangeEntry} c=${entry} latest=${state.changes[0] === entry} /></section>`}
    ${!done && sum.changes.length > 0 && html`<section class="sec"><h2>Beim nächsten Mal</h2><ul>${sum.changes.map((c) => html`<li>${c}</li>`)}</ul></section>`}
    <p class="small mute" style="margin-top:16px">${done ? '' : canReview() ? 'Du kannst auch gleich auf Fertig tippen. Dann wertet der Coach das Training im Hintergrund aus.' : 'Deine Notizen stehen beim nächsten Mal direkt an der Übung.'}</p>
    <div class="stack" style="margin-top:20px"><button class="btn main" onClick=${() => go('home')}>Fertig</button><button class="link" onClick=${() => navigator.clipboard?.writeText(sum.text).then(() => toast('Text für Strava kopiert'), () => toast('Kopieren nicht möglich'))}>Text für Strava kopieren</button></div></div>`;
};

export const Session = ({ go }) => {
  const state = useStore(), s = state.session;
  const [until, setUntil] = useState(0), [, tick] = useState(), [sum, setSum] = useState(null), [info, setInfo] = useState(null);
  useEffect(() => { const id = setInterval(() => tick({}), 500); return () => clearInterval(id); }, []);
  const left = Math.ceil((until - Date.now()) / 1000);
  useEffect(() => { if (until && left <= 0) { setUntil(0); buzz([120, 80, 120]); } }, [left <= 0, until]);
  if (sum) return html`<${Summary} sum=${sum} go=${go} />`;
  if (!s) return html`<div><${Back} title="Training" onBack=${() => go('plan')} /><p class="card">Gerade läuft kein Training.</p></div>`;
  const mine = state.sets.filter((x) => x.session === s.id).sort((a, b) => a.ts - b.ts);
  const end = async () => {
    if (!mine.length) { go('plan'); setKv('session', null); return; }
    const map = exercises(), today = dateKey(), duration = (mine.at(-1).ts - s.ts) / 1000;
    await put('sessions', { id: s.id, ts: s.ts, date: dateKey(s.ts), plan: s.plan, name: s.name, duration, note: '' });
    const workout = state.plan.find((p) => p.id === s.plan);
    let changes = [], before = state.plan;
    if (workout) {
      const r = adaptWorkout(workout, s.items, (i) => mine.filter((x) => x.item === i), map, { settings: state.settings, perWeek: muscleLoad(get(), map, addDays(today, -6), today) });
      changes = r.changes;
      before = state.plan;
      setKv('plan', state.plan.map((p) => (p.id === workout.id ? r.workout : p)));
    }
    if (state.nextUp?.plan === s.plan) setKv('nextUp', null);
    startReview({ id: s.id, ts: s.ts, name: s.name }, mine, before, changes);
    const by = new Map(); mine.forEach((x) => by.set(x.ex, [...(by.get(x.ex) || []), fmtSet(x)]));
    setSum({ id: s.id, name: s.name, sets: mine, items: s.items, duration, changes, text: `${s.name}\n${[...by].map(([id, l]) => `${map.get(id).name}: ${l.join(', ')}`).join('\n')}` });
    setKv('session', null); scrollTo(0, 0);
  };
  return html`<div><${Back} title=${s.name} onBack=${() => go('home')}><span class="num mute">${fmtDur((Date.now() - s.ts) / 1000)}</span><//>
    ${!mine.length && html`<p class="small mute" style="margin-top:8px">Erst zwei Minuten warm werden: Arme und Hüfte kreisen, zehn lockere Kniebeugen.</p>`}
    ${s.items.map((it, i) => html`<${SessionItem} key=${`${i}${it.ex}`} state=${state} session=${s} item=${it} idx=${i} onInfo=${() => setInfo(it.ex)} onLogged=${() => setUntil(Date.now() + (it.rest || state.settings.rest) * 1000)} />`)}
    ${left > 0 && html`<div class="timer row between"><span class="num">Pause ${fmtDur(left)}</span><button class="link" style="color:inherit" onClick=${() => setUntil(0)}>Überspringen</button></div>`}
    <button class="btn main wide" style="margin-top:18px" onClick=${end}>${mine.length ? 'Training beenden' : 'Abbrechen'}</button>
    ${info && html`<${ExerciseSheet} id=${info} onClose=${() => setInfo(null)} />`}</div>`;
};

const EditWorkout = ({ workout, onSave, onDelete, onClose }) => {
  const [w, setW] = useState(JSON.parse(JSON.stringify(workout)));
  const [add, setAdd] = useState(false);
  const map = exercises();
  const upd = (i, p) => setW({ ...w, items: w.items.map((it, j) => (j === i ? { ...it, ...p } : it)) });
  const swap = (i) => { const l = [...w.items]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; setW({ ...w, items: l }); };
  return html`<${Sheet} title="Einheit bearbeiten" onClose=${onClose}><div class="card stack"><label class="field">Name<input value=${w.name} onInput=${(e) => setW({ ...w, name: e.target.value })} /></label>
    ${w.items.map((it, i) => html`<div class="row" style="gap:2px"><span class="grow">${map.get(it.ex)?.name}</span><button class="step" aria-label="Weniger Sätze" onClick=${() => upd(i, { sets: Math.max(1, it.sets - 1) })}><${I} n="minus" /></button><b class="num">${it.sets}×</b><button class="step" aria-label="Mehr Sätze" onClick=${() => upd(i, { sets: Math.min(10, it.sets + 1) })}><${I} n="plus" /></button>${i > 0 && html`<button class="step" aria-label="Nach oben" onClick=${() => swap(i)}><${I} n="lift" /></button>`}<button class="step" aria-label="Entfernen" onClick=${() => setW({ ...w, items: w.items.filter((_, j) => j !== i) })}><${I} n="close" /></button></div>`)}
    <button class="btn" onClick=${() => setAdd(true)}>Übung hinzufügen</button><p class="small mute">etwa ${estimateMinutes(w, map)} Minuten</p>
    <button class="btn main" disabled=${!w.items.length || !w.name.trim()} onClick=${() => onSave(w)}>Speichern</button>${onDelete && html`<button class="btn danger" onClick=${onDelete}>Einheit löschen</button>`}</div>
    ${add && html`<${Picker} onClose=${() => setAdd(false)} onPick=${(id) => { setW({ ...w, items: [...w.items, { ex: id, sets: 2 }] }); setAdd(false); }} />`}<//>`;
};

export const Plan = ({ go }) => {
  const state = useStore(), map = exercises(), next = upcoming(state);
  const [edit, setEdit] = useState(null), [info, setInfo] = useState(null), [lib, setLib] = useState(false);
  const save = (w) => { setKv('plan', state.plan.some((p) => p.id === w.id) ? state.plan.map((p) => (p.id === w.id ? w : p)) : [...state.plan, w]); setEdit(null); };
  return html`<div><h1>Dein Plan</h1><p class="mute" style="margin-top:4px">Reihum, mit einem Tag Pause dazwischen. Nach jedem Training passe ich ihn an.</p>
    ${state.session && html`<button class="btn main wide" style="margin-top:14px" onClick=${() => go('session')}>${state.session.name} fortsetzen</button>`}
    ${state.plan.map((p) => { const w = p.id === next.id ? next : p; return html`<section class="card"><div class="row between"><div><h2>${w.name}</h2><p class="small mute">${w.id === next.id ? 'Als Nächstes, ' : ''}etwa ${estimateMinutes(w, map)} Minuten</p></div><button class="icon" aria-label=${`${w.name} bearbeiten`} onClick=${() => setEdit(p)}><${I} n="edit" /></button></div>
      ${w.items.map((i) => { const ex = map.get(i.ex); return ex && html`<button class="opt" style="min-height:54px" onClick=${() => setInfo(i.ex)}><${Thumb} ex=${ex} /><span class="grow">${ex.name}</span><span class="mute num small" style="text-align:right">${i.sets} × ${targetFor(state, ex, i).value}${ex.metric === 'secs' ? ' s' : ''}${ex.load ? html`<br />${gearText(ex, targetFor(state, ex, i).kg || startKg(ex))}` : ''}<br />${i.rest || state.settings.rest} s Pause</span></button>`; })}
      ${!state.session && html`<button class=${`btn wide ${w.id === next.id ? 'main' : ''}`} style="margin-top:10px" onClick=${() => { begin(w); go('session'); }}>Starten</button>`}</section>`; })}
    <div class="stack" style="margin-top:16px"><button class="btn" onClick=${() => go('coach', 'Stell mir einen neuen Trainingsplan zusammen, passend zu meinen letzten Wochen.')}>Neuen Plan vom Coach</button><button class="btn" onClick=${() => setLib(true)}>Alle Übungen und Anleitungen</button><button class="btn" onClick=${() => setEdit({ id: newId(), name: 'Neue Einheit', items: [] })}>Neue Einheit</button>
      <button class="link" onClick=${() => confirm('Deinen Plan durch den Standardplan ersetzen?') && setKv('plan', DEFAULT_PLAN)}>Standardplan wiederherstellen</button></div>
    ${state.changes.length > 0 && html`<section class="sec"><h2>Was sich geändert hat</h2>${state.changes.slice(0, 5).map((c, i) => html`<details class="change"><summary>${new Date(c.ts).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}, ${c.name}</summary><${ChangeEntry} c=${c} latest=${i === 0} /></details>`)}</section>`}
    ${lib && html`<${Picker} title="Alle Übungen" onClose=${() => setLib(false)} onPick=${setInfo} />`}
    ${info && html`<${ExerciseSheet} id=${info} onClose=${() => setInfo(null)} />`}
    ${edit && html`<${EditWorkout} workout=${edit} onClose=${() => setEdit(null)} onSave=${save} onDelete=${state.plan.length > 1 && state.plan.some((p) => p.id === edit.id) && (() => { setKv('plan', state.plan.filter((p) => p.id !== edit.id)); setEdit(null); })} />`}</div>`;
};
