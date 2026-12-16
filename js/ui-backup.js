// Backup dall'interfaccia: export JSON e CSV, import con conferma, promemoria, stato della persistenza.

import * as storage from "./storage.js";
import { dataLocale } from "./model.js";
import { aggiungiGiorni, giorniTra } from "./stats.js";
import {
  contenutoBackup,
  creaCsv,
  leggiBackup,
  leggiFile,
  nomeFileBackup,
  nomeFileCsv,
  scarica,
} from "./backup.js";
import { formattaData, t, tPlurale } from "./testi.js";
import {
  $,
  chiedi,
  crea,
  mostraAvviso,
  segnalaCambiamento,
  svuota,
} from "./ui.js";
import { googleCollegato, importaOvunque } from "./ui-sincronizzazione.js";

const GIORNI_PROMEMORIA = 30;
const GIORNI_RINVIO = 7;
const ERRORI_MOSTRATI = 5;

const oggi = () => dataLocale(new Date());

// ---------------------------------------------------------------- export

export async function esportaBackup() {
  const dati = await storage.esportaTutto();
  scarica(nomeFileBackup(oggi()), contenutoBackup(dati), "application/json");
  await storage.salvaImpostazione("ultimoExport", oggi());
  $("promemoria-backup").hidden = true;
  mostraAvviso(t("backup.esportato"));
  segnalaCambiamento("interfaccia");
}

async function esportaCsv() {
  const [movimenti, categorie] = await Promise.all([
    storage.elencaMovimenti(),
    storage.elencaCategorie(),
  ]);
  scarica(
    nomeFileCsv(oggi()),
    creaCsv(movimenti, categorie),
    "text/csv;charset=utf-8",
  );
  mostraAvviso(t("backup.csv-esportato"));
}

// ---------------------------------------------------------------- import

function mostraErroriImport(errori) {
  const box = $("errori-import");
  svuota(box);
  const righe = errori.slice(0, ERRORI_MOSTRATI).map((e) => {
    const dove =
      e.dove === "file"
        ? t("import.dove.file")
        : t(`import.dove.${e.dove}`, { n: e.indice + 1 });
    return crea("li", { testo: `${dove}: ${t(e.chiave)}` });
  });
  box.append(
    crea("p", { testo: t("backup.errori-titolo") }),
    crea("ul", {}, righe),
  );
  if (errori.length > ERRORI_MOSTRATI) {
    box.append(
      crea("p", {
        testo: t("backup.altri-errori", { n: errori.length - ERRORI_MOSTRATI }),
      }),
    );
  }
  box.hidden = false;
}

function contaMovimenti(movimenti) {
  return tPlurale("backup.conta", movimenti.filter((m) => !m.eliminato).length);
}

async function importa(file) {
  $("errori-import").hidden = true;
  const letto = await leggiFile(file);
  const risultato = letto.errori ? letto : leggiBackup(letto.testo, oggi());
  if (risultato.errori) {
    mostraErroriImport(risultato.errori);
    return;
  }
  const attuali = await storage.elencaMovimenti();
  const scelta = await chiedi({
    titolo: t("backup.conferma-titolo"),
    testo: t("backup.conferma-testo", {
      attuali: contaMovimenti(attuali),
      nuovi: contaMovimenti(risultato.dati.movimenti),
    }),
    pulsanti: [
      { testo: t("modulo.annulla"), valore: "annulla", classe: "secondary" },
      {
        testo: t("backup.esporta-prima"),
        valore: "esporta",
        classe: "secondary outline",
      },
      {
        testo: t("backup.sostituisci"),
        valore: "sostituisci",
        classe: "pericolo",
      },
    ],
  });
  if (scelta === "esporta") {
    await esportaBackup();
    return importa(file);
  }
  if (scelta !== "sostituisci") return;
  if (googleCollegato()) {
    // Con Google collegato la sostituzione vale anche per Drive e gli altri dispositivi.
    const ovunque = await chiedi({
      titolo: t("backup.ovunque-titolo"),
      testo: t("backup.ovunque-testo"),
      pulsanti: [
        { testo: t("modulo.annulla"), valore: null, classe: "secondary" },
        {
          testo: t("backup.sostituisci-ovunque"),
          valore: "ovunque",
          classe: "pericolo",
        },
      ],
    });
    if (ovunque !== "ovunque") return;
    if (!(await importaOvunque(risultato.dati))) return;
    mostraAvviso(t("backup.importato"));
    segnalaCambiamento("sincronizzazione");
    return;
  }
  await storage.sostituisciTutto(risultato.dati);
  mostraAvviso(t("backup.importato"));
  segnalaCambiamento();
}

// ---------------------------------------------------------------- impostazioni

export async function mostraInfoBackup() {
  const ultimo = await storage.leggiImpostazione("ultimoExport");
  $("ultimo-export").textContent = ultimo
    ? t("backup.ultimo", { data: formattaData(ultimo) })
    : t("backup.mai");
  const stato = $("stato-persistenza");
  if (!navigator.storage?.persisted)
    stato.textContent = t("persistenza.non-supportata");
  else {
    const attiva = await storage.persistenzaAttiva();
    stato.textContent = t(
      attiva ? "persistenza.attiva" : "persistenza.non-attiva",
    );
  }
}

// ---------------------------------------------------------------- promemoria

/** Vero se va mostrato il promemoria del backup (CA-7.6). */
export async function serveIlPromemoria(movimenti) {
  if (!movimenti.some((m) => !m.eliminato)) return false;
  // Con Google collegato i dati sono già anche su Drive (SPEC §4.7).
  if ((await storage.leggiImpostazione("googleCollegato")) === true)
    return false;
  const rinviatoFino = await storage.leggiImpostazione(
    "promemoriaRinviatoFino",
  );
  if (rinviatoFino && oggi() < rinviatoFino) return false;
  const ultimo = await storage.leggiImpostazione("ultimoExport");
  return !ultimo || giorniTra(ultimo, oggi()) - 1 > GIORNI_PROMEMORIA;
}

async function rinviaPromemoria() {
  await storage.salvaImpostazione(
    "promemoriaRinviatoFino",
    aggiungiGiorni(oggi(), GIORNI_RINVIO),
  );
  $("promemoria-backup").hidden = true;
}

// ---------------------------------------------------------------- avvio

export function preparaBackup() {
  $("esporta-json").addEventListener("click", () =>
    esportaBackup().catch((errore) => {
      console.error(errore);
      mostraAvviso(t("errore.salvataggio"));
    }),
  );
  $("esporta-csv").addEventListener("click", esportaCsv);
  $("importa-json").addEventListener("click", () => $("file-importa").click());
  $("file-importa").addEventListener("change", async (evento) => {
    const [file] = evento.target.files;
    evento.target.value = "";
    if (!file) return;
    try {
      await importa(file);
    } catch (errore) {
      console.error(errore);
      mostraAvviso(t("errore.salvataggio"));
    }
  });
  $("promemoria-esporta").addEventListener("click", () =>
    esportaBackup().catch((errore) => {
      console.error(errore);
      mostraAvviso(t("errore.salvataggio"));
    }),
  );
  $("promemoria-dopo").addEventListener("click", rinviaPromemoria);
}
