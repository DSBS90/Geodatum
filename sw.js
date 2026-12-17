// Guarda o programa no aparelho para abrir sem internet.
// Com internet, busca sempre a versão nova do index.html.
const CACHE = 'geodatum-v7';
const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/';
const LETRAS = 'https://cdn.jsdelivr.net/fontsource/fonts/';
const ARQUIVOS = [
  './', './manifest.webmanifest', './icone-180.png', './icone-192.png', './icone-512.png',
  CDN + 'html2canvas/1.4.1/html2canvas.min.js',
  CDN + 'jspdf/2.5.1/jspdf.umd.min.js',
  CDN + 'jszip/3.10.1/jszip.min.js',
  CDN + 'xlsx/0.18.5/xlsx.full.min.js',
  ...['inter@5/latin-400', 'inter@5/latin-500', 'inter@5/latin-600', 'barlow-condensed@5/latin-500', 'barlow-condensed@5/latin-600',
    'barlow-condensed@5/latin-700', 'ibm-plex-mono@5/latin-400', 'ibm-plex-mono@5/latin-500', 'ibm-plex-mono@5/latin-600'].map(l => LETRAS + l + '-normal.ttf')
];

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', ev => {
  ev.waitUntil(caches.keys()
    .then(nomes => Promise.all(nomes.filter(n => n.startsWith('geodatum-') && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

async function guardar(req, resp) {
  if (resp.ok) { const c = await caches.open(CACHE); await c.put(req, resp.clone()); }
  return resp;
}

self.addEventListener('fetch', ev => {
  const req = ev.request, url = new URL(req.url);
  if (req.method !== 'GET') return;

  // a página: internet primeiro; sem resposta em 5 s, usa a guardada
  if (req.mode === 'navigate' && url.origin === location.origin) {
    ev.respondWith((async () => {
      const guardada = await caches.match('./');
      const rede = fetch(req).then(r => guardar('./', r));
      if (!guardada) return rede;
      const espera = new Promise(res => setTimeout(() => res(guardada), 5000));
      return Promise.race([rede.then(r => r.ok ? r : guardada).catch(() => guardada), espera]);
    })());
    return;
  }

  // bibliotecas, letras e ícones: usa o guardado. Mapas, satélite e CAR passam direto.
  const fixo = url.origin === location.origin || req.url.startsWith(CDN) || req.url.startsWith(LETRAS) ||
    url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (fixo) ev.respondWith(caches.match(req).then(c => c || fetch(req).then(r => guardar(req, r))));
});
