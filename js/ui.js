// Strumenti comuni dell'interfaccia: creazione di elementi, testi, finestre, avvisi.
// I dati dell'utente entrano nel DOM solo con textContent o attributi: mai innerHTML.

import { t } from "./testi.js";

/** Abbreviazione per document.getElementById. */
export function $(id) {
  return document.getElementById(id);
}

/**
 * Crea un elemento. `proprieta`: { classe, testo, attributi: {...}, dataset: {...} }.
 * Il testo è impostato con textContent.
 */
export function crea(tag, proprieta = {}, figli = []) {
  const elemento = document.createElement(tag);
  if (proprieta.classe) elemento.className = proprieta.classe;
  if (proprieta.testo !== undefined) elemento.textContent = proprieta.testo;
  for (const [nome, valore] of Object.entries(proprieta.attributi ?? {})) {
    elemento.setAttribute(nome, valore);
  }
  Object.assign(elemento.dataset, proprieta.dataset ?? {});
  for (const figlio of figli) elemento.append(figlio);
  return elemento;
}

/** Svuota un elemento. */
export function svuota(elemento) {
  elemento.replaceChildren();
}

/** Applica i testi della lingua corrente agli elementi con data-testo e data-testo-aria. */
export function applicaTesti(radice = document) {
  for (const el of radice.querySelectorAll("[data-testo]")) {
    el.textContent = t(el.dataset.testo);
  }
  for (const el of radice.querySelectorAll("[data-testo-aria]")) {
    el.setAttribute("aria-label", t(el.dataset.testoAria));
  }
}

/**
 * Avvisa gli altri moduli che i dati sono cambiati, così le schermate si aggiornano.
 * `origine`: "utente" (movimenti, categorie, import: vanno sincronizzati),
 * "sincronizzazione" (dati arrivati da Drive) o "interfaccia" (lingua, preferenze).
 */
export function segnalaCambiamento(origine = "utente") {
  document.dispatchEvent(
    new CustomEvent("dati-cambiati", { detail: { origine } }),
  );
}

// ---------------------------------------------------------------- errori dei campi

export function mostraErrore(campo, errore, chiave, parametri) {
  if (chiave) {
    errore.textContent = t(chiave, parametri);
    campo.setAttribute("aria-invalid", "true");
  } else {
    errore.textContent = "";
    campo.removeAttribute("aria-invalid");
  }
}

// ---------------------------------------------------------------- finestre

// Ogni finestra aperta aggiunge una voce alla cronologia: il tasto "indietro"
// del browser (o del telefono) la chiude senza salvare.
const finestreAperte = [];

export function apriFinestra(dialogo) {
  if (dialogo.open) return;
  dialogo.showModal();
  finestreAperte.push(dialogo);
  history.pushState({ finestra: dialogo.id }, "");
}

export function chiudiFinestra(dialogo) {
  if (!dialogo.open) return;
  if (history.state?.finestra === dialogo.id) history.back();
  else chiudiSubito(dialogo);
}

function chiudiSubito(dialogo) {
  const indice = finestreAperte.indexOf(dialogo);
  if (indice >= 0) finestreAperte.splice(indice, 1);
  if (dialogo.open) dialogo.close();
}

/** Da chiamare una volta all'avvio. */
export function preparaFinestre() {
  window.addEventListener("popstate", () => {
    const ultima = finestreAperte[finestreAperte.length - 1];
    if (ultima) chiudiSubito(ultima);
  });
  for (const dialogo of document.querySelectorAll("dialog")) {
    // Esc: stesso comportamento di "Annulla".
    dialogo.addEventListener("cancel", (evento) => {
      evento.preventDefault();
      chiudiFinestra(dialogo);
    });
  }
}

// ---------------------------------------------------------------- conferme

/**
 * Chiede una scelta in una finestra. `pulsanti`: [{ testo, valore, classe }].
 * Restituisce il valore del pulsante premuto, oppure null se la finestra viene chiusa.
 */
export function chiedi({ titolo, testo, pulsanti }) {
  const dialogo = $("dialogo-conferma");
  $("conferma-titolo").textContent = titolo;
  $("conferma-testo").textContent = testo;
  const contenitore = $("conferma-pulsanti");
  svuota(contenitore);
  return new Promise((risolvi) => {
    let scelta = null;
    dialogo.addEventListener("close", () => risolvi(scelta), { once: true });
    for (const p of pulsanti) {
      const pulsante = crea("button", {
        testo: p.testo,
        classe: p.classe ?? "",
        attributi: { type: "button" },
      });
      pulsante.addEventListener("click", () => {
        scelta = p.valore;
        chiudiFinestra(dialogo);
      });
      contenitore.append(pulsante);
    }
    apriFinestra(dialogo);
  });
}

// ---------------------------------------------------------------- avvisi

let timerAvviso;
let azioneAvviso = null;

/**
 * Mostra un avviso in basso per qualche secondo.
 * `azione` facoltativa: { testo, eseguita: () => {...} }.
 */
export function mostraAvviso(testo, azione = null, durataMs = 5000) {
  const pulsante = $("avviso-azione");
  $("avviso-testo").textContent = testo;
  azioneAvviso = azione;
  pulsante.hidden = !azione;
  if (azione) pulsante.textContent = azione.testo;
  $("avviso").hidden = false;
  clearTimeout(timerAvviso);
  timerAvviso = setTimeout(nascondiAvviso, durataMs);
}

function eseguiAzioneAvviso() {
  const azione = azioneAvviso;
  nascondiAvviso();
  if (azione) azione.eseguita();
}

export function nascondiAvviso() {
  clearTimeout(timerAvviso);
  azioneAvviso = null;
  $("avviso").hidden = true;
}

/** Da chiamare una volta all'avvio. */
export function preparaAvvisi() {
  $("avviso-azione").addEventListener("click", eseguiAzioneAvviso);
}

// ---------------------------------------------------------------- scelta del tipo

/** Segna come premuto il pulsante del tipo scelto in un gruppo [data-tipo]. */
export function segnaTipo(gruppo, tipo) {
  for (const pulsante of gruppo.querySelectorAll("[data-tipo]")) {
    const scelto = pulsante.dataset.tipo === tipo;
    pulsante.setAttribute("aria-pressed", String(scelto));
    pulsante.classList.toggle("outline", !scelto);
  }
}
