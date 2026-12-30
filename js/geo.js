// Laufberechnung aus GPS-Punkten {lat, lon, t, acc?, brk?}. brk markiert den ersten Punkt nach einer Pause.
export const haversine = (a, b) => {
  const r = (x) => (x * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
};

// Filtert Rauschen: ungenaue Punkte, Zittern im Stand und unmögliche Sprünge (über 10 m/s).
export const cleanTrack = (points) => {
  const out = [];
  let brk = false;
  for (const p of points) {
    if (p.brk) brk = true;
    if (p.acc > 30) continue;
    const last = out[out.length - 1];
    if (!last || brk) { out.push(brk && last ? { ...p, brk: true } : p); brk = false; continue; }
    const d = haversine(last, p), dt = (p.t - last.t) / 1000;
    if (dt <= 0 || d / dt > 10) continue;
    if (d < Math.max(4, Math.min(10, (p.acc || 0) / 3))) continue;
    out.push(p);
  }
  return out;
};

export const trackDistance = (clean) =>
  clean.reduce((s, p, i) => (i && !p.brk ? s + haversine(clean[i - 1], p) : s), 0);

// Zeit pro Kilometer, Pausen herausgerechnet
export const splits = (clean) => {
  const out = [];
  let dist = 0, time = 0, mark = 0;
  for (let i = 1; i < clean.length; i++) {
    if (clean[i].brk) continue;
    const d = haversine(clean[i - 1], clean[i]), dt = (clean[i].t - clean[i - 1].t) / 1000;
    let used = 0;
    while (dist + (d - used) >= (out.length + 1) * 1000) {
      const need = (out.length + 1) * 1000 - dist;
      time += dt * (need / d); dist += need; used += need;
      out.push(time - mark); mark = time;
    }
    dist += d - used; time += dt * ((d - used) / d || 0);
  }
  return out;
};

const xml = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
export const toGpx = (run) => {
  const n = run.points.length;
  // Sehr alte Läufe können Punkte ohne Zeit haben, dann gleichmäßig verteilen
  const time = (p, i) => new Date(p.t || run.ts + (i / Math.max(1, n - 1)) * run.duration * 1000).toISOString();
  const segs = [[]];
  run.points.forEach((p, i) => { if (p.brk && i) segs.push([]); segs[segs.length - 1].push(`<trkpt lat="${+p.lat}" lon="${+p.lon}"><time>${time(p, i)}</time></trkpt>`); });
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Konsistenz" xmlns="http://www.topografix.com/GPX/1/1">
<metadata><time>${new Date(run.ts).toISOString()}</time></metadata>
<trk><name>${xml(`Lauf ${run.date}`)}</name><type>Run</type>
${segs.map((s) => `<trkseg>\n${s.join('\n')}\n</trkseg>`).join('\n')}
</trk></gpx>`;
};
