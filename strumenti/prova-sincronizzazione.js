// Prova della sincronizzazione con Google Drive (SPEC §4.9, CA-9.x) con due browser
// ("PC" e "telefono") e un Google finto: lo script di accesso e Drive sono simulati qui,
// intercettando le richieste, così la prova non usa account né dati veri.
//
// Uso (dalla cartella del progetto):
//   python3 -m http.server 8123 &
//   node strumenti/prova-sincronizzazione.js http://localhost:8123/ cartella-screenshot

import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { attesa, avviaChrome } from "./cdp.js";

const indirizzo = process.argv[2] ?? "http://localhost:8123/";
const cartella = process.argv[3] ?? "screenshot";
mkdirSync(cartella, { recursive: true });
const origine = new URL(indirizzo).origin;

const SCOPE = "https://www.googleapis.com/auth/drive.appdata";
const CLIENT_ID_PROVA = "123-prova.apps.googleusercontent.com";

// ---------------------------------------------------------------- Google finto

// Script servito al posto di https://accounts.google.com/gsi/client.
const GIS_FINTO = `
(() => {
  window.__gis = { config: null, richieste: 0, revocati: 0, opzioni: null };
  // window.__gisChiudi = true: l'utente chiude la finestra; window.__gisDurata: secondi del token.
  window.google = { accounts: { oauth2: {
    initTokenClient(config) {
      window.__gis.config = { client_id: config.client_id, scope: config.scope };
      return {
        requestAccessToken(opzioni) {
          window.__gis.richieste++;
          window.__gis.opzioni = opzioni ?? null;
          if (window.__gisChiudi) {
            setTimeout(() => config.error_callback({ type: "popup_closed" }));
            return;
          }
          const account = window.__accountFinto || "A";
          setTimeout(() => config.callback({
            access_token: "tokenfinto" + account + Math.random().toString(36).slice(2),
            expires_in: window.__gisDurata || 3599, scope: config.scope, token_type: "Bearer",
          }));
        },
      };
    },
    hasGrantedAllScopes(risposta, ...scope) {
      return scope.every((s) => risposta.scope.split(" ").includes(s));
    },
    revoke(token, fatto) { window.__gis.revocati++; setTimeout(() => fatto({ successful: true })); },
  } } };
})();
`;

const ACCOUNT = {
  A: { permissionId: "perm-A-0001", emailAddress: "utente.a@example.com" },
  B: { permissionId: "perm-B-0002", emailAddress: "utente.b@example.com" },
};

// Drive finto: file per account, solo nella cartella dell'app.
const drive = { file: new Map(), prossimoId: 1, richieste: [] };

function fileDi(account) {
  return [...drive.file.values()].filter((f) => f.account === account);
}

const CORS = {
  "Access-Control-Allow-Origin": origine,
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "GET, POST, PATCH",
};
const json = (stato, dati) => ({
  stato,
  intestazioni: { ...CORS, "Content-Type": "application/json" },
  corpo: JSON.stringify(dati),
});

function rispondiDrive({ url, metodo, intestazioni, corpo }) {
  if (metodo === "OPTIONS") return { stato: 204, intestazioni: CORS };
  const indirizzo = new URL(url);
  drive.richieste.push(`${metodo} ${indirizzo.pathname}${indirizzo.search}`);
  const auth = intestazioni.Authorization ?? intestazioni.authorization ?? "";
  const account = /^Bearer tokenfinto([AB])/.exec(auth)?.[1];
  if (!account) return json(401, { error: "non autorizzato" });
  const percorso = indirizzo.pathname;
  const q = indirizzo.searchParams;

  if (percorso === "/drive/v3/about") {
    return json(200, { user: ACCOUNT[account] });
  }
  if (percorso === "/drive/v3/files" && metodo === "GET") {
    if (q.get("spaces") !== "appDataFolder") return json(403, {});
    return json(200, {
      files: fileDi(account).map((f) => ({
        id: f.id,
        version: String(f.versione),
      })),
    });
  }
  const perId = /^\/(?:upload\/)?drive\/v3\/files\/([^/]+)$/.exec(percorso);
  if (perId) {
    const file = drive.file.get(decodeURIComponent(perId[1]));
    if (!file || file.account !== account) return json(404, {});
    if (metodo === "GET" && q.get("alt") === "media") {
      return {
        stato: 200,
        intestazioni: { ...CORS, "Content-Type": "application/json" },
        corpo: file.contenuto,
      };
    }
    if (metodo === "GET") return json(200, { version: String(file.versione) });
    if (metodo === "PATCH" && q.get("uploadType") === "media") {
      file.contenuto = corpo;
      file.versione++;
      return json(200, { id: file.id });
    }
  }
  if (percorso === "/upload/drive/v3/files" && metodo === "POST") {
    const tipo = intestazioni["Content-Type"] ?? intestazioni["content-type"];
    const confine = /boundary=(.+)$/.exec(tipo)[1];
    const parti = corpo
      .split(`--${confine}`)
      .slice(1, -1)
      .map((p) =>
        p.split("\r\n\r\n").slice(1).join("\r\n\r\n").replace(/\r\n$/, ""),
      );
    const metadati = JSON.parse(parti[0]);
    if (metadati.parents?.[0] !== "appDataFolder") return json(403, {});
    const id = `file-${drive.prossimoId++}`;
    drive.file.set(id, {
      id,
      account,
      nome: metadati.name,
      contenuto: parti[1],
      versione: 1,
    });
    return json(200, { id });
  }
  return json(400, { error: `non previsto: ${metodo} ${percorso}` });
}

function rispondi(richiesta) {
  if (richiesta.url.startsWith("https://accounts.google.com/gsi/client")) {
    return {
      stato: 200,
      intestazioni: { "Content-Type": "text/javascript" },
      corpo: GIS_FINTO,
    };
  }
  if (richiesta.url.endsWith("/js/config.js")) {
    return {
      stato: 200,
      intestazioni: { "Content-Type": "text/javascript" },
      corpo: `export const CLIENT_ID = "${CLIENT_ID_PROVA}";`,
    };
  }
  if (richiesta.url.startsWith("https://www.googleapis.com/")) {
    return rispondiDrive(richiesta);
  }
  return { stato: 404, corpo: "" };
}

/** Contenuto del file su Drive dell'account, già letto con JSON.parse. */
function datiSuDrive(account = "A") {
  const [file] = fileDi(account);
  return file ? JSON.parse(file.contenuto) : null;
}
const attivi = (dati) => dati.movimenti.filter((m) => !m.eliminato);

// ---------------------------------------------------------------- browser

const AIUTI = `
  window.__ = {
    el: (s) => document.querySelector(s),
    testo: (s) => document.querySelector(s)?.textContent.trim(),
    visibile: (s) => { const e = document.querySelector(s); return !!e && !e.closest("[hidden]") && e.getClientRects().length > 0; },
    clic: (s) => { const e = document.querySelector(s); if (!e) throw new Error("manca " + s); e.click(); },
    scrivi: (s, v) => { const e = document.querySelector(s); e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); },
    pausa: (ms = 250) => new Promise((r) => setTimeout(r, ms)),
    storage: () => import("/js/storage.js"),
    async attendi(condizione, ms = 6000) {
      const fine = Date.now() + ms;
      while (Date.now() < fine) { if (condizione()) return true; await __.pausa(100); }
      throw new Error("tempo scaduto: " + condizione);
    },
    finestra: () => __.el("#dialogo-conferma").open,
    async scegli(testo) {
      await __.attendi(__.finestra);
      const p = [...document.querySelectorAll("#conferma-pulsanti button")].find((b) => b.textContent === testo);
      if (!p) throw new Error("manca il pulsante " + testo);
      p.click(); await __.pausa(300);
    },
    finito: () => !__.el("#google-sincronizza").disabled && !__.testo("#google-stato").includes("in corso"),
    async sincronizza() {
      location.hash = "#impostazioni"; await __.pausa(200);
      __.clic("#google-sincronizza"); await __.pausa(200);
      await __.attendi(__.finito);
      return __.testo("#google-stato");
    },
    async movimenti() { return (await (await __.storage()).elencaMovimenti()); },
    async conta() { return (await __.movimenti()).length; },
  };
`;

const prove = [];
let fallite = 0;
async function prova(nome, corpo) {
  try {
    const esito = await corpo();
    if (esito !== true) throw new Error(`risultato: ${JSON.stringify(esito)}`);
    console.log(`✓ ${nome}`);
    prove.push({ nome, ok: true });
  } catch (errore) {
    fallite++;
    console.log(`✗ ${nome}\n    ${errore.message}`);
  }
}

async function apri(porta) {
  const sessione = await avviaChrome({ porta });
  await sessione.osserva();
  // Qui si prova la sincronizzazione: il service worker (fase 6) servirebbe dalla sua cache
  // il config.js vero al posto di quello di prova, quindi lo si scavalca.
  await sessione.invia("Network.setBypassServiceWorker", { bypass: true });
  await sessione.intercetta(
    [
      "https://accounts.google.com/*",
      "https://www.googleapis.com/*",
      "*/js/config.js",
    ],
    rispondi,
  );
  await sessione.dimensioni(360, 780, true);
  await sessione.vai(indirizzo);
  const v = async (espressione) => {
    await sessione.esegui(AIUTI);
    return sessione.valuta(espressione);
  };
  return { sessione, v };
}

const pc = await apri(9333);
const telefono = await apri(9334);
for (const evento of ["uncaughtException", "unhandledRejection"]) {
  process.on(evento, async (errore) => {
    console.error(errore);
    await pc.sessione.chiudiTutto();
    await telefono.sessione.chiudiTutto();
    process.exit(1);
  });
}

async function inizia({ v }) {
  await v(
    `(async () => { __.clic("#benvenuto-inizia"); await __.pausa(500); return true; })()`,
  );
}

async function aggiungi(
  { v },
  { importo, categoria = "spesa", descrizione = "" },
) {
  await v(`(async () => {
    location.hash = "#movimenti"; await __.pausa(200);
    __.clic("#pulsante-aggiungi"); await __.pausa();
    __.clic('#modulo-movimento [data-tipo="uscita"]');
    __.scrivi("#campo-importo", ${JSON.stringify(importo)});
    __.scrivi("#campo-categoria", ${JSON.stringify(categoria)});
    __.scrivi("#campo-descrizione", ${JSON.stringify(descrizione)});
    __.clic("#movimento-salva"); await __.pausa(500);
    return true;
  })()`);
}

async function foto({ sessione, v }, nome) {
  await v(`(__.el("#avviso").hidden = true, true)`);
  writeFileSync(join(cartella, `${nome}.png`), await sessione.screenshot(true));
}

// ---------------------------------------------------------------- prove

await inizia(pc);
await aggiungi(pc, { importo: "10", descrizione: "Pane" });

await prova("prima dell'accesso nessuna richiesta a Google", async () => {
  const altre = pc.sessione.richieste.filter(
    (u) => !u.startsWith(origine) && !u.startsWith("data:"),
  );
  return altre.length === 0 || altre;
});

await prova(
  "CA-9.1 primo accesso dal PC: Drive vuoto, i dati vengono caricati",
  async () => {
    const stato = await pc.v(`(async () => {
    location.hash = "#impostazioni"; await __.pausa(300);
    if (!__.visibile("#google-accedi")) throw new Error("manca Accedi");
    __.clic("#google-accedi");
    await __.attendi(() => __.visibile("#google-sincronizza") && __.finito());
    return __.testo("#google-stato");
  })()`);
    const gis = await pc.v(`window.__gis.config`);
    const suDrive = datiSuDrive("A");
    return (
      (gis.scope === SCOPE &&
        gis.client_id === CLIENT_ID_PROVA &&
        stato.startsWith("Ultima sincronizzazione") &&
        attivi(suDrive).length === 1 &&
        (await pc.v(`__.testo("#google-account")`)) ===
          "Collegato come utente.a@example.com") || { gis, stato, suDrive }
    );
  },
);

await foto(pc, "15-google-collegato");

await prova(
  "CA-9.2 il token non è in localStorage, IndexedDB, URL o console",
  async () => {
    const trovato = await pc.v(`(async () => {
    const s = await __.storage();
    const dati = JSON.stringify(await s.esportaTutto());
    const impostazioni = await new Promise((ok) => {
      const r = indexedDB.open("bilancio");
      r.onsuccess = () => {
        const tx = r.result.transaction("impostazioni");
        const g = tx.objectStore("impostazioni").getAll();
        g.onsuccess = () => { ok(JSON.stringify(g.result)); r.result.close(); };
      };
    });
    return [dati, impostazioni, JSON.stringify({ ...localStorage }), location.href].some((x) => x.includes("tokenfinto"));
  })()`);
    const inConsole = pc.sessione.errori.some((e) => e.includes("tokenfinto"));
    return (!trovato && !inConsole) || { trovato, inConsole };
  },
);

await prova("l'impronta dell'account è salvata, l'email no", async () => {
  const impostazioni = await pc.v(`(async () => {
    const s = await __.storage();
    return { impronta: await s.leggiImpostazione("ultimoAccount"), tutto: JSON.stringify(await Promise.all(["ultimoAccount","googleCollegato","ultimaSincronizzazione"].map((k) => s.leggiImpostazione(k)))) };
  })()`);
  return (
    (/^[0-9a-f]{64}$/.test(impostazioni.impronta) &&
      !impostazioni.tutto.includes("example.com") &&
      !impostazioni.tutto.includes("perm-A")) ||
    impostazioni
  );
});

await prova(
  "il promemoria del backup non compare con Google collegato",
  async () =>
    pc.v(
      `(async () => { location.hash = "#movimenti"; await __.pausa(400); return !__.visibile("#promemoria-backup"); })()`,
    ),
);

await inizia(telefono);
await aggiungi(telefono, { importo: "2,50", descrizione: "Latte" });

await prova(
  "primo accesso dal telefono con dati da entrambe le parti: riepilogo e Unisci",
  async () => {
    const testo = await telefono.v(`(async () => {
    location.hash = "#impostazioni"; await __.pausa(300);
    __.clic("#google-accedi");
    await __.attendi(__.finestra);
    const testo = __.testo("#conferma-testo");
    await __.scegli("Unisci");
    await __.attendi(() => __.visibile("#google-sincronizza") && __.finito());
    return testo;
  })()`);
    const conta = await telefono.v(`__.conta()`);
    return (
      (testo ===
        "Su questo dispositivo: 1 movimento. Sul tuo Google Drive: 1 movimento. Verranno uniti, nessun dato viene cancellato." &&
        conta === 2 &&
        attivi(datiSuDrive("A")).length === 2) || { testo, conta }
    );
  },
);

await prova(
  "CA-9.3 il movimento del telefono compare sul PC dopo «Sincronizza ora»",
  async () => {
    await pc.v(`__.sincronizza()`);
    const descrizioni = await pc.v(
      `(async () => (await __.movimenti()).map((m) => m.descrizione).sort())()`,
    );
    return descrizioni.join(",") === "Latte,Pane" || descrizioni;
  },
);

await prova(
  "CA-9.4 modifiche sullo stesso movimento: vince la più recente su entrambi",
  async () => {
    const modifica = (importoCent) => `(async () => {
    const s = await __.storage();
    const m = (await s.elencaMovimenti()).find((x) => x.descrizione === "Pane");
    await s.aggiornaMovimento({ ...m, importoCent: ${importoCent} });
    return true;
  })()`;
    await pc.v(modifica(1200));
    await attesa(20);
    await telefono.v(modifica(1500));
    await pc.v(`__.sincronizza()`);
    await telefono.v(`__.sincronizza()`);
    await pc.v(`__.sincronizza()`);
    const importo = (x) =>
      x.v(
        `(async () => (await __.movimenti()).find((m) => m.descrizione === "Pane").importoCent)()`,
      );
    const [suPc, suTelefono] = [await importo(pc), await importo(telefono)];
    return (suPc === 1500 && suTelefono === 1500) || { suPc, suTelefono };
  },
);

await prova("CA-9.3 un'eliminazione sul telefono arriva sul PC", async () => {
  await telefono.v(`(async () => {
    const s = await __.storage();
    const m = (await s.elencaMovimenti()).find((x) => x.descrizione === "Latte");
    await s.eliminaMovimento(m.id); return true;
  })()`);
  await telefono.v(`__.sincronizza()`);
  await pc.v(`__.sincronizza()`);
  const latte = await pc.v(
    `(async () => { const s = await __.storage(); const db = await s.esportaTutto(); return db.movimenti.find((m) => m.descrizione === "Latte").eliminato; })()`,
  );
  const elenco = await pc.v(
    `(async () => { location.hash = "#movimenti"; await __.pausa(300); return __.testo("#schermata-movimenti"); })()`,
  );
  return (latte === true && !elenco.includes("Latte")) || { latte };
});

await prova(
  "CA-9.6 «Palestra» creata su due dispositivi diventa una sola con tutti i movimenti",
  async () => {
    const crea = (importo) => `(async () => {
    const s = await __.storage();
    const c = await s.salvaCategoria({ nome: "Palestra", tipo: "uscita", colore: "#ad1457" });
    await s.aggiungiMovimento({ data: "${new Date().toISOString().slice(0, 10)}", tipo: "uscita", importoCent: ${importo}, categoriaId: c.id, descrizione: "Palestra ${importo}" });
    return c.id;
  })()`;
    await pc.v(crea(3000));
    await attesa(20);
    await telefono.v(crea(3500));
    await pc.v(`__.sincronizza()`);
    await telefono.v(`__.sincronizza()`);
    await pc.v(`__.sincronizza()`);
    const controlla = (x) =>
      x.v(`(async () => {
    const s = await __.storage();
    const palestre = (await s.elencaCategorie()).filter((c) => !c.eliminato && c.nome === "Palestra");
    const movimenti = (await s.elencaMovimenti()).filter((m) => m.descrizione.startsWith("Palestra"));
    return { palestre: palestre.length, stessa: movimenti.every((m) => m.categoriaId === palestre[0].id), movimenti: movimenti.length };
  })()`);
    const [a, b] = [await controlla(pc), await controlla(telefono)];
    const ok = (r) => r.palestre === 1 && r.stessa && r.movimenti === 2;
    return (ok(a) && ok(b)) || { pc: a, telefono: b };
  },
);

await prova(
  "il budget di una categoria arriva sull'altro dispositivo",
  async () => {
    await pc.v(`(async () => {
    const s = await __.storage();
    const spesa = (await s.elencaCategorie()).find((c) => c.id === "spesa");
    await s.salvaCategoria({ id: "spesa", colore: spesa.colore, budgetMensileCent: 30000 });
    return true;
  })()`);
    await pc.v(`__.sincronizza()`);
    await telefono.v(`__.sincronizza()`);
    const budget = await telefono.v(
      `(async () => (await (await __.storage()).elencaCategorie()).find((c) => c.id === "spesa").budgetMensileCent)()`,
    );
    return budget === 30000 || budget;
  },
);

await prova(
  "un file su Drive della versione 1 (senza budget) viene accettato",
  async () => {
    const [file] = fileDi("A");
    const originale = file.contenuto;
    const vecchio = JSON.parse(originale);
    vecchio.versione = 1;
    for (const c of vecchio.categorie) delete c.budgetMensileCent;
    file.contenuto = JSON.stringify(vecchio);
    file.versione++;
    let stato, conta, dopo;
    try {
      stato = await telefono.v(`__.sincronizza()`);
      conta = await telefono.v(`__.conta()`);
      dopo = datiSuDrive("A").versione; // la sincronizzazione lo riscrive in versione 2
    } finally {
      if (datiSuDrive("A").versione !== 2) {
        file.contenuto = originale; // le prove dopo non partono da un file vecchio
        file.versione++;
      }
    }
    return (
      (stato.startsWith("Ultima sincronizzazione") &&
        conta > 0 &&
        dopo === 2) || {
        stato,
        conta,
        dopo,
      }
    );
  },
);

await prova("sincronizzazione automatica dopo un salvataggio", async () => {
  await aggiungi(pc, { importo: "7", descrizione: "Giornale" });
  await attesa(3000);
  return attivi(datiSuDrive("A")).some((m) => m.descrizione === "Giornale");
});

await prova(
  "CA-9.8 offline: lo stato lo dice e al ritorno della rete si sincronizza",
  async () => {
    let stato;
    await pc.sessione.rete(true);
    try {
      await pc.v(`(async () => { await __.pausa(300); return true; })()`);
      await aggiungi(pc, { importo: "4", descrizione: "Caffè" });
      await attesa(2500);
      stato = await pc.v(
        `(async () => { location.hash = "#impostazioni"; await __.pausa(300); return __.testo("#google-stato"); })()`,
      );
    } finally {
      await pc.sessione.rete(false); // le prove dopo hanno di nuovo la rete
    }
    await attesa(3500);
    const arrivato = attivi(datiSuDrive("A")).some(
      (m) => m.descrizione === "Caffè",
    );
    return (stato.startsWith("Sei offline") && arrivato) || { stato, arrivato };
  },
);

await prova(
  "CA-9.7 un file su Drive non valido non viene usato e i dati locali restano",
  async () => {
    const [file] = fileDi("A");
    const buono = file.contenuto;
    const rotto = JSON.parse(buono);
    rotto.movimenti[0].importoCent = 12.5;
    file.contenuto = JSON.stringify(rotto);
    file.versione++;
    let prima, stato, dopo;
    try {
      prima = await pc.v(
        `(async () => JSON.stringify(await (await __.storage()).esportaTutto()))()`,
      );
      stato = await pc.v(`__.sincronizza()`);
      dopo = await pc.v(
        `(async () => JSON.stringify(await (await __.storage()).esportaTutto()))()`,
      );
    } finally {
      file.contenuto = buono; // le prove dopo ritrovano il file valido
      file.versione++;
    }
    return (
      (stato.startsWith("Il file su Google Drive non è valido") &&
        prima === dopo) || { stato }
    );
  },
);

await prova(
  "Esci e accesso con un altro account: domanda, poi «Cancella prima»",
  async () => {
    const testo = await telefono.v(`(async () => {
    location.hash = "#impostazioni"; await __.pausa(200);
    __.clic("#google-esci");
    await __.scegli("Lascia");
    if (!__.visibile("#google-accedi")) throw new Error("dopo Esci manca Accedi");
    window.__accountFinto = "B";
    __.clic("#google-accedi");
    await __.attendi(__.finestra);
    const testo = __.testo("#conferma-titolo");
    await __.scegli("Cancella prima");
    await __.attendi(() => __.visibile("#google-sincronizza") && __.finito());
    return testo;
  })()`);
    const conta = await telefono.v(
      `(async () => (await __.movimenti()).filter((m) => !m.eliminato).length)()`,
    );
    const revocati = await telefono.v(`window.__gis.revocati`);
    return (
      (testo === "Account Google diverso" &&
        conta === 0 &&
        revocati === 1 &&
        datiSuDrive("B") !== null &&
        attivi(datiSuDrive("A")).length >= 4) || { testo, conta, revocati }
    );
  },
);

await prova(
  "cambio di account annullato: il dispositivo risulta scollegato",
  async () => {
    await aggiungi(telefono, { importo: "3", descrizione: "Giornalino" });
    await attesa(2500);
    const r = await telefono.v(`(async () => {
    (await import("/js/auth.js")).dimenticaToken();
    window.__accountFinto = "A";
    location.hash = "#impostazioni"; await __.pausa(200);
    __.clic("#google-sincronizza");
    await __.attendi(__.finestra);
    const titolo = __.testo("#conferma-titolo");
    await __.scegli("Annulla");
    await __.pausa(300);
    const collegato = await (await __.storage()).leggiImpostazione("googleCollegato");
    return { titolo, accedi: __.visibile("#google-accedi"), esci: __.visibile("#google-esci"), collegato };
  })()`);
    return (
      (r.titolo === "Account Google diverso" &&
        r.accedi &&
        !r.esci &&
        r.collegato === false) ||
      r
    );
  },
);

await prova(
  "import con Google collegato: seconda conferma, poi sostituisce anche su Drive",
  async () => {
    const suDrive = datiSuDrive("A");
    const file = {
      ...suDrive,
      movimenti: suDrive.movimenti.filter((m) => m.descrizione === "Pane"),
    };
    const percorso = join(
      mkdtempSync(join(tmpdir(), "fintrack-import-")),
      "backup.json",
    );
    writeFileSync(percorso, JSON.stringify(file));
    await pc.v(
      `(async () => { location.hash = "#impostazioni"; await __.pausa(300); return true; })()`,
    );
    await pc.sessione.scegliFile("#file-importa", percorso);
    const titolo = await pc.v(`(async () => {
    await __.scegli("Sostituisci");
    await __.attendi(__.finestra);
    const titolo = __.testo("#conferma-titolo");
    await __.scegli("Sostituisci ovunque");
    await __.pausa(300);
    await __.attendi(__.finito);
    return titolo;
  })()`);
    const locali = await pc.v(
      `(async () => (await __.movimenti()).filter((m) => !m.eliminato).map((m) => m.descrizione))()`,
    );
    const remoti = attivi(datiSuDrive("A")).map((m) => m.descrizione);
    return (
      (titolo === "Sostituire anche su Google Drive?" &&
        locali.join() === "Pane" &&
        remoti.join() === "Pane") || { titolo, locali, remoti }
    );
  },
);

await prova(
  "Esci → «Cancella» senza rete: chiede conferma, «Annulla» lascia dati e accesso",
  async () => {
    let r;
    await pc.sessione.rete(true);
    try {
      r = await pc.v(`(async () => {
    const prima = await __.conta();
    location.hash = "#impostazioni"; await __.pausa(200);
    __.clic("#google-esci");
    await __.scegli("Cancella da questo dispositivo");
    await __.attendi(__.finestra);
    const titolo = __.testo("#conferma-titolo");
    await __.scegli("Annulla");
    return { titolo, uguali: (await __.conta()) === prima, collegato: __.visibile("#google-esci") };
  })()`);
    } finally {
      await pc.sessione.rete(false);
    }
    return (
      (r.titolo === "Dati non ancora su Google Drive" &&
        r.uguali &&
        r.collegato) ||
      r
    );
  },
);

await prova(
  "CA-9.9 Esci → «Cancella da questo dispositivo», poi i dati tornano da Drive",
  async () => {
    const daDrive = attivi(datiSuDrive("A")).length;
    await pc
      .v(
        `(async () => {
    location.hash = "#impostazioni"; await __.pausa(200);
    __.clic("#google-esci");
    await __.scegli("Cancella da questo dispositivo");
    await __.pausa(5000); // la pagina si ricarica prima
    return "la pagina non si è ricaricata";
  })()`,
      )
      .then(
        (esito) => {
          throw new Error(esito);
        },
        (errore) => {
          // Previsto solo l'errore dovuto alla ricarica della pagina.
          if (
            !/Execution context was destroyed|Inspected target navigated or closed/.test(
              errore.message,
            )
          )
            throw errore;
        },
      );
    await attesa(1500);
    const vuoto = await pc.v(
      `(async () => ({ benvenuto: __.visibile("#benvenuto-inizia"), movimenti: await __.conta(), categorie: (await (await __.storage()).elencaCategorie()).length }))()`,
    );
    await inizia(pc);
    await pc.v(`(async () => {
    location.hash = "#impostazioni"; await __.pausa(300);
    __.clic("#google-accedi");
    await __.attendi(() => __.visibile("#google-sincronizza") && __.finito());
    return true;
  })()`);
    const tornati = await pc.v(
      `(async () => (await __.movimenti()).filter((m) => !m.eliminato).length)()`,
    );
    return (
      (vuoto.benvenuto &&
        vuoto.movimenti === 0 &&
        vuoto.categorie === 0 &&
        tornati === daDrive) || {
        vuoto,
        tornati,
        daDrive,
      }
    );
  },
);

await prova(
  "riaprendo l'app collegata: avviso con «Sincronizza ora», nessuna finestra automatica",
  async () => {
    await pc.sessione.ricarica();
    const r = await pc.v(`(async () => {
    await __.pausa(500);
    return { avviso: __.testo("#avviso-testo"), azione: __.testo("#avviso-azione"), richieste: window.__gis?.richieste ?? "script non caricato" };
  })()`);
    return (
      (r.avviso === "Tocca per sincronizzare con Google Drive" &&
        r.azione === "Sincronizza ora" &&
        r.richieste === 0) ||
      r
    );
  },
);

// Un tocco in un punto qualsiasi dell'app (non su un pulsante di Google).
const TOCCO = `(async () => { __.el("main").click(); await __.pausa(300); return window.__gis.richieste; })()`;
const haMovimento = (lato, descrizione) =>
  lato.v(
    `(async () => (await __.movimenti()).some((m) => !m.eliminato && m.descrizione === ${JSON.stringify(descrizione)}))()`,
  );
// Un altro dispositivo dello stesso account aggiunge un movimento su Drive.
function daAltroDispositivo(descrizione) {
  const [file] = fileDi("A");
  const dati = JSON.parse(file.contenuto);
  const modello = attivi(dati)[0];
  const adesso = new Date().toISOString();
  dati.movimenti.push({
    ...modello,
    id: crypto.randomUUID(),
    descrizione,
    creatoIl: adesso,
    aggiornatoIl: adesso,
  });
  file.contenuto = JSON.stringify(dati);
  file.versione++;
}

async function attendiMovimento(lato, descrizione, ms) {
  const fine = Date.now() + ms;
  while (Date.now() < fine) {
    if (await haMovimento(lato, descrizione)) return true;
    await attesa(500);
  }
  return false;
}

await prova(
  "riaprendo l'app: un tocco qualsiasi rinnova il permesso e sincronizza, senza «Sincronizza ora»",
  async () => {
    daAltroDispositivo("Cinema");
    await pc.v(`__.attendi(() => window.__gis !== undefined)`);
    const richieste = await pc.v(TOCCO);
    const arrivato = await attendiMovimento(pc, "Cinema", 8000);
    const r = await pc.v(`(async () => ({
      opzioni: window.__gis.opzioni,
      secondoTocco: (__.el("main").click(), await __.pausa(300), window.__gis.richieste),
      stato: __.testo("#google-stato"),
    }))()`);
    return (
      (richieste === 1 &&
        arrivato &&
        r.opzioni?.prompt === "" &&
        r.secondoTocco === 1 &&
        r.stato.startsWith("Ultima sincronizzazione")) || {
        richieste,
        arrivato,
        ...r,
      }
    );
  },
);

await prova(
  "permesso in scadenza (meno di 10 minuti): rinnovato al tocco, con l'email come suggerimento",
  async () => {
    const r = await pc.v(`(async () => {
    const auth = await import("/js/auth.js");
    window.__gisDurata = 300;
    auth.dimenticaToken();
    __.el("main").click(); await __.pausa(300);
    const primo = window.__gis.richieste;
    await __.attendi(__.finito);
    const valido = auth.tokenValido();
    __.el("main").click(); await __.pausa(300);
    window.__gisDurata = 0;
    return { primo, secondo: window.__gis.richieste, valido, opzioni: window.__gis.opzioni };
  })()`);
    return (
      (r.secondo === r.primo + 1 &&
        r.valido &&
        r.opzioni?.hint === "utente.a@example.com") ||
      r
    );
  },
);

await prova(
  "finestra di Google chiusa: nessun'altra finestra automatica fino a «Sincronizza ora»",
  async () => {
    const r = await pc.v(`(async () => {
    const auth = await import("/js/auth.js");
    await __.attendi(__.finito);
    const prima = window.__gis.richieste;
    window.__gisChiudi = true;
    auth.dimenticaToken();
    __.el("main").click(); await __.pausa(300);
    const chiusa = window.__gis.richieste;
    __.el("main").click(); await __.pausa(300);
    const altroTocco = window.__gis.richieste;
    const stato = __.testo("#google-stato");
    window.__gisChiudi = false;
    const dopoPulsante = await __.sincronizza();
    auth.dimenticaToken();
    __.el("main").click(); await __.pausa(300);
    await __.attendi(__.finito);
    return { prima, chiusa, altroTocco, stato, dopoPulsante, riattivato: window.__gis.richieste, valido: auth.tokenValido() };
  })()`);
    return (
      (r.chiusa === r.prima + 1 &&
        r.altroTocco === r.chiusa &&
        r.stato === "Premi «Sincronizza ora» per ricollegarti a Google." &&
        r.dopoPulsante.startsWith("Ultima sincronizzazione") &&
        r.riattivato === r.altroTocco + 2 &&
        r.valido) ||
      r
    );
  },
);

await prova(
  "nessun rinnovo automatico su «Esci», sul link alla privacy o con una finestra di dialogo aperta",
  async () => {
    const r = await pc.v(`(async () => {
    const auth = await import("/js/auth.js");
    const prima = window.__gis.richieste;
    auth.dimenticaToken();
    location.hash = "#impostazioni"; await __.pausa(200);
    // Il link alla privacy apre una nuova scheda: qui la si blocca, conta solo che Google non si apra.
    __.el("#link-privacy").addEventListener("click", (e) => e.preventDefault(), { once: true });
    __.clic("#link-privacy"); await __.pausa(300);
    __.clic("#google-esci");
    await __.attendi(__.finestra);
    __.el("#conferma-testo").click(); await __.pausa(300);
    const conDialogo = window.__gis.richieste;
    __.el("#dialogo-conferma").close(); await __.pausa(300);
    __.el("main").click(); await __.pausa(300);
    await __.attendi(__.finito);
    return { prima, conDialogo, dopo: window.__gis.richieste, collegato: __.visibile("#google-sincronizza") };
  })()`);
    return (
      (r.conDialogo === r.prima && r.dopo === r.prima + 1 && r.collegato) || r
    );
  },
);

await prova("tornando sull'app si sincronizza da sola", async () => {
  daAltroDispositivo("Libro");
  await pc.v(`(() => {
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    return true;
  })()`);
  return attendiMovimento(pc, "Libro", 8000);
});

await prova(
  "Esci durante un accesso in corso: la risposta di Google non ricollega",
  async () => {
    const r = await telefono.v(`(async () => {
    const auth = await import("/js/auth.js");
    auth.dimenticaToken();
    const richiesta = auth.richiediToken().then(() => "token", (e) => e.tipo);
    await auth.esci();
    await __.pausa(200);
    return { esito: await richiesta, valido: auth.tokenValido() };
  })()`);
    return (r.esito === "annullato" && !r.valido) || r;
  },
);

await prova(
  "ogni 2 minuti, senza toccare niente, arrivano le modifiche dell'altro dispositivo",
  async () => {
    daAltroDispositivo("Treno");
    if (await haMovimento(pc, "Treno")) return "già arrivato prima dell'attesa";
    return attendiMovimento(pc, "Treno", 130000);
  },
);

await prova("Drive: solo la cartella dell'app, nessun'altra API", async () => {
  const fuori = drive.richieste.filter(
    (r) =>
      !/^(GET|PATCH|POST) \/(upload\/)?drive\/v3\/(about|files)/.test(r) ||
      (r.startsWith("GET /drive/v3/files?") &&
        !r.includes("spaces=appDataFolder")),
  );
  return fuori.length === 0 || fuori;
});

// ---------------------------------------------------------------- riepilogo

let problemi = 0;
for (const [nome, { sessione }] of [
  ["PC", pc],
  ["telefono", telefono],
]) {
  const esterne = sessione.richieste.filter(
    (u) =>
      !u.startsWith(origine) &&
      !u.startsWith("https://www.googleapis.com/") &&
      !u.startsWith("https://accounts.google.com/gsi/client") &&
      !u.startsWith("data:"),
  );
  const csp = sessione.errori.filter((e) => /Content Security Policy/i.test(e));
  const altri = sessione.errori.filter(
    (e) => !/Content Security Policy/i.test(e),
  );
  console.log(
    `\n${nome}: errori nella console ${altri.length}, violazioni della CSP ${csp.length}, richieste ad altre origini ${esterne.length}`,
  );
  for (const e of [...altri, ...csp, ...esterne]) console.log(`  ${e}`);
  problemi += altri.length + csp.length + esterne.length;
}
console.log(`Richieste a Drive (finto): ${drive.richieste.length}`);
console.log(`\nProve: ${prove.length} superate, ${fallite} fallite`);
await pc.sessione.chiudiTutto();
await telefono.sessione.chiudiTutto();
process.exit(fallite + problemi > 0 ? 1 : 0);
