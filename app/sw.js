// Service worker de la app. IMPORTANTE: subir VERSION en cada despliegue.
const VERSION = 'fp-app-v7';
const BASE = [
  './', './index.html', './manifest.webmanifest', './css/app.css',
  './js/app.js', './js/config.js', './js/supa.js', './js/ui.js', './js/auth.js', './js/menus.js',
  './js/secciones.js', './js/bloques.js', './js/graficas.js', './js/avatar.js', './js/tabla.js',
  './js/vistas/login.js', './js/vistas/inicio.js', './js/vistas/programador.js', './js/vistas/simulacro.js', './js/vistas/monitor.js', './js/vistas/resultados.js', './js/vistas/estudiante.js', './js/vistas/docente.js', './js/vistas/comun.js', './js/vistas/coordinacion.js', './js/vistas/examinador.js', './js/vistas/familia.js', './js/vistas/asesor.js', './js/vistas/admin.js', './js/vistas/master.js', './js/vistas/colegio.js', './js/vistas/constructor.js',
  './icons/logo.png', './icons/marca.png', './icons/favicon-64.png', './icons/icon-192.png', './icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Los datos de Supabase nunca se guardan en caché
  if (url.hostname.endsWith('supabase.co')) return;
  // Librerías y fuentes externas: caché primero
  if (url.origin !== location.origin) {
    e.respondWith(caches.match(req).then((r) => r || fetch(req).then((res) => {
      if (res.ok) { const copia = res.clone(); caches.open(VERSION).then((c) => c.put(req, copia)); }
      return res;
    })));
    return;
  }
  // Archivos propios: red primero (para recibir actualizaciones) y caché si no hay conexión
  e.respondWith(fetch(req).then((res) => {
    if (res.ok) { const copia = res.clone(); caches.open(VERSION).then((c) => c.put(req, copia)); }
    return res;
  }).catch(() => caches.match(req).then((r) => r || caches.match('./index.html'))));
});
