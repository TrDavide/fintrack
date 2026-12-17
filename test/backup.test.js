import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  cellaCsv,
  contenutoBackup,
  creaCsv,
  leggiBackup,
  leggiFile,
  nomeFileBackup,
} from "../js/backup.js";
import { impostaLingua } from "../js/testi.js";

const testo = readFileSync(
  new URL("../data/esempio.json", import.meta.url),
  "utf8",
);
const esempio = JSON.parse(testo);

test("nome del file di backup", () => {
  assert.equal(nomeFileBackup("2026-12-16"), "fintrack-backup-2026-12-16.json");
});

test("export e import danno gli stessi dati (CA-7.1)", () => {
  const { dati } = leggiBackup(contenutoBackup(esempio), "2026-12-16");
  assert.deepEqual(dati, esempio);
  assert.ok(
    dati.movimenti.some((m) => m.eliminato),
    "il backup contiene anche gli eliminati",
  );
});

test("file non JSON rifiutato", () => {
  assert.deepEqual(
    leggiBackup("{ non json", "2026-12-16").errori[0].chiave,
    "file.non-json",
  );
});

test("protezione dalle formule e virgolette (CA-7.5)", () => {
  assert.equal(cellaCsv("=SOMMA(A1)", ";"), "'=SOMMA(A1)");
  assert.equal(cellaCsv("+39 333", ";"), "'+39 333");
  assert.equal(cellaCsv("-5", ";"), "'-5");
  assert.equal(cellaCsv("@utente", ";"), "'@utente");
  assert.equal(cellaCsv("pane; latte", ";"), '"pane; latte"');
  assert.equal(cellaCsv('detto "ciao"', ","), '"detto ""ciao"""');
  assert.equal(cellaCsv("riga\nnuova", ";"), '"riga\nnuova"');
  assert.equal(cellaCsv("Caffè", ";"), "Caffè");
});

test("CSV in italiano: BOM, ';', virgola decimale, uscite negative, niente eliminati (CA-7.4)", () => {
  impostaLingua("it");
  const csv = creaCsv(esempio.movimenti, esempio.categorie);
  assert.ok(csv.startsWith("﻿Data;Tipo;Categoria;Importo (€);Descrizione\r\n"));
  const righe = csv.trimEnd().split("\r\n");
  assert.equal(
    righe.length,
    1 + esempio.movimenti.filter((m) => !m.eliminato).length,
  );
  assert.equal(
    righe[1],
    "01/11/2025;Uscita;Casa e affitto;-650,00;Affitto (esempio)",
  );
  assert.ok(!csv.includes("Movimento eliminato"));
  assert.ok(csv.includes(";Luce e gas;"), "nome rinominato dall'utente");
});

test("CSV in inglese: ',' e punto decimale, categorie tradotte", () => {
  impostaLingua("en");
  const righe = creaCsv(esempio.movimenti, esempio.categorie)
    .trimEnd()
    .split("\r\n");
  assert.equal(righe[0], "﻿Date,Type,Category,Amount (€),Description");
  assert.equal(
    righe[1],
    "01/11/2025,Expense,Home and rent,-650.00,Affitto (esempio)",
  );
  impostaLingua("it");
});

test("un file che non si riesce a leggere dà un errore, non un'eccezione", async () => {
  const file = {
    size: 10,
    text: () => Promise.reject(new Error("NotReadableError")),
  };
  assert.deepEqual(await leggiFile(file), {
    errori: [{ dove: "file", indice: -1, chiave: "file.illeggibile" }],
  });
});
