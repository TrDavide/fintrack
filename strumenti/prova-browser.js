// Prova dell'app in un vero Chrome senza finestra, con i criteri di accettazione di SPEC.md.
//
// Uso (dalla cartella del progetto):
//   python3 -m http.server 8123 &          # serve il sito
//   node strumenti/prova-browser.js http://localhost:8123/ cartella-screenshot
//
// Ogni prova stampa ✓ o ✗; alla fine il riepilogo, gli errori della console e le richieste
// di rete verso altre origini. Esce con codice 1 se qualcosa non va.

import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { attesa, avviaChrome } from "./cdp.js";

const indirizzo = process.argv[2] ?? "http://localhost:8123/";
const cartella = process.argv[3] ?? "screenshot";
mkdirSync(cartella, { recursive: true });

// Funzioni di aiuto definite nella pagina prima di ogni prova.
const AIUTI = `
  window.__ = {
    el: (s) => document.querySelector(s),
    testo: (s) => document.querySelector(s)?.textContent.trim(),
    visibile: (s) => { const e = document.querySelector(s); return !!e && !e.closest("[hidden]") && e.getClientRects().length > 0; },
    clic: (s) => { const e = document.querySelector(s); if (!e) throw new Error("manca " + s); e.click(); },
    scrivi: (s, v) => { const e = document.querySelector(s); e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); },
    pausa: (ms = 250) => new Promise((r) => setTimeout(r, ms)),
    storage: () => import("/js/storage.js"),
  };
`;

const prove = [];
let fallite = 0;

async function prova(nome, corpo) {
  try {
    const esito = await corpo();
    if (esito !== true) throw new Error(`risultato: ${JSON.stringify(esito)}`);
    console.log(`✓ ${nome}`);
    prove.push({ nome, ok: true });
  } catch (errore) {
    fallite++;
    console.log(`✗ ${nome}\n    ${errore.message}`);
    prove.push({ nome, ok: false, errore: errore.message });
  }
}

// Valuta un'espressione nella pagina, dopo aver definito gli aiuti (spariscono a ogni ricaricamento).
async function v(espressione) {
  await sessione.esegui(AIUTI);
  return sessione.valuta(espressione);
}

async function foto(nome, intera = false) {
  await v(`(__.el("#avviso") && (__.el("#avviso").hidden = true), true)`);
  writeFileSync(
    join(cartella, `${nome}.png`),
    await sessione.screenshot(intera),
  );
}

/** Aggiunge un movimento dal modulo. */
async function aggiungi({
  tipo = "uscita",
  importo,
  data,
  categoria,
  descrizione = "",
}) {
  await v(`(async () => {
    __.clic("#pulsante-aggiungi"); await __.pausa();
    __.clic('#modulo-movimento [data-tipo="${tipo}"]');
    __.scrivi("#campo-importo", ${JSON.stringify(importo)});
    ${data ? `__.scrivi("#campo-data", ${JSON.stringify(data)});` : ""}
    __.scrivi("#campo-categoria", ${JSON.stringify(categoria)});
    __.scrivi("#campo-descrizione", ${JSON.stringify(descrizione)});
    __.clic("#movimento-salva"); await __.pausa(500);
    return true;
  })()`);
}

const sessione = await avviaChrome();
// Se qualcosa si rompe a metà (anche fuori da una prova), Chrome va chiuso comunque.
// Se anche la chiusura fallisce si esce subito, senza richiamare di nuovo questo gestore.
let inChiusura = false;
async function chiudiPerErrore(errore) {
  console.error(errore);
  if (inChiusura) process.exit(1);
  inChiusura = true;
  try {
    await sessione.chiudiTutto();
  } catch (altro) {
    console.error(altro);
  }
  process.exit(1);
}
for (const evento of ["uncaughtException", "unhandledRejection"]) {
  process.on(evento, chiudiPerErrore);
}
await sessione.osserva();
await sessione.dimensioni(360, 780, true);
await sessione.vai(indirizzo);

// ---------------------------------------------------------------- primo utilizzo

await prova(
  "nome dell'app: FinTrack nel titolo, nel logo, nel benvenuto e nel manifest",
  () =>
    v(`(async () => {
    const manifest = await (await fetch("manifest.webmanifest")).json();
    const r = { titolo: document.title, logo: __.testo(".logo"), benvenuto: __.testo("#schermata-benvenuto h1"), nome: manifest.name, breve: manifest.short_name };
    return (r.titolo === "FinTrack" && r.logo === "FinTrack" && r.benvenuto === "Benvenuto in FinTrack" && r.nome === "FinTrack" && r.breve === "FinTrack") || r;
  })()`),
);

await prova("CA-1.1 benvenuto alla prima apertura", () =>
  v(
    `__.visibile("#schermata-benvenuto") && !__.visibile("#navigazione") && !__.visibile("#pulsante-aggiungi")`,
  ),
);
await foto("01-benvenuto");

await prova("CA-1.4 cambio lingua nel benvenuto", async () => {
  await v(`(__.scrivi("#benvenuto-lingua", "en"), __.pausa(300))`);
  const en = await v(
    `__.testo("#benvenuto-inizia") + "|" + document.documentElement.lang`,
  );
  await v(`(__.scrivi("#benvenuto-lingua", "it"), __.pausa(300))`);
  const it = await v(`__.testo("#benvenuto-inizia")`);
  return en === "Get started|en" && it === "Inizia" ? true : { en, it };
});

await prova(
  "CA-1.2 Inizia crea 15 categorie e apre l'elenco vuoto",
  async () => {
    await v(`(__.clic("#benvenuto-inizia"), __.pausa(500))`);
    return v(`(async () => {
    const c = await (await __.storage()).elencaCategorie();
    return c.length === 15 && location.hash === "#movimenti" && __.visibile("#schermata-movimenti")
      && __.testo("#movimenti-vuoto") === "Tocca + per aggiungere il tuo primo movimento";
  })()`);
  },
);
await foto("02-elenco-vuoto");

await prova(
  "CA-1.3 il benvenuto non ricompare dopo il ricaricamento",
  async () => {
    await sessione.ricarica();
    return v(
      `!__.visibile("#schermata-benvenuto") && __.visibile("#schermata-movimenti")`,
    );
  },
);

await prova("CA-1.5 nessun dato di esempio", () =>
  v(
    `(async () => (await (await __.storage()).elencaMovimenti()).length === 0)()`,
  ),
);

// ---------------------------------------------------------------- movimenti

await prova("CA-2.1 inserimento di un'uscita da 45,50", async () => {
  await aggiungi({
    importo: "45,50",
    categoria: "spesa",
    descrizione: "Supermercato",
  });
  return v(`!__.el("#dialogo-movimento").open
    && __.testo("#elenco-movimenti .riga-movimento .importo") === "\\u221245,50\\u00a0€"
    && __.testo("#elenco-movimenti .nome-categoria") === "Spesa alimentare"`);
});

await prova("CA-2.2 45.50 e 45,50 danno 4550 centesimi", async () => {
  await aggiungi({ importo: "45.50", categoria: "spesa" });
  return v(`(async () => {
    const m = await (await __.storage()).elencaMovimenti();
    return m.length === 2 && m.every((x) => x.importoCent === 4550);
  })()`);
});

await prova("CA-2.3 valori non validi rifiutati con messaggio", async () => {
  const casi = ["", "0", "-5", "1,234", "1.234,56", "abc", "10000000"];
  const esiti = [];
  await v(
    `(async () => { __.clic("#pulsante-aggiungi"); await __.pausa(); return true; })()`,
  );
  for (const importo of casi) {
    esiti.push(
      await v(`(async () => {
        __.scrivi("#campo-importo", ${JSON.stringify(importo)});
        __.scrivi("#campo-categoria", "spesa");
        __.clic("#movimento-salva"); await __.pausa(150);
        return __.el("#dialogo-movimento").open && __.testo("#errore-importo") !== "" &&
          __.el("#campo-importo").getAttribute("aria-invalid") === "true";
      })()`),
    );
  }
  const altri = await v(`(async () => {
    __.scrivi("#campo-importo", "10");
    __.scrivi("#campo-data", "1999-12-31");
    __.clic("#movimento-salva"); await __.pausa(150);
    const data = __.testo("#errore-data");
    __.scrivi("#campo-data", "2026-12-16");
    __.scrivi("#campo-categoria", "");
    __.clic("#movimento-salva"); await __.pausa(150);
    const categoria = __.testo("#errore-categoria");
    const salvati = (await (await __.storage()).elencaMovimenti()).length;
    __.clic("#movimento-annulla"); await __.pausa();
    return { data, categoria, salvati };
  })()`);
  const ok =
    esiti.every(Boolean) &&
    altri.data.includes("01/01/2000") &&
    altri.categoria !== "" &&
    altri.salvati === 2;
  return ok ? true : { esiti, altri };
});

await prova(
  "CA-2.4 cambiando tipo le categorie si filtrano e la scelta si azzera",
  () =>
    v(`(async () => {
    __.clic("#pulsante-aggiungi"); await __.pausa();
    __.scrivi("#campo-categoria", "spesa");
    __.clic('#modulo-movimento [data-tipo="entrata"]');
    const valori = [...__.el("#campo-categoria").options].map((o) => o.value).filter(Boolean);
    const vuota = __.el("#campo-categoria").value === "";
    __.clic("#movimento-annulla"); await __.pausa();
    return vuota && valori.length === 5 && valori.includes("stipendio") && !valori.includes("spesa");
  })()`),
);

const XSS = `<img src=x onerror="window.__xss=1">`;
await prova("CA-2.5 una descrizione con HTML resta testo", async () => {
  await aggiungi({ importo: "1", categoria: "svago", descrizione: XSS });
  return v(`!window.__xss && !document.querySelector("#elenco-movimenti img")
    && [...document.querySelectorAll(".descrizione")].some((e) => e.textContent === ${JSON.stringify(XSS)})`);
});

await prova("CA-2.6/2.7 mese corrente e riepilogo corretto", async () => {
  await aggiungi({ tipo: "entrata", importo: "1500", categoria: "stipendio" });
  return v(`(() => {
    const mese = new Intl.DateTimeFormat("it-IT", { month: "long", year: "numeric" }).format(new Date());
    return __.testo("#mese-titolo") === mese
      && __.testo("#riepilogo-entrate") === "+1.500,00\\u00a0€"
      && __.testo("#riepilogo-uscite") === "\\u221292,00\\u00a0€"
      && __.testo("#riepilogo-saldo") === "+1.408,00\\u00a0€";
  })()`);
});
await foto("03-elenco");

await prova("CA-2.9 intestazione del giorno nel formato 'mer 16 dic'", () =>
  v(
    `/^(lun|mar|mer|gio|ven|sab|dom) \\d{1,2} [a-z]{3}$/.test(__.testo(".giorno h3"))`,
  ),
);

await prova("CA-2.11 modifica: aggiornatoIl cambia, creatoIl no", async () => {
  return v(`(async () => {
    const s = await __.storage();
    const prima = (await s.elencaMovimenti()).find((m) => m.descrizione === "Supermercato");
    [...document.querySelectorAll(".riga-movimento")].find((r) => r.textContent.includes("Supermercato")).click();
    await __.pausa();
    const titolo = __.testo("#movimento-titolo");
    const valore = __.el("#campo-importo").value;
    __.scrivi("#campo-importo", "50");
    await __.pausa(20);
    __.clic("#movimento-salva"); await __.pausa(500);
    const dopo = (await s.elencaMovimenti()).find((m) => m.id === prima.id);
    return titolo === "Modifica movimento" && valore === "45,50" && dopo.importoCent === 5000
      && dopo.creatoIl === prima.creatoIl && dopo.aggiornatoIl > prima.aggiornatoIl;
  })()`);
});

await prova("CA-2.12/2.13 elimina senza conferma, poi Annulla", async () => {
  return v(`(async () => {
    const s = await __.storage();
    const righe = () => document.querySelectorAll(".riga-movimento").length;
    const prima = righe();
    document.querySelector(".riga-movimento").click(); await __.pausa();
    __.clic("#movimento-elimina"); await __.pausa(400);
    const dopo = righe();
    const avviso = __.testo("#avviso-testo");
    const eliminati = (await s.elencaMovimenti()).filter((m) => m.eliminato).length;
    __.clic("#avviso-azione"); await __.pausa(400);
    const ripristinati = (await s.elencaMovimenti()).filter((m) => m.eliminato).length;
    return dopo === prima - 1 && avviso === "Movimento eliminato" && eliminati === 1 && ripristinati === 0 && righe() === prima;
  })()`);
});

await prova(
  "CA-2.14 duplica crea un nuovo movimento con la data di oggi",
  async () => {
    return v(`(async () => {
    const s = await __.storage();
    const prima = await s.elencaMovimenti();
    [...document.querySelectorAll(".riga-movimento")].find((r) => r.textContent.includes("Supermercato")).click();
    await __.pausa();
    __.clic("#movimento-duplica"); await __.pausa();
    const titolo = __.testo("#movimento-titolo");
    __.clic("#movimento-salva"); await __.pausa(500);
    const dopo = await s.elencaMovimenti();
    const nuovo = dopo.find((m) => !prima.some((p) => p.id === m.id));
    const oggi = new Date(); const d = oggi.getFullYear() + "-" + String(oggi.getMonth() + 1).padStart(2, "0") + "-" + String(oggi.getDate()).padStart(2, "0");
    return titolo === "Nuovo movimento" && !!nuovo && nuovo.importoCent === 5000 && nuovo.descrizione === "Supermercato" && nuovo.data === d;
  })()`);
  },
);

await prova("CA-2.10 frecce del mese: il mese precedente è vuoto", () =>
  v(`(async () => {
    __.clic("#mese-precedente"); await __.pausa(300);
    const vuoto = __.visibile("#movimenti-vuoto") && __.testo("#movimenti-vuoto") === "Nessun movimento in questo mese.";
    __.clic("#mese-successivo"); await __.pausa(300);
    return vuoto && document.querySelectorAll(".riga-movimento").length > 0;
  })()`),
);

// ---------------------------------------------------------------- categorie

await prova("CA-3.1 nuova categoria con nome e colore", async () => {
  return v(`(async () => {
    location.hash = "#categorie"; await __.pausa(400);
    __.clic("#aggiungi-categoria-uscita"); await __.pausa();
    __.scrivi("#campo-nome-categoria", "Palestra");
    document.querySelectorAll("#tavolozza .campione")[6].click();
    document.querySelector('#modulo-categoria button[type="submit"]').click(); await __.pausa(500);
    const c = (await (await __.storage()).elencaCategorie()).find((x) => x.nome === "Palestra");
    return !!c && c.tipo === "uscita" && c.colore === "#6a4ce2"
      && [...document.querySelectorAll("#categorie-uscita li")].some((li) => li.textContent === "Palestra");
  })()`);
});
await foto("04-categorie");

await prova("CA-3.3 nome doppio rifiutato senza distinguere maiuscole", () =>
  v(`(async () => {
    __.clic("#aggiungi-categoria-uscita"); await __.pausa();
    __.scrivi("#campo-nome-categoria", "palestra");
    document.querySelector('#modulo-categoria button[type="submit"]').click(); await __.pausa(300);
    const errore = __.testo("#errore-nome-categoria");
    __.clic("#categoria-annulla"); await __.pausa();
    return errore === "Esiste già una categoria con questo nome.";
  })()`),
);

await prova("CA-3.2/3.4 rinomina e colore; il tipo non si cambia", () =>
  v(`(async () => {
    [...document.querySelectorAll(".riga-categoria")].find((b) => b.textContent === "Bollette").click(); await __.pausa();
    const tipoBloccato = [...document.querySelectorAll("#tipo-categoria button")].every((b) => b.disabled);
    __.scrivi("#campo-nome-categoria", "Luce e gas");
    document.querySelectorAll("#tavolozza .campione")[7].click();
    document.querySelector('#modulo-categoria button[type="submit"]').click(); await __.pausa(500);
    const c = (await (await __.storage()).elencaCategorie()).find((x) => x.id === "bollette");
    return tipoBloccato && c.nome === "Luce e gas" && c.rinominata === true && c.colore === "#ec4647";
  })()`),
);

await prova("CA-3.5 eliminazione di una categoria non usata", () =>
  v(`(async () => {
    [...document.querySelectorAll(".riga-categoria")].find((b) => b.textContent === "Abbigliamento").click(); await __.pausa();
    __.clic("#categoria-elimina"); await __.pausa();
    const testo = __.testo("#elimina-categoria-testo");
    __.clic("#elimina-categoria-conferma"); await __.pausa(500);
    const c = (await (await __.storage()).elencaCategorie()).find((x) => x.id === "abbigliamento");
    return testo === "La categoria non è usata da nessun movimento." && c.eliminato === true
      && ![...document.querySelectorAll(".riga-categoria")].some((b) => b.textContent === "Abbigliamento");
  })()`),
);

await prova("CA-3.6 categoria usata: sposta i movimenti ed elimina", () =>
  v(`(async () => {
    const s = await __.storage();
    [...document.querySelectorAll(".riga-categoria")].find((b) => b.textContent === "Spesa alimentare").click(); await __.pausa();
    __.clic("#categoria-elimina"); await __.pausa(300);
    const testo = __.testo("#elimina-categoria-testo");
    const pulsante = __.testo("#elimina-categoria-conferma");
    __.scrivi("#campo-destinazione", "altro-uscita");
    __.clic("#elimina-categoria-conferma"); await __.pausa(500);
    const movimenti = await s.elencaMovimenti();
    const categoria = (await s.elencaCategorie()).find((x) => x.id === "spesa");
    return testo === "Usata da 3 movimenti." && pulsante === "Sposta ed elimina" && categoria.eliminato
      && !movimenti.some((m) => m.categoriaId === "spesa") && movimenti.filter((m) => m.categoriaId === "altro-uscita").length === 3;
  })()`),
);

await prova("CA-3.7 l'ultima categoria di un tipo non si elimina", () =>
  v(`(async () => {
    const s = await __.storage();
    for (const c of await s.elencaCategorie()) {
      if (c.tipo === "entrata" && c.id !== "stipendio" && !c.eliminato) await s.eliminaCategoria(c.id);
    }
    let rifiutato = false;
    try { await s.eliminaCategoria("stipendio"); } catch (e) { rifiutato = e.dettagli?.includes("categoria.ultima") === true; }
    location.hash = "#impostazioni"; await __.pausa(200); location.hash = "#categorie"; await __.pausa(400);
    [...document.querySelectorAll(".riga-categoria")].find((b) => b.textContent === "Stipendio").click(); await __.pausa();
    __.clic("#categoria-elimina"); await __.pausa(300);
    const testo = __.testo("#elimina-categoria-testo");
    const nascosto = !__.visibile("#elimina-categoria-conferma");
    __.clic("#elimina-categoria-annulla"); await __.pausa();
    return rifiutato && nascosto && testo === "È l'ultima categoria di questo tipo: non si può eliminare.";
  })()`),
);

// ---------------------------------------------------------------- statistiche (fase 2)

/** Mostra le statistiche con un periodo e una vista, e restituisce ciò che si vede. */
async function statistiche(azioni) {
  return v(`(async () => {
    location.hash = "#statistiche"; await __.pausa(300);
    ${azioni}
    await __.pausa(400);
    const grafico = (id) => window.Chart.getChart(document.getElementById(id));
    const righe = [...document.querySelectorAll("#tabella-statistiche tbody tr")].map((tr) => [...tr.cells].map((c) => c.textContent));
    const piede = [...document.querySelectorAll("#tabella-statistiche tfoot tr")].map((tr) => [...tr.cells].map((c) => c.textContent));
    return {
      titolo: __.testo("#periodo-titolo"),
      vuoto: __.visibile("#statistiche-vuoto"),
      andamento: __.visibile("#blocco-andamento") ? grafico("grafico-andamento")?.data.labels.length : null,
      ripartizione: __.visibile("#blocco-ripartizione") ? grafico("grafico-ripartizione")?.data.labels.length : null,
      righe, piede,
      larghezzaOk: document.documentElement.scrollWidth <= window.innerWidth,
    };
  })()`);
}

await prova("carica i dati di esempio (inventati)", () =>
  v(`(async () => {
    const dati = await (await fetch("/data/esempio.json")).json();
    await (await __.storage()).sostituisciTutto(dati);
    return true;
  })()`),
);

// Dicembre 2026 dei dati di esempio, calcolato a mano: uscite 1.105,30 €, entrate 1.812,00 €.
await prova(
  "CA-4.1/4.8 mese: totali uguali a quelli calcolati a mano, eliminati esclusi",
  async () => {
    const r = await statistiche(`
    __.clic('[data-periodo="mese"]'); await __.pausa(200);
    const versoMese = new Date() < new Date(2026, 11, 1) ? "#periodo-successivo" : "#periodo-precedente";
    for (let i = 0; i < 120 && !__.testo("#periodo-titolo").startsWith("dicembre 2026"); i++) { __.clic(versoMese); await __.pausa(150); }
    __.clic('[data-vista="uscita"]');`);
    const svago = r.righe.find((x) => x[0] === "Svago");
    const ok =
      r.titolo === "dicembre 2026" &&
      r.piede[0][1] === "1.105,30\u00a0€" &&
      svago[1] === "25,00\u00a0€" &&
      r.andamento === 31 &&
      r.ripartizione === r.righe.length &&
      r.righe[0][0] === "Casa e affitto";
    return ok ? true : r;
  },
);
await foto("09-statistiche-mese", true);

await prova("CA-4.5 le percentuali sommano a 100%", async () => {
  const r = await statistiche(``);
  const somma = r.righe.reduce(
    (s, x) => s + Number(x[2].replace("%", "").replace(",", ".")),
    0,
  );
  return Math.abs(somma - 100) <= 0.1 && r.piede[0][2] === "100,0%"
    ? true
    : { somma, piede: r.piede };
});

await prova("scheda Entrate e scheda Saldo", async () => {
  const entrate = await statistiche(`__.clic('[data-vista="entrata"]');`);
  const saldo = await statistiche(`__.clic('[data-vista="saldo"]');`);
  const ok =
    entrate.piede[0][1] === "1.812,00\u00a0€" &&
    saldo.ripartizione === null &&
    saldo.piede[0][1] === "+706,70\u00a0€" &&
    saldo.righe[0][1] === "+1.812,00\u00a0€";
  return ok ? true : { entrate, saldo };
});
await foto("10-statistiche-saldo", true);

await prova(
  "CA-4.2 anno: andamento per mese; settimana: lunedì–domenica",
  async () => {
    const anno = await statistiche(
      `__.clic('[data-vista="uscita"]'); __.clic('[data-periodo="anno"]');`,
    );
    const settimana = await statistiche(
      `__.clic('[data-periodo="settimana"]');`,
    );
    const ok =
      anno.titolo === String(new Date().getFullYear()) &&
      anno.andamento === 12 &&
      /^\d{2}\/\d{2}\/\d{4} – \d{2}\/\d{2}\/\d{4}$/.test(settimana.titolo) &&
      (settimana.vuoto || settimana.andamento === 7);
    return ok ? true : { anno, settimana };
  },
);

await prova(
  "il tooltip delle barre per categoria mostra l'importo",
  async () => {
    await statistiche(`__.clic('[data-periodo="mese"]'); await __.pausa(200);`);
    return v(`(() => {
    const grafico = window.Chart.getChart(document.getElementById("grafico-ripartizione"));
    const etichetta = grafico.options.plugins.tooltip.callbacks.label;
    return etichetta({ chart: grafico, parsed: { x: 45.5, y: 0 }, dataset: {} });
  })()`).then((testo) => testo.replace(/\s/g, " ") === "45,50 €" || testo);
  },
);

await prova("periodo Giorno: niente grafico dell'andamento", async () => {
  const r = await statistiche(`
    __.clic('[data-periodo="giorno"]'); await __.pausa(200);
    // 1° dicembre 2026: affitto nei dati di esempio
    const versoGiorno = new Date() < new Date(2026, 11, 1) ? "#periodo-successivo" : "#periodo-precedente";
    for (let i = 0; i < 400 && __.testo("#periodo-titolo") !== "01/12/2026"; i++) { __.clic(versoGiorno); await __.pausa(100); }`);
  return r.andamento === null &&
    r.ripartizione === 1 &&
    r.righe[0][0] === "Casa e affitto"
    ? true
    : r;
});

await prova(
  "CA-4.3/4.4 personalizzato: estremi inclusi, fine prima dell'inizio rifiutata, dettaglio per settimana",
  async () => {
    const r = await statistiche(`
    __.clic('[data-periodo="personalizzato"]'); await __.pausa(200);
    __.scrivi("#periodo-da", "2026-01-01"); __.scrivi("#periodo-a", "2026-03-31");`);
    const errore = await v(`(async () => {
    __.scrivi("#periodo-a", "2025-12-01"); await __.pausa(200);
    return __.testo("#errore-periodo");
  })()`);
    const ok =
      r.titolo === "01/01/2026 – 31/03/2026" &&
      r.andamento === 14 &&
      errore.startsWith("La data di fine");
    return ok ? true : { r, errore };
  },
);

await prova(
  "CA-4.4 personalizzato di un anno: per mese; scorciatoia Ultimi 12 mesi",
  async () => {
    const anno = await statistiche(
      `__.scrivi("#periodo-da", "2026-01-01"); __.scrivi("#periodo-a", "2026-12-31");`,
    );
    const dodici = await statistiche(`__.clic("#ultimi-12-mesi");`);
    return anno.andamento === 12 && dodici.andamento === 12
      ? true
      : { anno, dodici };
  },
);

await prova("CA-4.6 periodo senza movimenti", async () => {
  const r = await statistiche(
    `__.scrivi("#periodo-da", "2001-01-01"); __.scrivi("#periodo-a", "2001-01-31");`,
  );
  return r.vuoto && !(await v(`__.visibile("#statistiche-contenuto")`))
    ? true
    : r;
});

await prova(
  "CA-4.7 statistiche leggibili a 360 px senza scorrimento orizzontale",
  async () => {
    const r = await statistiche(`__.clic("#ultimi-12-mesi");`);
    return r.larghezzaOk;
  },
);
await foto("11-statistiche-12-mesi");

// ---------------------------------------------------------------- filtri e ricerca (fase 7)

/** Apre il pannello dei filtri nella schermata Movimenti e applica `azioni`. */
async function filtra(azioni) {
  return v(`(async () => {
    location.hash = "#movimenti"; await __.pausa(300);
    __.el("#pannello-filtri").open = true;
    ${azioni}
    await __.pausa(400);
    const centesimi = (testo) => {
      const n = Number(testo.replace(/[^0-9]/g, ""));
      return /[−-]/.test(testo) ? -n : n;
    };
    const righe = [...document.querySelectorAll("#elenco-movimenti .riga-movimento")];
    return {
      numero: __.testo("#risultati-numero"),
      totale: __.testo("#risultati-totale"),
      totaleCent: centesimi(__.testo("#risultati-totale") ?? ""),
      sommaRighe: righe.reduce((s, r) => s + centesimi(r.querySelector(".importo").textContent), 0),
      righe: righe.length,
      descrizioni: righe.map((r) => r.querySelector(".descrizione")?.textContent ?? ""),
      tipi: righe.map((r) => r.querySelector(".importo").classList.contains("entrata") ? "entrata" : "uscita"),
      navigatore: __.visibile("#navigatore-mese"),
      risultati: __.visibile("#risultati-filtri"),
    };
  })()`);
}

await prova("CA-11.1 «caffe» trova «Caffè» e «CAFFÈ»", async () => {
  await v(`(async () => {
    const s = await __.storage();
    await s.aggiungiMovimento({ data: "2026-12-15", tipo: "uscita", importoCent: 180, categoriaId: "ristoranti", descrizione: "CAFFÈ al bar" });
    return true;
  })()`);
  const attesi =
    await v(`(async () => (await (await __.storage()).elencaMovimenti())
    .filter((m) => !m.eliminato && /caff[eè]/i.test(m.descrizione)).length)()`);
  const r = await filtra(`__.scrivi("#filtro-testo", "caffe");`);
  return (
    (r.righe === attesi &&
      r.numero === `${attesi} risultati` &&
      r.descrizioni.includes("CAFFÈ al bar") &&
      r.descrizioni.includes("Caffè") &&
      r.descrizioni.every((d) => /caff[eè]/i.test(d)) &&
      !r.navigatore &&
      r.risultati) || { ...r, attesi }
  );
});

await prova(
  "CA-11.2 il totale coincide con la somma dei risultati visibili",
  async () => {
    const r = await filtra("");
    return (r.totaleCent === r.sommaRighe && r.totaleCent < 0) || r;
  },
);

await prova("filtri per tipo, categoria e date insieme", async () => {
  const r = await filtra(`
    __.scrivi("#filtro-testo", "");
    __.scrivi("#filtro-tipo", "entrata"); await __.pausa(300);
    const casella = __.el('#filtro-categorie-elenco input[value="stipendio"]');
    casella.checked = true; casella.dispatchEvent(new Event("change", { bubbles: true }));
    __.scrivi("#filtro-da", "2026-10-01");
    __.scrivi("#filtro-a", "2026-12-31");
  `);
  const attesi =
    await v(`(async () => (await (await __.storage()).elencaMovimenti())
    .filter((m) => !m.eliminato && m.categoriaId === "stipendio" && m.data >= "2026-10-01" && m.data <= "2026-12-31").length)()`);
  const soloEntrate = await v(
    `[...document.querySelectorAll("#filtro-categorie-elenco input")].every((c) => ["stipendio","rimborsi","regali-ricevuti","vendite","altro-entrata"].includes(c.value))`,
  );
  return (
    (r.righe === attesi &&
      attesi > 0 &&
      r.tipi.every((x) => x === "entrata") &&
      r.totaleCent === r.sommaRighe &&
      soloEntrate) || { ...r, attesi, soloEntrate }
  );
});
await foto("17-filtri", true);

await prova("«Azzera filtri» torna al mese", async () => {
  const r = await filtra(`__.clic("#filtri-azzera");`);
  const campi = await v(
    `["#filtro-testo","#filtro-tipo","#filtro-da","#filtro-a"].every((s) => __.el(s).value === "") && !document.querySelector("#filtro-categorie-elenco input:checked")`,
  );
  return (r.navigatore && !r.risultati && campi) || { ...r, campi };
});

await prova("CA-11.3 riaprendo l'app i filtri sono azzerati", async () => {
  await filtra(`__.scrivi("#filtro-testo", "pizza");`);
  await sessione.ricarica();
  const r = await v(`(async () => {
    location.hash = "#movimenti"; await __.pausa(400);
    return { testo: __.el("#filtro-testo").value, navigatore: __.visibile("#navigatore-mese"), risultati: __.visibile("#risultati-filtri") };
  })()`);
  return (r.testo === "" && r.navigatore && !r.risultati) || r;
});

// ---------------------------------------------------------------- budget (fase 7)

async function budget(azioni = "") {
  return v(`(async () => {
    location.hash = "#statistiche"; await __.pausa(300);
    ${azioni}
    await __.pausa(400);
    return {
      visibile: __.visibile("#blocco-budget"),
      superati: __.visibile("#budget-superati") ? __.testo("#budget-superati") : "",
      voci: [...document.querySelectorAll("#elenco-budget li")].map((li) => ({
        testo: li.textContent.replace(/\\s+/g, " ").trim(),
        superato: li.classList.contains("superato"),
        valore: Number(li.querySelector("progress").value),
        max: Number(li.querySelector("progress").max),
      })),
    };
  })()`);
}

await prova(
  "CA-11.4 budget del mese nelle statistiche: speso, barra e superamento",
  async () => {
    const r = await budget(
      `__.clic('[data-periodo="mese"]'); __.clic('[data-vista="uscita"]');`,
    );
    const [primo] = r.voci;
    const spesa = r.voci.find((x) => x.testo.includes("Spesa alimentare"));
    return (
      (r.visibile &&
        r.voci.length === 3 &&
        r.superati === "1 budget superato" &&
        primo.testo.includes("Ristoranti") &&
        primo.superato &&
        primo.valore === primo.max &&
        spesa.testo.includes("116,00 € di 400,00 €") &&
        spesa.testo.includes("29% · restano 284,00 €") &&
        !spesa.superato) ||
      r
    );
  },
);
await foto("18-budget");

await prova(
  "il budget non compare con le entrate o con il periodo Anno",
  async () => {
    const entrate = await budget(`__.clic('[data-vista="entrata"]');`);
    const anno = await budget(
      `__.clic('[data-vista="uscita"]'); __.clic('[data-periodo="anno"]');`,
    );
    await budget(`__.clic('[data-periodo="mese"]');`);
    return (!entrate.visibile && !anno.visibile) || { entrate, anno };
  },
);

await prova(
  "budget nel modulo della categoria: errore, modifica e rimozione",
  async () => {
    const r = await v(`(async () => {
    const apri = async (nome) => {
      location.hash = "#categorie"; await __.pausa(300);
      [...document.querySelectorAll(".riga-categoria")].find((b) => b.textContent.includes(nome)).click();
      await __.pausa(300);
    };
    await apri("Spesa alimentare");
    const iniziale = __.el("#campo-budget").value;
    __.scrivi("#campo-budget", "abc");
    __.clic("#modulo-categoria button[type=submit]"); await __.pausa(300);
    const errore = __.testo("#errore-budget");
    __.scrivi("#campo-budget", "350");
    __.clic("#modulo-categoria button[type=submit]"); await __.pausa(500);
    const elenco = __.testo("#categorie-uscita").replace(/\\s+/g, " ");
    const etichetta = [...document.querySelectorAll("#categorie-uscita .riga-categoria")]
      .find((b) => b.textContent.includes("Spesa alimentare")).getAttribute("aria-label").replace(/\\s+/g, " ");
    await apri("Svago");
    __.scrivi("#campo-budget", "");
    __.clic("#modulo-categoria button[type=submit]"); await __.pausa(500);
    const s = await __.storage();
    const cat = Object.fromEntries((await s.elencaCategorie()).map((c) => [c.id, c.budgetMensileCent]));
    await apri("Stipendio");
    const nascostoEntrate = !__.visibile("#campo-budget");
    __.clic("#categoria-annulla"); await __.pausa(300);
    return { iniziale, errore, elenco: elenco.includes("Budget 350,00 € al mese"), etichetta: etichetta.includes("Budget 350,00 € al mese"), spesa: cat.spesa, svago: cat.svago, nascostoEntrate };
  })()`);
    return (
      (r.iniziale === "400,00" &&
        r.errore !== "" &&
        r.elenco &&
        r.etichetta &&
        r.spesa === 35000 &&
        r.svago === null &&
        r.nascostoEntrate) ||
      r
    );
  },
);

// ---------------------------------------------------------------- backup (fase 3)

const cartellaDownload = mkdtempSync(join(tmpdir(), "fintrack-download-"));
await sessione.consentiDownload(cartellaDownload);

/** Aspetta che nella cartella dei download compaia un file che inizia con `prefisso`. */
async function attendiDownload(prefisso) {
  for (let i = 0; i < 30; i++) {
    const trovato = readdirSync(cartellaDownload).find(
      (f) => f.startsWith(prefisso) && !f.endsWith(".crdownload"),
    );
    if (trovato) return readFileSync(join(cartellaDownload, trovato), "utf8");
    await attesa(200);
  }
  throw new Error(`nessun download ${prefisso}`);
}

await prova(
  "CA-7.6 promemoria del backup con movimenti e nessun export; 'Più tardi' lo nasconde",
  async () => {
    const prima = await v(
      `(async () => { location.hash = "#movimenti"; await __.pausa(400); return __.visibile("#promemoria-backup"); })()`,
    );
    await v(
      `(async () => { __.clic("#promemoria-dopo"); await __.pausa(300); return true; })()`,
    );
    await sessione.ricarica();
    const dopo = await v(
      `(async () => { await __.pausa(300); return __.visibile("#promemoria-backup"); })()`,
    );
    return prima && !dopo ? true : { prima, dopo };
  },
);

await prova(
  "CA-7.7 impostazioni: nessun backup ancora, stato della persistenza",
  () =>
    v(`(async () => {
    location.hash = "#impostazioni"; await __.pausa(400);
    const persistenza = __.testo("#stato-persistenza");
    return __.testo("#ultimo-export") === "Non hai ancora fatto un backup." && persistenza.length > 10;
  })()`),
);
await foto("12-impostazioni", true);

let backupScaricato;
await prova(
  "CA-7.1 export JSON: stesso contenuto del database, data dell'ultimo backup",
  async () => {
    await v(
      `(async () => { __.clic("#esporta-json"); await __.pausa(500); return true; })()`,
    );
    backupScaricato = await attendiDownload("fintrack-backup-");
    const nelDatabase = await v(
      `(async () => JSON.stringify(await (await __.storage()).esportaTutto()))()`,
    );
    const uguale = JSON.stringify(JSON.parse(backupScaricato)) === nelDatabase;
    const ultimo = await v(`__.testo("#ultimo-export")`);
    return uguale && /^Ultimo backup: \d{2}\/\d{2}\/\d{4}\.$/.test(ultimo)
      ? true
      : { uguale, ultimo };
  },
);

await prova("CA-7.4 export CSV con BOM e intestazione italiana", async () => {
  await v(
    `(async () => { __.clic("#esporta-csv"); await __.pausa(500); return true; })()`,
  );
  const csv = await attendiDownload("fintrack-movimenti-");
  return csv.startsWith("﻿Data;Tipo;Categoria;Importo (€);Descrizione")
    ? true
    : csv.slice(0, 80);
});

async function importaFile(nome, contenuto) {
  const percorso = join(cartellaDownload, nome);
  writeFileSync(percorso, contenuto);
  await v(
    `(async () => { location.hash = "#impostazioni"; await __.pausa(300); return true; })()`,
  );
  await sessione.scegliFile("#file-importa", percorso);
  await attesa(600);
}

await prova(
  "CA-7.2 file con un record non valido: rifiutato per intero, dati invariati",
  async () => {
    if (!backupScaricato) throw new Error("manca il backup: CA-7.1 è fallita");
    const dati = JSON.parse(backupScaricato);
    dati.movimenti[2].importoCent = -5;
    const prima = await v(
      `(async () => (await (await __.storage()).elencaMovimenti()).length)()`,
    );
    await importaFile("rotto.json", JSON.stringify(dati));
    const r = await v(`(async () => ({
    errori: __.visibile("#errori-import") ? __.testo("#errori-import") : "",
    dialogo: __.el("#dialogo-conferma").open,
    numero: (await (await __.storage()).elencaMovimenti()).length,
  }))()`);
    return r.errori.includes("Movimento n. 3") &&
      !r.dialogo &&
      r.numero === prima
      ? true
      : r;
  },
);

await prova("CA-7.2 file non JSON rifiutato", async () => {
  await importaFile("testo.json", "non sono un backup");
  const errori = await v(`__.testo("#errori-import")`);
  return errori.includes("non è un file JSON valido") ? true : errori;
});

const ridotto = (() => {
  const dati = JSON.parse(
    readFileSync(new URL("../data/esempio.json", import.meta.url), "utf8"),
  );
  dati.movimenti = dati.movimenti.slice(0, 5);
  return JSON.stringify(dati);
})();

await prova("CA-7.3 import valido annullato: dati invariati", async () => {
  await importaFile("valido.json", ridotto);
  const r = await v(`(async () => {
    const testo = __.testo("#conferma-testo");
    const aperto = __.el("#dialogo-conferma").open;
    [...document.querySelectorAll("#conferma-pulsanti button")].find((b) => b.textContent === "Annulla").click();
    await __.pausa(400);
    return { testo, aperto, numero: (await (await __.storage()).elencaMovimenti()).length };
  })()`);
  return r.aperto && r.testo.includes("(5 movimenti)") && r.numero > 5
    ? true
    : r;
});
await importaFile("valido.json", ridotto);
await foto("13-conferma-import");

await prova(
  "import valido confermato: i dati diventano quelli del file",
  async () => {
    const r = await v(`(async () => {
    [...document.querySelectorAll("#conferma-pulsanti button")].find((b) => b.textContent === "Sostituisci").click();
    await __.pausa(600);
    return (await (await __.storage()).elencaMovimenti()).length;
  })()`);
    return r === 5 ? true : r;
  },
);

await prova(
  "CA-11.5 un backup della versione 1 (senza budget) si importa ancora",
  async () => {
    const vecchio = JSON.parse(ridotto);
    vecchio.versione = 1;
    for (const c of vecchio.categorie) delete c.budgetMensileCent;
    await importaFile("versione-1.json", JSON.stringify(vecchio));
    const r = await v(`(async () => {
    const aperto = __.el("#dialogo-conferma").open;
    if (aperto) [...document.querySelectorAll("#conferma-pulsanti button")].find((b) => b.textContent === "Sostituisci").click();
    await __.pausa(600);
    const s = await __.storage();
    return { aperto, movimenti: (await s.elencaMovimenti()).length, budget: (await s.elencaCategorie()).every((c) => c.budgetMensileCent === null) };
  })()`);
    return (r.aperto && r.movimenti === 5 && r.budget) || r;
  },
);

await prova(
  "ripristino del backup scaricato prima (CA-7.1 su browser con altri dati)",
  async () => {
    if (!backupScaricato) throw new Error("manca il backup: CA-7.1 è fallita");
    await importaFile("ripristino.json", backupScaricato);
    await v(`(async () => {
    [...document.querySelectorAll("#conferma-pulsanti button")].find((b) => b.textContent === "Sostituisci").click();
    await __.pausa(600); return true;
  })()`);
    const nelDatabase = await v(
      `(async () => JSON.stringify(await (await __.storage()).esportaTutto()))()`,
    );
    return nelDatabase === JSON.stringify(JSON.parse(backupScaricato));
  },
);

await prova(
  "conferme: un doppio clic torna indietro una volta, due richieste una dopo l'altra",
  () =>
    v(`(async () => {
    location.hash = "#impostazioni"; await __.pausa(300);
    const ui = await import("/js/ui.js");
    const pulsanti = [{ testo: "A", valore: "a" }, { testo: "B", valore: "b" }];
    const prima = ui.chiedi({ titolo: "uno", testo: "", pulsanti });
    const seconda = ui.chiedi({ titolo: "due", testo: "", pulsanti });
    await __.pausa(200);
    const a = __.el("#conferma-pulsanti button");
    a.click(); a.click();
    await __.pausa(400);
    const titolo = __.testo("#conferma-titolo");
    [...document.querySelectorAll("#conferma-pulsanti button")][1].click();
    const risposte = [await prima, await seconda].join();
    await __.pausa(300);
    return risposte === "a,b" && titolo === "due" && location.hash === "#impostazioni"
      ? true : { risposte, titolo, hash: location.hash };
  })()`),
);

// ---------------------------------------------------------------- privacy (fase 4)

await prova(
  "CA-8.2 pagina privacy dalle impostazioni: solo la lingua scelta, con il link all'altra",
  async () => {
    await v(
      `(async () => { location.hash = "#impostazioni"; await __.pausa(300); return true; })()`,
    );
    const href = await v(`__.el("#link-privacy").href`);
    const scheda = await v(
      `__.el("#link-privacy").target + " " + __.el("#link-privacy").rel`,
    );
    let r;
    try {
      await sessione.vai(href);
      r = await v(`({
    titolo: document.title,
    it: document.querySelector("#italiano h1").textContent,
    soloItaliano: __.visibile("#italiano h1") && !__.visibile("#english h1"),
    lang: document.documentElement.lang,
    torna: __.testo("#torna"),
    altra: __.testo("#cambia-lingua"),
    appdata: document.body.innerText.includes("drive.appdata"),
    cancella: document.body.innerText.includes("Elimina dati app nascosti"),
    larghezzaOk: document.documentElement.scrollWidth <= window.innerWidth,
  })`);
      await foto("14-privacy", true);
      const cronologia = await v(`history.length`);
      await v(`(__.el("#cambia-lingua").click(), true)`);
      await attesa(800);
      r.inglese = await v(`({
    cronologia: history.length === ${cronologia},
    indirizzo: location.search,
    en: document.querySelector("#english h1").textContent,
    soloInglese: __.visibile("#english h1") && !__.visibile("#italiano h1"),
    lang: document.documentElement.lang,
    torna: __.testo("#torna"),
    altra: __.testo("#cambia-lingua"),
  })`);
      await foto("14b-privacy-inglese", true);
      await sessione.vai(new URL("privacy.html?lingua=it", indirizzo).href);
      r.diretta = await v(`__.testo("#torna")`);
    } finally {
      await sessione.vai(indirizzo); // le prove dopo continuano nell'app anche se questa fallisce
    }
    const ok =
      href.endsWith("privacy.html?lingua=it&da=app") &&
      scheda === "_blank noopener" &&
      r.titolo === "FinTrack · Privacy" &&
      r.it === "Dove finiscono i tuoi dati" &&
      r.soloItaliano &&
      r.lang === "it" &&
      r.torna === "← Chiudi" &&
      r.altra === "English" &&
      r.appdata &&
      r.cancella &&
      r.larghezzaOk &&
      r.inglese.cronologia &&
      r.inglese.indirizzo === "?lingua=en&da=app" &&
      r.inglese.en === "Where your data goes" &&
      r.inglese.soloInglese &&
      r.inglese.lang === "en" &&
      r.inglese.torna === "← Close" &&
      r.inglese.altra === "Italiano" &&
      r.diretta === "← Torna a FinTrack";
    return ok ? true : { href, scheda, ...r };
  },
);

// ---------------------------------------------------------------- lingua e navigazione

await prova(
  "CA-5.1/5.2/3.8 inglese: testi, predefinite tradotte, rinominate no; resta dopo il ricaricamento",
  async () => {
    await v(
      `(async () => { location.hash = "#impostazioni"; await __.pausa(300); __.scrivi("#impostazioni-lingua", "en"); await __.pausa(400); return true; })()`,
    );
    await sessione.ricarica();
    return v(`(async () => {
    const nav = __.testo('#navigazione a[data-schermata="movimenti"]');
    location.hash = "#categorie"; await __.pausa(400);
    const nomi = [...document.querySelectorAll("#categorie-uscita .riga-categoria")].map((b) => b.textContent);
    location.hash = "#movimenti"; await __.pausa(400);
    const importo = __.testo("#riepilogo-entrate");
    const d = new Date();
    const mese = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
    const centesimi = (await (await __.storage()).elencaMovimenti())
      .filter((m) => !m.eliminato && m.tipo === "entrata" && m.data.startsWith(mese))
      .reduce((somma, m) => somma + m.importoCent, 0);
    const atteso = "+" + new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", useGrouping: "always" }).format(centesimi / 100);
    location.hash = "#impostazioni"; await __.pausa(300);
    const privacy = __.el("#link-privacy").getAttribute("href");
    return nav === "Transactions" && document.documentElement.lang === "en" && nomi.includes("Home and rent")
      && privacy === "privacy.html?lingua=en&da=app"
      && nomi.includes("Luce e gas") && nomi.includes("Palestra") && importo === atteso;
  })()`);
  },
);
await foto("05-inglese");

await prova(
  "CA-6.1/6.2 indirizzi delle schermate e tasto indietro",
  async () => {
    await sessione.vai("about:blank");
    await sessione.vai(new URL("#statistiche", indirizzo).href);
    const diretta = await v(`__.visibile("#schermata-statistiche")`);
    await v(
      `(async () => { location.hash = "#categorie"; await __.pausa(300); history.back(); await __.pausa(400); return true; })()`,
    );
    const indietro = await v(
      `location.hash === "#statistiche" && __.visibile("#schermata-statistiche")`,
    );
    return diretta && indietro ? true : { diretta, indietro };
  },
);

await prova(
  "CA-6.4 il modulo si chiude con Esc e con indietro senza salvare",
  () =>
    v(`(async () => {
    const s = await __.storage();
    const prima = (await s.elencaMovimenti()).length;
    location.hash = "#movimenti"; await __.pausa(300);
    __.clic("#pulsante-aggiungi"); await __.pausa();
    __.scrivi("#campo-importo", "9");
    history.back(); await __.pausa(400);
    const chiusoIndietro = !__.el("#dialogo-movimento").open && location.hash === "#movimenti";
    __.clic("#pulsante-aggiungi"); await __.pausa();
    __.el("#dialogo-movimento").dispatchEvent(new Event("cancel", { cancelable: true })); await __.pausa(400);
    const chiusoEsc = !__.el("#dialogo-movimento").open;
    return chiusoIndietro && chiusoEsc && (await s.elencaMovimenti()).length === prima;
  })()`),
);

await prova("un doppio clic su Salva crea un solo movimento", () =>
  v(`(async () => {
    const s = await __.storage();
    location.hash = "#movimenti"; await __.pausa(300);
    __.clic("#pulsante-aggiungi"); await __.pausa();
    __.clic('#modulo-movimento [data-tipo="uscita"]');
    __.scrivi("#campo-importo", "1,23");
    __.scrivi("#campo-categoria", "altro-uscita");
    __.scrivi("#campo-descrizione", "doppio-clic");
    __.clic("#movimento-salva"); __.clic("#movimento-salva"); await __.pausa(600);
    const creati = (await s.elencaMovimenti()).filter((m) => m.descrizione === "doppio-clic");
    for (const m of creati) await s.eliminaMovimento(m.id);
    location.hash = "#impostazioni"; await __.pausa(200); location.hash = "#movimenti"; await __.pausa(300);
    return creati.length === 1 ? true : creati.length;
  })()`),
);

await prova("CA-6.3 niente scorrimento orizzontale a 360 px", () =>
  v(`document.documentElement.scrollWidth <= window.innerWidth`),
);

await prova("CA-6.5 i pulsanti hanno un nome accessibile", () =>
  v(`[...document.querySelectorAll("button")].filter((b) => !b.closest("[hidden]") && b.getClientRects().length)
      .every((b) => (b.getAttribute("aria-label") || b.textContent).trim() !== "")`),
);

await v(
  `(async () => { location.hash = "#movimenti"; await __.pausa(300); __.clic("#pulsante-aggiungi"); await __.pausa(); return true; })()`,
);
await foto("06-modulo");
await v(
  `(async () => { __.clic("#movimento-annulla"); await __.pausa(800); return true; })()`,
);

await sessione.tema(true);
await sessione.ricarica();
await foto("07-scuro");
await sessione.tema(false);
await sessione.dimensioni(1280, 800, false);
await sessione.ricarica();
await foto("08-pc");

await prova("CA-6.3 niente scorrimento orizzontale su PC", () =>
  v(`document.documentElement.scrollWidth <= window.innerWidth`),
);

// ---------------------------------------------------------------- riepilogo

const origine = new URL(indirizzo).origin;
const esterne = sessione.richieste.filter(
  (u) => !u.startsWith(origine) && !u.startsWith("data:"),
);
const erroriCsp = sessione.errori.filter((e) =>
  /Content Security Policy/i.test(e),
);

console.log(`\nProve: ${prove.length - fallite} superate, ${fallite} fallite`);
console.log(`Errori nella console: ${sessione.errori.length}`);
for (const e of sessione.errori) console.log(`  ${e}`);
console.log(`Violazioni della CSP: ${erroriCsp.length}`);
console.log(`Richieste ad altre origini: ${esterne.length}`);
for (const u of esterne) console.log(`  ${u}`);
console.log(`Screenshot in ${cartella}/`);

await sessione.chiudiTutto();
await attesa(100);
process.exit(
  fallite > 0 || sessione.errori.length > 0 || esterne.length > 0 ? 1 : 0,
);
