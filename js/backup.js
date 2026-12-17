// Backup: lettura e controllo del file JSON, export CSV, download.
// Le funzioni che preparano i contenuti sono pure; solo `scarica` e `leggiFile` toccano il browser.

import { DIMENSIONE_MASSIMA_FILE, convertiFile, erroriFile } from "./model.js";
import { formattaData, linguaCorrente, nomeCategoria, t } from "./testi.js";

/** Nome del file di backup, es. "fintrack-backup-2026-12-16.json". */
export function nomeFileBackup(oggi) {
  return `fintrack-backup-${oggi}.json`;
}

export function nomeFileCsv(oggi) {
  return `fintrack-movimenti-${oggi}.csv`;
}

/** Contenuto del file di backup: lo stesso formato di Drive, compresi i record eliminati. */
export function contenutoBackup(dati) {
  return JSON.stringify(dati, null, 2);
}

/**
 * Legge il testo di un file di backup e lo controlla tutto.
 * Restituisce { dati } oppure { errori: [{ dove, indice, chiave }] }.
 */
export function leggiBackup(testo, oggi) {
  let dati;
  try {
    dati = JSON.parse(testo);
  } catch {
    return { errori: [{ dove: "file", indice: -1, chiave: "file.non-json" }] };
  }
  dati = convertiFile(dati); // i backup della versione 1 restano importabili
  const errori = erroriFile(dati, oggi);
  return errori.length > 0 ? { errori } : { dati };
}

// ---------------------------------------------------------------- CSV

const INIZIO_FORMULA = /^[=+\-@\t\r]/;

/**
 * Prepara un testo per una cella CSV: un apostrofo davanti a ciò che Excel
 * eseguirebbe come formula, e le virgolette se servono.
 */
export function cellaCsv(valore, separatore) {
  let testo = String(valore);
  if (INIZIO_FORMULA.test(testo)) testo = `'${testo}`;
  if (testo.includes(separatore) || /["\r\n]/.test(testo)) {
    testo = `"${testo.replaceAll('"', '""')}"`;
  }
  return testo;
}

/** Importo con segno (uscite negative) e separatore decimale della lingua, senza simbolo. */
function importoCsv(m, decimale) {
  const segno = m.tipo === "uscita" ? "-" : "";
  const interi = Math.floor(m.importoCent / 100);
  const centesimi = String(m.importoCent % 100).padStart(2, "0");
  return `${segno}${interi}${decimale}${centesimi}`;
}

/**
 * CSV dei movimenti non eliminati, dal più vecchio, per Excel.
 * Italiano: separatore ";" e virgola decimale; inglese: "," e punto. UTF-8 con BOM.
 */
export function creaCsv(movimenti, categorie) {
  const italiano = linguaCorrente() === "it";
  const separatore = italiano ? ";" : ",";
  const decimale = italiano ? "," : ".";
  const nomi = new Map(categorie.map((c) => [c.id, nomeCategoria(c)]));
  const intestazione = [
    "csv.data",
    "csv.tipo",
    "csv.categoria",
    "csv.importo",
    "csv.descrizione",
  ].map((chiave) => t(chiave));
  const righe = movimenti
    .filter((m) => !m.eliminato)
    .sort(
      (x, y) =>
        x.data.localeCompare(y.data) || x.creatoIl.localeCompare(y.creatoIl),
    )
    .map((m) => [
      formattaData(m.data),
      t(`tipo.${m.tipo}`),
      cellaCsv(nomi.get(m.categoriaId) ?? "", separatore),
      importoCsv(m, decimale),
      cellaCsv(m.descrizione, separatore),
    ]);
  return (
    "﻿" +
    [intestazione, ...righe].map((r) => r.join(separatore)).join("\r\n") +
    "\r\n"
  );
}

// ---------------------------------------------------------------- browser

/** Fa scaricare un file con il contenuto indicato. */
export function scarica(nome, contenuto, tipo) {
  const url = URL.createObjectURL(new Blob([contenuto], { type: tipo }));
  const link = document.createElement("a");
  link.href = url;
  link.download = nome;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Legge un file scelto dall'utente come testo, rifiutando quelli troppo grandi. */
export async function leggiFile(file) {
  if (file.size > DIMENSIONE_MASSIMA_FILE) {
    return {
      errori: [{ dove: "file", indice: -1, chiave: "file.troppo-grande" }],
    };
  }
  try {
    return { testo: await file.text() };
  } catch {
    return {
      errori: [{ dove: "file", indice: -1, chiave: "file.illeggibile" }],
    };
  }
}
