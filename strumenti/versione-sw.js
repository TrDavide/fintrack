// Calcola l'impronta dei file salvati dal service worker e la scrive in VERSIONE.
// Uso: npm run versione (dopo ogni modifica ai file dell'app).

import { readFileSync, writeFileSync } from "node:fs";
import { impronta } from "./impronta-sw.js";

const percorso = "service-worker.js";
const testo = readFileSync(percorso, "utf8");
const nuova = impronta(testo);
writeFileSync(
  percorso,
  testo.replace(/const VERSIONE = "[^"]*";/, `const VERSIONE = "${nuova}";`),
);
console.log(`VERSIONE = ${nuova}`);
