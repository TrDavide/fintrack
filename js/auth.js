// Accesso con Google (Google Identity Services, token model).
// Il token d'accesso resta solo in questa variabile di modulo: mai in localStorage,
// IndexedDB, URL o log. Lo script di Google si carica solo quando serve.

import { CLIENT_ID } from "./config.js";

export const SCOPE = "https://www.googleapis.com/auth/drive.appdata";
const URL_SCRIPT = "https://accounts.google.com/gsi/client";
const MARGINE_SCADENZA_MS = 60 * 1000;
const RINNOVO_ANTICIPATO_MS = 10 * 60 * 1000;

let token = null;
let scadenza = 0;
let ultimaRichiesta = 0; // numero della richiesta di token più recente
let caricamento = null;
let inAttesa = null; // { risolvi, rifiuta } della richiesta in corso

/** Errore dell'accesso: `tipo` è "script", "annullato", "permesso" o "google". */
export class ErroreAccesso extends Error {
  constructor(tipo) {
    super(`Accesso con Google non riuscito: ${tipo}`);
    this.name = "ErroreAccesso";
    this.tipo = tipo;
  }
}

export function configurato() {
  return CLIENT_ID !== "";
}

/** Carica lo script di Google una volta sola. */
export function caricaScript() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  caricamento ??= new Promise((risolvi, rifiuta) => {
    const script = document.createElement("script");
    script.src = URL_SCRIPT;
    script.async = true;
    script.addEventListener("load", () => risolvi());
    script.addEventListener("error", () => {
      caricamento = null;
      script.remove();
      rifiuta(new ErroreAccesso("script"));
    });
    document.head.append(script);
  });
  return caricamento;
}

export function scriptPronto() {
  return Boolean(window.google?.accounts?.oauth2);
}

function concludi(errore, valore) {
  const attesa = inAttesa;
  inAttesa = null;
  if (!attesa) return;
  if (errore) attesa.rifiuta(errore);
  else attesa.risolvi(valore);
}

function ricevuto(risposta) {
  if (risposta.error) {
    concludi(new ErroreAccesso("google"));
    return;
  }
  if (!google.accounts.oauth2.hasGrantedAllScopes(risposta, SCOPE)) {
    concludi(new ErroreAccesso("permesso"));
    return;
  }
  token = risposta.access_token;
  scadenza = Date.now() + Number(risposta.expires_in) * 1000;
  concludi(null, token);
}

/**
 * Un client per ogni richiesta: le risposte di una finestra di Google aperta prima
 * (per esempio con un doppio clic) non chiudono la richiesta più recente.
 */
function creaClient(numero) {
  const seAttuale =
    (funzione) =>
    (...argomenti) => {
      if (numero === ultimaRichiesta) funzione(...argomenti);
    };
  return google.accounts.oauth2.initTokenClient({
    client_id: CLIENT_ID,
    scope: SCOPE,
    callback: seAttuale(ricevuto),
    // Finestra chiusa o bloccata: la richiesta finisce senza token.
    error_callback: seAttuale(() => concludi(new ErroreAccesso("annullato"))),
  });
}

/**
 * Chiede un token a Google. Va chiamata durante un clic dell'utente, con lo script
 * già caricato, altrimenti il browser può bloccare la finestra di Google.
 * `suggerimento` è l'email dell'account già usato (solo in memoria): con più account
 * Google nello stesso browser evita di doverlo scegliere ogni volta.
 */
export function richiediToken(suggerimento = "") {
  if (!scriptPronto()) return Promise.reject(new ErroreAccesso("script"));
  concludi(new ErroreAccesso("annullato")); // una richiesta alla volta
  const numero = ++ultimaRichiesta;
  return new Promise((risolvi, rifiuta) => {
    inAttesa = { risolvi, rifiuta };
    try {
      const opzioni = { prompt: "" };
      if (suggerimento) opzioni.hint = suggerimento;
      creaClient(numero).requestAccessToken(opzioni);
    } catch (errore) {
      console.warn(errore);
      concludi(new ErroreAccesso("google"));
    }
  });
}

export function tokenValido() {
  return token !== null && Date.now() < scadenza - MARGINE_SCADENZA_MS;
}

/** Il token manca o scade entro 10 minuti: conviene chiederne uno nuovo al prossimo tocco. */
export function daRinnovare() {
  return token === null || Date.now() >= scadenza - RINNOVO_ANTICIPATO_MS;
}

/** C'è una finestra di Google aperta in attesa di risposta. */
export function richiestaInCorso() {
  return inAttesa !== null;
}

/** Il token attuale, oppure null se manca o sta per scadere. */
export function tokenAttuale() {
  return tokenValido() ? token : null;
}

/** Dimentica il token (es. Google ha risposto 401). */
export function dimenticaToken() {
  token = null;
  scadenza = 0;
}

const ATTESA_REVOCA_MS = 5000;

/**
 * Revoca il permesso dato all'app e dimentica il token. Non resta mai in attesa più di
 * qualche secondo: se Google non risponde, il token è comunque già dimenticato.
 */
export function esci() {
  // Un accesso ancora in corso viene annullato: la sua risposta non deve ricollegare.
  ultimaRichiesta++;
  concludi(new ErroreAccesso("annullato"));
  const daRevocare = token;
  dimenticaToken();
  if (!daRevocare || !scriptPronto()) return Promise.resolve();
  return Promise.race([
    new Promise((risolvi) =>
      google.accounts.oauth2.revoke(daRevocare, () => risolvi()),
    ),
    new Promise((risolvi) => setTimeout(risolvi, ATTESA_REVOCA_MS)),
  ]);
}
