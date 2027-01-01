// Web publish 2026-12-31: version 167, ready answers in place of writing. Keep "web" in assets/whats-new.json at the same number.
const CACHE = 'jwt-app-shell-v167';
const ASSETS = [
  './',
  './index.html',
  './login.html',
  './register.html',
  './app-signin.html',
  './member-dashboard.html',
  './simple.html',
  './service-day.html',
  './service-book.html',
  './assets/js/jwt-service-book.js',
  './assets/js/jwt-service-example.js',
  './assets/js/jwt-programme.js',
  './assets/js/jwt-push.js',
  './assets/js/jwt-leaves.js',
  './assets/js/jwt-song-pick.js',
  './assets/css/jwt-song-pick.css',
  './assets/css/jwt-service-book.css',
  './session.html',
  './guide.html',
  './song-proposals.html',
  './song-book.html',
  './assets/css/jwt-song-book.css',
  './assets/js/jwt-song-files.js',
  './assets/js/jwt-song-add.js',
  './assets/js/jwt-song-book.js',
  './assets/js/jwt-song-key.js',
  './assets/js/jwt-praise-data.js',
  './assets/js/jwt-stage.js',
  './assets/js/jwt-simple.js',
  './assets/js/jwt-session-data.js',
  './assets/js/jwt-session.js',
  './assets/js/jwt-service-day.js',
  './assets/js/jwt-console.js',
  './assets/js/jwt-practice-stats.js',
  './assets/js/jwt-office-look.js',
  './assets/js/jwt-pages.js',
  './assets/js/jwt-today.js',
  './assets/js/jwt-sunday.js',
  './assets/js/jwt-desk-look.js',
  './assets/css/jwt-look.css',
  './assets/css/jwt-simple.css',
  './assets/css/jwt-service-day.css',
  './assets/js/jwt-song-rules.js',
  './assets/js/jwt-put.js',
  './assets/css/jwt-remote.css',
  './assets/js/jwt-remote.js',
  './assets/js/jwt-desk-phone.js', './assets/js/jwt-link.js',
  './assets/js/jwt-answers.js',
  './assets/js/jwt-show.js',
  './assets/decks/JWT-Hub-workflow-English.pptx',
  './assets/decks/JWT-Hub-workflow-Kiswahili.pptx',
  './assets/decks/en-01.webp',
  './assets/decks/en-02.webp',
  './assets/decks/en-03.webp',
  './assets/decks/en-04.webp',
  './assets/decks/en-05.webp',
  './assets/decks/en-06.webp',
  './assets/decks/en-07.webp',
  './assets/decks/en-08.webp',
  './assets/decks/en-09.webp',
  './assets/decks/en-10.webp',
  './assets/decks/en-11.webp',
  './assets/decks/en-12.webp',
  './assets/decks/en-13.webp',
  './assets/decks/en-14.webp',
  './assets/decks/en-15.webp',
  './assets/decks/notes.json',
  './assets/decks/sw-01.webp',
  './assets/decks/sw-02.webp',
  './assets/decks/sw-03.webp',
  './assets/decks/sw-04.webp',
  './assets/decks/sw-05.webp',
  './assets/decks/sw-06.webp',
  './assets/decks/sw-07.webp',
  './assets/decks/sw-08.webp',
  './assets/decks/sw-09.webp',
  './assets/decks/sw-10.webp',
  './assets/decks/sw-11.webp',
  './assets/decks/sw-12.webp',
  './assets/decks/sw-13.webp',
  './assets/decks/sw-14.webp',
  './assets/decks/sw-15.webp',
  './assets/js/jwt-tube.js',
  './assets/js/jwt-learn.js',
  './assets/js/jwt-flows.js',
  './assets/js/jwt-service-check.js',
  './assets/js/jwt-lang-sw.js',
  './assets/css/jwt-update.css',
  './assets/js/jwt-update.js',
  './assets/css/jwt-proposals.css',
  './assets/js/jwt-proposals.js',
  './assistant.html',
  './assets/css/jwt-help.css',
  './assets/css/jwt-phone.css',
  './assets/js/jwt-phone.js',
  './assets/js/jwt-guide-data.js',
  './assets/js/jwt-arranger.js',
  './assets/js/jwt-ai.js',
  './personal-rehearsal.html',
  './general-rehearsal.html',
  './voice-development.html',
  './tuner.html',
  './join.html',
  './support.html',
  './messages.html', './settings.html',
  './my-service.html',
  './leaders.html',
  './treasury.html',
  './outfits.html',
  './alarms.html',
  './overseers.html',
  './assets/js/jwt-overseers.js',
  './media.html',
  './sound-review.html',
  './film-ideas.html',
  './new-songs.html',
  './away.html',
  './assets/css/jwt-away.css',
  './assets/js/jwt-away.js',
  './assets/js/jwt-away-data.js',
  './assets/css/jwt-new-songs.css',
  './assets/js/jwt-new-songs.js',
  './assets/js/jwt-songs-news.js',
  './assets/css/jwt-film.css',
  './assets/js/jwt-film.js',
  './assets/js/jwt-film-cut.js',
  './assets/js/jwt-film-ear.js',
  './assets/js/jwt-leaders.js',
  './assets/js/jwt-service-list.js',
  './assets/js/jwt-photo-songs.js',
  './assets/css/jwt-service-list.css',
  './assets/js/jwt-treasury.js',
  './assets/js/jwt-outfits.js',
  './assets/js/jwt-alarm.js',
  './assets/js/jwt-alarm-page.js',
  './assets/js/jwt-figure.js',
  './assets/css/jwt-treasury.css',
  './assets/css/jwt-outfits.css',
  './assets/css/jwt-alarm.css',
  './assets/js/jwt-media.js',
  './assets/js/jwt-sound-review.js',
  './assets/js/jwt-book-songs.js','./assets/js/jwt-people-levels.js',
  './assets/js/jwt-hymn-names.js',
  './assets/js/jwt-sound-data.js',
  './assets/js/jwt-sound-live.js',
  './assets/js/jwt-loudness.js',
  './teacher-assessment.html',
  './assets/css/jwt-teach.css',
  './assets/css/jwt-sound.css',
  './assets/js/jwt-days.js', './assets/js/jwt-ready.js',
  './assets/js/jwt-come.js',
  './assets/js/jwt-my-service.js',
  './assets/js/jwt-teach.js',
  './about.html',
  './privacy.html',
  './assets/css/jwt-notice.css',
  './assets/js/jwt-notice.js',
  './assets/js/jwt-messages.js', './assets/js/jwt-sim.js', './assets/css/jwt-settings.css', './assets/js/jwt-ring-box.js', './assets/js/jwt-settings.js',
  './assets/js/jwt-welcome.js',
  './assets/js/jwt-about-text.js',
  './assets/js/jwt-about.js',
  './assets/js/jwt-versions.js',
  './assets/whats-new.json',
  './assets/js/jwt-help.js',
  './assets/js/jwt-helper.js',
  './assets/js/jwt-support.js',
  './assets/css/jwt-help-me.css',
  './assets/css/jwt-support.css','./assets/css/jwt-threads.css',
  './assets/css/jwt-tuner.css',
  './assets/js/jwt-tuner.js',
  './assets/js/jwt-share.js',
  './assets/js/jwt-read.js',
  './assets/css/jwt-read.css',
  './assets/js/jwt-workshop-more.js',
  './assets/img/join-qr.svg',
  './bible-library.html',
  './bible-library.js',
  './assets/css/jwt-sanctuary.css',
  './assets/css/jwt-cover-flow.css',
  './assets/css/jwt-scenic-glass.css',
  './assets/css/jwt-product-foundation.css',
  './assets/css/jwt-scenes.css',
  './assets/css/jwt-skin.css',
  './assets/img/scenes/emerald.webp',
  './assets/icons/jwt-icons.svg',
  './assets/fonts/playfair.woff2',
  './assets/fonts/manrope.woff2',
  './assets/fonts/inter.woff2',
  './assets/js/jwt-theme.js',
  './assets/js/jwt-access.js',
  './assets/js/jwt-nav.js','./assets/js/jwt-rail.js',
  './assets/js/jwt-lyrics.js',
  './assets/js/jwt-parts.js',
  './assets/js/jwt-app-map.js',
  './assets/js/jwt-parts-worker.js',
  './assets/css/jwt-nav.css',
  './assets/js/jwt-touch.js',
  './assets/js/jwt-ask.js',
  './assets/js/jwt-full.js',
  './assets/js/jwt-place.js',
  './training.html',
  './offline.html',
  './assets/css/jwt-home.css',
  './assets/js/jwt-home.js',
  './assets/js/jwt-roles.js',
  './assets/js/jwt-changes.js',
  './assets/js/jwt-packs.js',
  './assets/js/jwt-decks.js',
  './assets/css/jwt-desk.css',
  './assets/css/jwt-desk-wall.css',
  './assets/js/jwt-desk-tools.js',
  './assets/js/jwt-ticker.js',
  './assets/js/jwt-wall.js',
  './music-director/ear-box.html', './assets/js/jwt-ear-box.js', './assets/js/jwt-ear-worker.js', './assets/js/jwt-ear-words.js', './assets/js/jwt-ear-offline.js', './assets/js/jwt-ear-tap.js',
  './assets/js/jwt-accounts.js',
  './assets/js/jwt-password.js', './assets/js/jwt-who.js', './assets/js/jwt-verse-ear.js',
  './assets/js/jwt-verse-listen.js',
  './assets/js/jwt-pptx.js',
  './assets/js/jwt-lead.js',
  './assets/css/jwt-lead.css',
  './assets/js/jwt-training-data.js',
  './assets/js/jwt-offline.js',
  './assets/img/scenes/emerald-m.webp',
  './assets/js/jwt-live.js',
  './assets/audio/count-en.mp3',
  './assets/audio/count-sw.mp3',
  './assets/img/covers/emerald.webp',
  './assets/img/covers/woodland.webp',
  './assets/img/covers/palmshore.webp',
  './assets/img/covers/amber.webp',
  './assets/img/covers/forest-mist.webp',
  './assets/img/covers/golden-hour.webp',
  './assets/img/covers/sunset.webp',
  './assets/img/covers/blue.webp',
  './assets/img/covers/violet.webp',
  './assets/img/covers/rose.webp',
  './assets/img/covers/dark.webp',
  './assets/img/covers/mono.webp',
  './assets/img/covers/redemption.webp',
  './assets/img/covers/holiness.webp',
  './assets/img/covers/spirit.webp',
  './assets/img/covers/fire.webp',
  './assets/img/covers/crown.webp',
  './assets/img/covers/sword.webp',
  './assets/img/covers/victory.webp',
  './assets/img/covers/christmas.webp',
  './assets/fonts/cormorant.woff2',
  './assets/fonts/cinzel.woff2',
  './assets/fonts/fraunces.woff2',
  './assets/fonts/bodoni.woff2',
  './assets/fonts/marcellus.woff2',
  './assets/fonts/lora.woff2',
  './assets/fonts/vibes.woff2',
  './assets/fonts/josefin.woff2',
  './assets/js/jwt-shell.js',
  './assets/js/jwt-metronome.js',
  './assets/css/jwt-shell.css',
  './assets/js/jwt-bell.js',
  './assets/js/jwt-cover-flow.js',
  './assets/css/jwt-design-system.css',
  './assets/css/jwt-musician-studio.css',
  './assets/css/jwt-backup.css',
  './music-director/computer-studio.html',
  './assets/css/jwt-music.css',
  './assets/css/jwt-projector.css',
  './assets/js/jwt-music.js',
  './assets/js/jwt-score.js',
  './assets/js/jwt-dsp.js',
  './assets/js/jwt-practice.js',
  './assets/js/jwt-projector.js',
  './assets/js/jwt-desk-guide.js',
  './music-director/song-room.html',
  './assets/css/jwt-song-room.css',
  './assets/js/jwt-song-room.js',
  './assets/js/jwt-band.js',
  './assets/css/jwt-workshop.css',
  './assets/js/jwt-workshop.js',
  './assets/js/jwt-workshop-data.js',
  './assets/js/jwt-workshop-styles.js',
  './assets/js/jwt-find.js',
  './assets/js/jwt-install.js',
  './assets/vendor/vexflow.js',
  './assets/vendor/vexflow-leland.js',
  './assets/vendor/vexflow-petaluma.js',
  './assets/fonts/hand.woff2',
  './music-director/music-studio.html',
  './music-director/arrangement-desks.html',
  './music-director/key-detector.html',
  './music-director/projector.html',
  './manifest.webmanifest',
  './firebase-config.js',
  './music-director/song-library.html',
  './music-director/studio.html',
  './music-director/members.html',
  './music-director/development-monitor.html',
  './projector-login.html',
  './super-admin.html',
  './teacher-workspace.html',
  './points.html',
  './ministry-leader.html',
  './music-director/precision-pitch.html',
  './music-director/teacher-management.html',
  './music-director/musical-transcriber.html',
  './music-director/musical-transcriber-v2.html',
  './music-director/index.html',
  './music-director/ministry.html',
  './music-director/audit.html',
  './music-director/remote-control.html',
  './assets/icons/app/icon.svg',
  './assets/icons/app/icon-192.png',
  './assets/icons/app/icon-512.png',
  './assets/icons/app/favicon-48.png',
  './assets/icons/app/apple-touch-icon.png'
];

// Read only the newest store. A leftover older one must never answer for it.
const EXTRA = 'jwt-extra-v1';
const extra = async request => (await caches.open(EXTRA)).match(request);
// The database library, kept across versions so JWT opens without internet right after an update.
// JWT brings its own copy, so a slow answer from Google never keeps a page empty.
const GOOGLE = 'https://www.gstatic.com/firebasejs/10.14.1/', OWN = './assets/vendor/firebase-10.14.1/', SDK = ['app', 'app-check', 'auth', 'firestore', 'functions'].map(name => `firebase-${name}.js`);
const ownSdk = async (cache, file) => {
  const response = await fetch(OWN + file);
  if (!response.ok) throw new Error('No copy of ' + file);
  const copy = new Response(await response.blob(), { headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Access-Control-Allow-Origin': '*' } });
  await cache.put(GOOGLE + file, copy.clone());
  return copy;
};
const keepSdk = async () => {
  const cache = await caches.open(EXTRA);
  await Promise.allSettled(SDK.map(async file => await cache.match(GOOGLE + file) || ownSdk(cache, file)));
};
const saved = async (...args) => (await caches.open(CACHE)).match(...args);

self.addEventListener('install', event => {
  event.waitUntil(collect().then(keepSdk).then(() => self.skipWaiting()));
});

// A new version is gathered file by file. A file that did not change is taken from the version before, a file that
// already arrived is kept, and a file that failed is asked for again. So a weak connection finishes too, in several goes if it must.
const LIST = './app-update.txt', wait = ms => new Promise(done => setTimeout(done, ms));
const sums = text => new Map(String(text || '').split('\n').map(row => row.split('\t')).filter(c => c[0] === 'file').map(c => [c[3], c[1]]));
async function collect() {
  const cache = await caches.open(CACHE), names = (await caches.keys()).filter(n => n.startsWith('jwt-app-shell-') && n !== CACHE);
  const text = await fetch(LIST + '?for=' + CACHE, { cache: 'no-store' }).then(r => r.ok ? r.text() : '').catch(() => ''), now = sums(text), before = [];
  for (const name of names) { const store = await caches.open(name), list = await store.match(LIST); if (list) before.push([store, sums(await list.text())]); }
  let done = 0, told = 0; const queue = [...ASSETS], failed = [];
  const tell = async () => { const part = Math.round(done / ASSETS.length * 100); if (part < told + 4 && part < 100) return; told = part; (await self.clients.matchAll({ includeUncontrolled: true })).forEach(c => c.postMessage({ jwtUpdate: part })); };
  const take = async path => {
    if (await cache.match(path)) return;
    const name = path.slice(2), sum = now.get(name);
    if (sum) for (const [store, old] of before) if (old.get(name) === sum) { const same = await store.match(path); if (same) return cache.put(path, same); }
    for (let go = 0; ; go++) try {
      const stop = new AbortController(), clock = setTimeout(() => stop.abort(), 60000);
      try { const response = await fetch(new Request(path, { cache: 'no-cache' }), { signal: stop.signal }); if (!response.ok) throw new Error(response.status + ' ' + path); const body = await response.blob(); await cache.put(path, new Response(body, { headers: response.headers })); } finally { clearTimeout(clock); }
      return;
    } catch (error) { if (go >= 3) throw error; await wait(1500 * (go + 1)); }
  };
  await Promise.all([1, 2, 3, 4].map(async () => { while (queue.length) { const path = queue.shift(); try { await take(path); done++; tell(); } catch { failed.push(path); } } }));
  if (failed.length) throw new Error('Not here yet: ' + failed.length + ' files');
  if (text) await cache.put(LIST, new Response(text, { headers: { 'Content-Type': 'text/plain' } }));
}
// The page asks which version it really runs.
self.addEventListener('message', event => { if (event.data === 'jwtWhich') event.ports[0]?.postMessage(CACHE); });

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE && key !== EXTRA).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

async function cachedAppPage(requestUrl) {
  const cache = await caches.open(CACHE);
  const path = new URL(requestUrl).pathname;
  const keys = await cache.keys();
  const match = keys.find(key => new URL(key.url).pathname === path);
  return match ? cache.match(match) : undefined;
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const isAppAsset = url.origin === self.location.origin;
  const isFirebaseSdk = url.origin === 'https://www.gstatic.com';
  // The runner for song separation, only its small script files.
  const isRunner = url.origin === 'https://cdn.jsdelivr.net' && url.pathname.includes('/onnxruntime-web@') && url.pathname.endsWith('.mjs');
  if (!isAppAsset && !isFirebaseSdk && !isRunner) return;

  // The update list must always come from the website.
  if (url.pathname.endsWith('/app-update.txt')) return;
  // Packages are kept by the pages that open them, not a second time here.
  if (isAppAsset && /\/(packs|downloads)\//.test(url.pathname)) return;

  // Files of one build belong together. What is saved is shown at once and is not asked for again;
  // a new build brings its own complete set when it is installed.
  // The hidden page that hears the preacher without internet is closed off from other sites, so that several threads may work together.
  const alone = isAppAsset && /\/(music-director\/ear-box(\.html)?|assets\/js\/jwt-ear-(box|worker)\.js)$/.test(url.pathname);
  const shut = async answer => { const r = await answer; if (!alone || !r || !r.ok) return r; const headers = new Headers(r.headers); headers.set('Document-Isolation-Policy', 'isolate-and-credentialless'); return new Response(r.body, { status: r.status, headers }); };
  event.respondWith(shut((async () => {
    const exact = await saved(request) || await extra(request) || (request.mode === 'navigate' || url.search ? await cachedAppPage(request.url) : undefined);
    if (exact) return exact;
    if (isFirebaseSdk && SDK.includes(url.pathname.split('/').pop()) && url.href.startsWith(GOOGLE)) {
      const own = await ownSdk(await caches.open(EXTRA), url.pathname.split('/').pop()).catch(() => null);
      if (own) return own;
    }
    try {
      const response = await fetch(request);
      if (response && response.ok && response.status === 200) {
        const cache = await caches.open(isRunner || isFirebaseSdk || url.pathname.includes('/assets/audio/') || url.pathname.includes('/vendor/decks/') ? EXTRA : CACHE);
        event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
      }
      return response;
    } catch (error) {
      if (request.mode !== 'navigate') return Response.error();
      return await saved('./offline.html') || new Response('JWT is not saved on this device yet. Connect to the internet and open it once.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
  })()));
});

// JWT is closed and a message comes from the sender (assets/js/jwt-push.js). While JWT is in front, the page shows its own card.
self.addEventListener('push', event => {
  let m = {}; try { m = event.data.json(); } catch { return; }
  event.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (open.some(c => c.visibilityState === 'visible' && c.url.startsWith(self.registration.scope))) return;
    const at = p => new URL(p, self.registration.scope).href;
    await self.registration.showNotification(m.t || 'JWT Hub', { body: m.b || '', icon: at('assets/icons/app/icon-192.png'), badge: at('assets/icons/app/monochrome-512.png'), tag: m.id, data: { url: at(m.u || 'messages.html') }, ...(m.c ? { requireInteraction: true, vibrate: [500, 250, 500, 250, 500, 250, 500] } : { vibrate: [120, 90, 120] }) });
    try { await self.navigator.setAppBadge?.(); } catch {}
  })());
});

// A tap on a message that the phone or computer itself showed.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const to = event.notification.data && event.notification.data.url;
  if (!to || !to.startsWith(self.registration.scope)) return;
  event.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: 'window' }))[0];
    if (!open) return self.clients.openWindow(to);
    await open.focus();
    open.postMessage({ jwtGo: to });
  })());
});
