import { html, render, useState, useEffect } from '../vendor/preact.js';
import { load, drainWidget, onError, useStore, exercises } from './store.js';
import { Toast, toast, I } from './ui.js';
import { Today, Plan, Session } from './views-train.js';
import { Run, Stats, Coach, Settings } from './views-more.js';
import { ExerciseSheet } from './views-learn.js';
import { takeOpen } from './native.js';
import { watch } from './review.js';
import { recover, useRun } from './run.js';

const TABS = [['home', 'Heute', 'today'], ['plan', 'Plan', 'plan'], ['run', 'Laufen', 'run'], ['stats', 'Verlauf', 'stats'], ['coach', 'Coach', 'coach']];
const VIEWS = { home: Today, plan: Plan, session: Session, run: Run, stats: Stats, coach: Coach, settings: Settings };

const App = () => {
  useStore();
  const [view, setView] = useState('home'), run = useRun();
  const [arg, setArg] = useState(null);
  const go = (v, a = null) => { setArg(a); setView(v); scrollTo(0, 0); };
  const [info, setInfo] = useState(() => { const o = takeOpen(); return o && exercises().has(o) ? o : null; });
  const [day, setDay] = useState(new Date().toDateString());
  useEffect(() => onError((m) => toast(m)), []);
  useEffect(() => {
    // Beim Zurückkehren: Widget-Einträge holen und Tageswechsel übernehmen
    const wake = async () => { if (document.visibilityState !== 'visible') return; setDay(new Date().toDateString()); const o = takeOpen(); if (o && exercises().has(o)) setInfo(o); const n = await drainWidget(); if (n) toast(`${n} ${n === 1 ? 'Satz' : 'Sätze'} aus dem Widget übernommen`); };
    document.addEventListener('visibilitychange', wake); addEventListener('konsistenz-widget', wake);
    const id = setInterval(() => setDay(new Date().toDateString()), 60000);
    return () => { document.removeEventListener('visibilitychange', wake); removeEventListener('konsistenz-widget', wake); clearInterval(id); };
  }, []);
  const V = VIEWS[view];
  return html`<main key=${view + (view === 'home' ? day : '')}><${V} go=${go} arg=${arg} /></main>
    <nav aria-label="Bereiche"><div>${TABS.map(([id, l, d]) => { const on = id === view || (id === 'plan' && view === 'session') || (id === 'home' && view === 'settings'); return html`<button class=${on ? 'on' : ''} aria-current=${on ? 'page' : null} onClick=${() => go(id)}><${I} n=${d} />${id === 'run' && run?.status === 'active' ? 'läuft …' : l}</button>`; })}</div></nav>${info && html`<${ExerciseSheet} key=${info} id=${info} onClose=${() => setInfo(null)} />`}<${Toast} />`;
};

// Zurück-Taste der Android-App: erst Unteransicht schließen, dann zur Startseite, dann App verlassen
window.konsistenzBack = () => {
  const b = [...document.querySelectorAll('[aria-label="Zurück"]')].at(-1);
  const home = document.querySelector('nav button');
  if (b) b.click(); else if (home && !home.classList.contains('on')) home.click(); else return false;
  return true;
};

const root = document.getElementById('app');
load().then(() => { recover(); watch(); root.textContent = ''; render(html`<${App} />`, root); }).catch((e) => {
  console.error(e);
  root.textContent = `Deine Daten konnten nicht geöffnet werden (${e.message}). Es wurde nichts gelöscht. Bitte lade die App neu.`;
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch((e) => console.warn(e));
