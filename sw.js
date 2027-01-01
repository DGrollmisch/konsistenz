// Alles liegt lokal im Cache, die App startet also ohne Netz. Bei jeder Änderung an den Dateien VERSION erhöhen.
const VERSION = 'konsistenz-v4.7.0';
const IMAGES = 'bb_bridge_a bb_bridge_b bb_curl_a bb_curl_b bb_rdl_a bb_rdl_b bb_row_a bb_row_b band_apart_a band_apart_b band_facepull_a band_facepull_b band_pulldown_a band_pulldown_b band_row_a band_row_b birddog_a birddog_b bridge_a bridge_b bridge_single_a bridge_single_b calf_a calf_b crunch_a crunch_b db_bentrow_a db_bentrow_b db_concentration_a db_concentration_b db_curl_a db_curl_b db_floorpress_a db_floorpress_b db_hammer_a db_hammer_b db_kickback_a db_kickback_b db_lateral_a db_lateral_b db_lunge_a db_lunge_b db_press_a db_press_b db_rdl_a db_rdl_b db_reversefly_a db_reversefly_b db_row_a db_row_b db_shrug_a db_shrug_b db_split_a db_split_b db_triceps_a db_triceps_b deadbug_a deadbug_b dip_a dip_b hollow_b kb_carry_b kb_deadlift_a kb_deadlift_b kb_goblet_a kb_goblet_b kb_press_a kb_press_b kb_row_a kb_row_b kb_sldl_a kb_sldl_b kb_swing_a kb_swing_b kb_twist_a kb_twist_b pike_a pike_b plank_b pullup_a pullup_b pushup_a pushup_b pushup_close_a pushup_close_b pushup_decline_a pushup_decline_b pushup_diamond_a pushup_diamond_b pushup_explosive_a pushup_explosive_b pushup_incline_a pushup_incline_b pushup_knee_a pushup_knee_b pushup_wide_a pushup_wide_b sideplank_b snowangel_a snowangel_b squat_a squat_b superman_a superman_b ytw_a ytw_b'.split(' ');
const FILES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './css/app.css', './vendor/preact.js', './vendor/figtree.woff2',
  ...['ai', 'app', 'bodydata', 'catalog', 'coach', 'dates', 'geo', 'guide', 'migrate', 'native', 'plan', 'plates', 'review', 'run', 'stats', 'store', 'ui', 'views-learn', 'views-more', 'views-train'].map((f) => `./js/${f}.js`),
  ...IMAGES.map((f) => `./img/ex/${f}.svg`)];

self.addEventListener('install', (e) => {
  // Alle Dateien frisch und gemeinsam laden, damit nie zwei Versionen gemischt werden
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((n) => Promise.all(n.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => hit || fetch(e.request)));
});
