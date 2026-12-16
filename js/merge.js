// Unione dei dati tra dispositivi (funzioni pure: niente DOM, storage o rete).
// Regole in CLAUDE.md ("Sincronizzazione con Google Drive") e SPEC.md §4.9.

import {
  VERSIONE_FORMATO,
  creaCategoriePredefinite,
  normalizzaNome,
} from "./model.js";

/** Millisecondi di un timestamp ISO (accetta anche le forme senza millisecondi). */
function istante(timestamp) {
  return Date.parse(timestamp);
}

/** Testo stabile di un record (chiavi ordinate), per confronti e spareggi. */
function impronta(record) {
  const ordinato = {};
  for (const chiave of Object.keys(record).sort())
    ordinato[chiave] = record[chiave];
  return JSON.stringify(ordinato);
}

/**
 * Sceglie tra due versioni dello stesso record: vince `aggiornatoIl` più recente.
 * A parità (raro) la scelta non dipende da quale dispositivo unisce, così tutti
 * arrivano allo stesso risultato: prima l'eliminazione, poi il testo maggiore.
 */
export function piuRecente(a, b) {
  const differenza = istante(a.aggiornatoIl) - istante(b.aggiornatoIl);
  if (differenza !== 0) return differenza > 0 ? a : b;
  if (a.eliminato !== b.eliminato) return a.eliminato ? a : b;
  return impronta(a) >= impronta(b) ? a : b;
}

/** Unisce due elenchi di record per `id`. L'ordine del risultato è per `id`. */
export function unisciRecord(locali, remoti) {
  const perId = new Map();
  for (const record of [...locali, ...remoti]) {
    const presente = perId.get(record.id);
    perId.set(record.id, presente ? piuRecente(presente, record) : record);
  }
  return [...perId.values()].sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );
}

/** Ordine della categoria che resta quando due si fondono: la più vecchia, poi l'id minore. */
function primaCategoria(a, b) {
  const differenza = istante(a.creatoIl) - istante(b.creatoIl);
  if (differenza !== 0) return differenza < 0 ? a : b;
  return a.id <= b.id ? a : b;
}

/**
 * Categorie doppie (SPEC §4.9): due categorie non eliminate dello stesso tipo con lo
 * stesso nome (senza maiuscole) diventano una. Si confronta il campo `nome`, che non
 * dipende dalla lingua del dispositivo, così ogni dispositivo sceglie le stesse.
 * Restituisce una Map idEliminato → idCheResta.
 */
export function trovaDoppie(categorie) {
  const resta = new Map(); // chiave tipo+nome → categoria che resta
  for (const c of categorie) {
    if (c.eliminato) continue;
    const chiave = `${c.tipo}\u0000${normalizzaNome(c.nome)}`;
    const altra = resta.get(chiave);
    resta.set(chiave, altra ? primaCategoria(altra, c) : c);
  }
  const fusioni = new Map();
  for (const c of categorie) {
    if (c.eliminato) continue;
    const vincitrice = resta.get(`${c.tipo}\u0000${normalizzaNome(c.nome)}`);
    if (vincitrice.id !== c.id) fusioni.set(c.id, vincitrice.id);
  }
  return fusioni;
}

/**
 * Fondendo le categorie doppie il budget non si perde: se quella che resta non ne ha
 * e una di quelle fuse sì, prende quello modificato più di recente (a parità, `id` minore).
 * Restituisce una Map idCheResta → budgetMensileCent.
 */
function budgetDaEreditare(categorie, fusioni) {
  const perId = new Map(categorie.map((c) => [c.id, c]));
  const scelte = new Map(); // idCheResta → categoria fusa da cui prendere il budget
  for (const [idFusa, idResta] of fusioni) {
    const fusa = perId.get(idFusa);
    if (perId.get(idResta).budgetMensileCent != null) continue;
    if (fusa.budgetMensileCent == null) continue;
    const scelta = scelte.get(idResta);
    const differenza = scelta
      ? istante(fusa.aggiornatoIl) - istante(scelta.aggiornatoIl)
      : 0;
    const meglio =
      !scelta || differenza > 0 || (differenza === 0 && fusa.id < scelta.id);
    if (meglio) scelte.set(idResta, fusa);
  }
  return new Map([...scelte].map(([id, c]) => [id, c.budgetMensileCent]));
}

/**
 * Rende coerenti i dati uniti, in due passi:
 * 1. un movimento non eliminato che punta a una categoria eliminata su un altro
 *    dispositivo la fa tornare attiva (una categoria usata non si può eliminare);
 * 2. le categorie doppie si fondono: i movimenti (e il budget, se quella che resta
 *    non ne ha uno) passano a quella che resta.
 * Ogni record cambiato riceve `aggiornatoIl = adesso`, così la correzione si propaga.
 */
export function rendiCoerente(dati, adesso) {
  const usate = new Set(
    dati.movimenti.filter((m) => !m.eliminato).map((m) => m.categoriaId),
  );
  const ripristinate = dati.categorie.map((c) =>
    c.eliminato && usate.has(c.id)
      ? { ...c, eliminato: false, aggiornatoIl: adesso }
      : c,
  );
  const fusioni = trovaDoppie(ripristinate);
  const budgetEreditati = budgetDaEreditare(ripristinate, fusioni);
  const categorie = ripristinate.map((c) => {
    if (fusioni.has(c.id))
      return { ...c, eliminato: true, aggiornatoIl: adesso };
    if (budgetEreditati.has(c.id)) {
      const budgetMensileCent = budgetEreditati.get(c.id);
      return { ...c, budgetMensileCent, aggiornatoIl: adesso };
    }
    return c;
  });
  const movimenti = dati.movimenti.map((m) =>
    fusioni.has(m.categoriaId)
      ? { ...m, categoriaId: fusioni.get(m.categoriaId), aggiornatoIl: adesso }
      : m,
  );
  return { versione: dati.versione, categorie, movimenti };
}

/**
 * Unisce i dati di questo dispositivo con quelli di Drive (entrambi già validati).
 * Nessun record va perso: si tiene la versione più recente di ciascuno.
 */
export function unisci(locale, remoto, adesso) {
  return rendiCoerente(
    {
      versione: VERSIONE_FORMATO,
      categorie: unisciRecord(locale.categorie, remoto.categorie),
      movimenti: unisciRecord(locale.movimenti, remoto.movimenti),
    },
    adesso,
  );
}

/** Vero se i due insiemi di dati contengono gli stessi record (ordine a parte). */
export function stessiDati(a, b) {
  const firma = (dati) =>
    ["categorie", "movimenti"]
      .map((tabella) => dati[tabella].map(impronta).sort().join("\n"))
      .join("\n\n");
  return firma(a) === firma(b);
}

/**
 * Import di un backup con Google collegato ("sostituisce ovunque"): i record del file
 * diventano i più recenti e tutti gli altri che si conoscono (`attuali`: dati locali uniti
 * a quelli di Drive) vengono eliminati logicamente, così l'eliminazione arriva anche su
 * Drive e sugli altri dispositivi.
 */
export function sostituisciOvunque(attuali, nuovi, adesso) {
  const tabella = (nome) => {
    const nelFile = new Set(nuovi[nome].map((r) => r.id));
    const eliminati = attuali[nome]
      .filter((r) => !nelFile.has(r.id))
      .map((r) => ({ ...r, eliminato: true, aggiornatoIl: adesso }));
    const importati = nuovi[nome].map((r) => ({ ...r, aggiornatoIl: adesso }));
    return unisciRecord(importati, eliminati);
  };
  return {
    versione: VERSIONE_FORMATO,
    categorie: tabella("categorie"),
    movimenti: tabella("movimenti"),
  };
}

/** I record di `dopo` nuovi o diversi rispetto a `prima` (stesso id): quelli da scrivere. */
export function recordCambiati(prima, dopo) {
  const precedenti = new Map(prima.map((r) => [r.id, impronta(r)]));
  return dopo.filter((r) => precedenti.get(r.id) !== impronta(r));
}

/** Numero di movimenti non eliminati: serve al riepilogo del primo accesso. */
export function contaMovimenti(dati) {
  return dati.movimenti.filter((m) => !m.eliminato).length;
}

/**
 * Vero se i dati contengono qualcosa dell'utente: almeno un movimento (anche eliminato)
 * o una categoria creata o cambiata da lui. Le categorie predefinite intatte non contano:
 * se una delle due parti ha solo quelle, i dati si copiano senza domande (SPEC §4.9).
 */
export function haDatiPropri(dati) {
  if (dati.movimenti.length > 0) return true;
  const intatte = new Map(
    creaCategoriePredefinite().map((c) => [c.id, impronta(c)]),
  );
  return dati.categorie.some((c) => intatte.get(c.id) !== impronta(c));
}
