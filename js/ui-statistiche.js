// Schermata Statistiche: scelta del periodo, schede Uscite/Entrate/Saldo, grafici e tabella.

import * as storage from "./storage.js";
import { dataLocale } from "./model.js";
import {
  aggiungiGiorni,
  andamento,
  avanzamentoBudget,
  dettaglioAndamento,
  filtraPeriodo,
  limitiPeriodo,
  lunedi,
  ripartizione,
  spostaPeriodo,
  totali,
  ultimiMesi,
} from "./stats.js";
import {
  cancellaGrafico,
  disegnaAndamento,
  disegnaRipartizione,
} from "./charts.js";
import {
  etichettaBreve,
  formattaData,
  formattaGiornoMese,
  formattaImporto,
  formattaMese,
  formattaMovimento,
  formattaPercentuale,
  formattaSaldo,
  nomeCategoria,
  t,
  tPlurale,
} from "./testi.js";
import { $, crea, mostraErrore, svuota } from "./ui.js";

const oggi = () => dataLocale(new Date());

const stato = {
  periodo: "mese",
  riferimento: oggi(),
  // true finché l'utente non sposta il periodo con le frecce: allora il periodo segue
  // la data di oggi anche se la pagina resta aperta dopo mezzanotte.
  segueOggi: true,
  personalizzato: ultimiMesi(3, oggi()),
  vista: "uscita",
};

function limiti() {
  if (stato.segueOggi) stato.riferimento = oggi();
  return stato.periodo === "personalizzato"
    ? stato.personalizzato
    : limitiPeriodo(stato.periodo, stato.riferimento);
}

function titoloPeriodo({ da, a }) {
  if (stato.periodo === "giorno") return formattaData(da);
  if (stato.periodo === "mese") return formattaMese(da.slice(0, 7));
  if (stato.periodo === "anno") return da.slice(0, 4);
  return `${formattaData(da)} – ${formattaData(a)}`;
}

function segnaScelta(gruppo, attributo, valore) {
  for (const pulsante of gruppo.querySelectorAll(`[data-${attributo}]`)) {
    const scelto = pulsante.dataset[attributo] === valore;
    pulsante.setAttribute("aria-pressed", String(scelto));
    pulsante.classList.toggle("outline", !scelto);
  }
}

// ---------------------------------------------------------------- disegno

export async function mostraStatistiche() {
  const [movimenti, categorie] = await Promise.all([
    storage.elencaMovimenti(),
    storage.elencaCategorie(),
  ]);
  const periodo = limiti();
  const personalizzato = stato.periodo === "personalizzato";

  segnaScelta($("scelta-periodo"), "periodo", stato.periodo);
  segnaScelta($("scelta-vista"), "vista", stato.vista);
  $("navigatore-periodo").classList.toggle("senza-frecce", personalizzato);
  $("periodo-precedente").hidden = personalizzato;
  $("periodo-successivo").hidden = personalizzato;
  $("periodo-titolo").textContent = titoloPeriodo(periodo);
  $("periodo-personalizzato").hidden = !personalizzato;
  if (personalizzato) {
    $("periodo-da").value = stato.personalizzato.da;
    $("periodo-a").value = stato.personalizzato.a;
  }

  mostraBudget(movimenti, categorie, periodo);
  const nelPeriodo = filtraPeriodo(movimenti, periodo.da, periodo.a);
  const vuoto = nelPeriodo.length === 0;
  $("statistiche-vuoto").hidden = !vuoto;
  $("statistiche-contenuto").hidden = vuoto;
  if (vuoto) {
    cancellaGrafico($("grafico-andamento"));
    cancellaGrafico($("grafico-ripartizione"));
    return;
  }
  mostraAndamento(movimenti, periodo);
  const righe =
    stato.vista === "saldo" ? [] : righeCategorie(nelPeriodo, categorie);
  mostraRipartizione(righe);
  if (stato.vista === "saldo") tabellaSaldo(totali(nelPeriodo));
  else tabellaCategorie(righe);
}

// ---------------------------------------------------------------- budget (fase 7)

/** Budget del mese: solo con il periodo Mese e nelle schede Uscite e Saldo. */
function mostraBudget(movimenti, categorie, { da }) {
  const voci =
    stato.periodo === "mese" && stato.vista !== "entrata"
      ? avanzamentoBudget(movimenti, categorie, da.slice(0, 7))
      : [];
  $("blocco-budget").hidden = voci.length === 0;
  const superati = voci.filter((v) => v.superato).length;
  $("budget-superati").hidden = superati === 0;
  $("budget-superati").textContent = tPlurale("budget.superati", superati);
  const elenco = $("elenco-budget");
  svuota(elenco);
  for (const voce of voci) {
    const categoria = categorie.find((c) => c.id === voce.categoriaId);
    elenco.append(creaVoceBudget(voce, categoria));
  }
}

function creaVoceBudget(voce, categoria) {
  const nome = nomeCategoria(categoria);
  const pallino = crea("span", {
    classe: "pallino",
    attributi: { "aria-hidden": "true" },
  });
  pallino.style.backgroundColor = categoria.colore;
  const barra = crea("progress", {
    attributi: {
      max: String(voce.budgetCent),
      value: String(Math.min(voce.spesoCent, voce.budgetCent)),
      "aria-label": `${nome}: ${voce.percentuale}%`,
    },
  });
  const dettaglio = voce.superato
    ? t("budget.superato-di", { importo: formattaImporto(-voce.restanteCent) })
    : t("budget.restano", { importo: formattaImporto(voce.restanteCent) });
  return crea("li", { classe: voce.superato ? "superato" : "" }, [
    crea("div", { classe: "voce-budget-testo" }, [
      pallino,
      crea("span", { testo: nome }),
      crea("span", {
        classe: "cifre",
        testo: t("budget.speso", {
          speso: formattaImporto(voce.spesoCent),
          budget: formattaImporto(voce.budgetCent),
        }),
      }),
    ]),
    barra,
    crea("small", {
      classe: "dettaglio-budget",
      testo: `${voce.percentuale}% · ${dettaglio}`,
    }),
  ]);
}

function mostraAndamento(movimenti, { da, a }) {
  const per = dettaglioAndamento(stato.periodo, da, a);
  const canvas = $("grafico-andamento");
  $("blocco-andamento").hidden = per === null;
  if (per === null) {
    cancellaGrafico(canvas);
    return;
  }
  // Ogni settimana è indicata dalla data del suo lunedì.
  const primoLunedi = lunedi(da);
  const serie = andamento(movimenti, da, a, per).map((x, i) => ({
    ...x,
    etichetta:
      per === "settimana"
        ? formattaGiornoMese(aggiungiGiorni(primoLunedi, 7 * i))
        : etichettaBreve(x.chiave, per),
  }));
  canvas.setAttribute("aria-label", t("statistiche.descrizione-andamento"));
  disegnaAndamento(canvas, serie, stato.vista, {
    entrata: t("riepilogo.entrate"),
    uscita: t("riepilogo.uscite"),
    saldo: t("riepilogo.saldo"),
  });
}

function righeCategorie(nelPeriodo, categorie) {
  return ripartizione(nelPeriodo, stato.vista).map((r) => {
    const categoria = categorie.find((c) => c.id === r.categoriaId);
    return {
      ...r,
      nome: categoria ? nomeCategoria(categoria) : "?",
      colore: categoria ? categoria.colore : "#8a8a8a",
    };
  });
}

function mostraRipartizione(righe) {
  const canvas = $("grafico-ripartizione");
  $("blocco-ripartizione").hidden = stato.vista === "saldo";
  if (stato.vista === "saldo") {
    cancellaGrafico(canvas);
    return;
  }
  // Altezza in base al numero di categorie, così le barre restano leggibili.
  $("contenitore-ripartizione").style.height =
    `${Math.max(8, righe.length * 2.4 + 3)}rem`;
  canvas.setAttribute("aria-label", t("statistiche.descrizione-ripartizione"));
  disegnaRipartizione(canvas, righe);
}

// ---------------------------------------------------------------- tabelle

function cella(tag, testo, numero = false) {
  return crea(tag, { testo, classe: numero ? "numero" : "" });
}

function tabellaCategorie(righe) {
  const tabella = $("tabella-statistiche");
  svuota(tabella);
  const intestazione = crea("tr", {}, [
    cella("th", t("tabella.categoria")),
    cella("th", t("tabella.totale"), true),
    cella("th", t("tabella.percentuale"), true),
    crea("th", { testo: t("tabella.numero"), classe: "numero col-numero" }),
  ]);
  const corpo = righe.map((r) => {
    const pallino = crea("span", {
      classe: "pallino",
      attributi: { "aria-hidden": "true" },
    });
    pallino.style.backgroundColor = r.colore;
    const nome = crea("td", {}, [pallino, document.createTextNode(r.nome)]);
    return crea("tr", {}, [
      nome,
      cella("td", formattaImporto(r.totaleCent), true),
      cella("td", formattaPercentuale(r.percentuale), true),
      crea("td", { testo: String(r.numero), classe: "numero col-numero" }),
    ]);
  });
  const totale = righe.reduce((s, r) => s + r.totaleCent, 0);
  const numero = righe.reduce((s, r) => s + r.numero, 0);
  const piede = crea("tr", {}, [
    cella("th", t("tabella.totale-riga")),
    cella("td", formattaImporto(totale), true),
    cella("td", formattaPercentuale(righe.length ? 100 : 0), true),
    crea("td", { testo: String(numero), classe: "numero col-numero" }),
  ]);
  tabella.append(
    crea("thead", {}, [intestazione]),
    crea("tbody", {}, corpo),
    crea("tfoot", {}, [piede]),
  );
}

function tabellaSaldo({ entrateCent, usciteCent, saldoCent }) {
  const tabella = $("tabella-statistiche");
  svuota(tabella);
  const riga = (voce, valore, classe) =>
    crea("tr", {}, [
      cella("td", voce),
      crea("td", { testo: valore, classe: `numero importo ${classe}` }),
    ]);
  tabella.append(
    crea("thead", {}, [
      crea("tr", {}, [
        cella("th", t("tabella.voce")),
        cella("th", t("tabella.importo"), true),
      ]),
    ]),
    crea("tbody", {}, [
      riga(
        t("riepilogo.entrate"),
        formattaMovimento(entrateCent, "entrata"),
        "entrata",
      ),
      riga(
        t("riepilogo.uscite"),
        formattaMovimento(usciteCent, "uscita"),
        "uscita",
      ),
    ]),
    crea("tfoot", {}, [
      riga(
        t("riepilogo.saldo"),
        formattaSaldo(saldoCent),
        saldoCent > 0 ? "entrata" : saldoCent < 0 ? "uscita" : "",
      ),
    ]),
  );
}

// ---------------------------------------------------------------- comandi

function scegliPeriodo(periodo) {
  stato.periodo = periodo;
  stato.riferimento = oggi();
  stato.segueOggi = true;
  mostraStatistiche();
}

function sposta(passi) {
  if (stato.segueOggi) stato.riferimento = oggi();
  stato.riferimento = spostaPeriodo(stato.periodo, stato.riferimento, passi);
  stato.segueOggi = stato.riferimento === oggi();
  mostraStatistiche();
}

function cambiaIntervallo() {
  const da = $("periodo-da").value;
  const a = $("periodo-a").value;
  const errore = da && a && a < da ? "statistiche.errore-periodo" : null;
  mostraErrore($("periodo-a"), $("errore-periodo"), errore);
  if (!da || !a || errore) return;
  stato.personalizzato = { da, a };
  mostraStatistiche();
}

function scorciatoia(mesi) {
  stato.personalizzato = ultimiMesi(mesi, oggi());
  mostraErrore($("periodo-a"), $("errore-periodo"), null);
  mostraStatistiche();
}

export function preparaStatistiche() {
  for (const p of $("scelta-periodo").querySelectorAll("[data-periodo]")) {
    p.addEventListener("click", () => scegliPeriodo(p.dataset.periodo));
  }
  for (const p of $("scelta-vista").querySelectorAll("[data-vista]")) {
    p.addEventListener("click", () => {
      stato.vista = p.dataset.vista;
      mostraStatistiche();
    });
  }
  $("periodo-precedente").addEventListener("click", () => sposta(-1));
  $("periodo-successivo").addEventListener("click", () => sposta(1));
  $("periodo-da").addEventListener("change", cambiaIntervallo);
  $("periodo-a").addEventListener("change", cambiaIntervallo);
  $("ultimi-3-mesi").addEventListener("click", () => scorciatoia(3));
  $("ultimi-12-mesi").addEventListener("click", () => scorciatoia(12));
  // Se il tema del sistema cambia, i grafici si ridisegnano con i nuovi colori.
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (!$("schermata-statistiche").hidden) mostraStatistiche();
  });
}
