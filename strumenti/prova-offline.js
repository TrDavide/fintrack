// Prova dell'app installabile e offline (fase 6, CA-10.x) in Chrome senza finestra.
// Copia il sito in una cartella temporanea e lo serve con un proprio server, così può
// spegnerlo (offline vero) e pubblicare una "nuova versione" senza toccare il progetto.
//
// Uso (dalla cartella del progetto):
//   node strumenti/prova-offline.js cartella-screenshot

import { spawn } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { attesa, avviaChrome } from "./cdp.js";

const cartella = process.argv[2] ?? "screenshot";
mkdirSync(cartella, { recursive: true });
const PORTA = 8124;
const indirizzo = `http://localhost:${PORTA}/`;

// ---------------------------------------------------------------- sito di prova

const sito = mkdtempSync(join(tmpdir(), "fintrack-sito-"));
for (const voce of [
  "index.html",
  "privacy.html",
  "manifest.webmanifest",
  "service-worker.js",
  "css",
  "icone",
  "js",
  "vendor",
]) {
  cpSync(voce, join(sito, voce), { recursive: true });
}

let server = null;
async function accendiServer() {
  server = spawn(
    "python3",
    ["-m", "http.server", String(PORTA), "--bind", "127.0.0.1"],
    {
      cwd: sito,
      stdio: "ignore",
    },
  );
  for (let i = 0; i < 30; i++) {
    await attesa(100);
    try {
      await fetch(indirizzo);
      return;
    } catch {
      // non ancora pronto
    }
  }
  throw new Error("il server di prova non parte");
}
async function spegniServer() {
  server.kill();
  await attesa(300);
}

// ---------------------------------------------------------------- prove

const AIUTI = `
  window.__ = {
    el: (s) => document.querySelector(s),
    testo: (s) => document.querySelector(s)?.textContent.trim(),
    visibile: (s) => { const e = document.querySelector(s); return !!e && !e.closest("[hidden]") && e.getClientRects().length > 0; },
    clic: (s) => { const e = document.querySelector(s); if (!e) throw new Error("manca " + s); e.click(); },
    scrivi: (s, v) => { const e = document.querySelector(s); e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); },
    pausa: (ms = 250) => new Promise((r) => setTimeout(r, ms)),
    storage: () => import("./js/storage.js"),
  };
`;

let superate = 0;
let fallite = 0;
async function prova(nome, corpo) {
  try {
    const esito = await corpo();
    if (esito !== true) throw new Error(`risultato: ${JSON.stringify(esito)}`);
    console.log(`✓ ${nome}`);
    superate++;
  } catch (errore) {
    fallite++;
    console.log(`✗ ${nome}\n    ${errore.message}`);
  }
}

// La pulizia è pronta prima di avviare server e Chrome: se uno dei due non parte,
// la copia del sito e il server non restano in giro.
let sessione = null;
let inChiusura = false;
async function chiudi(codice) {
  if (inChiusura) process.exit(codice);
  inChiusura = true;
  try {
    await sessione?.chiudiTutto();
  } catch (errore) {
    console.error(errore);
  }
  server?.kill();
  rmSync(sito, { recursive: true, force: true });
  process.exit(codice);
}
for (const evento of ["uncaughtException", "unhandledRejection"]) {
  process.on(evento, async (errore) => {
    console.error(errore);
    await chiudi(1);
  });
}
await accendiServer();
sessione = await avviaChrome({ porta: 9335 });
await sessione.osserva();
await sessione.dimensioni(360, 780, true);
await sessione.vai(indirizzo);
const v = async (espressione) => {
  await sessione.esegui(AIUTI);
  return sessione.valuta(espressione);
};

await v(
  `(async () => { __.clic("#benvenuto-inizia"); await __.pausa(500); return true; })()`,
);

await prova("il service worker si installa e salva tutti i file", async () => {
  const r = await v(`(async () => {
    const registrazione = await navigator.serviceWorker.ready;
    const nomi = (await caches.keys()).filter((n) => n.startsWith("bilancio-"));
    const salvati = nomi.length === 1 ? (await (await caches.open(nomi[0])).keys()).length : 0;
    return { attivo: registrazione.active?.state, nomi, salvati };
  })()`);
  const versione = /const VERSIONE = "([^"]*)";/.exec(
    readFileSync("service-worker.js", "utf8"),
  )[1];
  const elencati = (
    readFileSync("service-worker.js", "utf8").match(/^  "/gm) ?? []
  ).length;
  return (
    (r.attivo === "activated" &&
      r.nomi.join() === `bilancio-${versione}` &&
      r.salvati === elencati) || { ...r, elencati }
  );
});

await sessione.ricarica();

await prova(
  "CA-10.1 Chrome considera l'app installabile (manifest e icone)",
  async () => {
    const { installabilityErrors } = await sessione.invia(
      "Page.getInstallabilityErrors",
    );
    const { errors, url } = await sessione.invia("Page.getAppManifest");
    const manifest = await v(
      `(async () => (await fetch("manifest.webmanifest")).json())()`,
    );
    return (
      (installabilityErrors.length === 0 &&
        errors.length === 0 &&
        url.endsWith("/manifest.webmanifest") &&
        manifest.display === "standalone" &&
        manifest.icons.some((i) => i.purpose === "maskable")) || {
        installabilityErrors,
        errors,
      }
    );
  },
);

await prova(
  "dopo il ricaricamento la pagina è servita dal service worker",
  () => v(`!!navigator.serviceWorker.controller`),
);

await spegniServer();

await prova(
  "CA-10.2 senza rete l'app si apre, si inserisce e si modifica un movimento",
  async () => {
    await sessione.ricarica();
    const r = await v(`(async () => {
      const aperta = __.visibile("#schermata-movimenti");
      __.clic("#pulsante-aggiungi"); await __.pausa();
      __.clic('#modulo-movimento [data-tipo="uscita"]');
      __.scrivi("#campo-importo", "3,20");
      __.scrivi("#campo-categoria", "spesa");
      __.scrivi("#campo-descrizione", "Senza rete");
      __.clic("#movimento-salva"); await __.pausa(500);
      // La modifica passa dall'interfaccia, come farebbe l'utente.
      __.clic("#elenco-movimenti button"); await __.pausa();
      __.scrivi("#campo-importo", "4,50");
      __.clic("#movimento-salva"); await __.pausa(500);
      const [dopo] = await (await __.storage()).elencaMovimenti();
      return { aperta, descrizione: dopo.descrizione, importo: dopo.importoCent, elenco: __.testo("#schermata-movimenti").includes("Senza rete") };
    })()`);
    return (
      (r.aperta &&
        r.descrizione === "Senza rete" &&
        r.importo === 450 &&
        r.elenco) ||
      r
    );
  },
);

await prova("senza rete si apre anche la pagina privacy", async () => {
  await sessione.vai(`${indirizzo}privacy.html`);
  const titolo = await v(`__.testo("h1")`);
  await sessione.vai(indirizzo);
  return titolo === "Dove finiscono i tuoi dati" || titolo;
});

await prova(
  "senza rete un indirizzo dell'app non salvato apre comunque l'app",
  async () => {
    let aperta;
    try {
      await sessione.vai(`${indirizzo}pagina-inesistente`);
      aperta = await v(`!!document.querySelector("#schermata-movimenti")`);
    } finally {
      await sessione.vai(indirizzo);
    }
    return aperta;
  },
);

await sessione.dimensioni(360, 780, true);
writeFileSync(join(cartella, "16-offline.png"), await sessione.screenshot());

await prova(
  "CA-10.3 una nuova versione arriva alla riapertura successiva",
  async () => {
    // "Pubblica" una nuova versione nel sito di prova.
    const sw = join(sito, "service-worker.js");
    writeFileSync(
      sw,
      readFileSync(sw, "utf8").replace(
        /const VERSIONE = "[^"]*";/,
        'const VERSIONE = "nuova-di-prova";',
      ),
    );
    const html = join(sito, "index.html");
    writeFileSync(
      html,
      readFileSync(html, "utf8").replace(
        "<title>",
        '<meta name="versione-di-prova" content="2" /><title>',
      ),
    );
    await accendiServer();
    await sessione.ricarica();
    const prima = await v(`(async () => {
      const registrazione = await navigator.serviceWorker.getRegistration();
      await registrazione.update();
      for (let i = 0; i < 50 && !registrazione.waiting; i++) await __.pausa(100);
      return { inAttesa: !!registrazione.waiting, nuova: !!document.querySelector('meta[name="versione-di-prova"]') };
    })()`);
    // Chiudere l'app (nessuna pagina aperta) e riaprirla.
    await sessione.vai("about:blank");
    await attesa(1000);
    await sessione.vai(indirizzo);
    const dopo = await v(`(async () => ({
      nuova: !!document.querySelector('meta[name="versione-di-prova"]'),
      cache: (await caches.keys()).filter((n) => n.startsWith("bilancio-")),
    }))()`);
    return (
      (prima.inAttesa &&
        !prima.nuova &&
        dopo.nuova &&
        dopo.cache.join() === "bilancio-nuova-di-prova") || { prima, dopo }
    );
  },
);

await prova("i dati restano dopo l'aggiornamento", async () => {
  const conta = await v(
    `(async () => (await (await __.storage()).elencaMovimenti()).length)()`,
  );
  return conta === 1 || conta;
});

const esterne = sessione.richieste.filter(
  (u) =>
    !u.startsWith(indirizzo) && !u.startsWith("data:") && u !== "about:blank",
);
const csp = sessione.errori.filter((e) => /Content Security Policy/i.test(e));
// Senza rete il browser segnala le richieste non riuscite: sono attese.
const altri = sessione.errori.filter(
  (e) =>
    !/Content Security Policy/i.test(e) &&
    !/ERR_CONNECTION_REFUSED|Failed to fetch/i.test(e),
);
console.log(
  `\nErrori di rete attesi a server spento: ${sessione.errori.length - altri.length - csp.length}`,
);
console.log(
  `Errori nella console: ${altri.length}\nViolazioni della CSP: ${csp.length}\nRichieste ad altre origini: ${esterne.length}`,
);
for (const e of [...altri, ...csp, ...esterne]) console.log(`  ${e}`);
console.log(`\nProve: ${superate} superate, ${fallite} fallite`);
await chiudi(fallite + altri.length + csp.length + esterne.length > 0 ? 1 : 0);
