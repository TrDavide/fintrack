// Service worker: salva i file dell'app perché si apra anche senza rete (fase 6).
// Non tocca mai le richieste verso Google (accesso e Drive): vanno sempre in rete.
//
// VERSIONE è l'impronta dei file qui sotto: la calcola `npm run versione` e il test
// test/service-worker.test.js controlla che sia aggiornata. Quando cambia, il browser
// scarica la nuova versione e la usa alla riapertura successiva dell'app (CA-10.3).

const VERSIONE = "65f28a7e63af";
const PREFISSO = "bilancio-";
const CACHE = `${PREFISSO}${VERSIONE}`;

const FILE = [
  "./",
  "index.html",
  "privacy.html",
  "manifest.webmanifest",
  "css/style.css",
  "icone/icona.svg",
  "icone/icona-maskable.svg",
  "icone/icona-piena.svg",
  "icone/favicon.svg",
  "icone/favicon-32.png",
  "icone/icona-192.png",
  "icone/icona-512.png",
  "icone/icona-maskable-192.png",
  "icone/icona-maskable-512.png",
  "icone/apple-touch-icon.png",
  "js/auth.js",
  "js/backup.js",
  "js/charts.js",
  "js/config.js",
  "js/icone.js",
  "js/main.js",
  "js/merge.js",
  "js/model.js",
  "js/privacy.js",
  "js/stats.js",
  "js/storage.js",
  "js/sync.js",
  "js/testi.js",
  "js/ui-backup.js",
  "js/ui-categorie.js",
  "js/ui-impostazioni.js",
  "js/ui-movimenti.js",
  "js/ui-sincronizzazione.js",
  "js/ui-statistiche.js",
  "js/ui.js",
  "vendor/chart.umd.min.js",
  "vendor/dexie.mjs",
  "vendor/inter/inter-latin-wght-normal.woff2",
];

self.addEventListener("install", (evento) => {
  // `cache: "reload"` evita di salvare copie vecchie dalla cache HTTP del browser.
  evento.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        cache.addAll(FILE.map((f) => new Request(f, { cache: "reload" }))),
      ),
  );
});

self.addEventListener("activate", (evento) => {
  // Si cancellano solo le versioni vecchie di questa app (l'origine è condivisa).
  evento.waitUntil(
    caches
      .keys()
      .then((nomi) =>
        Promise.all(
          nomi
            .filter((nome) => nome.startsWith(PREFISSO) && nome !== CACHE)
            .map((nome) => caches.delete(nome)),
        ),
      ),
  );
});

self.addEventListener("fetch", (evento) => {
  const richiesta = evento.request;
  if (richiesta.method !== "GET") return;
  if (new URL(richiesta.url).origin !== self.location.origin) return;
  evento.respondWith(
    caches.open(CACHE).then((cache) =>
      cache
        .match(richiesta, { ignoreSearch: true })
        .then((salvata) => salvata ?? fetch(richiesta))
        // Offline, un indirizzo dell'app che non è tra i file salvati apre comunque l'app.
        .catch((errore) =>
          richiesta.mode === "navigate"
            ? cache.match("./").then((app) => app ?? Promise.reject(errore))
            : Promise.reject(errore),
        ),
    ),
  );
});
