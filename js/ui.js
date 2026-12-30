import { html, useState, useEffect, useRef } from '../vendor/preact.js';
import { GROUPS, mainGroup, FAMILIES } from './catalog.js';
import { exercises, get, setKv, newId } from './store.js';
import { fmtShort, fmtMid, num, addDays, weekStart, dateKey } from './dates.js';
import { credit } from './stats.js';

export { html };
export const colorOf = (ex) => GROUPS[mainGroup(ex)].color;
export const fmtSet = (s) => `${s.secs ? `${num(s.secs)} s` : num(s.reps)}${s.kg ? ` × ${num(s.kg, 2)} kg` : ''}`;

// Weiche Trennstellen für schmale Spalten
export const soft = (name) => name.replace(/(?<=[a-zäöüß]{4})(drücken|heben|stütze|curls|schritte)/g, '\u00AD$1');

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
export const Back = ({ title, onBack, children }) => html`<div class="row"><button class="icon" aria-label="Zurück" onClick=${onBack}>←</button><h1 class="grow" style="font-size:24px">${title}</h1>${children}</div>`;
export const Sheet = ({ title, onClose, children }) => html`<div class="sheet" role="dialog" aria-label=${title}><div><${Back} title=${title} onBack=${onClose} />${children}</div></div>`;

// ---- Langhantel: jeder Satz des Tages legt eine Scheibe auf
export const Barbell = ({ sets }) => {
  const map = exercises();
  const shown = sets.slice(-15);
  const w = Math.min(15, 118 / Math.max(shown.length, 1));
  return html`<svg class="barbell" viewBox="0 0 360 116" role="img" aria-label=${`${sets.length} Sätze heute`}>
    <rect x="6" y="55" width="348" height="6" rx="3" fill="#79849a" />
    ${[-1, 1].map((d) => html`<rect x=${180 + d * 46 - 4} y="46" width="8" height="24" rx="3" fill="#a9b1c0" />`)}
    ${shown.map((s, i) => {
      const ex = map.get(s.ex);
      const h = 46 + 58 * credit(s, ex);
      return [-1, 1].map((d) => html`<rect class="plate" key=${s.id + d} style=${`--from:${d * 60}px`} x=${180 + d * (53 + i * w) - (d < 0 ? w - 2 : 0)} y=${58 - h / 2} width=${w - 2} height=${h} rx="4" fill=${colorOf(ex)} />`);
    })}
  </svg>`;
};

// ---- Übungsauswahl
export const Picker = ({ title = 'Übung wählen', onPick, onClose }) => {
  const [q, setQ] = useState('');
  const [neu, setNeu] = useState(null);
  const all = [...exercises().values()].filter((e) => e.name.toLowerCase().includes(q.toLowerCase()));
  const save = () => {
    const name = neu.name.trim();
    if (!name) return;
    const secs = neu.metric === 'secs';
    const ex = { id: `c_${newId()}`, name, emoji: '⭐', fam: 'Eigene', load: neu.load || null, m: { [neu.group]: 1 }, lo: secs ? 20 : 8, hi: secs ? 60 : 12, metric: neu.metric, side: false };
    setKv('custom', [...get().custom, ex]);
    onPick(ex.id);
  };
  return html`<${Sheet} title=${title} onClose=${onClose}>
    <input class="text" style="margin-top:12px" placeholder="Suchen" aria-label="Übung suchen" value=${q} onInput=${(e) => setQ(e.target.value)} />
    ${FAMILIES.map((f) => { const l = all.filter((e) => e.fam === f); return l.length > 0 && html`<div class="card"><h2>${f}</h2>${l.map((e) => html`<button class="opt" onClick=${() => onPick(e.id)}><span>${e.emoji}</span><span class="grow">${e.name}</span><span class="small mute">${GROUPS[mainGroup(e)].name}</span></button>`)}</div>`; })}
    <div class="card stack">${neu ? html`
      <label class="field">Name<input value=${neu.name} onInput=${(e) => setNeu({ ...neu, name: e.target.value })} /></label>
      <label class="field">Muskelgruppe<select value=${neu.group} onChange=${(e) => setNeu({ ...neu, group: e.target.value })}>${Object.entries(GROUPS).map(([k, g]) => html`<option value=${k}>${g.name}</option>`)}</select></label>
      <label class="field">Gezählt wird<select value=${neu.metric} onChange=${(e) => setNeu({ ...neu, metric: e.target.value })}><option value="reps">Wiederholungen</option><option value="secs">Sekunden</option></select></label>
      <label class="field">Gewicht<select value=${neu.load} onChange=${(e) => setNeu({ ...neu, load: e.target.value })}><option value="">ohne</option><option value="dumbbell">Hantel</option><option value="kettlebell">Kettlebell</option></select></label>
      <button class="btn main" onClick=${save}>Übung anlegen</button>`
    : html`<button class="btn" onClick=${() => setNeu({ name: q, group: 'ruecken', metric: 'reps', load: '' })}>Eigene Übung anlegen</button>`}</div>
  <//>`;
};

// ---- Diagramme
const nice = (max) => { const p = 10 ** Math.floor(Math.log10(max || 1)); const s = [1, 2, 2.5, 5, 10].find((k) => k * p >= max / 3) * p; return s; };

export const LineChart = ({ points, unit, color }) => {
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
      ${ticks.map((v) => html`<line x1=${L} x2=${W - R + 6} y1=${Y(v)} y2=${Y(v)} stroke="#303848" /><text x=${L - 6} y=${Y(v) + 4} text-anchor="end" font-size="11" fill="#a9b1c0">${num(v)}</text>`)}
      ${hot && html`<line x1=${X(hot)} x2=${X(hot)} y1=${T} y2=${H - B} stroke="#a9b1c0" />`}
      <polyline points=${points.map((p) => `${X(p)},${Y(p.score)}`).join(' ')} fill="none" stroke=${color} stroke-width="2" stroke-linejoin="round" />
      ${(points.length <= 16 ? points : [show]).map((p) => html`<circle cx=${X(p)} cy=${Y(p.score)} r=${p === show ? 5.5 : 4} fill=${color} stroke="#1f2530" stroke-width="2" />`)}
      <text x=${X(last) + 9} y=${Y(last.score) + 4} font-size="12" fill="#f7f0e1">${num(last.score)}</text>
      <text x=${L} y=${H - 5} font-size="11" fill="#a9b1c0">${fmtShort(points[0].date)}</text>
      ${t1 > t0 && html`<text x=${W - R} y=${H - 5} font-size="11" text-anchor="end" fill="#a9b1c0">${fmtShort(last.date)}</text>`}
    </svg></div>`;
};

export const Bars = ({ data, unit, color = '#a9b1c0', every = 1 }) => {
  const [hot, setHot] = useState(null);
  const max = Math.max(...data.map((d) => d.v), 1), W = 340, H = 120, bw = W / data.length;
  const s = data[hot ?? data.reduce((b, d, i) => (d.v > data[b].v ? i : b), 0)];
  return html`<div><p class="tip small num"><b>${num(s.v)} ${unit}</b> <span class="mute">${s.long || s.l}${hot === null ? ', Höchstwert' : ''}</span></p>
    <svg viewBox=${`0 0 ${W} ${H}`} style="width:100%;display:block" role="img" aria-label=${data.map((d) => `${d.long || d.l}: ${num(d.v)}`).join(', ')} onPointerLeave=${() => setHot(null)}>
      <line x1="0" x2=${W} y1=${H - 20} y2=${H - 20} stroke="#303848" />
      ${data.map((d, i) => { const h = (d.v / max) * (H - 30), w = Math.min(24, bw - 2), x = i * bw + (bw - w) / 2, r = Math.min(4, w / 2, h);
        return html`<g onPointerEnter=${() => setHot(i)} onPointerDown=${() => setHot(i)}><rect x=${i * bw} y="0" width=${bw} height=${H} fill="transparent" />
          ${h > 0 && html`<path d=${`M${x},${H - 20}v${-(h - r)}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}v${h - r}z`} fill=${color} opacity=${hot === null || hot === i ? 1 : 0.5} />`}
          ${i % every === 0 && html`<text x=${i * bw + bw / 2} y=${H - 5} text-anchor="middle" font-size="11" fill="#a9b1c0">${d.l}</text>`}</g>`; })}
    </svg></div>`;
};

export const GroupBars = ({ volume, weeks = 1 }) => html`<div class="stack">${Object.entries(GROUPS).map(([k, g]) => {
  const v = volume[k] / weeks, max = Math.max(g.target * 1.5, v);
  return html`<div class="stack tight" style=${`--g:${g.color}`}><div class="row between small"><span>${g.name}</span><span class="num"><b>${num(v)}</b> <span class="mute">von ${g.target}</span></span></div>
    <div class="bar"><span style=${`width:${(v / max) * 100}%`}></span><em style=${`left:${(g.target / max) * 100}%`}></em></div></div>`;
})}</div>`;

// Kalender: eine Farbe, heller = mehr Sätze
export const Heat = ({ sets, runs, weeks = 16 }) => {
  const today = dateKey(), start = addDays(weekStart(today), -7 * (weeks - 1));
  const [hot, setHot] = useState(today);
  const n = {}, r = {};
  sets.forEach((s) => { n[s.date] = (n[s.date] || 0) + 1; });
  runs.forEach((x) => { r[x.date] = (r[x.date] || 0) + x.distance / 1000; });
  const lvl = (k) => { const v = (n[k] || 0) + (r[k] ? 6 : 0); return v ? 25 + 75 * Math.min(1, v / 18) : 0; };
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));
  return html`<div class="stack tight"><p class="tip small"><b>${fmtMid(hot)}</b> <span class="mute">${n[hot] || 0} Sätze${r[hot] ? `, ${num(r[hot])} km gelaufen` : ''}</span></p>
    <div class="heat" role="img" aria-label=${`Trainingskalender der letzten ${weeks} Wochen`}>${days.map((k) => html`<i class=${k === today ? 'today' : ''} style=${k > today ? 'visibility:hidden' : lvl(k) ? `background:color-mix(in srgb, var(--chalk) ${lvl(k)}%, var(--sunk))` : ''} onPointerEnter=${() => setHot(k)} onPointerDown=${() => setHot(k)}></i>`)}</div>
    <div class="row between small mute"><span>${fmtShort(start)}</span><span>heute</span></div></div>`;
};
