// Sincronizzazione con Google Drive: un solo file `bilancio.json` nella cartella
// nascosta dell'app (appDataFolder). Drive API v3 chiamata con fetch.
// Algoritmo: scarica → valida con model.js → unisci con merge.js → salva in locale → carica.

import * as auth from "./auth.js";
import * as storage from "./storage.js";
import {
  DIMENSIONE_MASSIMA_FILE,
  convertiFile,
  dataLocale,
  erroriFile,
} from "./model.js";
import { stessiDati, unisci } from "./merge.js";

const API = "https://www.googleapis.com/drive/v3";
const API_CARICAMENTO = "https://www.googleapis.com/upload/drive/v3";
export const NOME_FILE = "bilancio.json";
const TENTATIVI = 3;

/**
 * Errore della sincronizzazione. `tipo`: "token" (serve un nuovo accesso), "rete",
 * "drive" (Google ha risposto con un errore), "file-non-valido", "conflitto".
 */
export class ErroreSincronizzazione extends Error {
  constructor(tipo, dettagli = []) {
    super(`Sincronizzazione non riuscita: ${tipo}`);
    this.name = "ErroreSincronizzazione";
    this.tipo = tipo;
    this.dettagli = dettagli;
  }
}

async function chiama(url, opzioni = {}) {
  const token = auth.tokenAttuale();
  if (!token) throw new ErroreSincronizzazione("token");
  let risposta;
  try {
    risposta = await fetch(url, {
      ...opzioni,
      cache: "no-store",
      headers: { ...opzioni.headers, Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new ErroreSincronizzazione("rete");
  }
  if (risposta.status === 401) {
    auth.dimenticaToken();
    throw new ErroreSincronizzazione("token");
  }
  if (!risposta.ok) {
    throw new ErroreSincronizzazione("drive", [String(risposta.status)]);
  }
  return risposta;
}

/** Legge il corpo di una risposta: anche qui la rete può cadere, o Google rispondere male. */
async function corpo(risposta, formato) {
  try {
    return formato === "byte"
      ? await risposta.arrayBuffer()
      : await risposta.json();
  } catch (errore) {
    if (errore instanceof SyntaxError)
      throw new ErroreSincronizzazione("drive", ["risposta"]);
    throw new ErroreSincronizzazione("rete");
  }
}

/** Identificativo e email dell'account (servono il solo permesso drive.appdata). */
export async function leggiAccount() {
  const risposta = await chiama(
    `${API}/about?fields=${encodeURIComponent("user(permissionId,emailAddress)")}`,
  );
  const { user } = await corpo(risposta);
  if (typeof user?.permissionId !== "string" || user.permissionId === "") {
    throw new ErroreSincronizzazione("drive", ["account"]);
  }
  return {
    permissionId: user.permissionId,
    email: typeof user.emailAddress === "string" ? user.emailAddress : "",
  };
}

/** Impronta SHA-256 (esadecimale) dell'identificativo: l'unica cosa salvata sul dispositivo. */
export async function improntaAccount(permissionId) {
  const byte = new TextEncoder().encode(`bilancio:${permissionId}`);
  const hash = await crypto.subtle.digest("SHA-256", byte);
  return [...new Uint8Array(hash)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function cercaFile() {
  const parametri = new URLSearchParams({
    spaces: "appDataFolder",
    q: `name = '${NOME_FILE}' and trashed = false`,
    fields: "files(id,version)",
    orderBy: "createdTime",
    pageSize: "10",
  });
  const { files } = await corpo(await chiama(`${API}/files?${parametri}`));
  return Array.isArray(files) && files.length > 0 ? files[0] : null;
}

async function versioneFile(id) {
  const risposta = await chiama(
    `${API}/files/${encodeURIComponent(id)}?fields=version`,
  );
  return (await corpo(risposta)).version;
}

async function scaricaFile(id) {
  const risposta = await chiama(
    `${API}/files/${encodeURIComponent(id)}?alt=media`,
  );
  // Il limite è in byte, come per l'import di un file (non in caratteri).
  const contenuto = await corpo(risposta, "byte");
  if (contenuto.byteLength > DIMENSIONE_MASSIMA_FILE) {
    throw new ErroreSincronizzazione("file-non-valido", ["file.troppo-grande"]);
  }
  const testo = new TextDecoder().decode(contenuto);
  let letto, dati;
  try {
    // Un file scritto da una versione precedente dell'app si converte prima del controllo.
    letto = JSON.parse(testo);
    dati = convertiFile(letto);
  } catch {
    throw new ErroreSincronizzazione("file-non-valido", ["file.non-json"]);
  }
  // Input non fidato: si controlla per intero prima di usarlo (CA-9.7).
  const errori = erroriFile(dati, dataLocale(new Date()));
  if (errori.length > 0) {
    throw new ErroreSincronizzazione(
      "file-non-valido",
      errori.map((e) => e.chiave),
    );
  }
  return { dati, vecchioFormato: letto.versione !== dati.versione };
}

/**
 * Legge lo stato di Drive: { file: {id, version} | null, dati: oggetto validato | null,
 * vecchioFormato: true se il file è di una versione precedente e va riscritto }.
 */
export async function leggiDrive() {
  const file = await cercaFile();
  if (!file) return { file: null, dati: null, vecchioFormato: false };
  return { file, ...(await scaricaFile(file.id)) };
}

async function caricaFile(file, dati) {
  const contenuto = JSON.stringify(dati);
  if (file) {
    await chiama(
      `${API_CARICAMENTO}/files/${encodeURIComponent(file.id)}?uploadType=media&fields=id`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: contenuto,
      },
    );
    return;
  }
  const confine = `bilancio-${crypto.randomUUID()}`;
  const metadati = JSON.stringify({
    name: NOME_FILE,
    parents: ["appDataFolder"],
    mimeType: "application/json",
  });
  const corpo = [
    `--${confine}`,
    "Content-Type: application/json; charset=UTF-8",
    "",
    metadati,
    `--${confine}`,
    "Content-Type: application/json",
    "",
    contenuto,
    `--${confine}--`,
    "",
  ].join("\r\n");
  await chiama(`${API_CARICAMENTO}/files?uploadType=multipart&fields=id`, {
    method: "POST",
    headers: { "Content-Type": `multipart/related; boundary=${confine}` },
    body: corpo,
  });
}

/**
 * Unisce i dati di Drive (già letti con leggiDrive) a quelli locali e carica il risultato.
 * Se nel frattempo un altro dispositivo ha cambiato il file, riparte da capo.
 * Restituisce i dati uniti.
 */
export async function unisciECarica(drive) {
  let stato = drive;
  for (let tentativo = 0; tentativo < TENTATIVI; tentativo++) {
    const adesso = new Date().toISOString();
    const unito = await storage.unisciDati(stato.dati, adesso);
    // Nessun cambiamento: non si carica nulla, a meno che il file sia nel formato vecchio.
    if (stato.dati && !stato.vecchioFormato && stessiDati(unito, stato.dati))
      return unito;
    const versioneAttuale = stato.file
      ? await versioneFile(stato.file.id)
      : null;
    if (stato.file && versioneAttuale !== stato.file.version) {
      stato = await leggiDrive(); // un altro dispositivo ha scritto: si riunisce
      continue;
    }
    if (!stato.file) {
      const comparso = await cercaFile();
      if (comparso) {
        stato = await leggiDrive();
        continue;
      }
    }
    await caricaFile(stato.file, unito);
    return unito;
  }
  throw new ErroreSincronizzazione("conflitto");
}

/**
 * Rilegge Drive e dice se contiene già tutto ciò che c'è su questo dispositivo.
 * Serve prima di cancellare i dati locali: Drive v3 non permette un caricamento
 * condizionato, quindi un altro dispositivo potrebbe aver sovrascritto il file.
 */
export async function tuttoSuDrive() {
  const { dati } = await leggiDrive();
  if (!dati) return false;
  const locale = await storage.esportaTutto();
  return stessiDati(unisci(locale, dati, new Date().toISOString()), dati);
}
