// Calcoli sui movimenti. Solo funzioni pure: niente DOM, niente storage, niente rete.
// Tutti gli importi sono in centesimi interi.

/** Movimenti non eliminati con data compresa tra `da` e `a` (inclusi, AAAA-MM-GG). */
export function filtraPeriodo(movimenti, da, a) {
  return movimenti.filter((m) => !m.eliminato && m.data >= da && m.data <= a);
}

/** Primo e ultimo giorno del mese "AAAA-MM". */
export function limitiMese(mese) {
  const [anno, numero] = mese.split("-").map(Number);
  const giorni = new Date(Date.UTC(anno, numero, 0)).getUTCDate();
  return { da: `${mese}-01`, a: `${mese}-${String(giorni).padStart(2, "0")}` };
}

/** Mese "AAAA-MM" spostato di `passi` mesi (anche negativi). */
export function spostaMese(mese, passi) {
  const [anno, numero] = mese.split("-").map(Number);
  const totale = anno * 12 + (numero - 1) + passi;
  const nuovoAnno = Math.floor(totale / 12);
  const nuovoMese = (totale % 12) + 1;
  return `${nuovoAnno}-${String(nuovoMese).padStart(2, "0")}`;
}

/** Totale delle entrate, delle uscite e saldo dei movimenti non eliminati. */
export function totali(movimenti) {
  let entrateCent = 0;
  let usciteCent = 0;
  for (const m of movimenti) {
    if (m.eliminato) continue;
    if (m.tipo === "entrata") entrateCent += m.importoCent;
    else if (m.tipo === "uscita") usciteCent += m.importoCent;
  }
  return { entrateCent, usciteCent, saldoCent: entrateCent - usciteCent };
}

/**
 * Raggruppa per giorno, dal più recente; dentro ogni giorno il movimento
 * creato per ultimo viene prima. Restituisce [{ data, movimenti }].
 */
export function perGiornoDecrescente(movimenti) {
  const ordinati = [...movimenti].sort(
    (x, y) =>
      y.data.localeCompare(x.data) || y.creatoIl.localeCompare(x.creatoIl),
  );
  const gruppi = [];
  for (const m of ordinati) {
    const ultimo = gruppi[gruppi.length - 1];
    if (ultimo && ultimo.data === m.data) ultimo.movimenti.push(m);
    else gruppi.push({ data: m.data, movimenti: [m] });
  }
  return gruppi;
}

// ---------------------------------------------------------------- date (AAAA-MM-GG)
// Le date sono stringhe ISO: i calcoli usano Date in UTC solo per contare i giorni,
// così il fuso orario del dispositivo non sposta mai una data.

function daIso(data) {
  const [anno, mese, giorno] = data.split("-").map(Number);
  const d = new Date(Date.UTC(2000, mese - 1, giorno));
  d.setUTCFullYear(anno); // Date.UTC trasformerebbe gli anni 0–99 in 1900–1999
  return d;
}

function aIso(d) {
  return d.toISOString().slice(0, 10);
}

/** Data spostata di `giorni` (anche negativi). */
export function aggiungiGiorni(data, giorni) {
  const d = daIso(data);
  d.setUTCDate(d.getUTCDate() + giorni);
  return aIso(d);
}

/** Numero di giorni da `da` ad `a`, estremi inclusi. */
export function giorniTra(da, a) {
  return Math.round((daIso(a) - daIso(da)) / 86400000) + 1;
}

/** Lunedì della settimana che contiene `data` (settimane da lunedì a domenica). */
export function lunedi(data) {
  const giornoSettimana = (daIso(data).getUTCDay() + 6) % 7; // lunedì = 0
  return aggiungiGiorni(data, -giornoSettimana);
}

/** Settimana ISO 8601 nel formato "AAAA-Www" (es. 2026-W51). */
export function settimanaIso(data) {
  // La settimana appartiene all'anno del suo giovedì.
  const giovedi = aggiungiGiorni(lunedi(data), 3);
  const anno = giovedi.slice(0, 4);
  const numero = Math.floor((giorniTra(`${anno}-01-01`, giovedi) - 1) / 7) + 1;
  return `${anno}-W${String(numero).padStart(2, "0")}`;
}

/** Chiave di raggruppamento di una data: giorno, settimana, mese o anno. */
export function chiaveData(data, per) {
  if (per === "giorno") return data;
  if (per === "settimana") return settimanaIso(data);
  if (per === "mese") return data.slice(0, 7);
  if (per === "anno") return data.slice(0, 4);
  throw new Error(`raggruppamento sconosciuto: ${per}`);
}

// ---------------------------------------------------------------- periodi

/**
 * Limiti { da, a } del periodo di tipo `tipo` che contiene `riferimento`.
 * tipo: "giorno" | "settimana" | "mese" | "anno".
 */
export function limitiPeriodo(tipo, riferimento) {
  if (tipo === "giorno") return { da: riferimento, a: riferimento };
  if (tipo === "settimana") {
    const da = lunedi(riferimento);
    return { da, a: aggiungiGiorni(da, 6) };
  }
  if (tipo === "mese") return limitiMese(riferimento.slice(0, 7));
  if (tipo === "anno") {
    const anno = riferimento.slice(0, 4);
    return { da: `${anno}-01-01`, a: `${anno}-12-31` };
  }
  throw new Error(`periodo sconosciuto: ${tipo}`);
}

/** Data di riferimento spostata di `passi` periodi del tipo indicato. */
export function spostaPeriodo(tipo, riferimento, passi) {
  if (tipo === "giorno") return aggiungiGiorni(riferimento, passi);
  if (tipo === "settimana") return aggiungiGiorni(riferimento, 7 * passi);
  if (tipo === "mese")
    return `${spostaMese(riferimento.slice(0, 7), passi)}-01`;
  if (tipo === "anno")
    return `${Number(riferimento.slice(0, 4)) + passi}-01-01`;
  throw new Error(`periodo sconosciuto: ${tipo}`);
}

/** "Ultimi n mesi": gli n mesi interi che finiscono con quello di `oggi`. */
export function ultimiMesi(n, oggi) {
  const meseFinale = oggi.slice(0, 7);
  return {
    da: limitiMese(spostaMese(meseFinale, -(n - 1))).da,
    a: limitiMese(meseFinale).a,
  };
}

/**
 * Dettaglio del grafico dell'andamento per un periodo.
 * Restituisce null per il giorno singolo (niente andamento).
 */
export function dettaglioAndamento(tipo, da, a) {
  if (tipo === "giorno") return null;
  if (tipo === "settimana" || tipo === "mese") return "giorno";
  if (tipo === "anno") return "mese";
  const giorni = giorniTra(da, a);
  if (giorni <= 31) return "giorno";
  if (giorni <= 184) return "settimana"; // circa 6 mesi
  return "mese";
}

// ---------------------------------------------------------------- raggruppamenti

/**
 * Somma degli importi dei movimenti di un tipo, raggruppati per chiave.
 * per: "giorno" | "settimana" | "mese" | "anno" | "categoria".
 * Restituisce una Map chiave → centesimi. I movimenti vanno già filtrati per periodo.
 */
export function raggruppa(movimenti, per, tipo) {
  const somme = new Map();
  for (const m of movimenti) {
    if (m.eliminato || m.tipo !== tipo) continue;
    const chiave =
      per === "categoria" ? m.categoriaId : chiaveData(m.data, per);
    somme.set(chiave, (somme.get(chiave) ?? 0) + m.importoCent);
  }
  return somme;
}

/** Tutte le chiavi dal periodo `da`–`a` per il dettaglio indicato, in ordine. */
export function chiaviIntervallo(da, a, per) {
  const chiavi = [];
  let data = da;
  while (data <= a) {
    const chiave = chiaveData(data, per);
    if (chiavi[chiavi.length - 1] !== chiave) chiavi.push(chiave);
    data = aggiungiGiorni(data, 1);
  }
  return chiavi;
}

/**
 * Andamento nel tempo: per ogni chiave del periodo, entrate, uscite e saldo.
 * Le chiavi senza movimenti valgono zero.
 */
export function andamento(movimenti, da, a, per) {
  const nelPeriodo = filtraPeriodo(movimenti, da, a);
  const entrate = raggruppa(nelPeriodo, per, "entrata");
  const uscite = raggruppa(nelPeriodo, per, "uscita");
  return chiaviIntervallo(da, a, per).map((chiave) => {
    const entrateCent = entrate.get(chiave) ?? 0;
    const usciteCent = uscite.get(chiave) ?? 0;
    return {
      chiave,
      entrateCent,
      usciteCent,
      saldoCent: entrateCent - usciteCent,
    };
  });
}

/**
 * Ripartizione per categoria dei movimenti di un tipo (già filtrati per periodo),
 * dalla più grande. Le percentuali hanno un decimale e sommano esattamente a 100.
 */
export function ripartizione(movimenti, tipo) {
  const validi = movimenti.filter((m) => !m.eliminato && m.tipo === tipo);
  const somme = raggruppa(validi, "categoria", tipo);
  const totale = [...somme.values()].reduce((s, x) => s + x, 0);
  const righe = [...somme.entries()].map(([categoriaId, totaleCent]) => ({
    categoriaId,
    totaleCent,
    numero: validi.filter((m) => m.categoriaId === categoriaId).length,
  }));
  righe.sort(
    (x, y) =>
      y.totaleCent - x.totaleCent || x.categoriaId.localeCompare(y.categoriaId),
  );
  const decimi = percentualiInDecimi(
    righe.map((r) => r.totaleCent),
    totale,
  );
  return righe.map((r, i) => ({ ...r, percentuale: decimi[i] / 10 }));
}

/**
 * Percentuali in decimi di punto (0–1000) che sommano esattamente a 1000:
 * si arrotonda per difetto e si assegnano i decimi mancanti ai resti più grandi.
 */
export function percentualiInDecimi(valori, totale) {
  if (totale <= 0) return valori.map(() => 0);
  const esatti = valori.map((v) => (v * 1000) / totale);
  const base = esatti.map(Math.floor);
  let mancanti = 1000 - base.reduce((s, x) => s + x, 0);
  const perResto = esatti
    .map((x, i) => ({ i, resto: x - Math.floor(x) }))
    .sort((x, y) => y.resto - x.resto || x.i - y.i);
  for (const { i } of perResto) {
    if (mancanti <= 0) break;
    base[i] += 1;
    mancanti -= 1;
  }
  return base;
}

// ---------------------------------------------------------------- filtri (fase 7)

/** Testo per la ricerca: senza maiuscole, senza accenti e senza spazi ai bordi. */
export function normalizzaRicerca(testo) {
  return String(testo)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("it")
    .trim();
}

/** Filtri vuoti: nessun filtro attivo. */
export function filtriVuoti() {
  return { tipo: "", categorie: [], da: "", a: "", testo: "" };
}

export function filtriAttivi(filtri) {
  return (
    filtri.tipo !== "" ||
    filtri.categorie.length > 0 ||
    filtri.da !== "" ||
    filtri.a !== "" ||
    normalizzaRicerca(filtri.testo) !== ""
  );
}

/**
 * Movimenti non eliminati che rispettano tutti i filtri:
 * tipo, una o più categorie, intervallo di date (estremi inclusi, anche uno solo)
 * e ricerca nella descrizione senza maiuscole né accenti (CA-11.1).
 */
export function filtraMovimenti(movimenti, filtri) {
  const cercato = normalizzaRicerca(filtri.testo);
  const categorie = new Set(filtri.categorie);
  return movimenti.filter(
    (m) =>
      !m.eliminato &&
      (filtri.tipo === "" || m.tipo === filtri.tipo) &&
      (categorie.size === 0 || categorie.has(m.categoriaId)) &&
      (filtri.da === "" || m.data >= filtri.da) &&
      (filtri.a === "" || m.data <= filtri.a) &&
      (cercato === "" || normalizzaRicerca(m.descrizione).includes(cercato)),
  );
}

// ---------------------------------------------------------------- budget (fase 7)

/**
 * Budget mensile delle categorie di uscita nel mese `AAAA-MM`: per ogni categoria non
 * eliminata con un budget, quanto è stato speso (movimenti non eliminati), la percentuale
 * intera (arrotondata per difetto) e se il budget è superato. Dalla percentuale più alta.
 */
export function avanzamentoBudget(movimenti, categorie, mese) {
  const { da, a } = limitiMese(mese);
  const spesi = new Map();
  for (const m of filtraPeriodo(movimenti, da, a)) {
    if (m.tipo !== "uscita") continue;
    spesi.set(m.categoriaId, (spesi.get(m.categoriaId) ?? 0) + m.importoCent);
  }
  return categorie
    .filter(
      (c) =>
        !c.eliminato && c.tipo === "uscita" && c.budgetMensileCent !== null,
    )
    .map((c) => {
      const spesoCent = spesi.get(c.id) ?? 0;
      const budgetCent = c.budgetMensileCent;
      return {
        categoriaId: c.id,
        spesoCent,
        budgetCent,
        restanteCent: budgetCent - spesoCent,
        percentuale: Math.floor((spesoCent * 100) / budgetCent),
        superato: spesoCent > budgetCent,
      };
    })
    .sort(
      (x, y) =>
        y.spesoCent * x.budgetCent - x.spesoCent * y.budgetCent ||
        (x.categoriaId < y.categoriaId ? -1 : 1),
    );
}
