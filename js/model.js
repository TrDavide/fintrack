// Regole dei dati: validazione di movimenti e categorie, conversione degli importi,
// categorie predefinite. Solo funzioni pure: niente DOM, niente storage, niente rete.

// Versione 2 (fase 7): le categorie hanno `budgetMensileCent` (null oppure centesimi > 0,
// solo per le uscite). I file della versione 1 si convertono con convertiFile.
export const VERSIONE_FORMATO = 2;

export const TIPI = ["entrata", "uscita"];

export const IMPORTO_MASSIMO_CENT = 999999999; // 9.999.999,99 €
export const DESCRIZIONE_MAX = 200;
export const NOME_CATEGORIA_MAX = 30;
export const DATA_MINIMA = "2000-01-01";

// Tavolozza dei colori delle categorie (12). Le prime otto sono la tavolozza
// categoriale di riferimento per i grafici; le ultime quattro completano la scelta.
export const TAVOLOZZA = [
  "#257de0", // blu
  "#f47230", // arancio
  "#00b894", // acqua
  "#f2a600", // giallo
  "#ee7fac", // magenta
  "#008a17", // verde
  "#6a4ce2", // viola
  "#ec4647", // rosso
  "#8d6e63", // marrone
  "#5f7c8a", // ardesia
  "#ad1457", // lampone
  "#8a8a8a", // grigio
];

// Categorie create al primo avvio. Il nome mostrato viene da testi.js (chiave
// "categoria.<id>") finché l'utente non la rinomina; `nome` conserva quello italiano.
export const CATEGORIE_PREDEFINITE = [
  { id: "casa", nome: "Casa e affitto", tipo: "uscita", colore: "#257de0" },
  { id: "bollette", nome: "Bollette", tipo: "uscita", colore: "#f2a600" },
  { id: "spesa", nome: "Spesa alimentare", tipo: "uscita", colore: "#008a17" },
  { id: "trasporti", nome: "Trasporti", tipo: "uscita", colore: "#6a4ce2" },
  {
    id: "ristoranti",
    nome: "Ristoranti e bar",
    tipo: "uscita",
    colore: "#f47230",
  },
  { id: "salute", nome: "Salute", tipo: "uscita", colore: "#ec4647" },
  { id: "svago", nome: "Svago", tipo: "uscita", colore: "#ee7fac" },
  {
    id: "abbigliamento",
    nome: "Abbigliamento",
    tipo: "uscita",
    colore: "#00b894",
  },
  { id: "regali", nome: "Regali", tipo: "uscita", colore: "#8d6e63" },
  { id: "altro-uscita", nome: "Altro", tipo: "uscita", colore: "#8a8a8a" },
  { id: "stipendio", nome: "Stipendio", tipo: "entrata", colore: "#257de0" },
  { id: "rimborsi", nome: "Rimborsi", tipo: "entrata", colore: "#00b894" },
  {
    id: "regali-ricevuti",
    nome: "Regali ricevuti",
    tipo: "entrata",
    colore: "#8d6e63",
  },
  { id: "vendite", nome: "Vendite", tipo: "entrata", colore: "#f47230" },
  { id: "altro-entrata", nome: "Altro", tipo: "entrata", colore: "#8a8a8a" },
];

const ID_PREDEFINITI = new Set(CATEGORIE_PREDEFINITE.map((c) => c.id));

export function ePredefinita(id) {
  return ID_PREDEFINITI.has(id);
}

/**
 * Istante fisso delle categorie predefinite appena create: così sono identiche su ogni
 * dispositivo e qualsiasi modifica dell'utente (più recente) vince nell'unione con Drive.
 */
export const ISTANTE_PREDEFINITE = "2000-01-01T00:00:00.000Z";

/** Crea i record delle categorie predefinite (di norma con l'istante fisso). */
export function creaCategoriePredefinite(adesso = ISTANTE_PREDEFINITE) {
  return CATEGORIE_PREDEFINITE.map((c) => ({
    ...c,
    rinominata: false,
    budgetMensileCent: null,
    creatoIl: adesso,
    aggiornatoIl: adesso,
    eliminato: false,
  }));
}

// ---------------------------------------------------------------- importi

const FORMATO_IMPORTO = /^(\d{1,7})(?:[.,](\d{1,2}))?$/;

/**
 * Converte il testo scritto dall'utente in centesimi interi.
 * Accetta virgola o punto come separatore decimale, al massimo 2 decimali,
 * nessun separatore delle migliaia. Restituisce { cent } oppure { errore }.
 */
export function leggiImporto(testo) {
  const pulito = String(testo ?? "").trim();
  if (pulito === "") return { errore: "importo.vuoto" };
  const parti = FORMATO_IMPORTO.exec(pulito);
  if (!parti) return { errore: "importo.formato" };
  const interi = Number(parti[1]);
  const decimali = Number((parti[2] ?? "").padEnd(2, "0"));
  const cent = interi * 100 + decimali;
  if (cent <= 0) return { errore: "importo.zero" };
  if (cent > IMPORTO_MASSIMO_CENT) return { errore: "importo.troppo" };
  return { cent };
}

/** Centesimi → testo modificabile nel modulo (es. 4550 → "45,50" o "45.50"). */
export function scriviImporto(cent, separatore = ",") {
  const interi = Math.floor(cent / 100);
  const decimali = String(cent % 100).padStart(2, "0");
  return `${interi}${separatore}${decimali}`;
}

// ---------------------------------------------------------------- date

const FORMATO_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Vero se `testo` è una data reale in formato AAAA-MM-GG. */
export function eDataValida(testo) {
  if (typeof testo !== "string") return false;
  const parti = FORMATO_DATA.exec(testo);
  if (!parti) return false;
  const [anno, mese, giorno] = parti.slice(1).map(Number);
  const d = new Date(Date.UTC(anno, mese - 1, giorno));
  return (
    d.getUTCFullYear() === anno &&
    d.getUTCMonth() === mese - 1 &&
    d.getUTCDate() === giorno
  );
}

/** Ultima data ammessa: 31/12 dell'anno successivo a quello di `oggi`. */
export function dataMassima(oggi) {
  return `${Number(oggi.slice(0, 4)) + 1}-12-31`;
}

/** Data locale di un oggetto Date in formato AAAA-MM-GG (non UTC). */
export function dataLocale(d) {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const gg = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${gg}`;
}

const FORMATO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;

export function eTimestampValido(testo) {
  return (
    typeof testo === "string" &&
    FORMATO_TIMESTAMP.test(testo) &&
    !Number.isNaN(Date.parse(testo))
  );
}

// ---------------------------------------------------------------- movimenti

const CAMPI_MOVIMENTO = [
  "id",
  "data",
  "tipo",
  "importoCent",
  "categoriaId",
  "descrizione",
  "creatoIl",
  "aggiornatoIl",
  "eliminato",
];

/**
 * Controlla i campi che l'utente compila. `categorie` è l'elenco completo;
 * `oggi` è la data AAAA-MM-GG usata per il limite massimo.
 * Restituisce un oggetto { campo: chiaveErrore } (vuoto se è tutto valido).
 */
export function erroriCampiMovimento(m, categorie, oggi) {
  const errori = {};
  if (!TIPI.includes(m.tipo)) errori.tipo = "tipo.non-valido";
  if (
    !Number.isInteger(m.importoCent) ||
    m.importoCent <= 0 ||
    m.importoCent > IMPORTO_MASSIMO_CENT
  ) {
    errori.importo = "importo.formato";
  }
  if (!eDataValida(m.data)) errori.data = "data.non-valida";
  else if (m.data < DATA_MINIMA || m.data > dataMassima(oggi)) {
    errori.data = "data.fuori-intervallo";
  }
  const categoria = categorie.find((c) => c.id === m.categoriaId);
  if (!categoria || categoria.eliminato)
    errori.categoria = "categoria.mancante";
  else if (categoria.tipo !== m.tipo)
    errori.categoria = "categoria.tipo-diverso";
  if (typeof m.descrizione !== "string")
    errori.descrizione = "descrizione.non-valida";
  else if (m.descrizione.length > DESCRIZIONE_MAX) {
    errori.descrizione = "descrizione.troppo-lunga";
  }
  return errori;
}

/**
 * Controllo completo di un movimento prima del salvataggio. Restituisce l'elenco degli errori.
 * Un movimento eliminato può puntare a una categoria eliminata (succede quando la categoria
 * è stata eliminata dopo di lui), ma la categoria deve esistere ed essere dello stesso tipo.
 */
export function erroriMovimento(m, categorie, oggi) {
  if (!m || typeof m !== "object" || Array.isArray(m))
    return ["movimento.non-valido"];
  const errori = Object.values(erroriCampiMovimento(m, categorie, oggi)).filter(
    (e) =>
      !(
        e === "categoria.mancante" &&
        m.eliminato === true &&
        categoriaEsistente(m, categorie)
      ),
  );
  if (typeof m.id !== "string" || m.id === "") errori.push("id.mancante");
  if (!eTimestampValido(m.creatoIl) || !eTimestampValido(m.aggiornatoIl)) {
    errori.push("timestamp.non-valido");
  }
  if (typeof m.eliminato !== "boolean") errori.push("eliminato.non-valido");
  if (Object.keys(m).some((k) => !CAMPI_MOVIMENTO.includes(k))) {
    errori.push("campi.in-piu");
  }
  return errori;
}

function categoriaEsistente(m, categorie) {
  return categorie.some((c) => c.id === m.categoriaId && c.tipo === m.tipo);
}

// ---------------------------------------------------------------- categorie

const CAMPI_CATEGORIA = [
  "id",
  "nome",
  "tipo",
  "colore",
  "rinominata",
  "creatoIl",
  "aggiornatoIl",
  "eliminato",
  "budgetMensileCent",
];

const FORMATO_COLORE = /^#[0-9a-f]{6}$/;

/** Confronto dei nomi senza maiuscole e senza spazi ai bordi. */
export function normalizzaNome(nome) {
  return String(nome).trim().toLocaleLowerCase("it");
}

/**
 * Controlla nome, tipo e colore di una categoria.
 * `nomeVisibile(c)` restituisce il nome mostrato di una categoria esistente
 * (le predefinite non rinominate sono tradotte), così il controllo dei doppioni
 * confronta ciò che l'utente vede.
 */
export function erroriCampiCategoria(c, categorie, nomeVisibile) {
  const errori = {};
  const nome = typeof c.nome === "string" ? c.nome.trim() : "";
  if (nome === "") errori.nome = "nome.vuoto";
  else if (nome.length > NOME_CATEGORIA_MAX) errori.nome = "nome.troppo-lungo";
  else if (nomeGiaUsato(nome, c.tipo, c.id, categorie, nomeVisibile)) {
    errori.nome = "nome.doppio";
  }
  if (!TIPI.includes(c.tipo)) errori.tipo = "tipo.non-valido";
  if (typeof c.colore !== "string" || !FORMATO_COLORE.test(c.colore)) {
    errori.colore = "colore.non-valido";
  }
  return errori;
}

export function nomeGiaUsato(nome, tipo, idEscluso, categorie, nomeVisibile) {
  const cercato = normalizzaNome(nome);
  return categorie.some(
    (altra) =>
      altra.id !== idEscluso &&
      !altra.eliminato &&
      altra.tipo === tipo &&
      normalizzaNome(nomeVisibile(altra)) === cercato,
  );
}

/**
 * Budget mensile: null (nessuno) oppure centesimi interi tra 1 e il massimo degli importi,
 * e solo per le categorie di uscita. Restituisce la chiave dell'errore oppure null.
 */
export function erroreBudget(budgetCent, tipo) {
  if (budgetCent === null) return null;
  if (
    !Number.isInteger(budgetCent) ||
    budgetCent <= 0 ||
    budgetCent > IMPORTO_MASSIMO_CENT
  ) {
    return "budget.non-valido";
  }
  return tipo === "uscita" ? null : "budget.solo-uscite";
}

/** Controllo completo di una categoria (struttura del record). */
export function erroriCategoria(c) {
  if (!c || typeof c !== "object" || Array.isArray(c))
    return ["categoria.non-valida"];
  const errori = [];
  if (typeof c.id !== "string" || c.id === "" || c.id.length > 64) {
    errori.push("id.mancante");
  }
  const nome = typeof c.nome === "string" ? c.nome.trim() : "";
  if (nome === "" || nome.length > NOME_CATEGORIA_MAX)
    errori.push("nome.non-valido");
  if (!TIPI.includes(c.tipo)) errori.push("tipo.non-valido");
  if (typeof c.colore !== "string" || !FORMATO_COLORE.test(c.colore)) {
    errori.push("colore.non-valido");
  }
  if (typeof c.rinominata !== "boolean") errori.push("rinominata.non-valida");
  if (erroreBudget(c.budgetMensileCent, c.tipo))
    errori.push("budget.non-valido");
  if (!eTimestampValido(c.creatoIl) || !eTimestampValido(c.aggiornatoIl)) {
    errori.push("timestamp.non-valido");
  }
  if (typeof c.eliminato !== "boolean") errori.push("eliminato.non-valido");
  if (Object.keys(c).some((k) => !CAMPI_CATEGORIA.includes(k))) {
    errori.push("campi.in-piu");
  }
  return errori;
}

/** Numero di movimenti non eliminati che usano la categoria. */
export function contaUsi(categoriaId, movimenti) {
  return movimenti.filter((m) => !m.eliminato && m.categoriaId === categoriaId)
    .length;
}

/** Vero se è l'ultima categoria non eliminata del suo tipo. */
export function eUltimaDelTipo(categoria, categorie) {
  return !categorie.some(
    (c) => c.id !== categoria.id && !c.eliminato && c.tipo === categoria.tipo,
  );
}

// ---------------------------------------------------------------- file (backup e Drive)

export const DIMENSIONE_MASSIMA_FILE = 10 * 1024 * 1024; // 10 MB
const CAMPI_FILE = ["versione", "categorie", "movimenti"];

/**
 * Controlla un file di backup (o scaricato da Drive) già letto con JSON.parse.
 * Restituisce l'elenco degli errori: [{ dove: "file"|"categoria"|"movimento", indice, chiave }].
 * Il file è accettato solo se l'elenco è vuoto: niente import a metà.
 */
/**
 * Converte un file di una versione precedente nel formato attuale, prima di controllarlo.
 * Versione 1 → 2: ogni categoria riceve `budgetMensileCent: null`.
 * Ciò che non riconosce lo lascia com'è: sarà erroriFile a rifiutarlo.
 */
export function convertiFile(dati) {
  if (
    !dati ||
    typeof dati !== "object" ||
    dati.versione !== 1 ||
    !Array.isArray(dati.categorie)
  ) {
    return dati;
  }
  return {
    ...dati,
    versione: 2,
    categorie: dati.categorie.map((c) =>
      c &&
      typeof c === "object" &&
      !Array.isArray(c) &&
      !("budgetMensileCent" in c)
        ? { ...c, budgetMensileCent: null }
        : c,
    ),
  };
}

export function erroriFile(dati, oggi) {
  const errore = (chiave) => [{ dove: "file", indice: -1, chiave }];
  if (!dati || typeof dati !== "object" || Array.isArray(dati))
    return errore("file.non-valido");
  if (dati.versione !== VERSIONE_FORMATO) return errore("file.versione");
  if (!Array.isArray(dati.categorie) || !Array.isArray(dati.movimenti)) {
    return errore("file.non-valido");
  }
  if (Object.keys(dati).some((k) => !CAMPI_FILE.includes(k)))
    return errore("campi.in-piu");

  const errori = [];
  const idCategorie = new Set();
  dati.categorie.forEach((c, indice) => {
    for (const chiave of erroriCategoria(c))
      errori.push({ dove: "categoria", indice, chiave });
    if (c && idCategorie.has(c.id))
      errori.push({ dove: "categoria", indice, chiave: "id.doppio" });
    idCategorie.add(c?.id);
  });
  if (errori.length > 0) return errori;

  const idMovimenti = new Set();
  dati.movimenti.forEach((m, indice) => {
    for (const chiave of erroriMovimento(m, dati.categorie, oggi)) {
      errori.push({ dove: "movimento", indice, chiave });
    }
    if (m && idMovimenti.has(m.id))
      errori.push({ dove: "movimento", indice, chiave: "id.doppio" });
    idMovimenti.add(m?.id);
  });
  for (const tipo of TIPI) {
    if (!dati.categorie.some((c) => !c.eliminato && c.tipo === tipo)) {
      errori.push({ dove: "file", indice: -1, chiave: "file.senza-categorie" });
    }
  }
  return errori;
}
