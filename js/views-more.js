import { useState, useMemo, useEffect, useRef } from '../vendor/preact.js';
import { html, I, TextField, Body, Thumb, fmtSet, toast, Seg, Back, Sheet, Picker, LineChart, Bars, MuscleList, Heat } from './ui.js';
import { EQUIPMENT, MUSCLES, gearText } from './catalog.js';
import { ExerciseSheet, MuscleInfo, Lessons } from './views-learn.js';
import { useStore, exercises, put, del, setKv, setSettings, makeSet, importBackup, get } from './store.js';
import { inRange, muscleLoad, heatOf, scores, gains, series, blocks, hourHistogram, weeksBetween, activeDays } from './stats.js';
import { dateKey, addDays, weekStart, fmtShort, fmtMid, fmtLong, fmtTime, fmtDur, fmtPace, num, daysBetween } from './dates.js';
import { splits, toGpx } from './geo.js';
import { makeBackup } from './migrate.js';
import { saveFile, isNative, pinWidget } from './native.js';
import * as rec from './run.js';
import { weightsOf, hasPlates } from './plates.js';
import { assess, proteinTarget } from './coach.js';
import * as ai from './ai.js';
import { DayList } from './views-train.js';

// ---------- Laufen
const Route = ({ points }) => {
  if (!points || points.length < 2) return null;
  const k = Math.cos((points[0].lat * Math.PI) / 180), xs = points.map((p) => p.lon * k), ys = points.map((p) => -p.lat);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, s = Math.max(w, h * 1.6, 1e-5);
  const P = (i) => [((xs[i] - x0 + (s - w) / 2) / s) * 300 + 10, ((ys[i] - y0 + (s / 1.6 - h) / 2) / s) * 300 + 10].map((n) => n.toFixed(1));
  return html`<svg viewBox="0 0 320 208" style="width:100%;display:block;background:var(--sunk);border-radius:16px" role="img" aria-label="Gelaufene Strecke"><path d=${points.map((p, i) => `${i && !p.brk ? 'L' : 'M'}${P(i).join(',')}`).join('')} fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /><circle cx=${P(0)[0]} cy=${P(0)[1]} r="6" fill="#a3a0a0" /><circle cx=${P(points.length - 1)[0]} cy=${P(points.length - 1)[1]} r="6" fill="#dc3b2f" /></svg>`;
};
const Stat = ({ l, v }) => html`<div><p class="small mute">${l}</p><p class="num" style="font-size:22px;font-weight:600">${v}</p></div>`;

const RunDetail = ({ run, onClose }) => {
  const sp = splits(run.points);
  return html`<${Sheet} title=${fmtLong(run.date)} onClose=${onClose}><div class="card stack"><p class="hero num">${num(run.distance / 1000, 2)}<span class="mute" style="font-size:22px"> km</span></p>
    <div class="three"><${Stat} l="Zeit" v=${fmtDur(run.duration)} /><${Stat} l="Pace pro km" v=${fmtPace(run.duration / (run.distance / 1000))} /><${Stat} l="Start" v=${fmtTime(run.ts)} /></div><${Route} points=${run.points} /></div>
    ${sp.length > 0 && html`<div class="card"><h2>Kilometerzeiten</h2><${Bars} unit="s" data=${sp.map((t, i) => ({ l: i + 1, long: `Kilometer ${i + 1}, ${fmtPace(t)}`, v: Math.round(t) }))} /></div>`}
    <div class="stack" style="margin-top:16px">${run.points.length > 1 && html`<button class="btn" onClick=${() => saveFile(`lauf_${run.date}.gpx`, 'application/gpx+xml', toGpx(run))}>GPX für Strava speichern</button>`}
    <button class="btn danger" onClick=${() => { del('runs', run.id); onClose(); toast('Lauf gelöscht', { label: 'Rückgängig', run: () => put('runs', run) }); }}>Lauf löschen</button></div><//>`;
};

export const Run = () => {
  const state = useStore(), r = rec.useRun(), [open, setOpen] = useState(null);
  const runs = [...state.runs].sort((a, b) => b.ts - a.ts), today = dateKey();
  const weeks = weeksBetween(addDays(today, -77), today).map((w) => ({ l: fmtShort(w), long: `Woche ab ${fmtShort(w)}`, v: inRange(runs, w, addDays(w, 6)).reduce((s, x) => s + x.distance / 1000, 0) }));
  if (r) {
    const t = rec.elapsed(r), km = r.distance / 1000, sp = splits(r.clean);
    return html`<div><h1>${r.status === 'active' ? 'Du läufst' : 'Pause'}</h1><div class="card stack"><p class="hero num">${num(km, 2)}<span class="mute" style="font-size:22px"> km</span></p>
      <div class="three"><${Stat} l="Zeit" v=${fmtDur(t)} /><${Stat} l="Pace pro km" v=${km > 0.05 ? fmtPace(t / km) : '–'} /><${Stat} l="Letzter km" v=${sp.length ? fmtPace(sp.at(-1)) : '–'} /></div>
      ${r.error && html`<p class="bad small">${r.error}</p>`}${!r.error && !r.clean.length && html`<p class="mute small">Suche GPS-Signal …</p>`}<${Route} points=${r.clean} /></div>
      <div class="stack" style="margin-top:16px">${r.status === 'active' ? html`<button class="btn main" onClick=${rec.pause}>Pause</button>` : html`<button class="btn main" onClick=${rec.resume}>Weiterlaufen</button><button class="btn" onClick=${async () => setOpen(await rec.finish())}>Beenden und speichern</button><button class="link" onClick=${() => confirm('Diesen Lauf verwerfen?') && rec.discard()}>Verwerfen</button>`}</div></div>`;
  }
  return html`<div><h1>Laufen</h1><button class="btn main wide" style="margin-top:14px" onClick=${rec.start}>Lauf starten</button>
    <p class="small mute" style="margin-top:10px">${isNative ? 'Die Aufzeichnung läuft auch mit ausgeschaltetem Bildschirm weiter.' : 'Im Browser muss der Bildschirm beim Laufen an bleiben. In der Android-App nicht.'}</p>
    ${runs.length > 0 && html`<div class="card"><h2>Kilometer pro Woche</h2><${Bars} data=${weeks} unit="km" every=${3} /></div>
    <div class="card"><h2>Läufe</h2>${runs.map((x) => html`<button class="opt" onClick=${() => setOpen(x)}><span class="grow" style="font-size:16px;width:auto">${fmtMid(x.date)}</span><b class="num">${num(x.distance / 1000, 2)} km</b><span class="mute num">${fmtPace(x.duration / (x.distance / 1000))}</span></button>`)}</div>`}
    ${open && html`<${RunDetail} run=${open} onClose=${() => setOpen(null)} />`}</div>`;
};

// ---------- Verlauf
const RANGES = [['7', 'Woche'], ['28', '4 Wochen'], ['84', '3 Monate'], ['all', 'Alles']];
const AiReport = ({ r }) => { const map = exercises(), state = get(); const part = (t, l) => l.length > 0 && html`<h3 style="margin-top:12px">${t}</h3><ul>${l.map((x) => html`<li>${x}</li>`)}</ul>`;
  return html`<div style="margin-top:12px"><p><b>${r.fazit}</b></p>${part('Das geht voran', r.fortschritte)}${part('Daran hakt es', r.baustellen)}${part('Nächste Schritte', r.naechste_schritte)}
    ${r.grafiken.map((id) => { const ex = map.get(id); const s = series(inRange(state.sets, r.from, r.to), ex); return html`<h3 style="margin-top:16px">${ex.name}</h3><${LineChart} ...${s} />`; })}</div>`; };

export const Stats = ({ go }) => {
  const state = useStore(), map = exercises(), today = dateKey();
  const [range, setRange] = useState('28'), [back, setBack] = useState(0), [exId, setEx] = useState(null), [busy, setBusy] = useState(false), [report, setReport] = useState(null), [err, setErr] = useState(null), [day, setDay] = useState(''), [sel, setSel] = useState(null), [info, setInfo] = useState(null);
  const first = [...activeDays(state)].sort()[0] || today, n = +range;
  const to = range === 'all' ? today : addDays(today, -n * back), from = range === 'all' ? first : addDays(to, -n + 1);
  const d = useMemo(() => {
    const sets = inRange(state.sets, from, to), counts = {};
    sets.forEach((s) => { counts[s.ex] = (counts[s.ex] || 0) + 1; });
    // Beginnt das Training mitten im Zeitraum, zählt der Schnitt erst ab dann
    const start = first > from && first <= to ? first : from, bl = blocks(sets), load = muscleLoad(state, map, start, to);
    return { sets, load, order: Object.entries(counts).filter(([id]) => map.has(id)).sort((a, b) => b[1] - a[1]).map(([id]) => id), bl, gains: gains(sets, map), hours: hourHistogram(sets),
      perWeek: weeksBetween(start, to).slice(-26).map((w) => ({ l: fmtShort(w), long: `Woche ab ${fmtShort(w)}`, v: inRange(sets, w, addDays(w, 6)).length })) };
  }, [state.sets, state.runs, state.custom, from, to]);
  const ex = map.get(d.order.includes(exId) ? exId : d.order[0]);
  const evaluate = async () => { setBusy(true); setErr(null); try { setReport(await ai.analyse(state, map, from, to)); } catch (e) { setErr(e.message); } setBusy(false); };
  const shift = (x) => { setBack(back + x); setReport(null); setSel(null); };
  const g = d.gains.filter((x) => Math.abs(x.pct) >= 1), train = d.bl.filter((b) => b.kind === 'training').length;
  const by = Object.entries(d.load).map(([k, v]) => [MUSCLES[k].name, v / MUSCLES[k].target]).sort((a, b) => b[1] - a[1]);
  return html`<div><h1>Verlauf</h1><${Seg} value=${range} options=${RANGES} onChange=${(v) => { setRange(v); setBack(0); setReport(null); setSel(null); }} />
    <div class="row between" style="margin:6px -12px 6px">${range !== 'all' ? html`<button class="icon" aria-label="Früherer Zeitraum" disabled=${from <= first} style=${from <= first ? 'opacity:.25' : ''} onClick=${() => shift(1)}><${I} n="back" /></button>` : html`<span></span>`}<span class="small">${fmtShort(from)} bis ${to === today ? 'heute' : fmtShort(to)}</span>${range !== 'all' ? html`<button class="icon" aria-label="Späterer Zeitraum" disabled=${!back} style=${back ? '' : 'opacity:.25'} onClick=${() => shift(-1)}><${I} n="next" /></button>` : html`<span></span>`}</div>
    <${Body} heat=${heatOf(d.load)} h=${300} sel=${sel} onPick=${(m) => setSel(sel === m ? null : m)} />
    ${(d.sets.length > 0 || inRange(state.runs, from, to).length > 0) && html`<p style="margin-top:14px">Am besten versorgt: <b>${by[0][0]}</b> und <b>${by[1][0]}</b>. Zu kurz kommen <b>${by.at(-1)[0]}</b> und <b>${by.at(-2)[0]}</b>.</p>`}
    <section class="sec"><h2>Sätze pro Woche</h2><p class="small mute">Schnitt im Zeitraum. Mitarbeitende Muskeln zählen anteilig, Laufen zählt etwas für die Beine. Das zeigt, wie viel du trainiert hast, nicht wie stark ein Muskel gewachsen ist.</p><${MuscleList} load=${d.load} sel=${sel} onPick=${(m) => setSel(sel === m ? null : m)} />${sel && html`<${MuscleInfo} m=${sel} load=${d.load} sets=${d.sets} onOpen=${setInfo} />`}</section>
    ${!d.sets.length ? html`<p class="card">In diesem Zeitraum gibt es keine Kraftsätze.</p>` : html`
    <section class="sec"><h2>Steigerungen</h2>${g.length ? g.slice(0, 6).map((x) => html`<button class="set" style="padding:8px 0" onClick=${() => setInfo(x.ex)}><span class="grow">${x.name}<span class="small mute num" style="display:block">${num(x.before)} auf ${num(x.after)} ${x.unit}, ${x.days} Tage</span></span><b class=${`num ${x.pct > 0 ? 'good' : 'bad'}`}>${x.pct > 0 ? '+' : ''}${num(x.pct, 0)} %</b></button>`) : html`<p class="small mute" style="margin-top:4px">Dafür braucht es mindestens vier Trainingstage mit derselben Übung.</p>`}</section>
    <section class="sec"><h2>Verlauf pro Übung</h2><label class="field" style="margin:8px 0"><select aria-label="Übung" value=${ex.id} onChange=${(e) => setEx(e.target.value)}>${d.order.map((id) => html`<option value=${id}>${map.get(id).name}</option>`)}</select></label>
      <p class="small mute">${series(d.sets, ex).label}</p><${LineChart} key=${ex.id + from} ...${series(d.sets, ex)} /></section>
    ${d.perWeek.length > 1 && html`<section class="sec"><h2>Alle Sätze je Woche</h2><${Bars} data=${d.perWeek} unit="Sätze" every=${Math.ceil(d.perWeek.length / 5)} /></section>`}
    <section class="sec"><h2>Wann du trainierst</h2><${Bars} data=${d.hours.map((v, h) => ({ l: h, long: `${h} bis ${h + 1} Uhr`, v }))} unit="Sätze" every=${6} /><p class="small mute">${train} ${train === 1 ? 'Training' : 'Trainings'} am Stück, ${d.bl.length - train} Snacks zwischendurch.</p></section>`}
    <section class="sec"><h2>Auswertung von Claude</h2><p class="small mute" style="margin:4px 0 12px">Claude bekommt Summen, Bestwerte und deine Rückmeldungen, keine Strecken und keine Fotos.</p>
      ${ai.getKey() ? html`<button class="btn wide" disabled=${busy || !d.sets.length} onClick=${evaluate}>${busy ? 'Claude liest deine Daten …' : 'Zeitraum auswerten'}</button>` : html`<button class="btn wide" onClick=${() => go('settings')}>API-Schlüssel hinterlegen</button>`}
      ${err && html`<p class="bad small" style="margin-top:10px">${err}</p>`}${report && html`<${AiReport} r=${report} />`}</section>
    <section class="sec"><h2>Kalender</h2><${Heat} sets=${state.sets} runs=${state.runs} /><label class="field" style="margin-top:12px">Tag ansehen<input type="date" max=${today} value=${day} onInput=${(e) => setDay(e.target.value)} /></label></section>
    ${day && (state.sets.some((s) => s.date === day) ? html`<${DayList} sets=${state.sets.filter((s) => s.date === day)} title=${fmtLong(day)} />` : html`<p class="card">Am ${fmtMid(day)} sind keine Sätze eingetragen.</p>`)}
    ${info && html`<${ExerciseSheet} id=${info} onClose=${() => setInfo(null)} />`}</div>`;
};

// ---------- Coach
// Eine Antwort des Coachs kann Sätze und einen Plan enthalten. Übernommen wird erst auf Tipp.
const Proposal = ({ m, onDone }) => {
  const state = useStore(), map = exercises();
  const addSets = () => {
    const now = Date.now(), n = m.sets.length;
    put('sets', m.sets.map((s, i) => { const past = s.daysAgo > 0; const day = past ? addDays(dateKey(m.ts), -s.daysAgo) : null; const ts = past ? new Date(`${day}T12:00:00`).getTime() + i * 1000 : now - (n - 1 - i) * 1000; return makeSet(s.ex, Math.round(s.value), s.kg, { ts, exact: !past, src: 'ki' }); }));
    onDone({ setsDone: true }); toast(`${n} ${n === 1 ? 'Satz' : 'Sätze'} eingetragen`);
  };
  const takePlan = () => { const old = state.plan, up = state.nextUp; setKv('plan', m.plan); setKv('nextUp', null); onDone({ planDone: true }); toast('Neuer Plan übernommen', { label: 'Rückgängig', run: () => { setKv('plan', old); setKv('nextUp', up); onDone({ planDone: false }); } }); };
  return html`<div>${m.sets?.length > 0 && html`<div class="offer">${m.sets.map((s) => { const ex = map.get(s.ex); return ex && html`<div class="row between small" style="min-height:30px"><span>${ex.name}${s.daysAgo > 0 && html`<span class="mute"> am ${fmtShort(addDays(dateKey(m.ts), -s.daysAgo))}</span>`}</span><b class="num">${fmtSet({ ex: s.ex, [ex.metric]: s.value, kg: s.kg })}</b></div>`; })}
      <button class="btn main wide" style="margin-top:8px" disabled=${m.setsDone} onClick=${addSets}>${m.setsDone ? 'Eingetragen' : 'Eintragen'}</button></div>`}
    ${m.plan && html`<div class="offer">${m.plan.map((w) => html`<h3 style="margin-top:10px">${w.name}</h3>${w.items.map((i) => { const ex = map.get(i.ex); return ex && html`<div class="row small" style="padding:6px 0"><${Thumb} ex=${ex} size=${36} /><span class="grow">${ex.name}<span class="mute" style="display:block">${i.why}</span></span><span class="num" style="text-align:right">${i.sets} × ${i.value}${ex.metric === 'secs' ? ' s' : ''}${ex.load && i.kg ? html`<span style="display:block">${gearText(ex, i.kg)}</span>` : ''}<span class="mute" style="display:block">${i.rest} s Pause</span></span></div>`; })}`)}
      <button class="btn main wide" style="margin-top:10px" disabled=${m.planDone} onClick=${takePlan}>${m.planDone ? 'Übernommen' : 'Plan übernehmen'}</button></div>`}</div>`;
};

const Chat = ({ first }) => {
  const state = useStore(), log = state.chat;
  const [text, setText] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(null), end = useRef(), auto = useRef(first);
  const send = async (t) => {
    if (!t.trim() || busy) return;
    const list = [...get().chat, { role: 'user', text: t.trim(), ts: Date.now() }].slice(-60);
    setKv('chat', list); setText(''); setBusy(true); setErr(null);
    try { const r = await ai.chat(get(), exercises(), list); setKv('chat', [...get().chat, { role: 'assistant', text: r.text, sets: r.sets, plan: r.plan, ts: Date.now() }]); }
    catch (e) { setErr(e.message); setKv('chat', get().chat.filter((m) => m !== list.at(-1))); setText(t); }
    setBusy(false);
  };
  useEffect(() => { if (auto.current) { send(auto.current); auto.current = null; } }, []);
  useEffect(() => { if (busy || (log.at(-1)?.role === 'assistant' && Date.now() - log.at(-1).ts < 3000)) end.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [log.length, busy]);
  const mark = (m) => (p) => setKv('chat', get().chat.map((x) => (x.ts === m.ts && x.role === m.role ? { ...x, ...p } : x)));
  const older = log.length > 6 ? log.slice(-6) : log, [all, setAll] = useState(false);
  return html`<section class="sec"><div class="row between"><h2>Frag deinen Coach</h2>${log.length > 0 && html`<button class="link small" onClick=${() => confirm('Gespräch löschen?') && setKv('chat', [])}>Neu beginnen</button>`}</div>
    ${log.length > 6 && !all && html`<button class="link small" onClick=${() => setAll(true)}>Frühere Nachrichten</button>`}
    <div class="chat">${(all ? log : older).map((m) => html`<div class=${`msg ${m.role}`} key=${m.ts + m.role}><p class="pre">${m.text}</p>${m.role === 'assistant' && html`<${Proposal} m=${m} onDone=${mark(m)} />`}</div>`)}${busy && html`<p class="msg assistant mute">Coach überlegt …</p>`}<span ref=${end}></span></div>
    ${!log.length && !busy && html`<div class="chips">${['Stell mir einen Trainingsplan zusammen', 'Wie schlage ich mich? Sei ehrlich.', 'Ich habe heute nur 10 Minuten', 'Ich habe 3x12 Liegestütze gemacht'].map((x) => html`<button onClick=${() => send(x)}>${x}</button>`)}</div>`}
    ${err && html`<p class="bad small" style="margin:8px 0">${err}</p>`}
    <form class="row" style="margin-top:12px;align-items:flex-end" onSubmit=${(e) => { e.preventDefault(); send(text); }}><textarea rows="1" style="min-height:48px" aria-label="Nachricht an den Coach" placeholder="Schreib dem Coach" value=${text} onInput=${(e) => setText(e.target.value)}></textarea><button class="ok" aria-label="Senden" disabled=${busy || !text.trim()} style=${busy || !text.trim() ? 'opacity:.4' : ''}><${I} n="lift" /></button></form></section>`;
};

export const Coach = ({ go, arg }) => {
  const state = useStore(), map = exercises();
  const sc = useMemo(() => scores(state, map), [state.sets, state.runs, state.settings.goal]);
  const co = useMemo(() => assess(state, map), [state.sets, state.sessions, state.plan, state.checkins, state.runs]), [info, setInfo] = useState(null), [check, setCheck] = useState(false);
  const checked = state.checkins.some((c) => c.id === weekStart(dateKey())), protein = proteinTarget(state);
  const kpi = (l, v, t) => html`<div><p class="score num">${v === null ? '–' : v}</p><h3>${l}</h3><p class="small mute">${t}</p></div>`;
  const head = html`<h1>Coach</h1><section style="margin-top:16px"><div class="three">${kpi('Konsistenz', sc.konsistenz, sc.konsistenz === null ? 'ab einer Woche Daten' : `${sc.trained} von ${sc.goal} Trainings`)}${kpi('Fortschritt', sc.fortschritt, sc.fortschritt === null ? 'ab vier Tagen je Übung' : 'Anteil der Übungen mit Steigerung')}${kpi('Balance', sc.balance, sc.balance === null ? 'ab einer Woche Daten' : 'wie gut alle Muskeln versorgt sind')}</div><p class="small mute" style="margin-top:10px">Letzte vier Wochen, je bis 100.</p></section>
    <section class="sec"><h2>${co.day.title}</h2><p style="margin-top:4px">${co.day.text}</p>${co.notes.map((n) => html`<div style="border-top:1px solid var(--line);margin-top:14px;padding-top:14px"><h3>${n.title}</h3><p class="mute" style="margin-top:2px">${n.text}</p>${n.ex && html`<button class="link small" onClick=${() => setInfo(n.ex)}>Übung ansehen</button>`}</div>`)}
      <div class="card row between"><div class="grow"><h3>${checked ? 'Check-in für diese Woche erledigt' : 'Check-in dieser Woche'}</h3><p class="small mute">${protein ? `Eiweiß: etwa ${protein} g am Tag` : 'Gewicht und Schlaf, eine Minute'}</p></div><button class="btn" onClick=${() => setCheck(true)}>${checked ? 'Ansehen' : 'Eintragen'}</button></div></section>
    ${check && html`<${CheckIn} onClose=${() => setCheck(false)} />`}${info && html`<${ExerciseSheet} id=${info} onClose=${() => setInfo(null)} />`}`;
  if (!ai.getKey()) return html`<div>${head}<div class="card stack"><p>Mit einem Claude-API-Schlüssel kannst du mit dem Coach chatten. Er stellt dir einen kompletten Plan mit Übungen, Sätzen, Gewichten und Pausen zusammen, bewertet deine Trainings und trägt Sätze aus deinen Nachrichten ein. Anleitungen, Muskelfigur und angepasste Vorgaben gehen auch ohne.</p><button class="btn main" onClick=${() => go('settings')}>Schlüssel hinterlegen</button></div><${Lessons} /></div>`;
  return html`<div>${arg ? html`<h1>Coach</h1><${Chat} first=${arg} />` : html`${head}<${Chat} />`}<${Lessons} /></div>`;
};

// ---------- Einstellungen
// Wöchentlich nur, was der Coach wirklich nutzt. Bauchumfang freiwillig und alle vier Wochen.
const CheckIn = ({ onClose }) => {
  const state = useStore(), today = dateKey(), id = weekStart(today), old = state.checkins.find((c) => c.id === id);
  const [d, setD] = useState(old || { id, weekStart: id, weight: '', waist: '', energy: 7, sleep: 7, motivation: 7, note: '' });
  const range = (k, l) => html`<label class="field"><span class="row between"><span>${l}</span><b class="num">${d[k]} von 10</b></span><input type="range" min="1" max="10" style="padding:0;accent-color:var(--ink)" value=${d[k]} onInput=${(e) => setD({ ...d, [k]: +e.target.value })} /></label>`;
  const lastWaist = state.checkins.filter((c) => c.waist && c.id !== id).map((c) => c.id).sort().at(-1), wait = lastWaist ? 28 - daysBetween(lastWaist, today) : 0;
  const save = () => { const w = parseFloat(String(d.weight).replace(',', '.')); if (d.weight && !(w > 30 && w < 300)) { toast('Bitte das Gewicht prüfen.'); return; } put('checkins', d); toast('Check-in gespeichert'); onClose(); };
  return html`<${Sheet} title="Wöchentlicher Check-in" onClose=${onClose}><div class="stack" style="margin-top:12px">
    <label class="field">Gewicht in kg<input inputmode="decimal" value=${d.weight} onInput=${(e) => setD({ ...d, weight: e.target.value })} /></label><p class="small mute">Am besten immer morgens vor dem Essen. Einzelne Ausschläge sind meist Wasser, der Verlauf zählt.</p>
    ${state.settings.waist && (wait > 0 && !d.waist ? html`<p class="small mute">Bauchumfang wieder in ${wait} Tagen. Öfter zu messen zeigt nur Schwankungen.</p>` : html`<label class="field">Bauchumfang in cm<input inputmode="decimal" value=${d.waist} onInput=${(e) => setD({ ...d, waist: e.target.value })} /></label><p class="small mute">Auf Höhe des Bauchnabels, locker ausgeatmet.</p>`)}
    ${range('sleep', 'Schlaf')}${range('energy', 'Energie')}${range('motivation', 'Motivation')}
    <label class="field">Notiz<input value=${d.note} onInput=${(e) => setD({ ...d, note: e.target.value })} /></label><button class="btn main" onClick=${save}>Speichern</button>
    <label class="row small" style="min-height:44px"><input type="checkbox" style="width:20px;height:20px;accent-color:var(--red)" checked=${!!state.settings.waist} onChange=${(e) => setSettings({ waist: e.target.checked })} />Bauchumfang alle vier Wochen mitmessen (freiwillig)</label></div>
    ${state.checkins.length > 0 && html`<section class="sec"><h2>Bisher</h2>${[...state.checkins].sort((a, b) => (a.id < b.id ? 1 : -1)).map((c) => html`<div style="border-top:1px solid var(--line);padding:12px 0"><h3>Woche ab ${fmtShort(c.id)}</h3><p class="small mute">${[c.weight && `${c.weight} kg`, c.waist && `Bauch ${c.waist} cm`, `Schlaf ${c.sleep}`, `Energie ${c.energy}`, `Motivation ${c.motivation}`].filter(Boolean).join(', ')}</p>${c.note && html`<p class="small">${c.note}</p>`}
      ${c.photoData && html`<img src=${c.photoData} alt="" style="max-width:100%;border-radius:12px;margin-top:8px" /><button class="link small" onClick=${() => confirm('Dieses Foto löschen?') && put('checkins', { ...c, photoData: null })}>Foto löschen</button>`}</div>`)}</section>`}<//>`;
};

const Profile = () => {
  const p = useStore().profile, set = (x) => setKv('profile', { ...get().profile, ...x }), year = +dateKey().slice(0, 4);
  const int = (v, lo, hi) => { const n = parseInt(v, 10); return n >= lo && n <= hi ? n : null; };
  return html`<div class="card stack"><h2>Über dich</h2><p class="small mute">Alles freiwillig. Bleibt auf dem Gerät und geht nur an Claude, wenn du ihn fragst.</p>
    <div class="row"><label class="field grow">Geburtsjahr<${TextField} inputmode="numeric" value=${p.born || ''} onSave=${(v) => set({ born: int(v, year - 100, year - 10) })} /></label><label class="field grow">Größe in cm<${TextField} inputmode="numeric" value=${p.height || ''} onSave=${(v) => set({ height: int(v, 120, 230) })} /></label></div>
    <label class="field">Erfahrung mit Krafttraining<select value=${p.level || ''} onChange=${(e) => set({ level: e.target.value })}><option value="">keine Angabe</option>${['Neu dabei', 'Früher trainiert, jetzt Wiedereinstieg', 'Seit über einem Jahr regelmäßig'].map((x) => html`<option>${x}</option>`)}</select></label>
    <label class="field">Beschwerden oder Verletzungen<${TextField} value=${p.limits || ''} placeholder="Keine, oder zum Beispiel: Knie rechts" onSave=${(v) => set({ limits: v.trim() })} /></label>
    <label class="field">Was willst du erreichen?<${TextField} value=${p.wish || ''} placeholder="Breiterer Rücken, 30 Liegestütze" onSave=${(v) => set({ wish: v.trim() })} /></label>
    <p class="small mute">Dein Gewicht trägst du im wöchentlichen Check-in beim Coach ein.</p></div>`;
};

const Weights = ({ kind, label }) => {
  const s = useStore().settings, [v, setV] = useState((s.weights[kind] || []).map((n) => num(n, 2)).join('; '));
  const save = () => { const l = [...new Set(v.split(/[;\s]+/).map((x) => parseFloat(x.replace(',', '.'))).filter((n) => n > 0 && n <= 300))].sort((a, b) => a - b); setSettings({ weights: { ...s.weights, [kind]: l } }); setV(l.map((n) => num(n, 2)).join('; ')); };
  return html`<label class="field">${label}<input placeholder="z. B. 8; 12; 16" value=${v} onInput=${(e) => setV(e.target.value)} onBlur=${save} /></label>`;
};

// Scheiben und leere Stangen. Daraus ergeben sich die Gewichte, die es wirklich gibt.
const Plates = () => {
  const s = useStore().settings, p = { bars: {}, stock: {}, ...s.plates };
  const val = (v, hi) => { const n = parseFloat(String(v).replace(',', '.')); return n >= 0 && n <= hi ? n : null; };
  const save = (fn) => setSettings({ plates: fn({ bars: {}, stock: {}, ...get().settings.plates }) });
  const bar = (k, v) => save((q) => ({ ...q, bars: { ...q.bars, [k]: val(v, 50) } })), stock = (k, v) => save((q) => ({ ...q, stock: { ...q.stock, [k]: val(v, 100) } }));
  const show = (l, ex) => { const w = weightsOf(s, ex); return hasPlates(s, ex.load) && w.length > 1 && html`<p class="small"><b>${l}:</b> ${w.map((n) => num(n, 2)).join(' · ')} kg</p>`; };
  const field = (l, v, f) => html`<label class="field grow">${l}<${TextField} inputmode="decimal" value=${String(v ?? '').replace('.', ',')} onSave=${f} /></label>`;
  return html`<div class="card stack"><h2>Stangen und Scheiben</h2><p class="small mute">Trag ein, was du hast. Dann schlägt dir der Coach nur Gewichte vor, die du stecken kannst, und sagt dir, welche Scheiben auf jede Seite kommen.</p>
    <div class="row" style="align-items:flex-end">${field('Leere Hantel in kg', p.bars.dumbbell, (v) => bar('dumbbell', v))}${s.equipment.includes('barbell') && field('Langhantel leer in kg', p.bars.barbell, (v) => bar('barbell', v))}</div>
    <p class="small mute">0 heißt: Das Gewicht der Stange zählt nicht mit.</p><p class="small mute">Wie viele Scheiben hast du insgesamt?</p><div class="row">${['1.25', '1.5', '2', '2.5'].map((k) => field(`${k.replace('.', ',')} kg`, p.stock[k], (v) => stock(k, v)))}</div>
    <p class="small mute">Nur Scheiben eintragen, die fest sitzen. Passen nicht alle auf die Stange, verringere die Anzahl.</p>
    ${show('Eine Hantel', { load: 'dumbbell', n: 1 })}${show('Zwei gleiche Hanteln, je', { load: 'dumbbell', n: 2 })}${s.equipment.includes('barbell') && show('Langhantel', { load: 'barbell', n: 1 })}</div>`;
};

export const Settings = ({ go }) => {
  const state = useStore(), s = state.settings, map = exercises();
  const [key, setKey] = useState(ai.getKey()), [add, setAdd] = useState(false), [look, setLook] = useState(null);
  const imp = async (e) => { const f = e.target.files[0]; if (!f) return; try { const r = await importBackup(await f.text()); toast(`Übernommen: ${r.sets} Sätze, ${r.runs} Läufe${r.skipped ? `. ${r.skipped} fehlerhafte Einträge ausgelassen` : ''}`); } catch (er) { toast(er.message); } e.target.value = ''; };
  const fav = (i) => { const l = [...s.favs]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; setSettings({ favs: l }); };
  return html`<div><${Back} title="Einstellungen" onBack=${() => go('home')} />
    ${isNative && html`<div class="card stack"><h2>Widget</h2><p class="small mute">Legt den Eintrager auf deinen Startbildschirm.</p><button class="btn main" onClick=${() => { if (!pinWidget()) toast('Bitte lange auf den Startbildschirm drücken und Widgets wählen.'); }}>Widget hinzufügen</button></div>`}
    <${Profile} />
    <div class="card stack"><h2>Training</h2><label class="field">Trainings pro Woche<select value=${s.goal} onChange=${(e) => setSettings({ goal: +e.target.value })}>${[1, 2, 3, 4, 5, 6].map((n) => html`<option value=${n}>${n}</option>`)}</select></label>
      <label class="field">Pause zwischen Sätzen<select value=${s.rest} onChange=${(e) => setSettings({ rest: +e.target.value })}>${[45, 60, 75, 90, 120, 180].map((n) => html`<option value=${n}>${n} Sekunden</option>`)}</select></label>
      <div class="field">Das habe ich zu Hause${Object.entries(EQUIPMENT).map(([k, l]) => html`<label class="row" style="min-height:40px;color:var(--ink);font-size:16px"><input type="checkbox" style="width:20px;height:20px;accent-color:var(--red)" checked=${s.equipment.includes(k)} onChange=${(e) => setSettings({ equipment: e.target.checked ? [...s.equipment, k] : s.equipment.filter((q) => q !== k) })} />${l}</label>`)}</div>
      ${!hasPlates(s, 'dumbbell') && html`<${Weights} kind="dumbbell" label="Mögliche Gewichte je Hantel in kg" />`}<${Weights} kind="kettlebell" label="Meine Kettlebells in kg" /></div>
    ${(s.equipment.includes('dumbbell') || s.equipment.includes('barbell')) && html`<${Plates} />`}
    <div class="card"><h2>Übungen im Schnelleintrag und Widget</h2>${s.favs.filter((id) => map.has(id)).map((id, i) => html`<div class="row" style="gap:2px"><span class="grow">${map.get(id).name}</span>${i > 0 && html`<button class="step" aria-label="Nach oben" onClick=${() => fav(s.favs.indexOf(id))}><${I} n="lift" /></button>`}${s.favs.length > 1 && html`<button class="step" aria-label="Entfernen" onClick=${() => setSettings({ favs: s.favs.filter((f) => f !== id) })}><${I} n="close" /></button>`}</div>`)}<button class="btn wide" style="margin-top:10px" onClick=${() => setAdd(true)}>Übung hinzufügen</button></div>
    <div class="card stack"><h2>Claude</h2><label class="field">API-Schlüssel<input type="password" autocomplete="off" placeholder="sk-ant-…" value=${key} onInput=${(e) => setKey(e.target.value)} /></label><button class="btn main" onClick=${() => { ai.setKey(key.trim()); toast(key.trim() ? 'Schlüssel gespeichert' : 'Schlüssel entfernt'); }}>Schlüssel speichern</button>
      <label class="field">Modell<select value=${s.model} onChange=${(e) => setSettings({ model: e.target.value })}>${ai.MODELS.map(([v, l]) => html`<option value=${v}>${l}</option>`)}</select></label><label class="row small" style="min-height:44px"><input type="checkbox" style="width:20px;height:20px;accent-color:var(--red)" checked=${s.autoReview !== false} onChange=${(e) => setSettings({ autoReview: e.target.checked })} />Nach jedem Training automatisch auswerten und den Plan anpassen</label><p class="small mute">Der Schlüssel bleibt auf diesem Gerät und ist in keiner Sicherung enthalten.</p></div>
    <div class="card stack"><h2>Daten</h2><p class="small mute">${state.sets.length} Sätze, ${state.runs.length} Läufe, ${state.checkins.length} Check-ins. Alles liegt nur auf diesem Gerät.</p>
      <button class="btn main" onClick=${() => saveFile(`konsistenz_${dateKey()}.json`, 'application/json', makeBackup(state))}>Sicherung speichern</button>
      <p class="small mute">Enthält alles: Verlauf, Plan, nächste Einheit, Gespräch mit dem Coach, Profil und Einstellungen. Nur den API-Schlüssel nicht.</p>
      <label class="field">Sicherung einlesen (ergänzt, löscht nichts)<input type="file" accept=".json,application/json" onChange=${imp} /></label></div>
    <p class="small mute" style="text-align:center;margin-top:20px">Konsistenz 4.8. Zeichnungen: Bryl Lim, <a href="https://github.com/bryllim/workout-guide" target="_blank" rel="noopener">Workout Guide</a>, teils nach Everkinetic, bearbeitet, <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>. Muskelfigur: Hicham Elabbassi, MIT.</p>
    ${look && html`<${ExerciseSheet} id=${look} onClose=${() => setLook(null)} />`}${add && html`<${Picker} onInfo=${setLook} onClose=${() => setAdd(false)} onPick=${(id) => { if (!s.favs.includes(id)) setSettings({ favs: [...s.favs, id] }); setAdd(false); }} />`}</div>`;
};
