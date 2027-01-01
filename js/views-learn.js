import { useState } from '../vendor/preact.js';
import { html, I, Body, Art, Thumb, Sheet, LineChart, muscleText, fmtSet } from './ui.js';
import { CATALOG, MUSCLES, EQUIPMENT, images, musclesOf, usable, gearText } from './catalog.js';
import { GUIDE, LESSONS } from './guide.js';
import { get, exercises, useStore } from './store.js';
import { saveNote } from './review.js';
import { fmtMid } from './dates.js';
import { series } from './stats.js';

// Anleitung, Muskeln, Varianten und eigener Verlauf einer Übung
export const ExerciseSheet = ({ id, onClose, onSwap, onAll }) => {
  const [other, setOther] = useState(null), [note, setNote] = useState('');
  useStore();
  const ex = exercises().get(id), g = GUIDE[id], img = images(ex), state = get();
  const s = series(state.sets, ex);
  const family = CATALOG.filter((e) => e.fam === ex.fam && e.id !== id && usable(e, state.settings.equipment));
  const near = [['Leichter', ex.down], ['Schwerer', ex.up]].filter(([, v]) => v);
  return html`<${Sheet} title=${ex.name} onClose=${onClose}>
    ${img.length > 0 && html`<div class=${img.length > 1 ? 'arts' : ''} style="margin-top:10px">${img.map((src, i) => html`<figure style="margin:0;text-align:center" class="small mute"><div style="max-width:200px;margin:0 auto;color:var(--ink)"><${Art} src=${src} /></div>${img.length > 1 ? (i ? 'Ende' : 'Start') : 'Halten'}</figure>`)}</div>`}
    ${ex.load && html`<p style="margin-top:12px"><b>Du brauchst ${ex.load === 'barbell' ? 'die Langhantel' : gearText(ex)}.</b> ${ex.n === 2 ? 'Alle Gewichte in der App gelten je Hantel.' : ex.side ? 'Erst die eine Seite, dann die andere.' : ''}</p>`}
    ${g?.n && html`<p class="small mute" style="margin-top:8px">${g.n}</p>`}
    ${g && html`<section class="sec"><h2>So geht es</h2><ol>${g.s.map((x) => html`<li>${x}</li>`)}</ol></section>
    <dl class="sec"><div><dt>Tempo</dt><dd>${g.t}</dd></div><div><dt>Häufiger Fehler</dt><dd>${g.f}</dd></div><div><dt>Umfang</dt><dd>${ex.lo} bis ${ex.hi} ${ex.metric === 'secs' ? 'Sekunden' : 'Wiederholungen'}${ex.side ? ' je Seite' : ''}. Aufhören, wenn noch zwei bis drei saubere gingen.</dd></div><div><dt>Was sie besonders macht</dt><dd>${g.v}</dd></div></dl>`}
    ${state.cues[id]?.text && html`<div class="cue" style="margin-top:20px"><h3>Dein Coach erinnert dich</h3><p>${state.cues[id].text}</p></div>`}
    <section class="sec"><h2>Deine Notizen</h2>${[...state.notes].filter((n) => n.ex === id).sort((a, b) => b.ts - a.ts).slice(0, 10).map((n) => html`<div style="border-bottom:1px solid var(--line);padding:10px 0"><p class="small mute">${fmtMid(n.date)}</p><p>${n.text}</p>${n.answer && html`<p class="small" style="margin-top:4px"><b>Coach:</b> ${n.answer}</p>`}</div>`)}
      <form class="row" style="margin-top:10px;align-items:flex-end" onSubmit=${(e) => { e.preventDefault(); saveNote(id, note); setNote(''); }}><textarea rows="1" style="min-height:48px" aria-label="Neue Notiz" placeholder="Beobachtung oder Frage" value=${note} onInput=${(e) => setNote(e.target.value)}></textarea><button class="btn" disabled=${!note.trim()}>Merken</button></form></section>
    <section class="sec"><h2>Diese Muskeln arbeiten</h2><div class="row" style="margin-top:12px;gap:18px"><${Body} heat=${ex.m} h=${190} /><ul style="list-style:none;padding:0;margin:0" class="small">${musclesOf(ex).map(([k, v]) => html`<li><b>${MUSCLES[k].name}</b><br /><span class="mute">${v >= 1 ? 'Hauptarbeit' : v >= 0.5 ? 'hilft mit' : 'hält stabil'}</span></li>`)}</ul></div></section>
    ${near.length > 0 && html`<section class="sec"><h2>Zu schwer oder zu leicht?</h2>${near.map(([l, v]) => { const e = exercises().get(v); return html`<button class="opt" onClick=${() => setOther(v)}><${Thumb} ex=${e} /><span class="grow">${e.name}<span class="small mute" style="display:block">${l}${e.eq && !usable(e, state.settings.equipment) ? `, braucht ${EQUIPMENT[e.eq]}` : ''}</span></span><span class="mute"><${I} n="next" /></span></button>`; })}</section>`}
    ${ex.fam === 'Liegestütze' && html`<section class="sec"><h2>Varianten im Vergleich</h2>${family.map((e) => html`<button class="opt" style="padding:10px 0" onClick=${() => setOther(e.id)}><${Thumb} ex=${e} /><span class="grow">${e.name}<span class="small mute" style="display:block">${GUIDE[e.id].v}</span></span></button>`)}</section>`}
    ${s.points.length > 0 && html`<section class="sec"><h2>Dein Verlauf</h2><p class="small mute">${s.label}</p><${LineChart} ...${s} /></section>`}
    ${onAll && html`<button class="btn wide" style="margin-top:24px" onClick=${onAll}>Alle Übungen ansehen</button>`}
    ${onSwap && html`<button class="btn main wide" style="margin-top:24px" onClick=${() => onSwap(id)}>Diese Übung nehmen</button>`}
    ${other && html`<${ExerciseSheet} id=${other} onClose=${() => setOther(null)} onSwap=${onSwap} />`}<//>`;
};

// Ein Muskel: was ihn trainiert hat und was ihn trainieren würde
export const MuscleInfo = ({ m, sets, load, onOpen }) => {
  const map = exercises(), by = new Map();
  sets.forEach((s) => { const v = map.get(s.ex)?.m?.[m]; if (v) by.set(s.ex, (by.get(s.ex) || 0) + 1); });
  const have = [...by].sort((a, b) => b[1] - a[1]);
  const ideas = CATALOG.filter((e) => e.m[m] === 1 && !by.has(e.id) && usable(e, get().settings.equipment)).slice(0, 3);
  const row = (id, note) => html`<button class="opt" onClick=${() => onOpen(id)}><${Thumb} ex=${map.get(id)} /><span class="grow">${map.get(id).name}<span class="small mute" style="display:block">${note}</span></span></button>`;
  return html`<div class="card"><h2>${MUSCLES[m].name}</h2><p class="small mute">${load[m] >= MUSCLES[m].target ? 'Wochenziel erreicht.' : `Es fehlen etwa ${Math.ceil(MUSCLES[m].target - load[m])} Sätze pro Woche bis zum Ziel.`}</p>
    ${have.map(([id, n]) => row(id, `${n} ${n === 1 ? 'Satz' : 'Sätze'} im Zeitraum`))}${ideas.length > 0 && html`<h3 style="margin-top:12px">Das würde helfen</h3>${ideas.map((e) => row(e.id, 'Hauptarbeit für diesen Muskel'))}`}</div>`;
};

export const Lesson = ({ id, onClose }) => { const l = LESSONS.find((x) => x.id === id); return html`<${Sheet} title=${l.title} onClose=${onClose}><div class="stack" style="margin-top:12px;gap:14px">${l.p.map((t) => html`<p>${t}</p>`)}${l.src.map((s) => html`<p class="small mute">Quelle: <a href=${s.u} target="_blank" rel="noopener">${s.t}</a></p>`)}</div><//>`; };

export const Lessons = () => {
  const [open, setOpen] = useState(null);
  return html`<section class="sec"><h2>Wissen</h2>${LESSONS.map((x) => html`<button class="opt" style="min-height:52px" onClick=${() => setOpen(x.id)}><span class="grow">${x.title}</span><span class="mute"><${I} n="next" /></span></button>`)}
    ${open && html`<${Lesson} id=${open} onClose=${() => setOpen(null)} />`}</section>`;
};
