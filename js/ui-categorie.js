// Schermata Categorie: elenchi per tipo, modulo della categoria ed eliminazione.

import * as storage from "./storage.js";
import {
  contaUsi,
  erroriCampiCategoria,
  eUltimaDelTipo,
  TAVOLOZZA,
} from "./model.js";
import { linguaCorrente, nomeCategoria, t, tPlurale } from "./testi.js";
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

const stato = {
  categorie: [],
  movimenti: [],
  inModifica: null, // categoria esistente oppure null per una nuova
  tipo: "uscita",
  colore: TAVOLOZZA[0],
  salvataggioInCorso: false,
};

function ordinaPerNome(categorie) {
  return [...categorie].sort((x, y) =>
    nomeCategoria(x).localeCompare(nomeCategoria(y), linguaCorrente()),
  );
}

// ---------------------------------------------------------------- elenchi

export async function mostraCategorie() {
  stato.categorie = await storage.elencaCategorie();
  for (const tipo of ["uscita", "entrata"]) {
    const elenco = $(`categorie-${tipo}`);
    svuota(elenco);
    const visibili = stato.categorie.filter(
      (c) => !c.eliminato && c.tipo === tipo,
    );
    for (const c of ordinaPerNome(visibili)) elenco.append(creaVoce(c));
  }
}

function creaVoce(c) {
  const nome = nomeCategoria(c);
  const pallino = crea("span", {
    classe: "pallino",
    attributi: { "aria-hidden": "true" },
  });
  pallino.style.backgroundColor = c.colore;
  const pulsante = crea(
    "button",
    {
      classe: "riga-categoria",
      attributi: {
        type: "button",
        "aria-label": t("categorie.modifica", { nome }),
      },
    },
    [pallino, crea("span", { testo: nome })],
  );
  pulsante.addEventListener("click", () => apriModulo(c, c.tipo));
  return crea("li", {}, [pulsante]);
}

// ---------------------------------------------------------------- modulo

async function apriModulo(categoria, tipo) {
  try {
    stato.categorie = await storage.elencaCategorie();
  } catch (errore) {
    console.error(errore);
    mostraAvviso(t("errore.lettura"));
    return;
  }
  stato.inModifica = categoria;
  stato.tipo = categoria ? categoria.tipo : tipo;
  stato.colore = categoria ? categoria.colore : TAVOLOZZA[0];

  const nuova = categoria === null;
  $("categoria-titolo").textContent = t(
    nuova ? "modulo-cat.titolo-nuova" : "modulo-cat.titolo-modifica",
  );
  $("campo-nome-categoria").value = nuova ? "" : nomeCategoria(categoria);
  mostraErrore($("campo-nome-categoria"), $("errore-nome-categoria"), null);
  segnaTipo($("tipo-categoria"), stato.tipo);
  for (const p of $("tipo-categoria").querySelectorAll("button"))
    p.disabled = !nuova;
  $("aiuto-tipo-categoria").hidden = nuova;
  $("categoria-elimina").hidden = nuova;
  disegnaTavolozza();
  mostraPannello("modulo");
  apriFinestra($("dialogo-categoria"));
  if (nuova) $("campo-nome-categoria").focus();
}

function mostraPannello(quale) {
  $("modulo-categoria").hidden = quale !== "modulo";
  $("pannello-elimina-categoria").hidden = quale !== "elimina";
}

function disegnaTavolozza() {
  const contenitore = $("tavolozza");
  svuota(contenitore);
  contenitore.setAttribute("role", "radiogroup");
  TAVOLOZZA.forEach((colore, i) => {
    const scelto = colore === stato.colore;
    const campione = crea("button", {
      classe: "campione",
      attributi: {
        type: "button",
        role: "radio",
        "aria-checked": String(scelto),
        "aria-label": t(`colore.${i + 1}`),
      },
    });
    campione.style.backgroundColor = colore;
    campione.addEventListener("click", () => {
      stato.colore = colore;
      disegnaTavolozza();
      contenitore.querySelectorAll("button")[i].focus();
    });
    contenitore.append(campione);
  });
}

async function salva(evento) {
  evento.preventDefault();
  if (stato.salvataggioInCorso) return; // doppio clic su Salva
  const campo = $("campo-nome-categoria");
  const nomeScritto = campo.value.trim();
  const dati = {
    id: stato.inModifica?.id,
    nome: nomeScritto,
    tipo: stato.tipo,
    colore: stato.colore,
  };
  const errori = erroriCampiCategoria(dati, stato.categorie, nomeCategoria);
  if (errori.nome) {
    mostraErrore(campo, $("errore-nome-categoria"), errori.nome);
    campo.focus();
    return;
  }
  // Se il nome mostrato non è cambiato, la categoria predefinita resta tradotta.
  if (stato.inModifica && nomeScritto === nomeCategoria(stato.inModifica))
    dati.nome = undefined;
  stato.salvataggioInCorso = true;
  try {
    await storage.salvaCategoria(dati);
  } catch (errore) {
    console.error(errore);
    mostraAvviso(t("errore.salvataggio"));
    return;
  } finally {
    stato.salvataggioInCorso = false;
  }
  chiudiFinestra($("dialogo-categoria"));
  mostraAvviso(t("avviso.categoria-salvata"));
  segnalaCambiamento();
}

// ---------------------------------------------------------------- eliminazione

async function preparaEliminazione() {
  const categoria = stato.inModifica;
  try {
    stato.movimenti = await storage.elencaMovimenti();
  } catch (errore) {
    console.error(errore);
    mostraAvviso(t("errore.lettura"));
    return;
  }
  const usi = contaUsi(categoria.id, stato.movimenti);
  const ultima = eUltimaDelTipo(categoria, stato.categorie);
  const testo = $("elimina-categoria-testo");
  const conferma = $("elimina-categoria-conferma");
  const destinazione = $("elimina-categoria-destinazione");

  $("categoria-titolo").textContent = t("elimina-cat.titolo", {
    nome: nomeCategoria(categoria),
  });
  if (ultima) {
    testo.textContent = t("elimina-cat.ultima");
  } else if (usi > 0) {
    testo.textContent = tPlurale("elimina-cat.usata", usi);
  } else {
    testo.textContent = t("elimina-cat.testo");
  }
  destinazione.hidden = ultima || usi === 0;
  conferma.hidden = ultima;
  conferma.textContent = t(
    usi > 0 ? "elimina-cat.sposta" : "elimina-cat.conferma",
  );
  if (usi > 0 && !ultima) riempiDestinazioni(categoria);
  mostraPannello("elimina");
}

function riempiDestinazioni(categoria) {
  const select = $("campo-destinazione");
  svuota(select);
  const possibili = stato.categorie.filter(
    (c) => !c.eliminato && c.tipo === categoria.tipo && c.id !== categoria.id,
  );
  for (const c of ordinaPerNome(possibili)) {
    select.append(
      crea("option", { testo: nomeCategoria(c), attributi: { value: c.id } }),
    );
  }
}

async function confermaEliminazione() {
  const categoria = stato.inModifica;
  const usi = contaUsi(categoria.id, stato.movimenti);
  try {
    if (usi > 0)
      await storage.spostaEdEliminaCategoria(
        categoria.id,
        $("campo-destinazione").value,
      );
    else await storage.eliminaCategoria(categoria.id);
  } catch (errore) {
    console.error(errore);
    mostraAvviso(t("errore.salvataggio"));
    return;
  }
  chiudiFinestra($("dialogo-categoria"));
  mostraAvviso(t("avviso.categoria-eliminata"));
  segnalaCambiamento();
}

// ---------------------------------------------------------------- avvio

export function preparaCategorie() {
  $("aggiungi-categoria-uscita").addEventListener("click", () =>
    apriModulo(null, "uscita"),
  );
  $("aggiungi-categoria-entrata").addEventListener("click", () =>
    apriModulo(null, "entrata"),
  );
  $("modulo-categoria").addEventListener("submit", salva);
  $("categoria-annulla").addEventListener("click", () =>
    chiudiFinestra($("dialogo-categoria")),
  );
  $("categoria-elimina").addEventListener("click", preparaEliminazione);
  $("elimina-categoria-annulla").addEventListener("click", () =>
    chiudiFinestra($("dialogo-categoria")),
  );
  $("elimina-categoria-conferma").addEventListener(
    "click",
    confermaEliminazione,
  );
  for (const pulsante of $("tipo-categoria").querySelectorAll("[data-tipo]")) {
    pulsante.addEventListener("click", () => {
      if (stato.inModifica) return;
      stato.tipo = pulsante.dataset.tipo;
      segnaTipo($("tipo-categoria"), stato.tipo);
    });
  }
}
