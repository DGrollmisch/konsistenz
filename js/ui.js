import { html, useState, useEffect, useRef } from '../vendor/preact.js';
import { MUSCLES, FAMILIES, mainMuscle, musclesOf, images, usable, gearText, kgShort } from './catalog.js';
import { BODY } from './bodydata.js';
import { exercises, get, setKv, newId } from './store.js';
import { fmtShort, fmtMid, num, addDays, weekStart, dateKey } from './dates.js';

export { html };
export const RED = '#e8574b';
export const skin = (h) => `color-mix(in oklab, var(--red) ${Math.round(Math.max(0, Math.min(1, h || 0)) * 100)}%, var(--skin))`;

const PATHS = {
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', back: 'M15 5l-7 7 7 7', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', minus: 'M6 12h12', plus: 'M12 6v12M6 12h12',
  check: 'M5 12.5l4.5 4.5L19 7.5', close: 'M7 7l10 10M17 7L7 17', edit: 'M5 19l1-4L16 5l3 3L9 18zM14 7l3 3', next: 'M9 5l7 7-7 7', lift: 'M12 18V6M6 11l6-6 6 6',
  today: 'M4 10v4M7 7v10M17 7v10M20 10v4M7 12h10', plan: 'M5 7h14M5 12h14M5 17h9', run: 'M4 19c5 0 4-6 8-6s4-7 8-7M4 19h.01M20 6h.01', stats: 'M5 19v-6M12 19V5M19 19v-9', coach: 'M5 5h14v11h-8l-4 3.5V16H5z',
};
export const I = ({ n }) => html`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d=${PATHS[n]} /></svg>`;

// Textfeld mit eigenem Gedächtnis. Die Trainingsansicht zeichnet sich zweimal pro Sekunde neu;
// ein Feld, dessen Wert von außen kommt, würde dabei halb getippten Text verlieren.
// live: bei jedem Zeichen speichern, sonst beim Verlassen des Feldes oder der Ansicht
export const TextField = ({ value, onSave, live, area, ...props }) => {
  const [text, setText] = useState(value ?? ''), r = useRef({});
  r.current.save = onSave;
  useEffect(() => { if (!r.current.focus && !r.current.dirty) setText(value ?? ''); }, [value]);
  const commit = () => { if (!r.current.dirty) return; r.current.dirty = false; r.current.save(r.current.text); };
  useEffect(() => commit, []);
  const input = (e) => { r.current.text = e.target.value; r.current.dirty = true; setText(e.target.value); if (live) commit(); };
  const p = { ...props, value: text, onInput: input, onFocus: () => { r.current.focus = true; }, onBlur: () => { r.current.focus = false; commit(); } };
  return area ? html`<textarea ...${p}></textarea>` : html`<input ...${p} />`;
};

// ---- Muskelfigur. heat: Muskel -> 0 (blass) bis 1 (rot)
const Side = ({ view, heat, sel, onPick }) => html`<svg viewBox=${view === 'front' ? '60 90 604 1300' : '784 90 604 1300'} role="img" aria-label=${view === 'front' ? 'Körper von vorn' : 'Körper von hinten'}>
  ${Object.entries(BODY[view]).map(([m, ds]) => (MUSCLES[m]
    ? html`<g data-m=${m} class=${sel === m ? 'sel' : ''} onClick=${onPick && (() => onPick(m))}>${ds.map((d) => html`<path d=${d} style=${`fill:${skin(heat[m])}`} />`)}</g>`
    : html`<g fill=${m === 'haar' ? '#4b3f3a' : '#c2ab9e'}>${ds.map((d) => html`<path d=${d} />`)}</g>`))}</svg>`;
export const Body = ({ heat, view, h = 250, sel, onPick }) => html`<div class="body" style=${`--h:${h}px`}>${(view ? [view] : ['front', 'back']).map((v) => html`<${Side} view=${v} heat=${heat} sel=${sel} onPick=${onPick} />`)}</div>`;

export const Art = ({ src }) => html`<span class="art" style=${`--src:url(${new URL(src, document.baseURI).href})`}></span>`;
// Kleines Bild einer Übung. Ohne Zeichnung zeigt die Figur den Hauptmuskel.
export const Thumb = ({ ex, size = 44 }) => {
  const img = images(ex).at(-1), m = mainMuscle(ex);
  return html`<span class="thumb" style=${`width:${size}px;height:${size}px`} aria-hidden="true">${img ? html`<${Art} src=${img} />` : html`<${Body} heat=${ex?.m || {}} view=${m ? MUSCLES[m].view : 'front'} h=${size} />`}</span>`;
};
export const muscleText = (ex) => musclesOf(ex).filter(([, v]) => v >= 0.5).map(([k]) => MUSCLES[k].name).join(', ');
export const fmtSet = (s) => `${s.secs ? `${num(s.secs)} s` : num(s.reps)}${s.kg ? ` mit ${kgShort(exercises().get(s.ex), s.kg)}` : ''}`;

// Weiche Trennstellen für schmale Spalten
export const soft = (name) => name.replace(/(?<=[a-zäöüß]{4})(drücken|heben|stütze|curls|schritte|strecken|beuge|beugen|stütz)/g, '\u00AD$1');

// ---- Meldung mit optionaler Aktion
let showToast = () => {};
export const toast = (text, action) => showToast({ text, action, k: Math.random() });
export const Toast = () => {
  const [t, set] = useState(null);
  showToast = set;
  useEffect(() => { if (!t) return; const id = setTimeout(() => set(null), t.action ? 6000 : 3500); return () => clearTimeout(id); }, [t]);
  return t && html`<div class="toast" role="status" key=${t.k}><span>${t.text}</span>${t.action && html`<button onClick=${() => { t.action.run(); set(null); }}>${t.action.label}</button>`}</div>`;
};

export const Seg = ({ value, options, onChange }) => html`<div class="seg" role="group">${options.map(([v, l]) => html`<button class=${v === value ? 'on' : ''} aria-pressed=${v === value} onClick=${() => onChange(v)}>${l}</button>`)}</div>`;
export const Back = ({ title, onBack, children }) => html`<div class="head"><button class="icon" aria-label="Zurück" onClick=${onBack}><${I} n="back" /></button><h1 class="grow">${title}</h1>${children}</div>`;
export const Sheet = ({ title, onClose, children }) => html`<div class="sheet" role="dialog" aria-label=${title}><div><${Back} title=${title} onBack=${onClose} />${children}</div></div>`;

// ---- Übungsauswahl
export const Picker = ({ title = 'Übung wählen', onPick, onClose, onInfo }) => {
  const [q, setQ] = useState(''), [neu, setNeu] = useState(null);
  const eq = get().settings.equipment;
  const all = [...exercises().values()].filter((e) => usable(e, eq) && `${e.name} ${muscleText(e)}`.toLowerCase().includes(q.toLowerCase()));
  const save = () => {
    const name = neu.name.trim();
    if (!name) return;
    const secs = neu.metric === 'secs';
    const ex = { id: `c_${newId()}`, name, fam: 'Eigene', eq: null, load: neu.load.replace('2', '') || null, n: neu.load.endsWith('2') ? 2 : 1, m: { [neu.group]: 1 }, lo: secs ? 20 : 8, hi: secs ? 60 : 12, metric: neu.metric, side: false };
    setKv('custom', [...get().custom, ex]);
    onPick(ex.id);
  };
  return html`<${Sheet} title=${title} onClose=${onClose}>
    ${onInfo && html`<p class="small mute">Bild antippen für die Anleitung, Namen antippen zum Auswählen.</p>`}
    <input class="text" style="margin-top:10px" placeholder="Name oder Muskel suchen" aria-label="Übung suchen" value=${q} onInput=${(e) => setQ(e.target.value)} />
    ${FAMILIES.map((f) => { const l = all.filter((e) => e.fam === f); return l.length > 0 && html`<section class="sec"><h2>${f}</h2>${l.map((e) => html`<div class="opt"><button aria-label=${`Anleitung zu ${e.name}`} onClick=${() => (onInfo || onPick)(e.id)}><${Thumb} ex=${e} size=${52} /></button><button class="row grow" style="text-align:left;min-height:56px" onClick=${() => onPick(e.id)}><span class="grow">${e.name}<span class="small mute" style="display:block">${[gearText(e), muscleText(e)].filter(Boolean).join('. ')}</span></span></button></div>`)}</section>`; })}
    <div class="sec stack">${neu ? html`
      <label class="field">Name<input value=${neu.name} onInput=${(e) => setNeu({ ...neu, name: e.target.value })} /></label>
      <label class="field">Hauptmuskel<select value=${neu.group} onChange=${(e) => setNeu({ ...neu, group: e.target.value })}>${Object.entries(MUSCLES).map(([k, g]) => html`<option value=${k}>${g.name}</option>`)}</select></label>
      <label class="field">Gezählt wird<select value=${neu.metric} onChange=${(e) => setNeu({ ...neu, metric: e.target.value })}><option value="reps">Wiederholungen</option><option value="secs">Sekunden</option></select></label>
      <label class="field">Gewicht<select value=${neu.load} onChange=${(e) => setNeu({ ...neu, load: e.target.value })}><option value="">ohne</option><option value="dumbbell">eine Hantel</option><option value="dumbbell2">zwei Hanteln</option><option value="barbell">Langhantel</option><option value="kettlebell">Kettlebell</option></select></label>
      <button class="btn main" onClick=${save}>Übung anlegen</button>`
    : html`<button class="btn" onClick=${() => setNeu({ name: q, group: 'brust', metric: 'reps', load: '' })}>Eigene Übung anlegen</button>`}</div>
  <//>`;
};

// ---- Diagramme
const nice = (max) => { const p = 10 ** Math.floor(Math.log10(max || 1)); const s = [1, 2, 2.5, 5, 10].find((k) => k * p >= max / 3) * p; return s; };

export const LineChart = ({ points, unit, color = RED }) => {
  const [hot, setHot] = useState(null);
  const ref = useRef();
  if (!points.length) return html`<p class="mute small">Noch keine Einträge in diesem Zeitraum.</p>`;
  const W = 340, H = 170, L = 34, R = 44, B = 22, T = 12;
  const ys = points.map((p) => p.score);
  const lo0 = Math.min(...ys), hi0 = Math.max(...ys);
  const step = nice((hi0 - lo0) * 1.3 || hi0 / 2);
  const lo = Math.max(0, Math.floor((lo0 - step * 0.2) / step) * step), hi = Math.max(lo + step, Math.ceil(hi0 / step) * step);
  const t0 = Date.parse(points[0].date), t1 = Date.parse(points.at(-1).date);
  const X = (p) => (t1 === t0 ? (L + W - R) / 2 : L + ((Date.parse(p.date) - t0) / (t1 - t0)) * (W - R - L));
  const Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const ticks = []; for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(v);
  const move = (e) => {
    const r = ref.current.getBoundingClientRect(); const x = ((e.clientX - r.left) / r.width) * W;
    setHot(points.reduce((b, p) => (Math.abs(X(p) - x) < Math.abs(X(b) - x) ? p : b)));
  };
  const last = points.at(-1), show = hot || last;
  return html`<div>
    <p class="tip small num"><b>${num(show.score)} ${unit}</b> <span class="mute">am ${fmtMid(show.date)}, ${show.sets} ${show.sets === 1 ? 'Satz' : 'Sätze'}${show.kg ? `, bis ${num(show.kg, 2)} kg` : ''}</span></p>
    <svg ref=${ref} viewBox=${`0 0 ${W} ${H}`} style="width:100%;display:block;touch-action:pan-y" role="img" aria-label=${`Verlauf von ${num(points[0].score)} auf ${num(last.score)} ${unit}`} onPointerMove=${move} onPointerDown=${move} onPointerLeave=${() => setHot(null)}>
      ${ticks.map((v) => html`<line x1=${L} x2=${W - R + 6} y1=${Y(v)} y2=${Y(v)} stroke="#35353a" /><text x=${L - 6} y=${Y(v) + 4} text-anchor="end" font-size="11" fill="#a3a0a0">${num(v)}</text>`)}
      ${hot && html`<line x1=${X(hot)} x2=${X(hot)} y1=${T} y2=${H - B} stroke="#a3a0a0" />`}
      <polyline points=${points.map((p) => `${X(p)},${Y(p.score)}`).join(' ')} fill="none" stroke=${color} stroke-width="2" stroke-linejoin="round" />
      ${(points.length <= 16 ? points : [show]).map((p) => html`<circle cx=${X(p)} cy=${Y(p.score)} r=${p === show ? 5.5 : 4} fill=${color} stroke="#1e1e21" stroke-width="2" />`)}
      <text x=${X(last) + 9} y=${Y(last.score) + 4} font-size="12" fill="#f4f1ee">${num(last.score)}</text>
      <text x=${L} y=${H - 5} font-size="11" fill="#a3a0a0">${fmtShort(points[0].date)}</text>
      ${t1 > t0 && html`<text x=${W - R} y=${H - 5} font-size="11" text-anchor="end" fill="#a3a0a0">${fmtShort(last.date)}</text>`}
    </svg></div>`;
};

export const Bars = ({ data, unit, color = '#a3a0a0', every = 1 }) => {
  const [hot, setHot] = useState(null);
  const max = Math.max(...data.map((d) => d.v), 1), W = 340, H = 120, bw = W / data.length;
  const s = data[hot ?? data.reduce((b, d, i) => (d.v > data[b].v ? i : b), 0)];
  return html`<div><p class="tip small num"><b>${num(s.v)} ${unit}</b> <span class="mute">${s.long || s.l}${hot === null ? ', Höchstwert' : ''}</span></p>
    <svg viewBox=${`0 0 ${W} ${H}`} style="width:100%;display:block" role="img" aria-label=${data.map((d) => `${d.long || d.l}: ${num(d.v)}`).join(', ')} onPointerLeave=${() => setHot(null)}>
      <line x1="0" x2=${W} y1=${H - 20} y2=${H - 20} stroke="#35353a" />
      ${data.map((d, i) => { const h = (d.v / max) * (H - 30), w = Math.min(24, bw - 2), x = i * bw + (bw - w) / 2, r = Math.min(4, w / 2, h);
        return html`<g onPointerEnter=${() => setHot(i)} onPointerDown=${() => setHot(i)}><rect x=${i * bw} y="0" width=${bw} height=${H} fill="transparent" />
          ${h > 0 && html`<path d=${`M${x},${H - 20}v${-(h - r)}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}v${h - r}z`} fill=${color} opacity=${hot === null || hot === i ? 1 : 0.5} />`}
          ${i % every === 0 && html`<text x=${i * bw + bw / 2} y=${H - 5} text-anchor="middle" font-size="11" fill="#a3a0a0">${d.l}</text>`}</g>`; })}
    </svg></div>`;
};

// Rangliste der Muskeln, am besten versorgte zuerst
export const MuscleList = ({ load, onPick, sel }) => html`<div>${Object.entries(load).sort((a, b) => b[1] / MUSCLES[b[0]].target - a[1] / MUSCLES[a[0]].target).map(([k, v]) => { const h = Math.min(1, v / MUSCLES[k].target);
  return html`<button class="set" aria-expanded=${sel === k} onClick=${() => onPick(k)}><span class="small" style="width:140px">${MUSCLES[k].name}</span><span class="bar grow"><span style=${`width:${h * 100}%;background:${skin(h)}`}></span></span><span class="small num mute" style="width:74px;text-align:right;white-space:nowrap"><b style="color:var(--ink)">${num(v)}</b> von ${MUSCLES[k].target}</span></button>`; })}</div>`;

// Kalender: eine Farbe, kräftiger = mehr Sätze
export const Heat = ({ sets, runs, weeks = 16 }) => {
  const today = dateKey(), start = addDays(weekStart(today), -7 * (weeks - 1));
  const [hot, setHot] = useState(today);
  const n = {}, r = {};
  sets.forEach((s) => { n[s.date] = (n[s.date] || 0) + 1; });
  runs.forEach((x) => { r[x.date] = (r[x.date] || 0) + x.distance / 1000; });
  const lvl = (k) => { const v = (n[k] || 0) + (r[k] ? 6 : 0); return v ? 25 + 75 * Math.min(1, v / 18) : 0; };
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));
  return html`<div class="stack tight"><p class="tip small"><b>${fmtMid(hot)}</b> <span class="mute">${n[hot] || 0} Sätze${r[hot] ? `, ${num(r[hot])} km gelaufen` : ''}</span></p>
    <div class="heat" role="img" aria-label=${`Trainingskalender der letzten ${weeks} Wochen`}>${days.map((k) => html`<i class=${k === today ? 'today' : ''} style=${k > today ? 'visibility:hidden' : lvl(k) ? `background:color-mix(in srgb, var(--red) ${lvl(k)}%, var(--sunk))` : ''} onPointerEnter=${() => setHot(k)} onPointerDown=${() => setHot(k)}></i>`)}</div>
    <div class="row between small mute"><span>${fmtShort(start)}</span><span>heute</span></div></div>`;
};
