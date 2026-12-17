// Grafici con Chart.js (vendor/chart.umd.min.js, caricato come script classico:
// la sua versione a moduli importa altri pacchetti per nome e non funziona senza build).

import { formattaImporto } from "./testi.js";

const grafici = new Map();

function Chart() {
  if (!window.Chart) throw new Error("Chart.js non è stato caricato");
  return window.Chart;
}

/** Legge i colori dal CSS, così seguono il tema chiaro o scuro. */
function colori() {
  const stile = getComputedStyle(document.documentElement);
  const valore = (nome) => stile.getPropertyValue(nome).trim();
  return {
    entrata: valore("--colore-entrata"),
    uscita: valore("--colore-uscita"),
    saldo: valore("--colore-testo"),
    testo: valore("--colore-testo-tenue"),
    griglia: valore("--colore-bordo"),
  };
}

/** Stesso carattere dell'app (Inter, in vendor/), letto dal CSS. */
function impostaCarattere() {
  const famiglia = getComputedStyle(document.body).fontFamily;
  if (famiglia) Chart().defaults.font.family = famiglia;
}

function distruggi(canvas) {
  grafici.get(canvas)?.destroy();
  grafici.delete(canvas);
}

function opzioniComuni(c) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    plugins: {
      legend: { labels: { color: c.testo, boxWidth: 12 } },
      tooltip: {
        callbacks: {
          label: (contesto) => {
            // Nelle barre orizzontali (indexAxis "y") il valore è sull'asse x.
            const orizzontale = contesto.chart.options.indexAxis === "y";
            const valore = orizzontale ? contesto.parsed.x : contesto.parsed.y;
            const nome = contesto.dataset.label
              ? `${contesto.dataset.label}: `
              : "";
            return `${nome}${valore < 0 ? "−" : ""}${formattaImporto(Math.round(valore * 100))}`;
          },
        },
      },
    },
  };
}

function assePrezzi(c) {
  return {
    beginAtZero: true,
    grid: { color: c.griglia },
    border: { display: false },
    ticks: {
      color: c.testo,
      maxTicksLimit: 5,
      maxRotation: 0,
      callback: (valore) =>
        (valore < 0 ? "−" : "") + formattaImporto(Math.round(valore * 100)),
    },
  };
}

function asseEtichette(c) {
  return {
    grid: { display: false },
    ticks: { color: c.testo, autoSkip: true, maxRotation: 0 },
  };
}

/**
 * Andamento nel tempo. `serie`: [{ etichetta, entrateCent, usciteCent, saldoCent }].
 * vista: "uscita" | "entrata" | "saldo". `nomi`: etichette delle serie.
 */
export function disegnaAndamento(canvas, serie, vista, nomi) {
  distruggi(canvas);
  impostaCarattere();
  const c = colori();
  const euro = (cent) => cent / 100;
  const barre = (tipo, chiave) => ({
    type: "bar",
    label: nomi[tipo],
    data: serie.map((x) => euro(x[chiave])),
    backgroundColor: c[tipo],
    borderRadius: 4,
    maxBarThickness: 28,
    order: 2,
  });
  const datasets =
    vista === "saldo"
      ? [
          barre("entrata", "entrateCent"),
          barre("uscita", "usciteCent"),
          {
            type: "line",
            label: nomi.saldo,
            data: serie.map((x) => euro(x.saldoCent)),
            borderColor: c.saldo,
            backgroundColor: c.saldo,
            borderWidth: 2,
            pointRadius: serie.length > 40 ? 0 : 3,
            order: 1,
          },
        ]
      : [barre(vista, vista === "entrata" ? "entrateCent" : "usciteCent")];
  const opzioni = opzioniComuni(c);
  opzioni.plugins.legend.display = vista === "saldo";
  opzioni.scales = { x: asseEtichette(c), y: assePrezzi(c) };
  grafici.set(
    canvas,
    new (Chart())(canvas, {
      data: { labels: serie.map((x) => x.etichetta), datasets },
      options: opzioni,
    }),
  );
}

/** Ripartizione per categoria: barre orizzontali. `righe`: [{ nome, colore, totaleCent }]. */
export function disegnaRipartizione(canvas, righe) {
  distruggi(canvas);
  impostaCarattere();
  const c = colori();
  const opzioni = opzioniComuni(c);
  opzioni.indexAxis = "y";
  opzioni.plugins.legend.display = false;
  opzioni.scales = {
    x: assePrezzi(c),
    y: { ...asseEtichette(c), ticks: { color: c.testo } },
  };
  grafici.set(
    canvas,
    new (Chart())(canvas, {
      type: "bar",
      data: {
        labels: righe.map((r) => r.nome),
        datasets: [
          {
            data: righe.map((r) => r.totaleCent / 100),
            backgroundColor: righe.map((r) => r.colore),
            borderRadius: 4,
            maxBarThickness: 24,
          },
        ],
      },
      options: opzioni,
    }),
  );
}

export function cancellaGrafico(canvas) {
  distruggi(canvas);
}
