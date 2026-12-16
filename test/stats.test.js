import { test } from "node:test";
import assert from "node:assert/strict";
import {
  filtraPeriodo,
  limitiMese,
  perGiornoDecrescente,
  spostaMese,
  totali,
} from "../js/stats.js";

const m = (id, data, tipo, importoCent, diverso = {}) => ({
  id,
  data,
  tipo,
  importoCent,
  categoriaId: "x",
  descrizione: "",
  creatoIl: `${data}T10:00:00.000Z`,
  aggiornatoIl: `${data}T10:00:00.000Z`,
  eliminato: false,
  ...diverso,
});

test("limitiMese, anche a febbraio bisestile", () => {
  assert.deepEqual(limitiMese("2026-12"), {
    da: "2026-12-01",
    a: "2026-12-31",
  });
  assert.deepEqual(limitiMese("2024-02"), {
    da: "2024-02-01",
    a: "2024-02-29",
  });
  assert.deepEqual(limitiMese("2026-02"), {
    da: "2026-02-01",
    a: "2026-02-28",
  });
});

test("spostaMese attraversa gli anni", () => {
  assert.equal(spostaMese("2026-12", 1), "2027-01");
  assert.equal(spostaMese("2026-01", -1), "2025-12");
  assert.equal(spostaMese("2026-05", -17), "2024-12");
});

test("filtraPeriodo include gli estremi ed esclude gli eliminati (CA-2.10)", () => {
  const movimenti = [
    m("a", "2026-11-30", "uscita", 100),
    m("b", "2026-12-01", "uscita", 200),
    m("c", "2026-12-31", "entrata", 300),
    m("d", "2026-12-15", "uscita", 400, { eliminato: true }),
    m("e", "2027-01-01", "uscita", 500),
  ];
  assert.deepEqual(
    filtraPeriodo(movimenti, "2026-12-01", "2026-12-31").map((x) => x.id),
    ["b", "c"],
  );
});

test("totali e saldo in centesimi (CA-2.7)", () => {
  const movimenti = [
    m("a", "2026-12-01", "entrata", 150000),
    m("b", "2026-12-02", "uscita", 4550),
    m("c", "2026-12-03", "uscita", 29),
    m("d", "2026-12-03", "uscita", 99999, { eliminato: true }),
  ];
  assert.deepEqual(totali(movimenti), {
    entrateCent: 150000,
    usciteCent: 4579,
    saldoCent: 145421,
  });
  assert.deepEqual(totali([]), { entrateCent: 0, usciteCent: 0, saldoCent: 0 });
});

test("perGiornoDecrescente: giorni dal più recente, ultimi creati per primi", () => {
  const movimenti = [
    m("a", "2026-12-01", "uscita", 1),
    m("b", "2026-12-03", "uscita", 1, { creatoIl: "2026-12-03T08:00:00.000Z" }),
    m("c", "2026-12-03", "uscita", 1, { creatoIl: "2026-12-03T09:00:00.000Z" }),
  ];
  const gruppi = perGiornoDecrescente(movimenti);
  assert.deepEqual(
    gruppi.map((g) => g.data),
    ["2026-12-03", "2026-12-01"],
  );
  assert.deepEqual(
    gruppi[0].movimenti.map((x) => x.id),
    ["c", "b"],
  );
});

// ---------------------------------------------------------------- fase 2

import {
  aggiungiGiorni,
  andamento,
  chiaveData,
  chiaviIntervallo,
  dettaglioAndamento,
  giorniTra,
  limitiPeriodo,
  lunedi,
  percentualiInDecimi,
  raggruppa,
  ripartizione,
  settimanaIso,
  spostaPeriodo,
  ultimiMesi,
} from "../js/stats.js";
import { readFileSync } from "node:fs";

const esempio = JSON.parse(
  readFileSync(new URL("../data/esempio.json", import.meta.url), "utf8"),
);

test("aggiungiGiorni e giorniTra attraversano mesi e anni bisestili", () => {
  assert.equal(aggiungiGiorni("2024-02-28", 1), "2024-02-29");
  assert.equal(aggiungiGiorni("2026-12-31", 1), "2027-01-01");
  assert.equal(aggiungiGiorni("2026-03-01", -1), "2026-02-28");
  assert.equal(giorniTra("2026-01-01", "2026-12-31"), 365);
  assert.equal(giorniTra("2026-12-16", "2026-12-16"), 1);
});

test("gli anni 0–99 non diventano 1900–1999", () => {
  assert.equal(aggiungiGiorni("0050-01-01", 1), "0050-01-02");
  assert.equal(giorniTra("0099-12-31", "0100-01-01"), 2);
});

test("settimane da lunedì a domenica e numerazione ISO (CA-4.2)", () => {
  assert.equal(lunedi("2026-12-20"), "2026-12-14"); // domenica → lunedì precedente
  assert.equal(lunedi("2026-12-14"), "2026-12-14");
  assert.equal(settimanaIso("2026-12-16"), "2026-W51");
  assert.equal(settimanaIso("2026-12-20"), "2026-W51");
  assert.equal(settimanaIso("2026-12-21"), "2026-W52");
  // Casi di confine noti: il 1/1/2021 (venerdì) è nella settimana 53 del 2020;
  // il 29/12/2025 (lunedì) è nella settimana 1 del 2026.
  assert.equal(settimanaIso("2021-01-01"), "2020-W53");
  assert.equal(settimanaIso("2025-12-29"), "2026-W01");
  assert.equal(settimanaIso("2026-01-01"), "2026-W01");
});

test("chiavi di raggruppamento come in CLAUDE.md", () => {
  assert.equal(chiaveData("2026-12-31", "giorno"), "2026-12-31");
  assert.equal(chiaveData("2026-12-31", "mese"), "2026-12");
  assert.equal(chiaveData("2026-12-31", "anno"), "2026");
  assert.equal(chiaveData("2026-12-31", "settimana"), "2026-W53");
});

test("limiti e spostamento dei periodi", () => {
  assert.deepEqual(limitiPeriodo("giorno", "2026-12-16"), {
    da: "2026-12-16",
    a: "2026-12-16",
  });
  assert.deepEqual(limitiPeriodo("settimana", "2026-12-16"), {
    da: "2026-12-14",
    a: "2026-12-20",
  });
  assert.deepEqual(limitiPeriodo("mese", "2026-02-10"), {
    da: "2026-02-01",
    a: "2026-02-28",
  });
  assert.deepEqual(limitiPeriodo("anno", "2026-06-10"), {
    da: "2026-01-01",
    a: "2026-12-31",
  });
  assert.equal(spostaPeriodo("settimana", "2026-12-16", -1), "2026-12-09");
  assert.equal(spostaPeriodo("mese", "2026-12-16", 1), "2027-01-01");
  assert.equal(spostaPeriodo("anno", "2026-12-16", -1), "2025-01-01");
  assert.equal(spostaPeriodo("giorno", "2026-12-31", 1), "2027-01-01");
});

test("ultimi 3 e 12 mesi interi", () => {
  assert.deepEqual(ultimiMesi(3, "2026-12-16"), {
    da: "2026-10-01",
    a: "2026-12-31",
  });
  assert.deepEqual(ultimiMesi(12, "2026-02-10"), {
    da: "2025-03-01",
    a: "2026-02-28",
  });
});

test("dettaglio dell'andamento (CA-4.4)", () => {
  assert.equal(dettaglioAndamento("giorno", "2026-12-16", "2026-12-16"), null);
  assert.equal(
    dettaglioAndamento("settimana", "2026-12-14", "2026-12-20"),
    "giorno",
  );
  assert.equal(
    dettaglioAndamento("mese", "2026-12-01", "2026-12-31"),
    "giorno",
  );
  assert.equal(dettaglioAndamento("anno", "2026-01-01", "2026-12-31"), "mese");
  assert.equal(
    dettaglioAndamento("personalizzato", "2026-01-01", "2026-01-31"),
    "giorno",
  );
  assert.equal(
    dettaglioAndamento("personalizzato", "2026-01-01", "2026-03-31"),
    "settimana",
  );
  assert.equal(
    dettaglioAndamento("personalizzato", "2026-01-01", "2026-12-31"),
    "mese",
  );
});

test("chiaviIntervallo copre tutto il periodo senza buchi", () => {
  assert.deepEqual(chiaviIntervallo("2026-11-30", "2026-12-02", "giorno"), [
    "2026-11-30",
    "2026-12-01",
    "2026-12-02",
  ]);
  assert.deepEqual(chiaviIntervallo("2026-01-01", "2026-03-31", "mese"), [
    "2026-01",
    "2026-02",
    "2026-03",
  ]);
  assert.equal(
    chiaviIntervallo("2026-01-01", "2026-03-31", "settimana").length,
    14,
  );
});

test("raggruppa per mese e per categoria, ignorando gli eliminati", () => {
  const dicembre = filtraPeriodo(esempio.movimenti, "2026-12-01", "2026-12-31");
  const perCategoria = raggruppa(dicembre, "categoria", "uscita");
  assert.equal(perCategoria.get("casa"), 65000);
  assert.equal(perCategoria.get("regali"), 8000);
  assert.equal(perCategoria.get("svago"), 2500); // il movimento eliminato da 999,00 non conta
  const perMese = raggruppa(esempio.movimenti, "mese", "entrata");
  assert.equal(perMese.get("2026-06"), 180600 + 12000);
});

test("totali di dicembre 2026 dei dati di esempio, calcolati a mano (CA-4.1)", () => {
  // Uscite: 650 + 47,06 + 39,04 + 29,90 + 78,40 + 39 + 18,50 + 3,50 + 25 + 59,90 + 35 + 80
  const dicembre = filtraPeriodo(esempio.movimenti, "2026-12-01", "2026-12-31");
  assert.deepEqual(totali(dicembre), {
    entrateCent: 181200,
    usciteCent: 110530,
    saldoCent: 70670,
  });
});

test("andamento: una voce per giorno, zero dove non ci sono movimenti", () => {
  const serie = andamento(
    esempio.movimenti,
    "2026-12-01",
    "2026-12-31",
    "giorno",
  );
  assert.equal(serie.length, 31);
  assert.deepEqual(serie[0], {
    chiave: "2026-12-01",
    entrateCent: 0,
    usciteCent: 65000,
    saldoCent: -65000,
  });
  assert.equal(serie[1].usciteCent, 0);
  const totaleUscite = serie.reduce((s, x) => s + x.usciteCent, 0);
  assert.equal(totaleUscite, 110530);
});

test("ripartizione ordinata, con numero di movimenti e percentuali che fanno 100 (CA-4.5)", () => {
  const dicembre = filtraPeriodo(esempio.movimenti, "2026-12-01", "2026-12-31");
  const righe = ripartizione(dicembre, "uscita");
  assert.equal(righe[0].categoriaId, "casa");
  assert.equal(righe[0].numero, 1);
  assert.equal(righe.find((r) => r.categoriaId === "spesa").numero, 3);
  const somma = righe.reduce((s, r) => s + Math.round(r.percentuale * 10), 0);
  assert.equal(somma, 1000);
  for (let i = 1; i < righe.length; i++)
    assert.ok(righe[i - 1].totaleCent >= righe[i].totaleCent);
});

test("percentualiInDecimi: tre parti uguali danno 33,4 + 33,3 + 33,3", () => {
  assert.deepEqual(percentualiInDecimi([1, 1, 1], 3), [334, 333, 333]);
  assert.deepEqual(percentualiInDecimi([], 0), []);
  assert.deepEqual(percentualiInDecimi([0, 0], 0), [0, 0]);
});
