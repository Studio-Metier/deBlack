const CACHE = 'deblack-street208-v176';
const OFFLINE_FILES = [
  '/', '/menu/', '/spin/', '/km/', '/km/menu/', '/km/spin/', '/styles.css', '/app.js', '/steam.js', '/seasons.js', '/seasons.css', '/img/santa-hat.svg', '/img/santa-hat-large.svg', '/img/pine.svg', '/img/ribbon-bow.svg', '/spin.js', '/menu-cups.css', '/menu-cups.js', '/menu-grid.css',
  '/favicon.svg', '/icon-192.png', '/img/logo/de-black-coffee.svg', '/img/logo/black-white.svg',
  '/fonts/nunito-sans-700.woff2', '/fonts/dm-sans.woff2', '/fonts/kantumruy-pro.woff2', '/fonts/kantumruy-pro-switch.woff2',
  '/img/hero-cup.webp',
  '/img/cups/ice-latte.webp', '/img/cups/ice-matcha.webp', '/img/cups/ice-chocolate.webp', '/img/cups/hot-latte.webp',
  '/img/cups/hot-cappuccino.webp', '/img/cups/hot-americano.webp', '/img/cups/latte-frappe.webp', '/img/cups/mocha-frappe.webp',
  '/img/cups/ice-cappuccino.webp', '/img/cups/ice-americano.webp', '/img/cups/ice-mocha.webp', '/img/cups/hot-vanilla-latte.webp',
  '/img/cups/hot-caramel-latte.webp', '/img/cups/ice-fresh-milk.webp', '/img/cups/ice-passion-milk.webp', '/img/cups/lemon-soda.webp', '/img/cups/ice-green-lemon-tea.webp', '/img/cups/ice-green-tea.webp',
  '/img/cups/matcha-frappe.webp', '/img/cups/vanilla-frappe.webp', '/img/cups/chocolate-frappe.webp', '/img/cups/strawberry-smoothie.webp',
  '/img/cups/blueberry-smoothie.webp', '/img/cups/red-tea-frappe.webp',
  '/img/cups/ice-fresh-passion.webp', '/img/cups/passion-soda.webp', '/img/cups/strawberry-soda.webp', '/img/cups/hot-espresso.webp',
  '/img/cups/passion-smoothie.webp', '/img/cups/blueberry-soda.webp',
  '/img/cups/hot-chocolate.webp', '/img/cups/hot-green-tea.webp', '/img/cups/hot-matcha.webp', '/img/cups/hot-red-tea.webp',
  '/img/cups/hot-red-lemon-tea.webp', '/img/cups/ice-red-lemon-tea.webp', '/img/cups/ice-red-lemon-honey.webp', '/img/cups/ice-green-lemon-honey.webp', '/img/cups/hot-green-lemon-tea.webp', '/img/cups/ice-red-tea.webp', '/img/cups/hot-fresh-milk.webp', '/img/cups/hot-mocha.webp',
  '/shims/esm-env.js', '/vendor/number-flow/group.mjs', '/vendor/number-flow/index.mjs',
  '/vendor/number-flow/lite.mjs', '/vendor/number-flow/csp.mjs', '/vendor/number-flow/plugins.mjs',
  '/vendor/number-flow/ssr-DvIINv8w.mjs'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(OFFLINE_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('deblack-') && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    // /menu, /menu/ and /menu/index.html are the same saved page; likewise /spin and the Khmer /km/… pages.
    const match = url.pathname.match(/^(\/km)?(\/(?:menu|spin))?(?:\/(?:index\.html)?)?$/);
    const page = match && (match[1] || match[2]) ? `${match[1] || ''}${match[2] || ''}/` : url.pathname;
    event.respondWith(fetch(event.request).catch(async () => {
      const cache = await caches.open(CACHE);
      const cachedPage = await cache.match(page);
      return cachedPage || new Response('This page is unavailable offline.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }));
  } else if (OFFLINE_FILES.includes(url.pathname) && /\.(woff2|webp|png|svg)$/.test(url.pathname)) {
    // Fonts and images rarely change: use the saved copy, so pages don't wait on them.
    // Changing one means bumping CACHE, which saves a fresh copy.
    event.respondWith(caches.open(CACHE).then(async cache => await cache.match(event.request) || fetch(event.request)));
  } else if (OFFLINE_FILES.includes(url.pathname)) {
    // Pages, CSS and scripts: fresh copy when online, so edits show up at once; saved copy when offline.
    event.respondWith(caches.open(CACHE).then(async cache => {
      try {
        const response = await fetch(event.request);
        if (response.ok) cache.put(event.request, response.clone());
        return response;
      } catch {
        return await cache.match(event.request) || Response.error();
      }
    }));
  }
});
