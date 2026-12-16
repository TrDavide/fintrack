// Piccolo client del Chrome DevTools Protocol, senza librerie: avvia Chrome senza
// finestra, apre una pagina e permette di eseguire codice, fare screenshot e
// raccogliere errori della console, violazioni della CSP e richieste di rete.
// Usato solo per le prove in sviluppo (strumenti/prova-browser.js).

import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const attesa = (ms) => new Promise((r) => setTimeout(r, ms));

export async function avviaChrome({
  eseguibile = "google-chrome",
  porta = 9333,
} = {}) {
  const profilo = mkdtempSync(join(tmpdir(), "bilancio-chrome-"));
  const processo = spawn(
    eseguibile,
    [
      "--headless=new",
      `--remote-debugging-port=${porta}`,
      `--user-data-dir=${profilo}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-gpu",
      "--disable-background-networking",
      "--disable-component-update",
      "--no-sandbox",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  let pagina;
  for (let i = 0; i < 50 && !pagina; i++) {
    await attesa(200);
    try {
      const elenco = await (
        await fetch(`http://127.0.0.1:${porta}/json/list`)
      ).json();
      pagina = elenco.find((x) => x.type === "page");
    } catch {
      // Chrome non è ancora pronto.
    }
  }
  if (!pagina) throw new Error("Chrome non risponde");
  const sessione = await Sessione.connetti(pagina.webSocketDebuggerUrl);
  sessione.chiudiTutto = async () => {
    sessione.ws.close();
    processo.kill();
    await attesa(300);
    rmSync(profilo, { recursive: true, force: true });
  };
  return sessione;
}

class Sessione {
  static connetti(url) {
    return new Promise((risolvi, rifiuta) => {
      const ws = new WebSocket(url);
      ws.addEventListener("open", () => risolvi(new Sessione(ws)));
      ws.addEventListener("error", rifiuta);
    });
  }

  constructor(ws) {
    this.ws = ws;
    this.prossimoId = 1;
    this.inAttesa = new Map();
    this.ascoltatori = [];
    this.errori = [];
    this.richieste = [];
    ws.addEventListener("message", (evento) =>
      this.ricevi(JSON.parse(evento.data)),
    );
  }

  ricevi(messaggio) {
    if (messaggio.id && this.inAttesa.has(messaggio.id)) {
      const { risolvi, rifiuta } = this.inAttesa.get(messaggio.id);
      this.inAttesa.delete(messaggio.id);
      if (messaggio.error) rifiuta(new Error(messaggio.error.message));
      else risolvi(messaggio.result);
      return;
    }
    for (const ascolta of this.ascoltatori) ascolta(messaggio);
  }

  invia(metodo, parametri = {}) {
    const id = this.prossimoId++;
    this.ws.send(JSON.stringify({ id, method: metodo, params: parametri }));
    return new Promise((risolvi, rifiuta) => {
      this.inAttesa.set(id, { risolvi, rifiuta });
      setTimeout(() => {
        if (!this.inAttesa.delete(id)) return;
        rifiuta(new Error(`${metodo}: nessuna risposta entro 15 secondi`));
      }, 15000);
    });
  }

  /** Attiva la raccolta di errori (console, eccezioni, CSP) e richieste di rete. */
  async osserva() {
    this.ascoltatori.push(({ method, params }) => {
      if (method === "Runtime.exceptionThrown") {
        this.errori.push(
          `eccezione: ${params.exceptionDetails.exception?.description ?? params.exceptionDetails.text}`,
        );
      } else if (
        method === "Runtime.consoleAPICalled" &&
        params.type === "error"
      ) {
        this.errori.push(
          `console.error: ${params.args.map((a) => a.value ?? a.description).join(" ")}`,
        );
      } else if (
        method === "Log.entryAdded" &&
        params.entry.level === "error"
      ) {
        this.errori.push(`log: ${params.entry.text}`);
      } else if (method === "Network.requestWillBeSent") {
        this.richieste.push(params.request.url);
      }
    });
    await Promise.all([
      this.invia("Runtime.enable"),
      this.invia("Log.enable"),
      this.invia("Network.enable"),
      this.invia("Page.enable"),
    ]);
  }

  /**
   * Risponde al posto della rete alle richieste che corrispondono ai `modelli`
   * (es. "https://www.googleapis.com/*"). `gestore({ url, metodo, intestazioni, corpo })`
   * restituisce { stato, intestazioni, corpo }.
   */
  async intercetta(modelli, gestore) {
    this.ascoltatori.push(async ({ method, params }) => {
      if (method !== "Fetch.requestPaused") return;
      const { request } = params;
      let risposta;
      try {
        risposta = await gestore({
          url: request.url,
          metodo: request.method,
          intestazioni: request.headers,
          corpo: request.postData ?? "",
        });
      } catch (errore) {
        risposta = { stato: 500, corpo: String(errore) };
      }
      const intestazioni = Object.entries(risposta.intestazioni ?? {}).map(
        ([name, value]) => ({ name, value: String(value) }),
      );
      await this.invia("Fetch.fulfillRequest", {
        requestId: params.requestId,
        responseCode: risposta.stato,
        responseHeaders: intestazioni,
        body: Buffer.from(risposta.corpo ?? "").toString("base64"),
      });
    });
    await this.invia("Fetch.enable", {
      patterns: modelli.map((urlPattern) => ({ urlPattern })),
    });
  }

  /** Simula l'assenza di rete (offline = true) o il suo ritorno. */
  async rete(offline) {
    await this.invia("Network.emulateNetworkConditions", {
      offline,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    });
  }

  attendiCaricamento() {
    return new Promise((risolvi, rifiuta) => {
      const timer = setTimeout(
        () => rifiuta(new Error("la pagina non si è caricata")),
        15000,
      );
      const ascolta = ({ method }) => {
        if (method !== "Page.loadEventFired") return;
        this.ascoltatori.splice(this.ascoltatori.indexOf(ascolta), 1);
        clearTimeout(timer);
        risolvi();
      };
      this.ascoltatori.push(ascolta);
    });
  }

  async vai(url) {
    const caricata = this.attendiCaricamento();
    await this.invia("Page.navigate", { url });
    await caricata;
    await attesa(400);
  }

  async ricarica() {
    const caricata = this.attendiCaricamento();
    await this.invia("Page.reload");
    await caricata;
    await attesa(400);
  }

  /** Esegue `espressione` nella pagina (può contenere await) e ne restituisce il valore. */
  async valuta(espressione) {
    const risultato = await this.invia("Runtime.evaluate", {
      expression: `(async () => { return (${espressione}); })()`,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (risultato.exceptionDetails) {
      throw new Error(
        risultato.exceptionDetails.exception?.description ??
          "errore nella pagina",
      );
    }
    return risultato.result.value;
  }

  /** Esegue istruzioni nella pagina senza restituire un valore. */
  async esegui(codice) {
    const risultato = await this.invia("Runtime.evaluate", {
      expression: codice,
    });
    if (risultato.exceptionDetails)
      throw new Error(risultato.exceptionDetails.text);
  }

  async dimensioni(larghezza, altezza, telefono) {
    this.misure = { larghezza, altezza, telefono };
    await this.impostaMisure(larghezza, altezza, telefono);
  }

  async impostaMisure(larghezza, altezza, telefono) {
    await this.invia("Emulation.setDeviceMetricsOverride", {
      width: larghezza,
      height: altezza,
      deviceScaleFactor: 1,
      mobile: telefono,
    });
  }

  /** I file scaricati dalla pagina finiscono in `cartella`. */
  async consentiDownload(cartella) {
    await this.invia("Page.setDownloadBehavior", {
      behavior: "allow",
      downloadPath: cartella,
    });
  }

  /** Sceglie `percorso` nel campo file indicato dal selettore CSS. */
  async scegliFile(selettore, percorso) {
    const { root } = await this.invia("DOM.getDocument");
    const { nodeId } = await this.invia("DOM.querySelector", {
      nodeId: root.nodeId,
      selector: selettore,
    });
    await this.invia("DOM.setFileInputFiles", { files: [percorso], nodeId });
  }

  async tema(scuro) {
    await this.invia("Emulation.setEmulatedMedia", {
      features: [
        { name: "prefers-color-scheme", value: scuro ? "dark" : "light" },
      ],
    });
  }

  /** Screenshot della finestra, o dell'intera pagina con `intera = true`. */
  async screenshot(intera = false) {
    if (!intera) {
      const { data } = await this.invia("Page.captureScreenshot", {
        format: "png",
      });
      return Buffer.from(data, "base64");
    }
    // Si allunga temporaneamente la finestra fino all'altezza del contenuto.
    const { cssContentSize } = await this.invia("Page.getLayoutMetrics");
    const { larghezza, altezza, telefono } = this.misure;
    await this.impostaMisure(
      larghezza,
      Math.ceil(cssContentSize.height),
      telefono,
    );
    await attesa(400);
    const { data } = await this.invia("Page.captureScreenshot", {
      format: "png",
    });
    await this.impostaMisure(larghezza, altezza, telefono);
    await attesa(200);
    return Buffer.from(data, "base64");
  }
}

export { attesa };
