// Icone delle categorie predefinite: disegni a tratto su una griglia 24×24.
// Riguardano solo l'interfaccia (i dati non cambiano): le categorie create
// dall'utente mostrano l'iniziale del nome nello stesso riquadro colorato.

const SVG = "http://www.w3.org/2000/svg";

/** Un cerchio scritto come percorso, così ogni disegno è un elenco di `d`. */
const cerchio = (x, y, r) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

const PUNTINI = [
  cerchio(6, 12, 1.2),
  cerchio(12, 12, 1.2),
  cerchio(18, 12, 1.2),
];
const REGALO = [
  "M4 11h16v10H4z",
  "M3 7h18v4H3z",
  "M12 7v14",
  "M12 7H8.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7zM12 7h3.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7z",
];

const DISEGNI = {
  casa: ["M3 11l9-7 9 7", "M5 10v10h14V10", "M10 20v-6h4v6"],
  bollette: ["M13 2L4 14h7l-1 8 9-12h-7l1-8z"],
  spesa: [
    "M3 4h2l2.4 11h10.2l2-8H6.2",
    cerchio(9, 20, 1.3),
    cerchio(17, 20, 1.3),
  ],
  trasporti: [
    "M6 4h12a2 2 0 0 1 2 2v11H4V6a2 2 0 0 1 2-2z",
    "M4 11h16",
    "M8 21v-4M16 21v-4",
  ],
  ristoranti: [
    "M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10",
    "M17 21V3c-2 1-3.5 3.5-3.5 7v3H17",
  ],
  salute: [
    "M20.8 8.6a5 5 0 0 0-8.8-3.2 5 5 0 0 0-8.8 3.2c0 5.4 8.8 11.4 8.8 11.4s8.8-6 8.8-11.4z",
  ],
  svago: [
    "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z",
  ],
  abbigliamento: ["M8 3L3 6l2 4 2-1v12h10V9l2 1 2-4-5-3a4 4 0 0 1-8 0z"],
  regali: REGALO,
  "altro-uscita": PUNTINI,
  stipendio: [
    "M5 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z",
    "M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2",
    "M3 13h18",
  ],
  rimborsi: ["M3 12a9 9 0 1 0 3-6.7L3 8", "M3 3v5h5"],
  "regali-ricevuti": REGALO,
  vendite: [
    "M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z",
    cerchio(7.5, 7.5, 1.5),
  ],
  "altro-entrata": PUNTINI,
};

function disegna(percorsi) {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  for (const d of percorsi) {
    const percorso = document.createElementNS(SVG, "path");
    percorso.setAttribute("d", d);
    svg.append(percorso);
  }
  return svg;
}

/**
 * Riquadro colorato della categoria: l'icona per quelle predefinite, l'iniziale del
 * nome per le altre. Il colore arriva da `categoria.colore` (già validato).
 */
export function iconaCategoria(categoria, nome) {
  const riquadro = document.createElement("span");
  riquadro.className = "icona-categoria";
  riquadro.setAttribute("aria-hidden", "true");
  if (categoria) {
    riquadro.style.setProperty("--colore-categoria", categoria.colore);
  }
  const percorsi = categoria ? DISEGNI[categoria.id] : null;
  if (percorsi) riquadro.append(disegna(percorsi));
  else
    // L'iniziale si mostra con il CSS (::before), così non entra nel testo della riga.
    riquadro.dataset.iniziale =
      [...(nome ?? "").trim()][0]?.toUpperCase() ?? "?";
  return riquadro;
}
