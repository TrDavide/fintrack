// Schermata Movimenti: riepilogo del mese, elenco per giorno e modulo del movimento.

import * as storage from "./storage.js";
import {
  DATA_MINIMA,
  dataLocale,
  dataMassima,
  erroriCampiMovimento,
  leggiImporto,
  scriviImporto,
} from "./model.js";
import {
  filtraMovimenti,
  filtraPeriodo,
  filtriAttivi,
  filtriVuoti,
  limitiMese,
  perGiornoDecrescente,
  spostaMese,
  totali,
} from "./stats.js";
import {
  formattaData,
  formattaGiorno,
  formattaMese,
  formattaMovimento,
  formattaSaldo,
  linguaCorrente,
  nomeCategoria,
  t,
  tPlurale,
} from "./testi.js";
import {
  $,
  apriFinestra,
  chiudiFinestra,
  crea,
  mostraAvviso,
  mostraErrore,
  segnalaCambiamento,
  segnaTipo,
  svuota,
} from "./ui.js";
import { serveIlPromemoria } from "./ui-backup.js";

const stato = {
  mese: dataLocale(new Date()).slice(0, 7),
  categorie: [],
  // Movimento in modifica (null = nuovo) e tipo scelto nel modulo.
  inModifica: null,
  tipo: "uscita",
  salvataggioInCorso: false,
  // Filtri dell'elenco (fase 7): solo in memoria, quindi azzerati a ogni apertura (CA-11.3).
  filtri: filtriVuoti(),
  chiaveCategorieFiltro: "",
};

function oggi() {
  return dataLocale(new Date());
}

// ---------------------------------------------------------------- elenco

// Numero dell'ultimo ridisegno chiesto: se uno più vecchio finisce dopo, non tocca l'elenco.
let ultimoDisegno = 0;

export async function mostraMovimenti() {
  const numero = ++ultimoDisegno;
  const [movimenti, categorie] = await Promise.all([
    storage.elencaMovimenti(),
    storage.elencaCategorie(),
  ]);
  if (numero !== ultimoDisegno) return;
  stato.categorie = categorie;
  mostraCategorieFiltro();
  const filtrando = filtriAttivi(stato.filtri);
  const { da, a } = limitiMese(stato.mese);
  const visibili = filtrando
    ? filtraMovimenti(movimenti, stato.filtri)
    : filtraPeriodo(movimenti, da, a);

  const promemoria = await serveIlPromemoria(movimenti);
  if (numero !== ultimoDisegno) return;
  $("promemoria-backup").hidden = !promemoria;
  $("navigatore-mese").hidden = filtrando;
  $("riepilogo-mese").hidden = filtrando;
  $("risultati-filtri").hidden = !filtrando;
  $("mese-titolo").textContent = formattaMese(stato.mese);
  if (filtrando) mostraRisultati(visibili);
  else mostraRiepilogo(totali(visibili));

  const vuoto = $("movimenti-vuoto");
  const nessunoInAssoluto = !movimenti.some((m) => !m.eliminato);
  vuoto.hidden = visibili.length > 0;
  vuoto.textContent = t(
    filtrando
      ? "filtri.nessuno"
      : nessunoInAssoluto
        ? "movimenti.vuoto"
        : "movimenti.vuoto-mese",
  );

  const elenco = $("elenco-movimenti");
  svuota(elenco);
  for (const gruppo of perGiornoDecrescente(visibili)) {
    elenco.append(creaGruppoGiorno(gruppo));
  }
}

/** Numero di risultati e totale (entrate − uscite) dei movimenti filtrati (CA-11.2). */
function mostraRisultati(visibili) {
  const { saldoCent } = totali(visibili);
  $("risultati-numero").textContent = tPlurale(
    "filtri.risultati",
    visibili.length,
  );
  const totale = $("risultati-totale");
  totale.textContent = t("filtri.totale", { totale: formattaSaldo(saldoCent) });
  totale.classList.toggle("entrata", saldoCent > 0);
  totale.classList.toggle("uscita", saldoCent < 0);
}

// ---------------------------------------------------------------- filtri

/** Caselle delle categorie: si ricreano solo se cambiano categorie, tipo o lingua. */
function mostraCategorieFiltro() {
  const scelte = stato.categorie
    .filter(
      (c) =>
        !c.eliminato &&
        (stato.filtri.tipo === "" || c.tipo === stato.filtri.tipo),
    )
    .map((c) => ({ ...c, nomeMostrato: nomeCategoria(c) }))
    .sort(
      (x, y) =>
        (x.tipo === y.tipo ? 0 : x.tipo === "uscita" ? -1 : 1) ||
        x.nomeMostrato.localeCompare(y.nomeMostrato, linguaCorrente()),
    );
  const chiave = JSON.stringify([
    linguaCorrente(),
    scelte.map((c) => [c.id, c.nomeMostrato, c.colore]),
  ]);
  if (chiave === stato.chiaveCategorieFiltro) return;
  stato.chiaveCategorieFiltro = chiave;
  const contenitore = $("filtro-categorie-elenco");
  svuota(contenitore);
  for (const c of scelte) {
    const casella = crea("input", {
      attributi: { type: "checkbox", value: c.id },
    });
    casella.checked = stato.filtri.categorie.includes(c.id);
    const pallino = crea("span", {
      classe: "pallino",
      attributi: { "aria-hidden": "true" },
    });
    pallino.style.backgroundColor = c.colore;
    contenitore.append(
      crea("label", {}, [
        casella,
        pallino,
        crea("span", { testo: c.nomeMostrato }),
      ]),
    );
  }
}

/** Ridisegna l'elenco; se la lettura dei dati fallisce lo dice con un avviso. */
function ridisegna() {
  mostraMovimenti().catch((errore) => {
    console.error(errore);
    mostraAvviso(t("errore.lettura"));
  });
}

function cambiaFiltro(modifica) {
  modifica(stato.filtri);
  ridisegna();
}

function azzeraFiltri() {
  stato.filtri = filtriVuoti();
  stato.chiaveCategorieFiltro = "";
  $("filtro-testo").value = "";
  $("filtro-tipo").value = "";
  $("filtro-da").value = "";
  $("filtro-a").value = "";
  ridisegna();
}

function preparaFiltri() {
  $("filtro-testo").addEventListener("input", (e) =>
    cambiaFiltro((f) => (f.testo = e.target.value)),
  );
  $("filtro-tipo").addEventListener("change", (e) =>
    cambiaFiltro((f) => {
      f.tipo = e.target.value;
      // Le categorie dell'altro tipo non avrebbero più risultati: si tolgono.
      f.categorie = f.categorie.filter((id) => {
        const c = stato.categorie.find((x) => x.id === id);
        return f.tipo === "" || c?.tipo === f.tipo;
      });
    }),
  );
  $("filtro-da").addEventListener("change", (e) =>
    cambiaFiltro((f) => (f.da = e.target.value)),
  );
  $("filtro-a").addEventListener("change", (e) =>
    cambiaFiltro((f) => (f.a = e.target.value)),
  );
  $("filtro-categorie-elenco").addEventListener("change", (e) =>
    cambiaFiltro((f) => {
      const id = e.target.value;
      f.categorie = e.target.checked
        ? [...f.categorie, id]
        : f.categorie.filter((x) => x !== id);
    }),
  );
  $("filtri-azzera").addEventListener("click", azzeraFiltri);
}

function mostraRiepilogo({ entrateCent, usciteCent, saldoCent }) {
  $("riepilogo-entrate").textContent = formattaMovimento(
    entrateCent,
    "entrata",
  );
  $("riepilogo-uscite").textContent = formattaMovimento(usciteCent, "uscita");
  const saldo = $("riepilogo-saldo");
  saldo.textContent = formattaSaldo(saldoCent);
  saldo.classList.toggle("entrata", saldoCent > 0);
  saldo.classList.toggle("uscita", saldoCent < 0);
}

function creaGruppoGiorno({ data, movimenti }) {
  const righe = movimenti.map((m) => crea("li", {}, [creaRiga(m)]));
  return crea("section", { classe: "giorno" }, [
    crea("h3", { testo: formattaGiorno(data) }),
    crea("ul", { classe: "righe-movimenti" }, righe),
  ]);
}

function creaRiga(m) {
  const categoria = stato.categorie.find((c) => c.id === m.categoriaId);
  const nome = categoria ? nomeCategoria(categoria) : "?";
  const importo = formattaMovimento(m.importoCent, m.tipo);
  const pallino = crea("span", {
    classe: "pallino",
    attributi: { "aria-hidden": "true" },
  });
  if (categoria) pallino.style.backgroundColor = categoria.colore;
  const testi = crea("span", { classe: "testi-riga" }, [
    crea("span", { classe: "nome-categoria", testo: nome }),
  ]);
  if (m.descrizione) {
    testi.append(crea("span", { classe: "descrizione", testo: m.descrizione }));
  }
  const riga = crea(
    "button",
    {
      classe: "riga-movimento",
      attributi: {
        type: "button",
        "aria-label": t("movimenti.apri", { categoria: nome, importo }),
      },
    },
    [
      pallino,
      testi,
      crea("span", { classe: `importo ${m.tipo}`, testo: importo }),
    ],
  );
  riga.addEventListener("click", () => apriModulo(m));
  return riga;
}

function cambiaMese(passi) {
  stato.mese = spostaMese(stato.mese, passi);
  ridisegna();
}

// ---------------------------------------------------------------- modulo

const campi = () => ({
  importo: $("campo-importo"),
  data: $("campo-data"),
  categoria: $("campo-categoria"),
  descrizione: $("campo-descrizione"),
});

/** Apre il modulo: senza argomento per un nuovo movimento, con un movimento per modificarlo. */
export async function apriModulo(movimento = null) {
  stato.categorie = await storage.elencaCategorie();
  stato.inModifica = movimento;
  const c = campi();
  const separatore = linguaCorrente() === "it" ? "," : ".";
  impostaTipo(movimento ? movimento.tipo : "uscita");
  c.importo.value = movimento
    ? scriviImporto(movimento.importoCent, separatore)
    : "";
  c.data.value = movimento ? movimento.data : oggi();
  c.categoria.value = movimento ? movimento.categoriaId : "";
  c.descrizione.value = movimento ? movimento.descrizione : "";
  aggiornaModalita();
  pulisciErrori();
  c.data.min = DATA_MINIMA;
  c.data.max = dataMassima(oggi());
  apriFinestra($("dialogo-movimento"));
  if (!movimento) c.importo.focus();
}

function aggiornaModalita() {
  const modifica = stato.inModifica !== null;
  $("movimento-titolo").textContent = t(
    modifica ? "modulo.titolo-modifica" : "modulo.titolo-nuovo",
  );
  $("movimento-elimina").hidden = !modifica;
  $("movimento-duplica").hidden = !modifica;
}

function impostaTipo(tipo) {
  stato.tipo = tipo;
  segnaTipo($("modulo-movimento"), tipo);
  riempiCategorie(tipo);
}

function riempiCategorie(tipo) {
  const select = $("campo-categoria");
  const opzioni = stato.categorie
    .filter((c) => !c.eliminato && c.tipo === tipo)
    .map((c) => ({ id: c.id, nome: nomeCategoria(c) }))
    .sort((x, y) => x.nome.localeCompare(y.nome, linguaCorrente()));
  svuota(select);
  select.append(
    crea("option", {
      testo: t("modulo.scegli-categoria"),
      attributi: { value: "", disabled: "" },
    }),
  );
  for (const o of opzioni)
    select.append(
      crea("option", { testo: o.nome, attributi: { value: o.id } }),
    );
  select.value = "";
}

function pulisciErrori() {
  for (const [nome, campo] of Object.entries(campi())) {
    mostraErrore(campo, $(`errore-${nome}`), null);
  }
}

/** Legge il modulo. Restituisce { dati } oppure { errori: { campo: chiave } }. */
function leggiModulo() {
  const c = campi();
  const importo = leggiImporto(c.importo.value);
  const dati = {
    tipo: stato.tipo,
    importoCent: importo.cent ?? 0,
    data: c.data.value,
    categoriaId: c.categoria.value,
    descrizione: c.descrizione.value.trim(),
  };
  const errori = erroriCampiMovimento(dati, stato.categorie, oggi());
  if (importo.errore) errori.importo = importo.errore;
  return Object.keys(errori).length > 0 ? { errori } : { dati };
}

function mostraErrori(errori) {
  const parametri = {
    min: formattaData(DATA_MINIMA),
    max: formattaData(dataMassima(oggi())),
  };
  let primo = null;
  for (const [nome, campo] of Object.entries(campi())) {
    mostraErrore(campo, $(`errore-${nome}`), errori[nome], parametri);
    if (errori[nome] && !primo) primo = campo;
  }
  primo?.focus();
}

async function salva(evento) {
  evento.preventDefault();
  // Un doppio clic su "Salva" non deve creare due movimenti uguali.
  if (stato.salvataggioInCorso) return;
  const { dati, errori } = leggiModulo();
  if (errori) {
    mostraErrori(errori);
    return;
  }
  stato.salvataggioInCorso = true;
  try {
    if (stato.inModifica)
      await storage.aggiornaMovimento({ ...dati, id: stato.inModifica.id });
    else await storage.aggiungiMovimento(dati);
  } catch (errore) {
    console.error(errore);
    mostraAvviso(t("errore.salvataggio"));
    return;
  } finally {
    stato.salvataggioInCorso = false;
  }
  stato.mese = dati.data.slice(0, 7);
  chiudiFinestra($("dialogo-movimento"));
  mostraAvviso(t("avviso.salvato"));
  segnalaCambiamento();
}

async function elimina() {
  const { id } = stato.inModifica;
  try {
    await storage.eliminaMovimento(id);
  } catch (errore) {
    console.error(errore);
    mostraAvviso(t("errore.salvataggio"));
    return;
  }
  chiudiFinestra($("dialogo-movimento"));
  segnalaCambiamento();
  mostraAvviso(t("avviso.eliminato"), {
    testo: t("avviso.annulla"),
    eseguita: async () => {
      try {
        await storage.ripristinaMovimento(id);
      } catch (errore) {
        console.error(errore);
        mostraAvviso(t("errore.salvataggio"));
        return;
      }
      segnalaCambiamento();
    },
  });
}

/** Trasforma il modulo aperto in un nuovo movimento con gli stessi valori e la data di oggi. */
function duplica() {
  stato.inModifica = null;
  $("campo-data").value = oggi();
  aggiornaModalita();
  pulisciErrori();
  $("campo-importo").focus();
}

// ---------------------------------------------------------------- avvio

export function preparaMovimenti() {
  $("mese-precedente").addEventListener("click", () => cambiaMese(-1));
  $("mese-successivo").addEventListener("click", () => cambiaMese(1));
  $("pulsante-aggiungi").addEventListener("click", () => apriModulo());
  $("modulo-movimento").addEventListener("submit", salva);
  $("movimento-annulla").addEventListener("click", () =>
    chiudiFinestra($("dialogo-movimento")),
  );
  $("movimento-elimina").addEventListener("click", elimina);
  $("movimento-duplica").addEventListener("click", duplica);
  preparaFiltri();
  for (const pulsante of $("modulo-movimento").querySelectorAll(
    "[data-tipo]",
  )) {
    pulsante.addEventListener("click", () => {
      if (pulsante.dataset.tipo !== stato.tipo)
        impostaTipo(pulsante.dataset.tipo);
    });
  }
}
