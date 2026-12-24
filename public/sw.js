// Service worker: cache só de arquivos do PRÓPRIO site. Nunca intercepta o Supabase nem qualquer outro domínio.
const VERSION = 'v1'
const STATIC = `static-${VERSION}`
const PAGES = `pages-${VERSION}`

self.addEventListener('install', e => {
  e.waitUntil(caches.open(PAGES).then(c => c.addAll(['/', '/offline.html'])).then(() => self.skipWaiting()))
})
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => ![STATIC, PAGES].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', e => {
  const req = e.request; const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return        // Supabase/Google Fonts: direto na rede
  if (url.pathname.startsWith('/admin')) return                                   // área administrativa nunca é cacheada
  if (req.mode === 'navigate') {                                                  // páginas: rede primeiro, cache como reserva
    e.respondWith(fetch(req).then(r => { caches.open(PAGES).then(c => c.put('/', r.clone())); return r })
      .catch(() => caches.match('/').then(r => r || caches.match('/offline.html'))))
    return
  }
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) { // arquivos com hash: cache primeiro
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok) caches.open(STATIC).then(c => c.put(req, r.clone())); return r })))
  }
})
