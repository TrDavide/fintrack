// Impronta (SHA-256, primi 12 caratteri) dei file elencati in service-worker.js.
// Usata da strumenti/versione-sw.js e da test/service-worker.test.js.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

/** I file elencati nella costante FILE di service-worker.js. */
export function fileDelServiceWorker(testo) {
  const elenco = /const FILE = \[([\s\S]*?)\];/.exec(testo)[1];
  return [...elenco.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
}

export function impronta(testo) {
  const hash = createHash("sha256");
  // Il codice del service worker conta anche lui, tranne la riga VERSIONE.
  hash.update(testo.replace(/const VERSIONE = "[^"]*";/, ""));
  for (const file of fileDelServiceWorker(testo)) {
    if (file === "./") continue; // è index.html
    hash.update(`\n${file}\n`);
    hash.update(readFileSync(file));
  }
  return hash.digest("hex").slice(0, 12);
}
