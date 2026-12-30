import { html, render, useState, useEffect } from '../vendor/preact.js';
import { load, drainWidget, onError, useStore } from './store.js';
import { Toast, toast } from './ui.js';
import { Today, Plan, Session } from './views-train.js';
import { Run, Stats, Coach, Settings } from './views-more.js';
import { recover, useRun } from './run.js';

const I = (d) => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${d} /></svg>`;
const TABS = [
  ['home', 'Heute', 'M2 12h3m14 0h3M5 7v10M8 5v14M16 5v14M19 7v10M8 12h8'],
  ['plan', 'Plan', 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2'],
  ['run', 'Laufen', 'M13 4a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0M7 21l3-5 1-4 3 3v6M6 11l3-3 5 0 2 3 3 1'],
  ['stats', 'Verlauf', 'M3 20h18M4 15l5-5 4 3 7-8'],
  ['coach', 'Coach', 'M4 5h16v11H10l-5 4v-4H4zM8 10h8'],
];
const VIEWS = { home: Today, plan: Plan, session: Session, run: Run, stats: Stats, coach: Coach, settings: Settings };

const App = () => {
  useStore();
  const [view, setView] = useState('home'), run = useRun();
  const go = (v) => { setView(v); scrollTo(0, 0); };
  const [day, setDay] = useState(new Date().toDateString());
  useEffect(() => onError((m) => toast(m)), []);
  useEffect(() => {
    // Beim Zurückkehren: Widget-Einträge holen und Tageswechsel übernehmen
    const wake = async () => { if (document.visibilityState !== 'visible') return; setDay(new Date().toDateString()); const n = await drainWidget(); if (n) toast(`${n} ${n === 1 ? 'Satz' : 'Sätze'} aus dem Widget übernommen`); };
    document.addEventListener('visibilitychange', wake); addEventListener('konsistenz-widget', wake);
    const id = setInterval(() => setDay(new Date().toDateString()), 60000);
    return () => { document.removeEventListener('visibilitychange', wake); removeEventListener('konsistenz-widget', wake); clearInterval(id); };
  }, []);
  const V = VIEWS[view];
  return html`<main key=${view + (view === 'home' ? day : '')}><${V} go=${go} /></main>
    <nav aria-label="Bereiche"><div>${TABS.map(([id, l, d]) => { const on = id === view || (id === 'plan' && view === 'session') || (id === 'home' && view === 'settings'); return html`<button class=${on ? 'on' : ''} aria-current=${on ? 'page' : null} onClick=${() => go(id)}>${I(d)}${id === 'run' && run?.status === 'active' ? 'läuft …' : l}</button>`; })}</div></nav><${Toast} />`;
};

// Zurück-Taste der Android-App: erst Unteransicht schließen, dann zur Startseite, dann App verlassen
window.konsistenzBack = () => {
  const b = [...document.querySelectorAll('[aria-label="Zurück"]')].at(-1);
  const home = document.querySelector('nav button');
  if (b) b.click(); else if (home && !home.classList.contains('on')) home.click(); else return false;
  return true;
};

const root = document.getElementById('app');
load().then(() => { recover(); root.textContent = ''; render(html`<${App} />`, root); }).catch((e) => {
  console.error(e);
  root.textContent = `Deine Daten konnten nicht geöffnet werden (${e.message}). Es wurde nichts gelöscht. Bitte lade die App neu.`;
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch((e) => console.warn(e));
