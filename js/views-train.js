import { useState, useEffect, useMemo } from '../vendor/preact.js';
import { html, soft, colorOf, fmtSet, toast, Barbell, Picker, Back, Sheet } from './ui.js';
import { useStore, exercises, put, del, setKv, makeSet, lastSet, weightsFor, newId } from './store.js';
import { nextTarget, nextWorkout, estimateMinutes, SNACKS, DEFAULT_PLAN } from './plan.js';
import { blocks, weekSummary, weekStreak, isRecord, lastDaySets, valueOf } from './stats.js';
import { dateKey, fmtLong, fmtTime, num, fmtDur } from './dates.js';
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
  const [amounts, setAmounts] = useState({});
  const [dir, setDir] = useState(0);
  const [hit, setHit] = useState(0);
  const [pick, setPick] = useState(false);
  const ex = map.get(id) || map.get('pushup');
  const last = lastSet(ex.id);
  const a = amounts[ex.id] || { value: last ? valueOf(last) : ex.lo, kg: last?.kg ?? weightsFor(ex)[0] ?? (ex.load === 'kettlebell' ? 12 : ex.load ? 8 : 0) };
  const setA = (p) => setAmounts({ ...amounts, [ex.id]: { ...a, ...p } });
  const move = (d) => { const i = favs.indexOf(id); setDir(d); setId(favs[(i + d + favs.length) % favs.length] || id); buzz(8); };
  return html`<section class="logger" style=${`--g:${colorOf(ex)}`} aria-label="Schnell eintragen">
    <div><button class="arrow" aria-label="Vorige Übung" onClick=${() => move(-1)}>▲</button>
      <button class="pick" onClick=${() => setPick(true)} aria-label=${`${ex.name}, andere Übung wählen`}><span class="slide" key=${id} style=${`--dir:${dir * 26}px;display:block`}><i>${ex.emoji}</i><b>${soft(ex.name)}</b></span></button>
      <button class="arrow" aria-label="Nächste Übung" onClick=${() => move(1)}>▼</button></div>
    <div><div class="half"><div class="amount"><button class="arrow" aria-label="Weniger" onClick=${() => setA({ value: Math.max(1, a.value - inc(ex)) })}>−</button>
        <span class="big num">${a.value}<span class="unit">${ex.metric === 'secs' ? 'Sekunden' : ex.side ? 'je Seite' : 'Wdh.'}</span></span>
        <button class="arrow" aria-label="Mehr" onClick=${() => setA({ value: a.value + inc(ex) })}>+</button></div></div>
      ${ex.load && html`<div class="half"><div class="amount kg"><button class="arrow" aria-label="Leichter" onClick=${() => setA({ kg: kgStep(ex, a.kg, -1) })}>−</button>
        <span class="big num">${num(a.kg, 2)}<span class="unit">kg</span></span>
        <button class="arrow" aria-label="Schwerer" onClick=${() => setA({ kg: kgStep(ex, a.kg, 1) })}>+</button></div></div>`}</div>
    <button class=${`go ${hit ? 'hit' : ''}`} key=${`go${hit}`} onClick=${() => { log(state, ex.id, a.value, a.kg); setHit(hit + 1); }}><span class="ring"></span>Eintragen</button>
    ${pick && html`<${Picker} onClose=${() => setPick(false)} onPick=${(v) => { setId(v); setPick(false); }} />`}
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
    ${ex.load && html`<label class="field">Gewicht in kg<input inputmode="decimal" value=${kg} onInput=${(e) => setKg(e.target.value)} /></label>`}
    <label class="field">Datum<input type="date" max=${dateKey()} value=${date} onInput=${(e) => setDate(e.target.value)} /></label>
    <label class="field">Uhrzeit<input type="time" value=${time} onInput=${(e) => setTime(e.target.value)} /></label>
    <button class="btn main" onClick=${save}>Speichern</button>
    <button class="btn danger" onClick=${() => { del('sets', rec.id); onClose(); toast('Satz gelöscht', { label: 'Rückgängig', run: () => put('sets', rec) }); }}>Satz löschen</button></div><//>`;
};

export const DayList = ({ sets, title }) => {
  const [edit, setEdit] = useState(null);
  const map = exercises();
  return html`<div class="card"><h2>${title}</h2>${blocks(sets).reverse().map((b) => html`<div style="margin-top:10px">
    <p class="small mute">${b.exact ? `${fmtTime(b.start)}${b.end - b.start > 6e4 ? ` bis ${fmtTime(b.end)}` : ''}` : 'ohne genaue Uhrzeit'} · ${b.kind === 'training' ? 'Training' : 'Snack'}</p>
    ${b.sets.map((s) => { const ex = map.get(s.ex); return html`<button class="set" style=${`--g:${ex ? colorOf(ex) : '#888'};width:100%;text-align:left`} onClick=${() => ex && setEdit(s)}><span class="chip"></span><span class="grow">${ex?.name || s.ex}</span><span class="num"><b>${fmtSet(s)}</b></span></button>`; })}</div>`)}
    ${edit && html`<${EditSet} rec=${edit} onClose=${() => setEdit(null)} />`}</div>`;
};

export const Today = ({ go }) => {
  const state = useStore(), map = exercises(), today = dateKey();
  const sets = state.sets.filter((s) => s.date === today).sort((a, b) => a.ts - b.ts);
  const week = useMemo(() => weekSummary(state, map, today), [state.sets, state.runs, state.custom, today]);
  const streak = useMemo(() => weekStreak(state, state.settings.goal, today), [state.sets, state.settings.goal, today]);
  const next = nextWorkout(state.plan, state.sessions);
  const doneToday = blocks(sets).some((b) => b.kind === 'training');
  // Snack-Vorschlag: die Übung, die am längsten zurückliegt
  const snack = SNACKS.filter((s) => map.has(s.ex)).map((s) => ({ ...s, at: lastSet(s.ex)?.ts || 0 })).sort((a, b) => a.at - b.at)[0];
  const st = nextTarget(map.get(snack.ex), lastDaySets(state.sets, snack.ex, today), weightsFor(map.get(snack.ex)));
  return html`<div>
    <div class="top"><div><p class="mute small">${fmtLong(today)}</p><h1>${sets.length ? `${sets.length} ${sets.length === 1 ? 'Satz' : 'Sätze'} heute` : 'Leere Stange'}</h1></div><button class="icon" aria-label="Einstellungen" onClick=${() => go('settings')}>⚙</button></div>
    <${Barbell} sets=${sets} />
    ${!sets.length && html`<p class="small mute" style="text-align:center">Jeder Satz legt eine Scheibe auf.</p>`}
    <${Logger} state=${state} />
    <div class="card row between"><div><h2>Diese Woche</h2><p class="small mute">${week.trainings} von ${state.settings.goal} Trainings, ${week.snacks} ${week.snacks === 1 ? 'Snack' : 'Snacks'}${week.km ? `, ${num(week.km)} km` : ''}${streak > 1 ? `. ${streak} Wochen in Folge` : ''}</p></div>
      <div class="dots">${Array.from({ length: Math.max(state.settings.goal, week.trainings) }, (_, i) => html`<span class=${`dot ${i < week.trainings ? 'on' : ''}`}>${i < week.trainings ? '✓' : ''}</span>`)}</div></div>
    ${state.session ? html`<div class="card stack"><h2>${state.session.name} läuft</h2><button class="btn main wide" onClick=${() => go('session')}>Weiter trainieren</button></div>`
    : html`<div class="card stack"><div><h2>${doneToday ? 'Nächstes Mal' : 'Als Nächstes'}: ${next.name}</h2><p class="small mute">etwa ${estimateMinutes(next, map)} Minuten, ${next.items.map((i) => map.get(i.ex)?.name).join(', ')}</p></div>
      ${!doneToday && html`<button class="btn main wide" onClick=${() => { begin(next); go('session'); }}>Training starten</button>`}</div>`}
    <div class="card row between"><div class="grow"><h2>${snack.name}</h2><p class="small mute">${map.get(snack.ex).name}, ${st.value} ${map.get(snack.ex).metric === 'secs' ? 'Sekunden' : 'Wdh.'}${st.kg ? ` mit ${num(st.kg, 2)} kg` : ''}</p></div><button class="btn" onClick=${() => log(state, snack.ex, st.value, st.kg)}>Gemacht</button></div>
    ${sets.length > 0 && html`<${DayList} sets=${sets} title="Heute eingetragen" />`}
    ${state.activities.filter((a) => a.date === today).map((a) => html`<div class="card">${a.name} ${a.detail}</div>`)}
  </div>`;
};

export const begin = (workout) => setKv('session', { id: newId(), plan: workout.id, name: workout.name, ts: Date.now(), items: workout.items.map((i) => ({ ...i })) });

const SessionItem = ({ state, session, item, idx, onLogged }) => {
  const ex = exercises().get(item.ex);
  const done = state.sets.filter((s) => s.session === session.id && s.item === idx).sort((a, b) => a.ts - b.ts);
  const target = useMemo(() => nextTarget(ex, lastDaySets(state.sets.filter((s) => s.session !== session.id), ex.id), weightsFor(ex)), [ex.id]);
  const [v, setV] = useState(target.value), [kg, setKg] = useState(target.kg ?? (ex.load === 'kettlebell' ? 12 : ex.load ? 8 : 0));
  const [swap, setSwap] = useState(false);
  const patch = (p) => setKv('session', { ...session, items: session.items.map((it, i) => (i === idx ? { ...it, ...p } : it)) });
  const full = done.length >= item.sets;
  return html`<div class="card stack tight" style=${`--g:${colorOf(ex)}`}>
    <div class="row between"><h2 class=${full ? 'done' : ''}>${ex.emoji} ${ex.name}</h2>${!done.length && html`<button class="link small" onClick=${() => setSwap(true)}>tauschen</button>`}</div>
    <p class="small mute">Ziel ${item.sets} × ${target.value}${ex.metric === 'secs' ? ' s' : ''}${target.kg ? ` mit ${num(target.kg, 2)} kg` : ''}${ex.side ? ' je Seite' : ''}. ${target.why}.</p>
    ${ex.tip && !done.length && html`<p class="small">${ex.tip}</p>`}
    ${done.map((s, i) => html`<div class="set"><span class="chip"></span><span class="grow">Satz ${i + 1}</span><b class="num">${fmtSet(s)}</b><button class="icon" aria-label=${`Satz ${i + 1} löschen`} onClick=${() => del('sets', s.id)}>×</button></div>`)}
    ${!full ? html`<div class="row" style="gap:4px"><button class="step" aria-label="Weniger" onClick=${() => setV(Math.max(1, v - inc(ex)))}>−</button><span class="num grow" style="text-align:center;font-size:24px;font-weight:600">${v}<span class="unit">${ex.metric === 'secs' ? 'Sek.' : 'Wdh.'}</span></span><button class="step" aria-label="Mehr" onClick=${() => setV(v + inc(ex))}>+</button>
      ${ex.load && html`<button class="step" aria-label="Leichter" onClick=${() => setKg(kgStep(ex, kg, -1))}>−</button><span class="num grow" style="text-align:center;font-size:24px;font-weight:600">${num(kg, 2)}<span class="unit">kg</span></span><button class="step" aria-label="Schwerer" onClick=${() => setKg(kgStep(ex, kg, 1))}>+</button>`}
      <button class="ok on" aria-label=${`Satz ${done.length + 1} eintragen`} onClick=${() => { log(state, ex.id, v, kg, { session: session.id, item: idx }); onLogged(); }}>✓</button></div>`
    : html`<button class="link small" style="justify-self:start" onClick=${() => patch({ sets: item.sets + 1 })}>noch ein Satz</button>`}
    ${swap && html`<${Picker} title="Übung tauschen" onClose=${() => setSwap(false)} onPick=${(id) => { patch({ ex: id }); setSwap(false); }} />`}
  </div>`;
};

export const Session = ({ go }) => {
  const state = useStore(), s = state.session;
  const [until, setUntil] = useState(0), [, tick] = useState();
  const [sum, setSum] = useState(null);
  useEffect(() => { const id = setInterval(() => tick({}), 500); return () => clearInterval(id); }, []);
  const left = Math.ceil((until - Date.now()) / 1000);
  useEffect(() => { if (until && left <= 0) { setUntil(0); buzz([120, 80, 120]); } }, [left <= 0, until]);
  if (sum) return html`<div style="text-align:center;padding-top:40px"><h1>Geschafft</h1><${Barbell} sets=${sum.sets} /><p>${sum.sets.length} Sätze in ${Math.max(1, Math.round(sum.duration / 60))} Minuten</p>
    <div class="stack" style="margin-top:24px"><button class="btn" onClick=${() => navigator.clipboard?.writeText(sum.text).then(() => toast('Text für Strava kopiert'), () => toast('Kopieren nicht möglich'))}>Text für Strava kopieren</button><button class="btn main" onClick=${() => go('home')}>Fertig</button></div></div>`;
  if (!s) return html`<div><${Back} title="Training" onBack=${() => go('plan')} /><p class="card">Gerade läuft kein Training.</p></div>`;
  const mine = state.sets.filter((x) => x.session === s.id).sort((a, b) => a.ts - b.ts);
  const end = async () => {
    if (mine.length) {
      const map = exercises(), duration = (mine.at(-1).ts - s.ts) / 1000;
      await put('sessions', { id: s.id, ts: s.ts, date: dateKey(s.ts), plan: s.plan, name: s.name, duration, note: '' });
      const by = new Map(); mine.forEach((x) => by.set(x.ex, [...(by.get(x.ex) || []), fmtSet(x)]));
      setSum({ sets: mine, duration, text: `${s.name}\n${[...by].map(([id, l]) => `${map.get(id).name}: ${l.join(', ')}`).join('\n')}` });
    } else go('plan');
    setKv('session', null);
  };
  return html`<div><${Back} title=${s.name} onBack=${() => go('home')}><span class="num mute">${fmtDur((Date.now() - s.ts) / 1000)}</span><//>
    ${!mine.length && html`<p class="warmup small" style="margin-top:12px"><b>Zwei Minuten warm werden:</b> Armkreisen, Hüftkreisen, zehn lockere Kniebeugen. Höre bei jedem Satz auf, wenn noch ein bis zwei saubere Wiederholungen gingen.</p>`}
    ${s.items.map((it, i) => html`<${SessionItem} key=${`${i}${it.ex}`} state=${state} session=${s} item=${it} idx=${i} onLogged=${() => setUntil(Date.now() + state.settings.rest * 1000)} />`)}
    ${left > 0 && html`<div class="timer row between"><span class="num">Pause ${fmtDur(left)}</span><button class="link" style="color:inherit" onClick=${() => setUntil(0)}>überspringen</button></div>`}
    <button class="btn main wide" style="margin-top:18px" onClick=${end}>${mine.length ? 'Training beenden' : 'Abbrechen'}</button></div>`;
};

const EditWorkout = ({ workout, onSave, onDelete, onClose }) => {
  const [w, setW] = useState(JSON.parse(JSON.stringify(workout)));
  const [add, setAdd] = useState(false);
  const map = exercises();
  const upd = (i, p) => setW({ ...w, items: w.items.map((it, j) => (j === i ? { ...it, ...p } : it)) });
  const swap = (i) => { const l = [...w.items]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; setW({ ...w, items: l }); };
  return html`<${Sheet} title="Einheit bearbeiten" onClose=${onClose}><div class="card stack"><label class="field">Name<input value=${w.name} onInput=${(e) => setW({ ...w, name: e.target.value })} /></label>
    ${w.items.map((it, i) => html`<div class="row" style="gap:2px"><span class="grow">${map.get(it.ex)?.name}</span><button class="step" aria-label="Weniger Sätze" onClick=${() => upd(i, { sets: Math.max(1, it.sets - 1) })}>−</button><b class="num">${it.sets}×</b><button class="step" aria-label="Mehr Sätze" onClick=${() => upd(i, { sets: Math.min(10, it.sets + 1) })}>+</button>${i > 0 && html`<button class="step" aria-label="Nach oben" onClick=${() => swap(i)}>↑</button>`}<button class="step" aria-label="Entfernen" onClick=${() => setW({ ...w, items: w.items.filter((_, j) => j !== i) })}>×</button></div>`)}
    <button class="btn" onClick=${() => setAdd(true)}>Übung hinzufügen</button><p class="small mute">etwa ${estimateMinutes(w, map)} Minuten</p>
    <button class="btn main" disabled=${!w.items.length || !w.name.trim()} onClick=${() => onSave(w)}>Speichern</button>${onDelete && html`<button class="btn danger" onClick=${onDelete}>Einheit löschen</button>`}</div>
    ${add && html`<${Picker} onClose=${() => setAdd(false)} onPick=${(id) => { setW({ ...w, items: [...w.items, { ex: id, sets: 3 }] }); setAdd(false); }} />`}<//>`;
};

export const Plan = ({ go }) => {
  const state = useStore(), map = exercises(), next = nextWorkout(state.plan, state.sessions);
  const [edit, setEdit] = useState(null);
  const save = (w) => { setKv('plan', state.plan.some((p) => p.id === w.id) ? state.plan.map((p) => (p.id === w.id ? w : p)) : [...state.plan, w]); setEdit(null); };
  return html`<div><h1>Trainingsplan</h1><p class="mute" style="margin-top:6px">Reihum, mit mindestens einem Tag Pause dazwischen.</p>
    ${state.session && html`<div class="card"><button class="btn main wide" onClick=${() => go('session')}>${state.session.name} fortsetzen</button></div>`}
    ${state.plan.map((w) => html`<div class="card"><div class="row between"><h2>${w.name}</h2><button class="icon" aria-label=${`${w.name} bearbeiten`} onClick=${() => setEdit(w)}>✎</button></div>
      ${w.items.map((i) => { const ex = map.get(i.ex); return ex && html`<div class="set" style=${`--g:${colorOf(ex)};min-height:36px`}><span class="chip"></span><span class="grow">${ex.name}</span><span class="mute num">${i.sets} × ${ex.lo}–${ex.hi}${ex.metric === 'secs' ? ' s' : ''}</span></div>`; })}
      ${!state.session && html`<button class=${`btn wide ${w.id === next.id ? 'main' : ''}`} style="margin-top:10px" onClick=${() => { begin(w); go('session'); }}>Starten, etwa ${estimateMinutes(w, map)} Minuten</button>`}</div>`)}
    <div class="stack" style="margin-top:16px"><button class="btn" onClick=${() => setEdit({ id: newId(), name: 'Neue Einheit', items: [] })}>Neue Einheit</button>
      <button class="link small" onClick=${() => confirm('Deinen Plan durch den Standardplan ersetzen?') && setKv('plan', DEFAULT_PLAN)}>Standardplan wiederherstellen</button></div>
    ${edit && html`<${EditWorkout} workout=${edit} onClose=${() => setEdit(null)} onSave=${save} onDelete=${state.plan.length > 1 && state.plan.some((p) => p.id === edit.id) && (() => { setKv('plan', state.plan.filter((p) => p.id !== edit.id)); setEdit(null); })} />`}</div>`;
};
