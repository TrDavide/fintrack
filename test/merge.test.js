// Test dell'unione dei dati tra dispositivi (SPEC §4.9, CA-9.3 … CA-9.6).
import { test } from "node:test";
import assert from "node:assert/strict";
import { creaCategoriePredefinite, erroriFile } from "../js/model.js";
import {
  contaMovimenti,
  haDatiPropri,
  piuRecente,
  sostituisciOvunque,
  stessiDati,
  trovaDoppie,
  unisci,
  unisciRecord,
} from "../js/merge.js";

const OGGI = "2026-12-16";
const ADESSO = "2026-12-16T18:00:00.000Z";

function movimento(id, diverso = {}) {
  return {
    id,
    data: "2026-12-10",
    tipo: "uscita",
    importoCent: 1000,
    categoriaId: "spesa",
    descrizione: "",
    creatoIl: "2026-12-10T10:00:00.000Z",
    aggiornatoIl: "2026-12-10T10:00:00.000Z",
    eliminato: false,
    ...diverso,
  };
}

function categoria(id, nome, diverso = {}) {
  return {
    id,
    nome,
    tipo: "uscita",
    colore: "#ad1457",
    rinominata: false,
    budgetMensileCent: null,
    creatoIl: "2026-12-01T10:00:00.000Z",
    aggiornatoIl: "2026-12-01T10:00:00.000Z",
    eliminato: false,
    ...diverso,
  };
}

function dati(movimenti = [], categorieInPiu = []) {
  return {
    versione: 2,
    categorie: [...creaCategoriePredefinite(), ...categorieInPiu],
    movimenti,
  };
}

const perId = (elenco, id) => elenco.find((r) => r.id === id);

test("i movimenti distinti per id si sommano, nessuno va perso (CA-9.3, CA-9.5)", () => {
  const pc = dati([movimento("a"), movimento("b")]);
  const telefono = dati([movimento("b"), movimento("c"), movimento("d")]);
  const unito = unisci(pc, telefono, ADESSO);
  assert.deepEqual(
    unito.movimenti.map((m) => m.id),
    ["a", "b", "c", "d"],
  );
  assert.deepEqual(erroriFile(unito, OGGI), []);
});

test("vince la modifica con aggiornatoIl più recente, da entrambe le parti (CA-9.4)", () => {
  const vecchia = movimento("a", { importoCent: 500 });
  const nuova = movimento("a", {
    importoCent: 900,
    aggiornatoIl: "2026-12-11T08:00:00Z", // anche senza millisecondi
  });
  assert.equal(piuRecente(vecchia, nuova), nuova);
  assert.equal(piuRecente(nuova, vecchia), nuova);
  const suPc = unisci(dati([vecchia]), dati([nuova]), ADESSO);
  const suTelefono = unisci(dati([nuova]), dati([vecchia]), ADESSO);
  assert.equal(perId(suPc.movimenti, "a").importoCent, 900);
  assert.ok(stessiDati(suPc, suTelefono));
});

test("le eliminazioni logiche si propagano come le altre modifiche", () => {
  const eliminato = movimento("a", {
    eliminato: true,
    aggiornatoIl: "2026-12-12T10:00:00.000Z",
  });
  const unito = unisci(dati([movimento("a")]), dati([eliminato]), ADESSO);
  assert.equal(perId(unito.movimenti, "a").eliminato, true);
  assert.equal(contaMovimenti(unito), 0);
});

test("a parità di aggiornatoIl tutti i dispositivi scelgono lo stesso record", () => {
  const uno = movimento("a", { importoCent: 100 });
  const due = movimento("a", { importoCent: 200 });
  assert.equal(piuRecente(uno, due), piuRecente(due, uno));
  const eliminato = movimento("a", { eliminato: true });
  assert.equal(piuRecente(uno, eliminato), eliminato);
  assert.equal(piuRecente(eliminato, uno), eliminato);
});

test("unisciRecord ordina per id e non modifica gli elenchi ricevuti", () => {
  const locali = [movimento("z"), movimento("a")];
  const copia = structuredClone(locali);
  unisciRecord(locali, [movimento("m")]);
  assert.deepEqual(locali, copia);
  assert.deepEqual(
    unisciRecord(locali, [movimento("m")]).map((m) => m.id),
    ["a", "m", "z"],
  );
});

test("«Palestra» creata su due dispositivi diventa una sola con tutti i movimenti (CA-9.6)", () => {
  const palestraPc = categoria("p-pc", "Palestra", {
    creatoIl: "2026-12-02T10:00:00.000Z",
  });
  const palestraTel = categoria("p-tel", "palestra ", {
    creatoIl: "2026-12-05T10:00:00.000Z",
  });
  const pc = dati([movimento("a", { categoriaId: "p-pc" })], [palestraPc]);
  const telefono = dati(
    [
      movimento("b", { categoriaId: "p-tel" }),
      movimento("c", { categoriaId: "p-tel" }),
    ],
    [palestraTel],
  );
  const unito = unisci(pc, telefono, ADESSO);
  const attive = unito.categorie.filter(
    (c) => !c.eliminato && c.nome.trim().toLowerCase() === "palestra",
  );
  assert.deepEqual(
    attive.map((c) => c.id),
    ["p-pc"],
  ); // resta la più vecchia
  assert.equal(perId(unito.categorie, "p-tel").eliminato, true);
  assert.equal(perId(unito.categorie, "p-tel").aggiornatoIl, ADESSO);
  assert.deepEqual(
    unito.movimenti.map((m) => m.categoriaId),
    ["p-pc", "p-pc", "p-pc"],
  );
  assert.equal(perId(unito.movimenti, "b").aggiornatoIl, ADESSO);
  assert.deepEqual(erroriFile(unito, OGGI), []);
  // Unendo di nuovo dall'altro dispositivo il risultato non cambia.
  assert.ok(stessiDati(unisci(telefono, unito, ADESSO), unito));
});

test("fondendo categorie doppie il budget di quella eliminata passa a quella che resta", () => {
  const vecchia = categoria("v", "Palestra", {
    creatoIl: "2026-12-02T10:00:00.000Z",
  });
  const nuova = categoria("n", "palestra", {
    creatoIl: "2026-12-05T10:00:00.000Z",
    budgetMensileCent: 3000,
  });
  const unito = unisci(dati([], [vecchia]), dati([], [nuova]), ADESSO);
  const resta = perId(unito.categorie, "v");
  assert.equal(resta.eliminato, false);
  assert.equal(resta.budgetMensileCent, 3000);
  assert.equal(resta.aggiornatoIl, ADESSO);
  assert.equal(perId(unito.categorie, "n").eliminato, true);
  // Se quella che resta ha già un budget, lo tiene.
  const conBudget = { ...vecchia, budgetMensileCent: 5000 };
  const altro = unisci(dati([], [conBudget]), dati([], [nuova]), ADESSO);
  assert.equal(perId(altro.categorie, "v").budgetMensileCent, 5000);
  // Unendo di nuovo il risultato non cambia.
  assert.ok(stessiDati(unisci(dati([], [nuova]), unito, ADESSO), unito));
  // Fra due categorie fuse con budget vince la modificata più di recente, anche se
  // i timestamp sono scritti in modo diverso (con e senza millesimi).
  const terza = categoria("t", "PALESTRA", {
    creatoIl: "2026-12-06T10:00:00.000Z",
    aggiornatoIl: "2026-12-06T10:00:00Z",
    budgetMensileCent: 7000,
  });
  const recente = { ...nuova, aggiornatoIl: "2026-12-06T10:00:00.500Z" };
  const tre = unisci(dati([], [vecchia, recente]), dati([], [terza]), ADESSO);
  assert.equal(perId(tre.categorie, "v").budgetMensileCent, 3000);
});

test("categorie con lo stesso nome ma tipo diverso, o già eliminate, non si fondono", () => {
  const fusioni = trovaDoppie([
    categoria("u", "Regali extra"),
    categoria("e", "Regali extra", { tipo: "entrata" }),
    categoria("x", "Regali extra", { eliminato: true }),
  ]);
  assert.equal(fusioni.size, 0);
});

test("a parità di data di creazione resta la categoria con l'id minore", () => {
  const fusioni = trovaDoppie([categoria("b", "Cane"), categoria("a", "cane")]);
  assert.deepEqual([...fusioni], [["b", "a"]]);
});

test("una categoria eliminata altrove ma usata qui torna attiva", () => {
  const cane = categoria("cane", "Cane");
  const caneEliminata = {
    ...cane,
    eliminato: true,
    aggiornatoIl: "2026-12-14T10:00:00.000Z",
  };
  const pc = dati([], [caneEliminata]);
  const telefono = dati([movimento("a", { categoriaId: "cane" })], [cane]);
  const unito = unisci(pc, telefono, ADESSO);
  assert.equal(perId(unito.categorie, "cane").eliminato, false);
  assert.equal(perId(unito.categorie, "cane").aggiornatoIl, ADESSO);
  assert.deepEqual(erroriFile(unito, OGGI), []);
});

test("le predefinite appena create non annullano le modifiche fatte su un altro dispositivo", () => {
  const nuovoDispositivo = dati();
  const drive = dati([movimento("a", { categoriaId: "bollette" })]);
  const bollette = perId(drive.categorie, "bollette");
  Object.assign(bollette, {
    nome: "Luce e gas",
    rinominata: true,
    aggiornatoIl: "2026-03-01T10:00:00.000Z",
  });
  const regali = perId(drive.categorie, "regali");
  Object.assign(regali, {
    eliminato: true,
    aggiornatoIl: "2026-04-01T10:00:00.000Z",
  });
  const unito = unisci(nuovoDispositivo, drive, ADESSO);
  assert.ok(stessiDati(unito, drive));
});

test("haDatiPropri: le sole predefinite intatte non contano", () => {
  assert.equal(haDatiPropri(dati()), false);
  assert.equal(haDatiPropri(dati([movimento("a")])), true);
  assert.equal(haDatiPropri(dati([movimento("a", { eliminato: true })])), true);
  assert.equal(haDatiPropri(dati([], [categoria("cane", "Cane")])), true);
  const cambiata = dati();
  cambiata.categorie[0] = { ...cambiata.categorie[0], colore: "#000000" };
  assert.equal(haDatiPropri(cambiata), true);
});

test("stessiDati ignora l'ordine dei record e delle chiavi", () => {
  const a = dati([movimento("a"), movimento("b")]);
  const b = {
    versione: 2,
    categorie: [...a.categorie].reverse(),
    movimenti: [movimento("b"), { ...movimento("a") }].map((m) =>
      Object.fromEntries(Object.entries(m).reverse()),
    ),
  };
  assert.ok(stessiDati(a, b));
  assert.ok(!stessiDati(a, dati([movimento("a")])));
});

test("import con Google collegato: il file vince ovunque e il resto viene eliminato", () => {
  const vecchio = movimento("a", { aggiornatoIl: "2026-12-15T10:00:00.000Z" });
  const soloSuDrive = movimento("d");
  const cane = categoria("cane", "Cane");
  const conosciuti = unisci(
    dati([vecchio], [cane]),
    dati([soloSuDrive]),
    ADESSO,
  );
  const file = dati([movimento("a", { importoCent: 4200 }), movimento("f")]);
  const risultato = sostituisciOvunque(conosciuti, file, ADESSO);
  assert.deepEqual(erroriFile(risultato, OGGI), []);
  assert.deepEqual(
    risultato.movimenti.filter((m) => !m.eliminato).map((m) => m.id),
    ["a", "f"],
  );
  assert.equal(perId(risultato.movimenti, "a").importoCent, 4200);
  assert.equal(perId(risultato.movimenti, "d").eliminato, true);
  assert.equal(perId(risultato.categorie, "cane").eliminato, true);
  assert.ok(risultato.movimenti.every((m) => m.aggiornatoIl === ADESSO));
  // Su Drive (e poi sugli altri dispositivi) vince il risultato dell'import.
  const suDrive = unisci(
    dati([vecchio, soloSuDrive], [cane]),
    risultato,
    ADESSO,
  );
  assert.ok(stessiDati(suDrive, risultato));
});
