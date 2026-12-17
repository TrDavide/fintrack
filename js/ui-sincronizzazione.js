// Accesso con Google e sincronizzazione dall'interfaccia: sezione nelle Impostazioni,
// riepilogo del primo accesso, account diverso, "Esci", sincronizzazione automatica.

import * as auth from "./auth.js";
import * as storage from "./storage.js";
import * as sync from "./sync.js";
import { ErroreDati } from "./storage.js";
import { contaMovimenti, haDatiPropri } from "./merge.js";
import { formattaDataOra, t, tPlurale } from "./testi.js";
import { $, chiedi, mostraAvviso, segnalaCambiamento } from "./ui.js";
import { esportaBackup } from "./ui-backup.js";

const ATTESA_DOPO_SALVATAGGIO_MS = 1500;
const DURATA_AVVISO_APERTURA_MS = 12000;
const OGNI_MS = 2 * 60 * 1000; // sincronizzazione periodica mentre l'app è aperta

let collegato = false; // copia in memoria dell'impostazione "googleCollegato"
let email = ""; // solo in memoria, per mostrare l'account
let inCorso = false;
let daRipetere = false;
let timer;
let stato = { chiave: "google.stato.mai" };
let rinnovo = null; // promessa del rinnovo del token partito da un tocco (true se riuscito)
let rinnovoAlTocco = true; // false se l'utente ha chiuso la finestra di Google

// ---------------------------------------------------------------- stato

function testoStato() {
  if (stato.chiave === "google.stato.ok") {
    return t(stato.chiave, { quando: formattaDataOra(stato.quando) });
  }
  return t(stato.chiave);
}

function impostaStato(chiave, quando) {
  stato = { chiave, quando };
  mostraSincronizzazione();
}

/** Aggiorna la sezione Google delle Impostazioni. */
export function mostraSincronizzazione() {
  const disponibile = auth.configurato();
  $("google-non-configurato").hidden = disponibile;
  $("google-scollegato").hidden = !disponibile || collegato;
  $("google-collegato").hidden = !disponibile || !collegato;
  $("google-account").textContent = email
    ? t("google.account", { email })
    : t("google.account-senza-email");
  $("google-sincronizza").disabled = inCorso;
  $("google-esci").disabled = inCorso;
  $("google-accedi").disabled = inCorso;
  $("google-stato").textContent = disponibile && collegato ? testoStato() : "";
}

function mostraErrore(errore) {
  console.warn(errore); // nessun token nei messaggi: gli errori non lo contengono
  if (errore instanceof sync.ErroreSincronizzazione) {
    impostaStato(`google.errore.${errore.tipo}`);
  } else if (errore instanceof ErroreDati) {
    impostaStato("google.errore.dati");
  } else if (errore instanceof auth.ErroreAccesso) {
    const chiave =
      errore.tipo === "script" || errore.tipo === "permesso"
        ? `google.errore.${errore.tipo}`
        : "google.errore.accesso";
    if (collegato) impostaStato(chiave);
    mostraAvviso(t(chiave));
  } else {
    impostaStato("google.errore.drive");
  }
}

// ---------------------------------------------------------------- scelte dell'utente

const conta = (dati) => tPlurale("backup.conta", contaMovimenti(dati));

/**
 * Primo accesso su questo dispositivo, o accesso con un account diverso dall'ultimo.
 * Restituisce false se l'utente annulla.
 */
async function confermaPrimoAccesso(cambioAccount, drive) {
  const locale = await storage.esportaTutto();
  if (!haDatiPropri(locale)) return true;
  if (cambioAccount) {
    const scelta = await chiedi({
      titolo: t("google.account-diverso-titolo"),
      testo: t("google.account-diverso-testo", { locali: conta(locale) }),
      pulsanti: [
        { testo: t("modulo.annulla"), valore: null, classe: "secondary" },
        {
          testo: t("google.cancella-prima"),
          valore: "cancella",
          classe: "pericolo",
        },
        { testo: t("google.unisci"), valore: "unisci" },
      ],
    });
    if (scelta === "cancella") await storage.svuotaDati();
    return scelta !== null;
  }
  if (!drive.dati || !haDatiPropri(drive.dati)) return true;
  for (;;) {
    const scelta = await chiedi({
      titolo: t("google.riepilogo-titolo"),
      testo: t("google.riepilogo-testo", {
        locali: conta(locale),
        remoti: conta(drive.dati),
      }),
      pulsanti: [
        { testo: t("modulo.annulla"), valore: null, classe: "secondary" },
        {
          testo: t("google.scarica-backup"),
          valore: "backup",
          classe: "secondary outline",
        },
        { testo: t("google.unisci"), valore: "unisci" },
      ],
    });
    if (scelta !== "backup") return scelta === "unisci";
    await esportaBackup();
  }
}

// ---------------------------------------------------------------- sincronizzazione

/** Se durante un'operazione è stata chiesta una sincronizzazione, la si programma ora. */
function ripetiSeRichiesta() {
  if (!daRipetere) return;
  daRipetere = false;
  programma();
}

/** Una sincronizzazione completa. Serve un token valido; altrimenti mostra cosa fare. */
async function sincronizza() {
  if (inCorso) {
    daRipetere = true;
    return;
  }
  if (!navigator.onLine) {
    impostaStato("google.stato.offline");
    return;
  }
  if (!auth.tokenValido()) {
    impostaStato("google.stato.serve-accesso");
    return;
  }
  inCorso = true;
  impostaStato("google.stato.in-corso");
  try {
    const account = await sync.leggiAccount();
    const impronta = await sync.improntaAccount(account.permissionId);
    const ultimo = await storage.leggiImpostazione("ultimoAccount");
    const drive = await sync.leggiDrive();
    if (!collegato || ultimo !== impronta) {
      const cambioAccount = Boolean(ultimo) && ultimo !== impronta;
      if (!(await confermaPrimoAccesso(cambioAccount, drive))) {
        // Annullato: si esce da Google del tutto, come con "Esci" → "Lascia".
        await auth.esci();
        await scollega();
        return;
      }
    }
    await sync.unisciECarica(drive);
    const adesso = new Date().toISOString();
    await storage.salvaImpostazione("ultimoAccount", impronta);
    await storage.salvaImpostazione("googleCollegato", true);
    await storage.salvaImpostazione("ultimaSincronizzazione", adesso);
    collegato = true;
    email = account.email;
    impostaStato("google.stato.ok", adesso);
    segnalaCambiamento("sincronizzazione");
  } catch (errore) {
    mostraErrore(errore);
  } finally {
    inCorso = false;
    mostraSincronizzazione();
    ripetiSeRichiesta();
  }
}

/** Sincronizza tra poco (dopo un salvataggio, al ritorno online). */
function programma() {
  if (!collegato) return;
  clearTimeout(timer);
  timer = setTimeout(sincronizzaAutomatica, ATTESA_DOPO_SALVATAGGIO_MS);
}

/** Senza token valido (scaduto dopo circa un'ora) serve un tocco dell'utente. */
function sincronizzaAutomatica() {
  // Il tocco che ha salvato sta già rinnovando il token: sincronizza lui alla fine.
  if (rinnovo) return;
  if (navigator.onLine && !auth.tokenValido()) {
    impostaStato("google.stato.serve-accesso");
    avvisaDiToccare();
    return;
  }
  sincronizza();
}

function avvisaDiToccare() {
  mostraAvviso(
    t("google.avviso-apertura"),
    { testo: t("google.sincronizza"), eseguita: sincronizzaConClic },
    DURATA_AVVISO_APERTURA_MS,
  );
}

/**
 * Clic su "Accedi con Google" o "Sincronizza ora": chiede il token se manca
 * (la finestra di Google si apre solo dopo un clic) e sincronizza.
 */
async function sincronizzaConClic() {
  try {
    if (!(await preparaToken(sincronizzaConClic))) return;
  } catch (errore) {
    mostraErrore(errore);
    return;
  }
  await sincronizza();
}

/**
 * Durante un clic, chiede il token se manca. Se lo script di Google non era ancora
 * caricato, l'attesa può far perdere al browser il legame con il clic (Safari blocca
 * allora la finestra di Google): in quel caso si chiede un altro tocco con un avviso,
 * che con `riprova` ha il pulsante "Continua". Restituisce true se il token c'è.
 */
async function preparaToken(riprova = null) {
  // Lo stesso tocco ha già aperto la finestra di Google (rinnovo al tocco): la si aspetta.
  if (rinnovo) return (await rinnovo) && auth.tokenValido();
  if (auth.tokenValido()) return true;
  if (!auth.scriptPronto()) {
    await auth.caricaScript();
    if (!navigator.userActivation?.isActive) {
      mostraAvviso(
        t(riprova ? "google.avviso-continua" : "google.avviso-riprova"),
        riprova && { testo: t("google.continua"), eseguita: riprova },
        DURATA_AVVISO_APERTURA_MS,
      );
      return false;
    }
  }
  await auth.richiediToken(email);
  rinnovoAlTocco = true;
  return true;
}

// ---------------------------------------------------------------- automatica

/**
 * Tocco qualsiasi nell'app (fase di cattura, prima dei gestori dei pulsanti): se Google
 * è collegato e il token manca o scade entro pochi minuti, ne chiede uno nuovo. Google
 * dà un token solo dopo un clic, quindi è il modo per non dover premere "Sincronizza ora".
 * La finestra di Google si apre e si richiude da sola. Non parte con una finestra di
 * dialogo aperta, su "Esci" o se l'utente ha già chiuso la finestra di Google.
 */
function rinnovaAlTocco(evento) {
  if (!collegato || !rinnovoAlTocco || rinnovo) return;
  if (!auth.configurato() || !auth.scriptPronto() || !navigator.onLine) return;
  if (!auth.daRinnovare() || auth.richiestaInCorso() || inCorso) return;
  if (navigator.userActivation && !navigator.userActivation.isActive) return;
  if (document.querySelector("dialog[open]")) return;
  // "Esci" e i link alla privacy (che aprono una nuova scheda) non aprono Google.
  if (
    evento.target instanceof Element &&
    evento.target.closest("#google-esci, .link-privacy")
  )
    return;
  const scaduto = !auth.tokenValido();
  rinnovo = auth
    .richiediToken(email)
    .then(
      () => true,
      (errore) => {
        if (
          errore instanceof auth.ErroreAccesso &&
          errore.tipo === "annullato"
        ) {
          // Finestra chiusa: niente più finestre automatiche fino a "Sincronizza ora".
          rinnovoAlTocco = false;
          if (scaduto) impostaStato("google.stato.serve-accesso");
        } else {
          mostraErrore(errore);
        }
        return false;
      },
    )
    .finally(() => {
      rinnovo = null;
    });
  rinnovo.then((riuscito) => {
    if (riuscito) programma();
  });
}

/** Mentre l'app è aperta e in primo piano, scarica ogni tanto le modifiche degli altri. */
function sincronizzaPeriodica() {
  if (document.visibilityState !== "visible") return;
  if (!collegato || !navigator.onLine || !auth.tokenValido() || inCorso) return;
  sincronizza();
}

/** Tornando sull'app (o riaprendola dallo sfondo) si sincronizza subito. */
function tornatoSullApp() {
  if (document.visibilityState !== "visible" || !collegato) return;
  if (!navigator.onLine) return;
  if (auth.tokenValido()) {
    programma();
  } else {
    impostaStato("google.stato.serve-accesso");
    if (rinnovoAlTocco) avvisaDiToccare();
  }
}

/**
 * Import di un backup con Google collegato (scelta "sostituisce ovunque"): legge Drive,
 * sostituisce i dati locali eliminando logicamente tutto ciò che non è nel file e carica
 * il risultato. Restituisce true se l'import è stato fatto.
 */
export async function importaOvunque(dati) {
  try {
    // Il clic su "Sostituisci ovunque" è appena avvenuto: se serve, si chiede il token ora.
    if (!(await preparaToken())) return false;
  } catch (errore) {
    mostraErrore(errore);
    return false;
  }
  if (!navigator.onLine) {
    impostaStato("google.stato.offline");
    mostraAvviso(t("google.import-offline"));
    return false;
  }
  if (inCorso) {
    mostraAvviso(t("google.errore.conflitto"));
    return false;
  }
  inCorso = true;
  impostaStato("google.stato.in-corso");
  try {
    const account = await sync.leggiAccount();
    const impronta = await sync.improntaAccount(account.permissionId);
    if (impronta !== (await storage.leggiImpostazione("ultimoAccount"))) {
      impostaStato("google.errore.account");
      mostraAvviso(t("google.errore.account"));
      return false;
    }
    const drive = await sync.leggiDrive();
    await storage.sostituisciOvunqueDati(dati, drive.dati);
    try {
      await sync.unisciECarica(drive);
    } catch (errore) {
      // I dati di questo dispositivo sono già stati sostituiti: l'import è fatto e
      // Drive si aggiorna alla prossima sincronizzazione (che si programma subito).
      mostraErrore(errore);
      daRipetere = true;
      return true;
    }
    const adesso = new Date().toISOString();
    await storage.salvaImpostazione("ultimaSincronizzazione", adesso);
    email = account.email;
    impostaStato("google.stato.ok", adesso);
    return true;
  } catch (errore) {
    mostraErrore(errore);
    return false;
  } finally {
    inCorso = false;
    mostraSincronizzazione();
    ripetiSeRichiesta();
  }
}

async function esci() {
  const scelta = await chiedi({
    titolo: t("google.esci-titolo"),
    testo: t("google.esci-testo"),
    pulsanti: [
      {
        testo: t("google.cancella-dispositivo"),
        valore: "cancella",
        classe: "pericolo",
      },
      { testo: t("google.lascia"), valore: "lascia" },
    ],
  });
  if (scelta === null) return;
  clearTimeout(timer);
  if (scelta === "cancella" && !(await pronteDaCancellare())) return;
  await auth.esci();
  if (scelta === "cancella") {
    await storage.cancellaTutto();
    location.reload();
    return;
  }
  await scollega();
  mostraAvviso(t("google.uscito"));
}

const attendi = (ms) => new Promise((risolvi) => setTimeout(risolvi, ms));

/** Questo dispositivo non è più collegato a Google (il token è già stato revocato). */
async function scollega() {
  await storage.salvaImpostazione("googleCollegato", false);
  collegato = false;
  email = "";
  impostaStato("google.stato.mai");
  segnalaCambiamento("interfaccia");
}

/**
 * Prima di cancellare i dati locali: un'ultima sincronizzazione e un controllo che su
 * Drive ci sia tutto. Se non si può (offline, accesso scaduto, errore), lo si dice e si
 * chiede se cancellare comunque. Restituisce true se si può cancellare.
 */
async function pronteDaCancellare() {
  // Se una sincronizzazione è già in corso, si aspetta che finisca (al massimo ~10 secondi).
  for (let i = 0; inCorso && i < 50; i++) await attendi(200);
  let salvate = false;
  if (!inCorso && navigator.onLine && auth.tokenValido()) {
    inCorso = true;
    try {
      await sync.unisciECarica(await sync.leggiDrive());
      salvate = await sync.tuttoSuDrive();
    } catch (errore) {
      console.warn(errore);
    } finally {
      inCorso = false;
      mostraSincronizzazione();
      if (!salvate) ripetiSeRichiesta(); // se poi non si cancella, la sincronizzazione chiesta parte
    }
  }
  if (salvate) return true;
  const scelta = await chiedi({
    titolo: t("google.non-salvate-titolo"),
    testo: t("google.non-salvate-testo"),
    pulsanti: [
      { testo: t("modulo.annulla"), valore: "annulla", classe: "secondary" },
      {
        testo: t("google.cancella-comunque"),
        valore: "cancella",
        classe: "pericolo",
      },
    ],
  });
  return scelta === "cancella";
}

// ---------------------------------------------------------------- avvio

/** Vero se l'utente ha fatto l'accesso con Google su questo dispositivo. */
export function googleCollegato() {
  return collegato;
}

export async function preparaSincronizzazione() {
  collegato = (await storage.leggiImpostazione("googleCollegato")) === true;
  const ultima = await storage.leggiImpostazione("ultimaSincronizzazione");
  if (ultima) stato = { chiave: "google.stato.ok", quando: ultima };

  $("google-accedi").addEventListener("click", sincronizzaConClic);
  $("google-sincronizza").addEventListener("click", sincronizzaConClic);
  $("google-esci").addEventListener("click", esci);
  document.addEventListener("click", rinnovaAlTocco, true);
  document.addEventListener("visibilitychange", tornatoSullApp);
  setInterval(sincronizzaPeriodica, OGNI_MS);
  document.addEventListener("dati-cambiati", (evento) => {
    if (evento.detail?.origine === "utente") programma();
  });
  window.addEventListener("online", programma);
  window.addEventListener("offline", () => {
    if (collegato) impostaStato("google.stato.offline");
  });
  mostraSincronizzazione();

  // Chi è già collegato: lo script di Google si carica subito, così il primo tocco
  // apre la finestra di Google senza che il browser la blocchi.
  if (collegato && auth.configurato()) {
    auth.caricaScript().catch(() => {});
    impostaStato("google.stato.serve-accesso");
    avvisaDiToccare();
  }
}
