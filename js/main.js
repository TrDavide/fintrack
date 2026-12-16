// Avvio dell'app e navigazione tra le schermate (indirizzi con #).

import * as storage from "./storage.js";
import { t } from "./testi.js";
import { $, preparaAvvisi, preparaFinestre } from "./ui.js";
import { mostraMovimenti, preparaMovimenti } from "./ui-movimenti.js";
import { mostraCategorie, preparaCategorie } from "./ui-categorie.js";
import { mostraStatistiche, preparaStatistiche } from "./ui-statistiche.js";
import { preparaBackup } from "./ui-backup.js";
import { preparaSincronizzazione } from "./ui-sincronizzazione.js";
import {
  benvenutoVisto,
  caricaLingua,
  mostraImpostazioni,
  preparaBenvenuto,
  preparaImpostazioni,
} from "./ui-impostazioni.js";

const SCHERMATE = {
  movimenti: mostraMovimenti,
  statistiche: mostraStatistiche,
  categorie: mostraCategorie,
  impostazioni: mostraImpostazioni,
};
const PREDEFINITA = "movimenti";

let schermataAttuale = null;

function schermataDaIndirizzo() {
  const nome = location.hash.slice(1);
  return nome in SCHERMATE ? nome : PREDEFINITA;
}

async function mostraSchermata(nome) {
  schermataAttuale = nome;
  for (const sezione of document.querySelectorAll(".schermata")) {
    sezione.hidden = sezione.id !== `schermata-${nome}`;
  }
  for (const link of document.querySelectorAll("#navigazione a")) {
    if (link.dataset.schermata === nome)
      link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const benvenuto = nome === "benvenuto";
  $("navigazione").hidden = benvenuto;
  $("pulsante-aggiungi").hidden = benvenuto;
  document.body.classList.toggle("con-navigazione", !benvenuto);
  if (!benvenuto) await SCHERMATE[nome]();
}

async function seguiIndirizzo() {
  if (!(await benvenutoVisto())) {
    await mostraSchermata("benvenuto");
    return;
  }
  const nome = schermataDaIndirizzo();
  if (nome !== schermataAttuale) window.scrollTo(0, 0);
  await mostraSchermata(nome);
}

function mostraErroreAvvio(errore) {
  console.error(errore);
  const box = $("errore-avvio");
  box.textContent = t("errore.avvio");
  box.hidden = false;
}

/** App installabile e offline (fase 6): il service worker salva i file dell'app. */
function registraServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker
    .register("service-worker.js")
    .catch((errore) => console.warn("Service worker non registrato", errore));
}

async function avvia() {
  try {
    await storage.apri();
    await caricaLingua();
  } catch (errore) {
    mostraErroreAvvio(errore);
    return;
  }
  preparaFinestre();
  preparaAvvisi();
  preparaMovimenti();
  preparaCategorie();
  preparaStatistiche();
  preparaBackup();
  preparaImpostazioni();
  preparaBenvenuto(() => {
    if (location.hash === "#movimenti") seguiIndirizzo();
    else location.hash = "#movimenti";
  });
  window.addEventListener("hashchange", seguiIndirizzo);
  document.addEventListener("dati-cambiati", () => {
    if (schermataAttuale && schermataAttuale !== "benvenuto")
      SCHERMATE[schermataAttuale]();
  });
  await preparaSincronizzazione();
  await seguiIndirizzo();
  registraServiceWorker();
}

avvia();
