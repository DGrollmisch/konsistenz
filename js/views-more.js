import { useState, useMemo } from '../vendor/preact.js';
import { html, colorOf, fmtSet, toast, Seg, Back, Sheet, Picker, LineChart, Bars, GroupBars, Heat } from './ui.js';
import { useStore, exercises, put, del, setKv, setSettings, makeSet, importBackup, get } from './store.js';
import { inRange, volumeByGroup, gains, series, blocks, hourHistogram, weekSummary, weeksBetween, activeDays } from './stats.js';
import { dateKey, addDays, weekStart, fmtShort, fmtMid, fmtLong, fmtTime, fmtDur, fmtPace, num, daysBetween } from './dates.js';
import { splits, toGpx } from './geo.js';
import { makeBackup } from './migrate.js';
import { saveFile, isNative, pinWidget } from './native.js';
import * as rec from './run.js';
import * as ai from './ai.js';
import { DayList } from './views-train.js';

// ---------- Laufen
const Route = ({ points }) => {
  if (!points || points.length < 2) return null;
  const k = Math.cos((points[0].lat * Math.PI) / 180), xs = points.map((p) => p.lon * k), ys = points.map((p) => -p.lat);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, s = Math.max(w, h * 1.6, 1e-5);
  const P = (i) => [((xs[i] - x0 + (s - w) / 2) / s) * 300 + 10, ((ys[i] - y0 + (s / 1.6 - h) / 2) / s) * 300 + 10].map((n) => n.toFixed(1));
  return html`<svg viewBox="0 0 320 208" style="width:100%;display:block;background:var(--sunk);border-radius:16px" role="img" aria-label="Gelaufene Strecke"><path d=${points.map((p, i) => `${i && !p.brk ? 'L' : 'M'}${P(i).join(',')}`).join('')} fill="none" stroke="var(--chalk)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /><circle cx=${P(0)[0]} cy=${P(0)[1]} r="6" fill="#199e70" /><circle cx=${P(points.length - 1)[0]} cy=${P(points.length - 1)[1]} r="6" fill="#e5484d" /></svg>`;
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
  return html`<div><h1>Laufen</h1><button class="btn main wide" style="margin-top:16px;min-height:64px;font-size:20px" onClick=${rec.start}>Lauf starten</button>
    <p class="small mute" style="margin-top:10px">${isNative ? 'Die Aufzeichnung läuft auch mit ausgeschaltetem Bildschirm weiter.' : 'Im Browser muss der Bildschirm beim Laufen an bleiben. In der Android-App nicht.'}</p>
    ${runs.length > 0 && html`<div class="card"><h2>Kilometer pro Woche</h2><${Bars} data=${weeks} unit="km" every=${3} /></div>
    <div class="card"><h2>Läufe</h2>${runs.map((x) => html`<button class="opt" onClick=${() => setOpen(x)}><span class="grow" style="font-size:16px;width:auto">${fmtMid(x.date)}</span><b class="num">${num(x.distance / 1000, 2)} km</b><span class="mute num">${fmtPace(x.duration / (x.distance / 1000))}</span></button>`)}</div>`}
    ${open && html`<${RunDetail} run=${open} onClose=${() => setOpen(null)} />`}</div>`;
};

// ---------- Verlauf
const RANGES = [['28', '4 Wochen'], ['84', '3 Monate'], ['182', '6 Monate'], ['all', 'Alles']];
const AiReport = ({ r }) => { const map = exercises(), state = get(); const part = (t, l) => l.length > 0 && html`<h3 style="margin-top:12px">${t}</h3><ul>${l.map((x) => html`<li>${x}</li>`)}</ul>`;
  return html`<div style="margin-top:12px"><p><b>${r.fazit}</b></p>${part('Das geht voran', r.fortschritte)}${part('Daran hakt es', r.baustellen)}${part('Nächste Schritte', r.naechste_schritte)}
    ${r.grafiken.map((id) => { const ex = map.get(id); const s = series(inRange(state.sets, r.from, r.to), ex); return html`<h3 style="margin-top:16px">${ex.name}</h3><${LineChart} ...${s} color=${colorOf(ex)} />`; })}</div>`; };

export const Stats = ({ go }) => {
  const state = useStore(), map = exercises(), today = dateKey();
  const [range, setRange] = useState('84'), [exId, setEx] = useState(null), [busy, setBusy] = useState(false), [report, setReport] = useState(null), [err, setErr] = useState(null), [day, setDay] = useState('');
  const first = [...activeDays(state)].sort()[0] || today;
  const from = range === 'all' ? first : addDays(today, -range + 1);
  const d = useMemo(() => {
    const sets = inRange(state.sets, from, today), counts = {};
    sets.forEach((s) => { counts[s.ex] = (counts[s.ex] || 0) + 1; });
    const bl = blocks(sets), start = from > first ? from : first;
    return { sets, order: Object.entries(counts).filter(([id]) => map.has(id)).sort((a, b) => b[1] - a[1]).map(([id]) => id), bl, weeks: Math.max(1, (daysBetween(start, today) + 1) / 7), volume: volumeByGroup(sets, map), gains: gains(sets, map), hours: hourHistogram(sets),
      perWeek: weeksBetween(start, today).slice(-26).map((w) => ({ l: fmtShort(w), long: `Woche ab ${fmtShort(w)}`, v: inRange(sets, w, addDays(w, 6)).length })) };
  }, [state.sets, state.runs, state.custom, from, today]);
  const ex = map.get(d.order.includes(exId) ? exId : d.order[0]);
  const evaluate = async () => { setBusy(true); setErr(null); try { setReport(await ai.analyse(state, map, from, today)); } catch (e) { setErr(e.message); } setBusy(false); };
  const g = d.gains.filter((x) => Math.abs(x.pct) >= 1), train = d.bl.filter((b) => b.kind === 'training').length;
  return html`<div><h1>Verlauf</h1><${Seg} value=${range} options=${RANGES} onChange=${(v) => { setRange(v); setReport(null); }} />
    ${!d.sets.length ? html`<p class="card">In diesem Zeitraum gibt es noch keine Kraftsätze. Trag heute den ersten ein, dann füllt sich diese Seite.</p>` : html`
    <div class="card"><h2>Steigerungen</h2>${g.length ? g.slice(0, 6).map((x) => html`<div class="set"><span class=${x.pct > 0 ? 'good' : 'bad'} aria-hidden="true">${x.pct > 0 ? '▲' : '▼'}</span><span class="grow">${x.name}<span class="small mute num" style="display:block">${num(x.before)} auf ${num(x.after)} ${x.unit}, ${x.days} Tage</span></span><b class="num">${x.pct > 0 ? '+' : ''}${num(x.pct, 0)} %</b></div>`) : html`<p class="small mute" style="margin-top:6px">Dafür braucht es mindestens vier Trainingstage mit derselben Übung.</p>`}</div>
    <div class="card"><h2>Verlauf pro Übung</h2><label class="field" style="margin:8px 0"><span class="small">Übung</span><select value=${ex.id} onChange=${(e) => setEx(e.target.value)}>${d.order.map((id) => html`<option value=${id}>${map.get(id).name}</option>`)}</select></label>
      <p class="small mute">${series(d.sets, ex).label}</p><${LineChart} key=${ex.id + range} ...${series(d.sets, ex)} color=${colorOf(ex)} /></div>
    <div class="card"><h2>Sätze pro Woche und Muskel</h2><p class="small mute" style="margin-bottom:12px">Schnitt im Zeitraum. Der Strich ist das Ziel, Hilfsmuskeln zählen halb.</p><${GroupBars} volume=${d.volume} weeks=${d.weeks} /></div>
    <div class="card"><h2>Sätze pro Woche</h2><${Bars} data=${d.perWeek} unit="Sätze" every=${Math.ceil(d.perWeek.length / 5)} /></div>
    <div class="card"><h2>Wann du trainierst</h2><${Bars} data=${d.hours.map((v, h) => ({ l: h, long: `${h} bis ${h + 1} Uhr`, v }))} unit="Sätze" every=${6} /><p class="small mute">${train} Trainings am Stück, ${d.bl.length - train} kleine Snacks zwischendurch.</p></div>`}
    <div class="card"><h2>Kalender</h2><${Heat} sets=${state.sets} runs=${state.runs} /><label class="field" style="margin-top:12px">Tag ansehen<input type="date" max=${today} value=${day} onInput=${(e) => setDay(e.target.value)} /></label></div>
    ${day && (state.sets.some((s) => s.date === day) ? html`<${DayList} sets=${state.sets.filter((s) => s.date === day)} title=${fmtLong(day)} />` : html`<p class="card">Am ${fmtMid(day)} sind keine Sätze eingetragen.</p>`)}
    <div class="card"><h2>Auswertung von Claude</h2><p class="small mute" style="margin:6px 0 12px">Claude bekommt Summen und Bestwerte dieses Zeitraums, keine Strecken und keine Fotos.</p>
      ${ai.getKey() ? html`<button class="btn main wide" disabled=${busy || !d.sets.length} onClick=${evaluate}>${busy ? 'Claude liest deine Daten …' : 'Zeitraum auswerten'}</button>` : html`<button class="btn wide" onClick=${() => go('settings')}>API-Schlüssel hinterlegen</button>`}
      ${err && html`<p class="bad small" style="margin-top:10px">${err}</p>`}${report && html`<${AiReport} r=${report} />`}</div></div>`;
};

// ---------- Coach
export const Coach = ({ go }) => {
  const state = useStore(), map = exercises();
  const [text, setText] = useState(''), [draft, setDraft] = useState(null), [q, setQ] = useState(''), [ans, setAns] = useState(null), [busy, setBusy] = useState(null), [err, setErr] = useState(null);
  const run = async (kind, fn) => { setBusy(kind); setErr(null); try { await fn(); } catch (e) { setErr({ kind, text: e.message }); } setBusy(null); };
  const read = () => run('entry', async () => setDraft(await ai.parseEntry(text, map, state.settings.model)));
  const ask = (question) => run('ask', async () => { setAns(null); setAns(await ai.advise(state, map, question)); });
  const saveAll = () => {
    const now = Date.now();
    put('sets', draft.sets.map((s, i) => { const past = s.daysAgo > 0; const ts = past ? new Date(`${addDays(dateKey(), -s.daysAgo)}T12:00:00`).getTime() + i * 1000 : now - (draft.sets.length - 1 - i) * 1000; return makeSet(s.ex, Math.round(s.value), s.kg, { ts, exact: !past, src: 'ki' }); }));
    toast(`${draft.sets.length} ${draft.sets.length === 1 ? 'Satz' : 'Sätze'} eingetragen`); setDraft(null); setText('');
  };
  if (!ai.getKey()) return html`<div><h1>Coach</h1><div class="card stack"><p>Mit einem Claude-API-Schlüssel kannst du Sätze einfach hinschreiben oder diktieren und dir Rat zu deinem Plan holen. Alles andere in der App geht auch ohne.</p><button class="btn main" onClick=${() => go('settings')}>Schlüssel hinterlegen</button></div></div>`;
  return html`<div><h1>Coach</h1>
    <div class="card stack"><h2>Schnell eintragen</h2><textarea aria-label="Was hast du gemacht?" placeholder="3x12 Liegestütze, dann 4x15 Swings mit 16 kg" value=${text} onInput=${(e) => setText(e.target.value)}></textarea>
      ${!draft && html`<button class="btn main" disabled=${busy || !text.trim()} onClick=${read}>${busy === 'entry' ? 'Claude liest …' : 'Sätze erkennen'}</button>`}${err?.kind === 'entry' && html`<p class="bad small">${err.text}</p>`}
      ${draft && html`<div>${draft.sets.map((s, i) => { const ex = map.get(s.ex); return html`<div class="set" style=${`--g:${colorOf(ex)}`}><span class="chip"></span><span class="grow">${ex.name}${s.daysAgo > 0 && html`<span class="small mute"> am ${fmtShort(addDays(dateKey(), -s.daysAgo))}</span>`}</span><b class="num">${fmtSet({ [ex.metric]: s.value, kg: s.kg })}</b><button class="icon" aria-label="Entfernen" onClick=${() => setDraft({ ...draft, sets: draft.sets.filter((_, j) => j !== i) })}>×</button></div>`; })}
        ${draft.unclear.length > 0 && html`<p class="small mute">Nicht erkannt: ${draft.unclear.join('; ')}</p>`}</div>
        <button class="btn main" disabled=${!draft.sets.length} onClick=${saveAll}>${draft.sets.length} ${draft.sets.length === 1 ? 'Satz' : 'Sätze'} eintragen</button><button class="link" onClick=${() => setDraft(null)}>Text ändern</button>`}</div>
    <div class="card stack"><h2>Rat holen</h2>${['Passt mein Plan noch, oder soll ich etwas ändern?', 'Wie bringe ich mehr Rücken unter?', 'Was mache ich heute, wenn ich nur 10 Minuten habe?'].map((x) => html`<button class="btn" style="text-align:left;font-weight:500" disabled=${busy} onClick=${() => { setQ(x); ask(x); }}>${x}</button>`)}
      <textarea aria-label="Eigene Frage" placeholder="Eigene Frage" value=${q} onInput=${(e) => setQ(e.target.value)}></textarea><button class="btn main" disabled=${busy || !q.trim()} onClick=${() => ask(q)}>${busy === 'ask' ? 'Claude überlegt …' : 'Fragen'}</button>
      ${err?.kind === 'ask' && html`<p class="bad small">${err.text}</p>`}${ans && html`<p class="pre">${ans.text}</p>`}
      ${ans?.plan && html`<div class="warmup"><h3>Vorgeschlagener Plan</h3>${ans.plan.map((w) => html`<p class="small" style="margin-top:8px"><b>${w.name}:</b> ${w.items.map((i) => `${i.sets}× ${map.get(i.ex).name}`).join(', ')}</p>`)}</div>
        <button class="btn main" onClick=${() => { const old = state.plan; setKv('plan', ans.plan); setAns({ ...ans, plan: null }); toast('Neuer Plan übernommen', { label: 'Rückgängig', run: () => setKv('plan', old) }); }}>Plan übernehmen</button>`}</div></div>`;
};

// ---------- Einstellungen
const CheckIn = () => {
  const state = useStore(), id = weekStart(dateKey()), old = state.checkins.find((c) => c.id === id);
  const [d, setD] = useState(old || { id, weekStart: id, weight: '', waist: '', energy: 7, sleep: 7, motivation: 7, note: '', photoData: null }), [hist, setHist] = useState(false);
  const range = (k, l) => html`<label class="field"><span class="row between"><span>${l}</span><b class="num">${d[k]} von 10</b></span><input type="range" min="1" max="10" style="padding:0;accent-color:var(--chalk)" value=${d[k]} onInput=${(e) => setD({ ...d, [k]: +e.target.value })} /></label>`;
  const photo = (e) => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => setD({ ...d, photoData: r.result }); r.readAsDataURL(f); };
  return html`<div class="card stack"><h2>Wochen-Check-in</h2><div class="row"><label class="field grow">Gewicht in kg<input inputmode="decimal" value=${d.weight} onInput=${(e) => setD({ ...d, weight: e.target.value })} /></label><label class="field grow">Bauch in cm<input inputmode="decimal" value=${d.waist} onInput=${(e) => setD({ ...d, waist: e.target.value })} /></label></div>
    ${range('energy', 'Energie')}${range('sleep', 'Schlaf')}${range('motivation', 'Motivation')}
    <label class="field">Notiz<input value=${d.note} onInput=${(e) => setD({ ...d, note: e.target.value })} /></label><label class="field">Foto<input type="file" accept="image/*" onChange=${photo} /></label>${d.photoData && html`<img src=${d.photoData} alt="Foto dieser Woche" style="max-width:100%;border-radius:14px" />`}
    <button class="btn main" onClick=${() => { put('checkins', d); toast('Check-in gespeichert'); }}>Speichern</button>${state.checkins.length > 0 && html`<button class="link" onClick=${() => setHist(true)}>Frühere Check-ins</button>`}
    ${hist && html`<${Sheet} title="Check-ins" onClose=${() => setHist(false)}>${[...state.checkins].sort((a, b) => (a.id < b.id ? 1 : -1)).map((c) => html`<div class="card stack tight"><h3>Woche ab ${fmtShort(c.id)}</h3><p class="small mute">${[c.weight && `${c.weight} kg`, c.waist && `Bauch ${c.waist} cm`, `Energie ${c.energy}`, `Schlaf ${c.sleep}`, `Motivation ${c.motivation}`].filter(Boolean).join(', ')}</p>${c.note && html`<p>${c.note}</p>`}${c.photoData && html`<img src=${c.photoData} alt="" style="max-width:100%;border-radius:14px" />`}</div>`)}<//>`}</div>`;
};

const Weights = ({ kind, label }) => {
  const s = useStore().settings, [v, setV] = useState((s.weights[kind] || []).map((n) => num(n, 2)).join('; '));
  const save = () => { const l = [...new Set(v.split(/[;\s]+/).map((x) => parseFloat(x.replace(',', '.'))).filter((n) => n > 0 && n <= 300))].sort((a, b) => a - b); setSettings({ weights: { ...s.weights, [kind]: l } }); setV(l.map((n) => num(n, 2)).join('; ')); };
  return html`<label class="field">${label}<input placeholder="z. B. 8; 12; 16" value=${v} onInput=${(e) => setV(e.target.value)} onBlur=${save} /></label>`;
};

export const Settings = ({ go }) => {
  const state = useStore(), s = state.settings, map = exercises();
  const [key, setKey] = useState(ai.getKey()), [add, setAdd] = useState(false);
  const imp = async (e) => { const f = e.target.files[0]; if (!f) return; try { const r = await importBackup(await f.text()); toast(`Übernommen: ${r.sets} Sätze, ${r.runs} Läufe${r.skipped ? `. ${r.skipped} fehlerhafte Einträge ausgelassen` : ''}`); } catch (er) { toast(er.message); } e.target.value = ''; };
  const fav = (i) => { const l = [...s.favs]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; setSettings({ favs: l }); };
  return html`<div><${Back} title="Einstellungen" onBack=${() => go('home')} />
    ${isNative && html`<div class="card stack"><h2>Widget</h2><p class="small mute">Legt den Eintrager auf deinen Startbildschirm.</p><button class="btn main" onClick=${() => { if (!pinWidget()) toast('Bitte lange auf den Startbildschirm drücken und Widgets wählen.'); }}>Widget hinzufügen</button></div>`}
    <div class="card stack"><h2>Training</h2><label class="field">Trainings pro Woche<select value=${s.goal} onChange=${(e) => setSettings({ goal: +e.target.value })}>${[1, 2, 3, 4, 5, 6].map((n) => html`<option value=${n}>${n}</option>`)}</select></label>
      <label class="field">Pause zwischen Sätzen<select value=${s.rest} onChange=${(e) => setSettings({ rest: +e.target.value })}>${[45, 60, 75, 90, 120, 180].map((n) => html`<option value=${n}>${n} Sekunden</option>`)}</select></label>
      <${Weights} kind="dumbbell" label="Meine Hantelgewichte in kg" /><${Weights} kind="kettlebell" label="Meine Kettlebells in kg" /></div>
    <div class="card"><h2>Übungen im Schnelleintrag und Widget</h2>${s.favs.filter((id) => map.has(id)).map((id, i) => html`<div class="row" style="gap:2px"><span class="grow">${map.get(id).emoji} ${map.get(id).name}</span>${i > 0 && html`<button class="step" aria-label="Nach oben" onClick=${() => fav(s.favs.indexOf(id))}>↑</button>`}${s.favs.length > 1 && html`<button class="step" aria-label="Entfernen" onClick=${() => setSettings({ favs: s.favs.filter((f) => f !== id) })}>×</button>`}</div>`)}<button class="btn wide" style="margin-top:10px" onClick=${() => setAdd(true)}>Übung hinzufügen</button></div>
    <${CheckIn} />
    <div class="card stack"><h2>Claude</h2><label class="field">API-Schlüssel<input type="password" autocomplete="off" placeholder="sk-ant-…" value=${key} onInput=${(e) => setKey(e.target.value)} /></label><button class="btn main" onClick=${() => { ai.setKey(key.trim()); toast(key.trim() ? 'Schlüssel gespeichert' : 'Schlüssel entfernt'); }}>Schlüssel speichern</button>
      <label class="field">Modell<select value=${s.model} onChange=${(e) => setSettings({ model: e.target.value })}>${ai.MODELS.map(([v, l]) => html`<option value=${v}>${l}</option>`)}</select></label><p class="small mute">Der Schlüssel bleibt auf diesem Gerät und ist in keiner Sicherung enthalten.</p></div>
    <div class="card stack"><h2>Daten</h2><p class="small mute">${state.sets.length} Sätze, ${state.runs.length} Läufe, ${state.checkins.length} Check-ins. Alles liegt nur auf diesem Gerät.</p>
      <button class="btn main" onClick=${() => saveFile(`konsistenz_${dateKey()}.json`, 'application/json', makeBackup(state))}>Sicherung speichern</button>
      <label class="field">Sicherung einlesen (ergänzt, löscht nichts)<input type="file" accept=".json,application/json" onChange=${imp} /></label></div>
    <p class="small mute" style="text-align:center;margin-top:20px">Konsistenz 4.0</p>
    ${add && html`<${Picker} onClose=${() => setAdd(false)} onPick=${(id) => { if (!s.favs.includes(id)) setSettings({ favs: [...s.favs, id] }); setAdd(false); }} />`}</div>`;
};
