// Permite abrir la versión web sin internet.
// Siempre intenta primero la red, para que nadie se quede con una versión vieja;
// si la red falla o tarda, usa la copia. Solo guarda los archivos de la app y las
// letras de Google, y las imágenes públicas de las preguntas: nunca las demás respuestas
// del servidor (cuentas, resultados).
const COPIA = 'soy-residente-v1';
const IMAGENES = 'soy-residente-imagenes-v1';
const RUTA_IMAGENES = '/storage/v1/object/public/imagenes/';
const ESPERA_MS = 6000;
const BASE = new URL('./', self.location).href;
const BASICOS = [
  './', 'flutter_bootstrap.js', 'main.dart.js', 'manifest.json', 'favicon.png', 'icons/Icon-192.png',
  'assets/AssetManifest.bin.json', 'assets/FontManifest.json', 'assets/fonts/MaterialIcons-Regular.otf',
  'assets/assets/esquemas/ameu.svg', 'assets/assets/esquemas/cesarea_piel.svg',
  'assets/assets/esquemas/cesarea_utero.svg', 'assets/assets/esquemas/lui.svg',
  'assets/assets/esquemas/otb_irving.svg', 'assets/assets/esquemas/otb_parkland.svg',
  'assets/assets/esquemas/otb_pomeroy.svg', 'assets/assets/esquemas/otb_uchida.svg',
  'assets/assets/usg/cabeza_1.jpg', 'assets/assets/usg/cabeza_2.jpg',
  'assets/assets/usg/cabeza_3.jpg', 'assets/assets/usg/cabeza_4.jpg',
  'assets/assets/usg/abdomen_1.jpg', 'assets/assets/usg/abdomen_2.jpg',
  'assets/assets/usg/abdomen_3.jpg', 'assets/assets/usg/abdomen_4.jpg',
  'assets/assets/usg/femur_1.jpg', 'assets/assets/usg/femur_2.jpg',
  'assets/assets/usg/femur_3.jpg', 'assets/assets/usg/femur_4.jpg',
  'assets/assets/usg/corazon_1.jpg', 'assets/assets/usg/corazon_2.jpg',
  'assets/assets/usg/corazon_3.jpg', 'assets/assets/usg/corazon_4.jpg',
  'assets/assets/usg/acm_1.jpg', 'assets/assets/usg/cerebelo_1.jpg',
  'assets/assets/usg/cerebelo_2.jpg', 'assets/assets/usg/cerebelo_3.jpg',
  'assets/assets/usg/cerebelo_4.jpg', 'assets/assets/usg/cervix_1.jpg',
  'assets/assets/usg/cervix_2.jpg', 'assets/assets/usg/cervix_3.jpg',
  'assets/assets/usg/cervix_4.jpg', 'assets/assets/usg/nucal_1.jpg', 'assets/assets/usg/nucal_2.jpg', 'assets/assets/usg/nucal_3.jpg', 'assets/assets/usg/nucal_4.jpg', 'assets/assets/usg/corion_1.jpg', 'assets/assets/usg/corion_2.jpg', 'assets/assets/usg/columna_1.jpg',
  'assets/assets/usg/columna_2.jpg', 'assets/assets/usg/crecimiento_1.jpg',
  'assets/assets/usg/crecimiento_2.jpg', 'assets/assets/usg/crecimiento_3.jpg',
  'assets/assets/usg/ductus_1.jpg', 'assets/assets/usg/liquido_1.jpg',
  'assets/assets/usg/placenta_1.jpg', 'assets/assets/usg/rinon_1.jpg',
  'assets/assets/usg/salida_1.jpg', 'assets/assets/usg/salida_2.jpg',
  'assets/assets/usg/umbilical_1.jpg', 'assets/assets/usg/uterina_1.jpg',
  'assets/assets/usg/vasos_1.jpg', 'assets/assets/usg/vasos_2.jpg',
  'assets/assets/usg/vasos_3.jpg', 'assets/assets/usg/ventriculos_1.jpg',
  'assets/assets/usg/ventriculos_2.jpg', 'assets/assets/usg/ventriculos_3.jpg',
  'assets/assets/usg/ventriculos_4.jpg', 'assets/assets/usg/acretismo_1.jpg',
  'assets/assets/usg/acretismo_2.jpg', 'assets/assets/usg/hidronefrosis_1.jpg',
  'assets/assets/usg/polihidramnios_1.jpg', 'assets/assets/usg/quiste_fetal_1.jpg',
  'assets/assets/usg/vasa_1.jpg', 'assets/assets/usg/ventriculomegalia_1.jpg',
];

function esDeLaApp(url) {
  return url.startsWith(BASE) || url.startsWith('https://www.gstatic.com/flutter-canvaskit/') ||
    url.startsWith('https://fonts.gstatic.com/');
}

function esImagen(url) {
  const u = new URL(url);
  return u.protocol === 'https:' && u.hostname.endsWith('.supabase.co') && u.pathname.startsWith(RUTA_IMAGENES);
}

// Descarga las imágenes que falten (de 3 en 3) y quita las que ya no usa ninguna pregunta.
let turno = 0;
async function guardarImagenes(urls) {
  const mio = ++turno;
  const cache = await caches.open(IMAGENES);
  const lista = new Set(urls.filter(esImagen));
  for (const req of await cache.keys()) if (!lista.has(req.url)) await cache.delete(req);
  const faltan = [...lista];
  const trabajar = async () => {
    while (faltan.length && mio === turno) {
      const url = faltan.pop();
      try {
        if (await cache.match(url)) continue;
        const r = await fetch(url);
        if (r.ok && mio === turno) await cache.put(url, r);
      } catch (e) { /* sin red: se guardará en otra visita */ }
    }
  };
  await Promise.all([trabajar(), trabajar(), trabajar()]);
}

async function borrarImagenes() {
  turno++;
  await caches.delete(IMAGENES);
}

// Primero la red, por si la imagen se reemplazó con el mismo nombre; si falla o tarda, la copia.
async function darImagen(req) {
  const copia = await caches.open(IMAGENES).then((c) => c.match(req.url));
  if (!copia) return fetch(req);
  const mio = turno;
  const red = fetch(req.url).then(async (r) => {
    if (!r.ok) return copia.clone();
    if (mio === turno) (await caches.open(IMAGENES)).put(req.url, r.clone()).catch(() => {});
    return r;
  }).catch(() => copia.clone());
  const tarde = new Promise((ok) => setTimeout(() => ok(copia.clone()), ESPERA_MS));
  return Promise.race([red, tarde]);
}

async function guardar(url) {
  try {
    const cache = await caches.open(COPIA);
    if (await cache.match(url, { ignoreSearch: true })) return;
    const r = await fetch(url);
    if (r.ok) await cache.put(url, r);
  } catch (e) { /* sin red: se guardará en otra visita */ }
}

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(Promise.all(BASICOS.map((f) => guardar(new URL(f, BASE).href))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) {
      if (k.startsWith('soy-residente-') && k !== COPIA && k !== IMAGENES) await caches.delete(k);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => {
  if (e.data && e.data.imagenes) return e.waitUntil(guardarImagenes(e.data.imagenes));
  if (e.data && e.data.borrarImagenes) return e.waitUntil(borrarImagenes());
  const urls = (e.data && e.data.guardar) || [];
  e.waitUntil(Promise.all([...new Set(urls)].filter(esDeLaApp).map(guardar)));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (/^https?:/.test(req.url) && esImagen(req.url)) return e.respondWith(darImagen(req));
  if (!esDeLaApp(req.url)) return;
  e.respondWith((async () => {
    const cache = await caches.open(COPIA);
    // Cualquier página de la app es la misma: index.html.
    const clave = req.mode === 'navigate' ? BASE : req.url;
    const red = fetch(req).then((r) => {
      if (r.ok) cache.put(clave, r.clone()).catch(() => {});
      return r;
    });
    const copia = await cache.match(clave, { ignoreSearch: true });
    if (!copia) return red;
    // Estos archivos llevan la versión en su dirección: la copia siempre sirve.
    if (!req.url.startsWith(BASE)) { red.catch(() => {}); return copia; }
    const tarde = new Promise((ok) => setTimeout(() => ok(copia), ESPERA_MS));
    return Promise.race([red.catch(() => copia), tarde]);
  })());
});
