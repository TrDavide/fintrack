// Il service worker deve salvare tutti i file dell'app e avere la VERSIONE aggiornata.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { fileDelServiceWorker, impronta } from "../strumenti/impronta-sw.js";

// I percorsi partono dalla cartella del progetto, da dovunque si lancino i test.
process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const testo = readFileSync("service-worker.js", "utf8");
const elencati = fileDelServiceWorker(testo);

test("ogni file elencato nel service worker esiste", () => {
  for (const file of elencati) {
    if (file !== "./") assert.ok(existsSync(file), `manca ${file}`);
  }
});

test("tutti i file dell'app sono nell'elenco del service worker", () => {
  const cartella = (nome, filtro = () => true) =>
    readdirSync(nome)
      .filter(filtro)
      .map((f) => `${nome}/${f}`);
  const necessari = [
    "index.html",
    "privacy.html",
    "manifest.webmanifest",
    ...cartella("js"),
    ...cartella("css"),
    ...cartella("icone"),
    ...cartella("vendor", (f) => !f.endsWith(".md")),
  ];
  const mancanti = necessari.filter((f) => !elencati.includes(f));
  assert.deepEqual(mancanti, [], "aggiungili a FILE in service-worker.js");
});

test("VERSIONE corrisponde ai file attuali (altrimenti: npm run versione)", () => {
  const attuale = /const VERSIONE = "([^"]*)";/.exec(testo)[1];
  assert.equal(attuale, impronta(testo));
});
