// Crea le icone PNG dell'app dalle icone SVG, con Chrome senza finestra (nessuna libreria).
// Uso (dalla cartella del progetto, con il server avviato):
//   python3 -m http.server 8123 &
//   node strumenti/crea-icone.js http://localhost:8123/

import { writeFileSync } from "node:fs";
import { avviaChrome } from "./cdp.js";

const indirizzo = process.argv[2] ?? "http://localhost:8123/";

const ICONE = [
  // [file SVG, lato in pixel, file PNG, sfondo trasparente]
  ["icone/icona.svg", 192, "icone/icona-192.png", true],
  ["icone/icona.svg", 512, "icone/icona-512.png", true],
  ["icone/icona-maskable.svg", 192, "icone/icona-maskable-192.png", false],
  ["icone/icona-maskable.svg", 512, "icone/icona-maskable-512.png", false],
  ["icone/icona-piena.svg", 180, "icone/apple-touch-icon.png", false],
  ["icone/favicon.svg", 32, "icone/favicon-32.png", true],
];

// Prima si controlla che ogni SVG esista: una pagina di errore non deve diventare un'icona.
for (const [svg] of ICONE) {
  const risposta = await fetch(new URL(svg, indirizzo));
  if (!risposta.ok) throw new Error(`${svg}: risposta ${risposta.status}`);
}

const sessione = await avviaChrome();
try {
  await sessione.osserva();
  for (const [svg, lato, png, trasparente] of ICONE) {
    await sessione.dimensioni(lato, lato, false);
    await sessione.invia("Emulation.setDefaultBackgroundColorOverride", {
      color: { r: 0, g: 0, b: 0, a: trasparente ? 0 : 1 },
    });
    await sessione.vai(new URL(svg, indirizzo).href);
    // Il file SVG si adatta alla finestra grazie al viewBox.
    await sessione.esegui(
      `document.documentElement.setAttribute("width", "${lato}"); document.documentElement.setAttribute("height", "${lato}");`,
    );
    writeFileSync(png, await sessione.screenshot());
    console.log(`${png} (${lato}×${lato})`);
  }
} finally {
  await sessione.chiudiTutto();
}
