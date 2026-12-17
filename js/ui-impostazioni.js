// Schermate Impostazioni e Benvenuto, e scelta della lingua.

import * as storage from "./storage.js";
import { impostaLingua, linguaCorrente, LINGUE, t } from "./testi.js";
import { $, applicaTesti, crea, segnalaCambiamento, svuota } from "./ui.js";
import { mostraInfoBackup } from "./ui-backup.js";
import { mostraSincronizzazione } from "./ui-sincronizzazione.js";

/** Applica la lingua salvata (o quella predefinita) a tutta la pagina. */
export async function caricaLingua() {
  impostaLingua(await storage.leggiImpostazione("lingua"));
  applicaLingua();
}

function applicaLingua() {
  document.documentElement.lang = linguaCorrente();
  document.title = t("app.titolo");
  applicaTesti(document);
  // La pagina privacy mostra solo la lingua scelta qui. Si apre in una nuova scheda
  // (target="_blank" in index.html): l'app resta aperta e collegata a Google, perché
  // il permesso di Google vive solo in memoria e si perderebbe uscendo dalla pagina.
  for (const link of document.querySelectorAll(".link-privacy"))
    link.href = `privacy.html?lingua=${linguaCorrente()}&da=app`;
  for (const select of document.querySelectorAll(".scelta-lingua"))
    riempiLingue(select);
}

function riempiLingue(select) {
  svuota(select);
  for (const lingua of LINGUE) {
    select.append(
      crea("option", {
        testo: t(`lingua.${lingua}`),
        attributi: { value: lingua },
      }),
    );
  }
  select.value = linguaCorrente();
}

async function cambiaLingua(nuova) {
  impostaLingua(nuova);
  await storage.salvaImpostazione("lingua", linguaCorrente());
  applicaLingua();
  segnalaCambiamento("interfaccia");
}

// ---------------------------------------------------------------- benvenuto

export async function benvenutoVisto() {
  return (await storage.leggiImpostazione("benvenutoVisto")) === true;
}

/** `dopo` è chiamata quando l'utente preme "Inizia". */
export function preparaBenvenuto(dopo) {
  $("benvenuto-inizia").addEventListener("click", async () => {
    await storage.creaCategorieIniziali();
    await storage.salvaImpostazione("benvenutoVisto", true);
    dopo();
  });
}

// ---------------------------------------------------------------- avvio

export function preparaImpostazioni() {
  for (const select of document.querySelectorAll(".scelta-lingua")) {
    select.addEventListener("change", () => cambiaLingua(select.value));
  }
}

/** La lingua è già impostata da applicaLingua; qui si aggiornano Google, backup e persistenza. */
export async function mostraImpostazioni() {
  mostraSincronizzazione();
  await mostraInfoBackup();
}
