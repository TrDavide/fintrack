// Test delle regole dei dati. Avvio: node --test test/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CATEGORIE_PREDEFINITE,
  TAVOLOZZA,
  contaUsi,
  creaCategoriePredefinite,
  dataMassima,
  eDataValida,
  erroriCampiCategoria,
  erroriCampiMovimento,
  erroriCategoria,
  erroriMovimento,
  eUltimaDelTipo,
  leggiImporto,
  scriviImporto,
} from "../js/model.js";

const ORA = "2026-12-16T11:08:00.000Z";
const OGGI = "2026-12-16";
const categorie = creaCategoriePredefinite(ORA);

function movimento(diverso = {}) {
  return {
    id: "m1",
    data: "2026-12-16",
    tipo: "uscita",
    importoCent: 4550,
    categoriaId: "spesa",
    descrizione: "",
    creatoIl: ORA,
    aggiornatoIl: ORA,
    eliminato: false,
    ...diverso,
  };
}

test("leggiImporto accetta virgola e punto (CA-2.2)", () => {
  assert.deepEqual(leggiImporto("45,50"), { cent: 4550 });
  assert.deepEqual(leggiImporto("45.50"), { cent: 4550 });
  assert.deepEqual(leggiImporto(" 45,5 "), { cent: 4550 });
  assert.deepEqual(leggiImporto("45"), { cent: 4500 });
  assert.deepEqual(leggiImporto("0,01"), { cent: 1 });
  assert.deepEqual(leggiImporto("9999999,99"), { cent: 999999999 });
});

test("leggiImporto rifiuta i valori non validi (CA-2.3)", () => {
  assert.equal(leggiImporto("").errore, "importo.vuoto");
  assert.equal(leggiImporto("0").errore, "importo.zero");
  assert.equal(leggiImporto("0,00").errore, "importo.zero");
  for (const testo of [
    "-5",
    "1,234",
    "1.234,56",
    "1.234",
    "abc",
    "12a",
    "1e3",
    "10000000",
    "1,",
    ",5",
  ]) {
    assert.ok(leggiImporto(testo).errore, `dovrebbe rifiutare ${testo}`);
  }
});

test("leggiImporto non usa numeri con la virgola mobile", () => {
  // 0,29 * 100 in virgola mobile darebbe 28.999999999999996
  assert.deepEqual(leggiImporto("0,29"), { cent: 29 });
  assert.deepEqual(leggiImporto("1,15"), { cent: 115 });
});

test("scriviImporto riporta i centesimi nel modulo", () => {
  assert.equal(scriviImporto(4550), "45,50");
  assert.equal(scriviImporto(5, "."), "0.05");
});

test("eDataValida riconosce solo date reali AAAA-MM-GG", () => {
  assert.ok(eDataValida("2026-12-16"));
  assert.ok(eDataValida("2024-02-29"));
  assert.ok(!eDataValida("2026-02-29"));
  assert.ok(!eDataValida("2026-13-01"));
  assert.ok(!eDataValida("16/12/2026"));
  assert.ok(!eDataValida(""));
  assert.ok(!eDataValida(20261216));
});

test("dataMassima è il 31/12 dell'anno successivo", () => {
  assert.equal(dataMassima("2026-12-16"), "2027-12-31");
});

test("movimento valido", () => {
  assert.deepEqual(erroriMovimento(movimento(), categorie, OGGI), []);
});

test("limiti della data (CA-2.3)", () => {
  assert.deepEqual(
    erroriMovimento(movimento({ data: "2000-01-01" }), categorie, OGGI),
    [],
  );
  assert.deepEqual(
    erroriMovimento(movimento({ data: "2027-12-31" }), categorie, OGGI),
    [],
  );
  assert.deepEqual(
    erroriCampiMovimento(movimento({ data: "1999-12-31" }), categorie, OGGI),
    {
      data: "data.fuori-intervallo",
    },
  );
  assert.deepEqual(
    erroriCampiMovimento(movimento({ data: "2028-01-01" }), categorie, OGGI),
    {
      data: "data.fuori-intervallo",
    },
  );
});

test("categoria obbligatoria, esistente e dello stesso tipo", () => {
  assert.equal(
    erroriCampiMovimento(movimento({ categoriaId: "" }), categorie, OGGI)
      .categoria,
    "categoria.mancante",
  );
  assert.equal(
    erroriCampiMovimento(
      movimento({ categoriaId: "stipendio" }),
      categorie,
      OGGI,
    ).categoria,
    "categoria.tipo-diverso",
  );
  const eliminata = categorie.map((c) =>
    c.id === "spesa" ? { ...c, eliminato: true } : c,
  );
  assert.equal(
    erroriCampiMovimento(movimento(), eliminata, OGGI).categoria,
    "categoria.mancante",
  );
});

test("descrizione al massimo 200 caratteri", () => {
  assert.deepEqual(
    erroriMovimento(
      movimento({ descrizione: "a".repeat(200) }),
      categorie,
      OGGI,
    ),
    [],
  );
  assert.ok(
    erroriMovimento(
      movimento({ descrizione: "a".repeat(201) }),
      categorie,
      OGGI,
    ).length > 0,
  );
});

test("importo: intero, positivo, entro il massimo", () => {
  for (const importoCent of [0, -1, 45.5, "4550", 1000000000]) {
    assert.ok(
      erroriMovimento(movimento({ importoCent }), categorie, OGGI).length > 0,
      String(importoCent),
    );
  }
});

test("struttura del movimento: tipo, timestamp, eliminato, campi in più", () => {
  assert.ok(
    erroriMovimento(movimento({ tipo: "altro" }), categorie, OGGI).length > 0,
  );
  assert.ok(
    erroriMovimento(movimento({ creatoIl: "ieri" }), categorie, OGGI).length >
      0,
  );
  assert.ok(
    erroriMovimento(movimento({ eliminato: "no" }), categorie, OGGI).length > 0,
  );
  assert.ok(
    erroriMovimento(movimento({ extra: 1 }), categorie, OGGI).includes(
      "campi.in-piu",
    ),
  );
  assert.ok(erroriMovimento(null, categorie, OGGI).length > 0);
});

test("15 categorie predefinite valide, con id unici e colori della tavolozza", () => {
  assert.equal(CATEGORIE_PREDEFINITE.length, 15);
  assert.equal(
    CATEGORIE_PREDEFINITE.filter((c) => c.tipo === "uscita").length,
    10,
  );
  assert.equal(new Set(CATEGORIE_PREDEFINITE.map((c) => c.id)).size, 15);
  for (const c of categorie) {
    assert.deepEqual(erroriCategoria(c), [], c.id);
    assert.ok(TAVOLOZZA.includes(c.colore), c.id);
  }
});

test("nome della categoria: obbligatorio, max 30, unico per tipo senza maiuscole (CA-3.3)", () => {
  const nomeVisibile = (c) => c.nome;
  const base = { tipo: "uscita", colore: TAVOLOZZA[0] };
  assert.deepEqual(
    erroriCampiCategoria(
      { ...base, nome: "Palestra" },
      categorie,
      nomeVisibile,
    ),
    {},
  );
  assert.equal(
    erroriCampiCategoria({ ...base, nome: "  " }, categorie, nomeVisibile).nome,
    "nome.vuoto",
  );
  assert.equal(
    erroriCampiCategoria(
      { ...base, nome: "a".repeat(31) },
      categorie,
      nomeVisibile,
    ).nome,
    "nome.troppo-lungo",
  );
  assert.equal(
    erroriCampiCategoria({ ...base, nome: "bollette" }, categorie, nomeVisibile)
      .nome,
    "nome.doppio",
  );
  // Stesso nome ma tipo diverso: ammesso ("Altro" esiste in entrambi).
  assert.deepEqual(
    erroriCampiCategoria(
      { ...base, tipo: "entrata", nome: "Bollette" },
      categorie,
      nomeVisibile,
    ),
    {},
  );
  // La categoria stessa non conta come doppione.
  assert.deepEqual(
    erroriCampiCategoria(
      { ...base, id: "bollette", nome: "Bollette" },
      categorie,
      nomeVisibile,
    ),
    {},
  );
  assert.equal(
    erroriCampiCategoria(
      { ...base, nome: "X", colore: "red" },
      categorie,
      nomeVisibile,
    ).colore,
    "colore.non-valido",
  );
});

test("contaUsi ignora i movimenti eliminati", () => {
  const movimenti = [
    movimento(),
    movimento({ id: "m2", eliminato: true }),
    movimento({ id: "m3", categoriaId: "svago" }),
  ];
  assert.equal(contaUsi("spesa", movimenti), 1);
});

test("eUltimaDelTipo (CA-3.7)", () => {
  const due = [
    { id: "a", tipo: "entrata", eliminato: false },
    { id: "b", tipo: "entrata", eliminato: true },
    { id: "c", tipo: "uscita", eliminato: false },
  ];
  assert.ok(eUltimaDelTipo(due[0], due));
  assert.ok(
    !eUltimaDelTipo(due[0], [
      ...due,
      { id: "d", tipo: "entrata", eliminato: false },
    ]),
  );
});

// ---------------------------------------------------------------- fase 3: file di backup

import { erroriFile } from "../js/model.js";
import { readFileSync } from "node:fs";

const esempio = () =>
  JSON.parse(
    readFileSync(new URL("../data/esempio.json", import.meta.url), "utf8"),
  );
const chiavi = (errori) => errori.map((e) => e.chiave);

test("il file di esempio è un backup valido", () => {
  assert.deepEqual(erroriFile(esempio(), OGGI), []);
});

test("file rifiutati per struttura (CA-7.2)", () => {
  assert.deepEqual(chiavi(erroriFile(null, OGGI)), ["file.non-valido"]);
  assert.deepEqual(chiavi(erroriFile([], OGGI)), ["file.non-valido"]);
  assert.deepEqual(chiavi(erroriFile({ ...esempio(), versione: 3 }, OGGI)), [
    "file.versione",
  ]);
  assert.deepEqual(chiavi(erroriFile({ versione: 2, categorie: [] }, OGGI)), [
    "file.non-valido",
  ]);
  assert.deepEqual(chiavi(erroriFile({ ...esempio(), extra: 1 }, OGGI)), [
    "campi.in-piu",
  ]);
});

test("basta un record non valido per rifiutare il file, con la posizione", () => {
  const dati = esempio();
  dati.movimenti[3].importoCent = 45.5;
  const errori = erroriFile(dati, OGGI);
  assert.deepEqual(errori, [
    { dove: "movimento", indice: 3, chiave: "importo.formato" },
  ]);
});

test("categoria inesistente, id doppi, stringhe troppo lunghe", () => {
  let dati = esempio();
  dati.movimenti[0].categoriaId = "non-esiste";
  assert.ok(chiavi(erroriFile(dati, OGGI)).includes("categoria.mancante"));
  dati = esempio();
  dati.movimenti[1].id = dati.movimenti[0].id;
  assert.ok(chiavi(erroriFile(dati, OGGI)).includes("id.doppio"));
  dati = esempio();
  dati.categorie[0].nome = "x".repeat(31);
  assert.ok(chiavi(erroriFile(dati, OGGI)).includes("nome.non-valido"));
  dati = esempio();
  dati.movimenti[0].descrizione = "x".repeat(201);
  assert.ok(
    chiavi(erroriFile(dati, OGGI)).includes("descrizione.troppo-lunga"),
  );
});

test("un movimento eliminato può puntare a una categoria eliminata", () => {
  const dati = esempio();
  const svago = dati.categorie.find((c) => c.id === "svago");
  svago.eliminato = true;
  for (const m of dati.movimenti)
    if (m.categoriaId === "svago") m.eliminato = true;
  assert.deepEqual(erroriFile(dati, OGGI), []);
  // ma non uno attivo
  dati.movimenti.find((m) => m.categoriaId === "svago").eliminato = false;
  assert.ok(chiavi(erroriFile(dati, OGGI)).includes("categoria.mancante"));
});

test("serve almeno una categoria attiva per tipo", () => {
  const dati = esempio();
  dati.categorie = dati.categorie.filter((c) => c.tipo === "uscita");
  dati.movimenti = dati.movimenti.filter((m) => m.tipo === "uscita");
  assert.ok(chiavi(erroriFile(dati, OGGI)).includes("file.senza-categorie"));
});

// ---------------------------------------------------------------- fase 7: budget e versione 2

import { convertiFile, erroreBudget } from "../js/model.js";

test("budget mensile: null oppure centesimi interi positivi, solo per le uscite", () => {
  assert.equal(erroreBudget(null, "uscita"), null);
  assert.equal(erroreBudget(40000, "uscita"), null);
  assert.equal(erroreBudget(0, "uscita"), "budget.non-valido");
  assert.equal(erroreBudget(12.5, "uscita"), "budget.non-valido");
  assert.equal(erroreBudget(1000000000, "uscita"), "budget.non-valido");
  assert.equal(erroreBudget("100", "uscita"), "budget.non-valido");
  assert.equal(erroreBudget(5000, "entrata"), "budget.solo-uscite");
});

test("una categoria senza budgetMensileCent non è valida nella versione 2", () => {
  const dati = esempio();
  delete dati.categorie[0].budgetMensileCent;
  assert.ok(chiavi(erroriFile(dati, OGGI)).includes("budget.non-valido"));
  const entrata = esempio();
  entrata.categorie.find((c) => c.tipo === "entrata").budgetMensileCent = 100;
  assert.ok(chiavi(erroriFile(entrata, OGGI)).includes("budget.non-valido"));
});

test("un file della versione 1 si converte e resta valido", () => {
  const vecchio = esempio();
  vecchio.versione = 1;
  for (const c of vecchio.categorie) delete c.budgetMensileCent;
  assert.deepEqual(chiavi(erroriFile(vecchio, OGGI)), ["file.versione"]);
  const convertito = convertiFile(vecchio);
  assert.equal(convertito.versione, 2);
  assert.ok(convertito.categorie.every((c) => c.budgetMensileCent === null));
  assert.deepEqual(erroriFile(convertito, OGGI), []);
  // Ciò che non è un file della versione 1 non viene toccato.
  assert.equal(convertiFile(null), null);
  const strano = { versione: 1, categorie: "x" };
  assert.equal(convertiFile(strano), strano);
});
