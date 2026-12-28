/* Met tout le jeu en cache : il fonctionne ensuite sans connexion. Changer CACHE à chaque version. */
const CACHE = "chats-malins-2.0.0";
const FICHIERS = ["./", "index.html", "style.css", "js/moteur.js", "js/niveaux.js", "js/three.min.js", "js/formes.js", "js/vue3d.js", "js/jeu.js", "manifest.webmanifest",
  "polices/grandstander-700.woff2", "icones/accueil.jpg", "icones/chats.webp", "icones/icone-180.png", "icones/icone-192.png", "icones/icone-512.png", "icones/icone-masque-512.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(x => x.startsWith("chats-malins-") && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
