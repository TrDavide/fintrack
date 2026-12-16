// Unico punto di accesso ai dati locali (IndexedDB tramite Dexie).
// Nessun altro modulo usa IndexedDB o localStorage.

import Dexie from "../vendor/dexie.mjs";
import {
  creaCategoriePredefinite,
  contaUsi,
  dataLocale,
  erroriCategoria,
  erroriFile,
  erroriMovimento,
  eUltimaDelTipo,
  VERSIONE_FORMATO,
} from "./model.js";
import { recordCambiati, sostituisciOvunque, unisci } from "./merge.js";

const db = new Dexie("bilancio");

db.version(1).stores({
  movimenti: "id, data, tipo, categoriaId, aggiornatoIl",
  categorie: "id, tipo, aggiornatoIl",
  // Preferenze di questo dispositivo: non vanno nel backup e non si sincronizzano.
  impostazioni: "chiave",
});

// Versione 2 (fase 7): budget mensile sulle categorie. Stesse tabelle, un campo in più.
db.version(2)
  .stores({
    movimenti: "id, data, tipo, categoriaId, aggiornatoIl",
    categorie: "id, tipo, aggiornatoIl",
    impostazioni: "chiave",
  })
  .upgrade((tx) =>
    tx
      .table("categorie")
      .toCollection()
      .modify((c) => {
        if (!("budgetMensileCent" in c)) c.budgetMensileCent = null;
      }),
  );

function adesso() {
  return new Date().toISOString();
}

function oggi() {
  return dataLocale(new Date());
}

/** Errore di validazione: `dettagli` è l'elenco delle chiavi di errore. */
export class ErroreDati extends Error {
  constructor(dettagli) {
    super(`Dati non validi: ${dettagli.join(", ")}`);
    this.name = "ErroreDati";
    this.dettagli = dettagli;
  }
}

export async function apri() {
  await db.open();
}

// ---------------------------------------------------------------- movimenti

export async function elencaMovimenti() {
  return db.movimenti.toArray();
}

/** Controllo e scrittura nella stessa transazione: la categoria non può sparire nel mezzo. */
async function salvaMovimentoValidato(m) {
  return db.transaction("rw", db.categorie, db.movimenti, async () => {
    const categorie = await db.categorie.toArray();
    const errori = erroriMovimento(m, categorie, oggi());
    if (errori.length > 0) throw new ErroreDati(errori);
    await db.movimenti.put(m);
    return m;
  });
}

/** `dati`: { tipo, importoCent, data, categoriaId, descrizione }. */
export async function aggiungiMovimento(dati) {
  const ora = adesso();
  const m = {
    id: crypto.randomUUID(),
    data: dati.data,
    tipo: dati.tipo,
    importoCent: dati.importoCent,
    categoriaId: dati.categoriaId,
    descrizione: dati.descrizione,
    creatoIl: ora,
    aggiornatoIl: ora,
    eliminato: false,
  };
  await salvaMovimentoValidato(m);
  await richiediPersistenzaUnaVolta();
  return m;
}

/** Dopo il primo salvataggio chiede al browser di non cancellare i dati (una volta sola). */
// Non lancia mai errori: il movimento è già salvato e non deve sembrare fallito.
async function richiediPersistenzaUnaVolta() {
  try {
    if (await leggiImpostazione("persistenzaChiesta")) return;
    await salvaImpostazione("persistenzaChiesta", true);
    await richiediPersistenza();
  } catch (errore) {
    console.warn("Storage persistente non disponibile", errore);
  }
}

/** Vero se il browser ha concesso lo storage persistente. */
export async function persistenzaAttiva() {
  return Boolean(await navigator.storage?.persisted?.());
}

/** Aggiorna i campi modificabili di un movimento esistente. */
export async function aggiornaMovimento(m) {
  return db.transaction("rw", db.categorie, db.movimenti, async () => {
    const esistente = await db.movimenti.get(m.id);
    if (!esistente) throw new ErroreDati(["movimento.inesistente"]);
    const aggiornato = {
      ...esistente,
      data: m.data,
      tipo: m.tipo,
      importoCent: m.importoCent,
      categoriaId: m.categoriaId,
      descrizione: m.descrizione,
      aggiornatoIl: adesso(),
    };
    return salvaMovimentoValidato(aggiornato);
  });
}

async function impostaEliminato(tabella, id, eliminato) {
  await db.transaction("rw", tabella, async () => {
    const esistente = await tabella.get(id);
    if (!esistente) throw new ErroreDati(["record.inesistente"]);
    await tabella.update(id, { eliminato, aggiornatoIl: adesso() });
  });
}

/** Eliminazione logica. */
export async function eliminaMovimento(id) {
  await impostaEliminato(db.movimenti, id, true);
}

/** Annulla l'eliminazione logica. */
export async function ripristinaMovimento(id) {
  await impostaEliminato(db.movimenti, id, false);
}

// ---------------------------------------------------------------- categorie

export async function elencaCategorie() {
  return db.categorie.toArray();
}

/** Crea le categorie predefinite se non ce n'è ancora nessuna. */
export async function creaCategorieIniziali() {
  await db.transaction("rw", db.categorie, async () => {
    if ((await db.categorie.count()) > 0) return;
    await db.categorie.bulkPut(creaCategoriePredefinite());
  });
}

/**
 * Crea o aggiorna una categoria. `dati`: { id?, nome?, tipo, colore, budgetMensileCent? }.
 * Per una categoria esistente `nome` è undefined se l'utente non l'ha cambiato:
 * così una predefinita resta tradotta. Il tipo di una categoria esistente non cambia.
 * `budgetMensileCent` undefined lascia il budget com'è; null lo toglie.
 */
export async function salvaCategoria(dati) {
  // Lettura e scrittura nella stessa transazione: due salvataggi non si sovrascrivono.
  return db.transaction("rw", db.categorie, () => salvaCategoriaOra(dati));
}

async function salvaCategoriaOra(dati) {
  const ora = adesso();
  const esistente = dati.id ? await db.categorie.get(dati.id) : undefined;
  if (dati.id && !esistente) throw new ErroreDati(["categoria.inesistente"]);
  const c = esistente
    ? {
        ...esistente,
        nome: dati.nome === undefined ? esistente.nome : dati.nome.trim(),
        colore: dati.colore,
        rinominata: esistente.rinominata || dati.nome !== undefined,
        budgetMensileCent:
          dati.budgetMensileCent === undefined
            ? esistente.budgetMensileCent
            : dati.budgetMensileCent,
        aggiornatoIl: ora,
      }
    : {
        id: crypto.randomUUID(),
        nome: String(dati.nome ?? "").trim(),
        tipo: dati.tipo,
        colore: dati.colore,
        rinominata: false,
        budgetMensileCent: dati.budgetMensileCent ?? null,
        creatoIl: ora,
        aggiornatoIl: ora,
        eliminato: false,
      };
  const errori = erroriCategoria(c);
  if (errori.length > 0) throw new ErroreDati(errori);
  await db.categorie.put(c);
  return c;
}

/** Eliminazione logica; rifiutata se la categoria è usata o è l'ultima del suo tipo. */
export async function eliminaCategoria(id) {
  await db.transaction("rw", db.categorie, db.movimenti, async () => {
    const categoria = await db.categorie.get(id);
    if (!categoria) throw new ErroreDati(["categoria.inesistente"]);
    const categorie = await db.categorie.toArray();
    if (eUltimaDelTipo(categoria, categorie))
      throw new ErroreDati(["categoria.ultima"]);
    const movimenti = await db.movimenti
      .where("categoriaId")
      .equals(id)
      .toArray();
    if (contaUsi(id, movimenti) > 0) throw new ErroreDati(["categoria.usata"]);
    await db.categorie.update(id, { eliminato: true, aggiornatoIl: adesso() });
  });
}

/** Sposta tutti i movimenti di `daId` in `aId` (stesso tipo) ed elimina `daId`. */
export async function spostaEdEliminaCategoria(daId, aId) {
  await db.transaction("rw", db.categorie, db.movimenti, async () => {
    const da = await db.categorie.get(daId);
    const a = await db.categorie.get(aId);
    if (!da || !a || a.eliminato || da.id === a.id || da.tipo !== a.tipo) {
      throw new ErroreDati(["categoria.destinazione"]);
    }
    const ora = adesso();
    await db.movimenti
      .where("categoriaId")
      .equals(daId)
      .modify({ categoriaId: aId, aggiornatoIl: ora });
    await db.categorie.update(daId, { eliminato: true, aggiornatoIl: ora });
  });
}

// ---------------------------------------------------------------- tutto

/** Tutti i dati nel formato di backup e di Drive. */
export async function esportaTutto() {
  // Una sola transazione di lettura: categorie e movimenti dello stesso momento.
  return db.transaction("r", db.categorie, db.movimenti, async () => {
    const categorie = await db.categorie.toArray();
    const movimenti = await db.movimenti.toArray();
    return { versione: VERSIONE_FORMATO, categorie, movimenti };
  });
}

/** Sostituisce tutti i dati, dopo averli controllati di nuovo per intero. */
export async function sostituisciTutto(dati) {
  const errori = erroriFile(dati, oggi());
  if (errori.length > 0) throw new ErroreDati(errori.map((e) => e.chiave));
  await db.transaction("rw", db.categorie, db.movimenti, async () => {
    await db.movimenti.clear();
    await db.categorie.clear();
    await db.categorie.bulkPut(dati.categorie);
    await db.movimenti.bulkPut(dati.movimenti);
  });
}

/**
 * Unisce ai dati locali quelli arrivati da Drive (già validati; null se su Drive non c'è
 * ancora nulla) e scrive solo i record cambiati. Tutto in una transazione, così un
 * salvataggio fatto nel frattempo non va perso. Restituisce i dati uniti.
 */
export async function unisciDati(remoto, ora = adesso()) {
  return db.transaction("rw", db.categorie, db.movimenti, async () => {
    const locale = await esportaTutto();
    const unito = unisci(
      locale,
      remoto ?? { versione: VERSIONE_FORMATO, categorie: [], movimenti: [] },
      ora,
    );
    const errori = erroriFile(unito, oggi());
    if (errori.length > 0) throw new ErroreDati(errori.map((e) => e.chiave));
    await db.categorie.bulkPut(
      recordCambiati(locale.categorie, unito.categorie),
    );
    await db.movimenti.bulkPut(
      recordCambiati(locale.movimenti, unito.movimenti),
    );
    return unito;
  });
}

/**
 * Import con Google collegato: sostituisce i dati locali con quelli del file, eliminando
 * logicamente tutto il resto (anche ciò che è solo su Drive, passato in `remoto`).
 * La sincronizzazione successiva porta il risultato su Drive.
 */
export async function sostituisciOvunqueDati(dati, remoto, ora = adesso()) {
  const errori = erroriFile(dati, oggi());
  if (errori.length > 0) throw new ErroreDati(errori.map((e) => e.chiave));
  await db.transaction("rw", db.categorie, db.movimenti, async () => {
    const locale = await esportaTutto();
    const conosciuti = remoto ? unisci(locale, remoto, ora) : locale;
    const risultato = sostituisciOvunque(conosciuti, dati, ora);
    const erroriRisultato = erroriFile(risultato, oggi());
    if (erroriRisultato.length > 0) {
      throw new ErroreDati(erroriRisultato.map((e) => e.chiave));
    }
    await db.movimenti.clear();
    await db.categorie.clear();
    await db.categorie.bulkPut(risultato.categorie);
    await db.movimenti.bulkPut(risultato.movimenti);
  });
}

/** Toglie movimenti e categorie e rimette le categorie predefinite (account diverso). */
export async function svuotaDati() {
  await db.transaction("rw", db.categorie, db.movimenti, async () => {
    await db.movimenti.clear();
    await db.categorie.clear();
    await db.categorie.bulkPut(creaCategoriePredefinite());
  });
}

/** Cancella tutti i dati dell'app da questo browser, impostazioni comprese. */
export async function cancellaTutto() {
  await db.transaction(
    "rw",
    db.categorie,
    db.movimenti,
    db.impostazioni,
    async () => {
      await db.movimenti.clear();
      await db.categorie.clear();
      await db.impostazioni.clear();
    },
  );
}

/** Chiede al browser di non cancellare i dati quando lo spazio scarseggia. */
export async function richiediPersistenza() {
  if (!navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}

// ---------------------------------------------------------------- impostazioni

export async function leggiImpostazione(chiave, predefinito = undefined) {
  const riga = await db.impostazioni.get(chiave);
  return riga ? riga.valore : predefinito;
}

export async function salvaImpostazione(chiave, valore) {
  await db.impostazioni.put({ chiave, valore });
}
