// Service worker: cache-first for offline play (PWA). Bump VERSION when files change.
const VERSION = 'ft-v3';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/icon.svg',
  'assets/img/chars.png',
  'assets/img/menu_bg.webp',
  'src/style.css',
  'src/art/props.js',
  'src/art/scenery.js',
  'src/art/sprites.js',
  'src/core/audio.js',
  'src/core/camera.js',
  'src/core/device.js',
  'src/core/events.js',
  'src/core/game.js',
  'src/core/input.js',
  'src/core/save.js',
  'src/core/settings.js',
  'src/core/state.js',
  'src/core/util.js',
  'src/data/chars.js',
  'src/data/clues.js',
  'src/data/items.js',
  'src/data/quests.js',
  'src/entities/boss.js',
  'src/entities/enemy.js',
  'src/entities/entity.js',
  'src/entities/npc.js',
  'src/entities/player.js',
  'src/main.js',
  'src/story/chapter1.js',
  'src/systems/combat.js',
  'src/systems/cutscene.js',
  'src/systems/dialogue.js',
  'src/systems/flow.js',
  'src/systems/inventory.js',
  'src/systems/investigation.js',
  'src/systems/progression.js',
  'src/systems/quests.js',
  'src/ui/hud.js',
  'src/ui/icons.js',
  'src/ui/menus.js',
  'src/ui/toast.js',
  'src/world/fx.js',
  'src/world/lighting.js',
  'src/world/stage.js',
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const font = /fonts\.(googleapis|gstatic)\.com/.test(e.request.url);
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then((res) => { if (font && res.ok) { const cp = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, cp)); } return res; })));
});
