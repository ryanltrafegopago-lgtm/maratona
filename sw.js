// Faz o app abrir sem internet. Mostra na hora a cópia guardada e, havendo internet,
// busca a versão nova em segundo plano: uma atualização aparece na abertura seguinte.
const CACHE = 'maratona-v3'; // mude o número a cada versão publicada, para ela entrar inteira de uma vez
const ARQUIVOS = [
  './', 'estilo.css', 'app.js', 'plano.js', 'dados.js', 'tela.js', 'graficos.js', 'jogo.js', 'festa.js', 'instalar.js',
  'api.js', 'chat.js', 'print.js', 'claude.js', 'casa.js', 'ia.js',
  'manifest.webmanifest', 'icones/icone-180.png', 'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-mascara-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((cache) => cache.addAll(ARQUIVOS.map((a) => new Request(a, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith('maratona-') && n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  // Só cuida dos arquivos do próprio app. As chamadas do chat passam direto.
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const chave = request.mode === 'navigate' ? './' : request;

  const daRede = fetch(request.url, { cache: 'no-cache' }).then(async (resposta) => {
    if (resposta.ok) await (await caches.open(CACHE)).put(chave, resposta.clone());
    return resposta;
  });
  e.waitUntil(daRede.catch(() => {}));
  e.respondWith(caches.match(chave, { cacheName: CACHE, ignoreSearch: true }).then((guardada) => guardada ?? daRede));
});
