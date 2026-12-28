/* Met tout le jeu en cache pour jouer sans connexion. Changer CACHE à chaque version. */
const CACHE = "echecs-ivoire-1.0.1";
const FICHIERS = ["./", "index.html", "style.css", "js/three.min.js", "js/formes.js", "js/moteur.js", "js/ouvertures.js", "js/vue3d.js", "js/jeu.js", "manifest.webmanifest", "icones/pieces.webp", "icones/icone-180.png", "icones/icone-192.png", "icones/icone-512.png", "icones/icone-masque-512.png", "polices/marcellus-latin-400-normal.woff2", "polices/alegreya-sans-latin-500-normal.woff2", "polices/alegreya-sans-latin-700-normal.woff2"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("echecs-ivoire-") && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => { if (e.request.method === "GET") e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); });
