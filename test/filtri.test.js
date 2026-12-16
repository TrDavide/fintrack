// Test dei filtri e della ricerca nell'elenco dei movimenti (SPEC §4.11).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  filtraMovimenti,
  filtriAttivi,
  filtriVuoti,
  normalizzaRicerca,
  totali,
} from "../js/stats.js";

const m = (id, diverso) => ({
  id,
  data: "2026-12-10",
  tipo: "uscita",
  importoCent: 100,
  categoriaId: "spesa",
  descrizione: "",
  eliminato: false,
  ...diverso,
});

const movimenti = [
  m("1", { descrizione: "Caffè", categoriaId: "ristoranti", importoCent: 120 }),
  m("2", {
    descrizione: "CAFFÈ al bar",
    categoriaId: "ristoranti",
    importoCent: 150,
  }),
  m("3", {
    descrizione: "caffe in grani",
    data: "2026-11-30",
    importoCent: 899,
  }),
  m("4", {
    descrizione: "Stipendio",
    tipo: "entrata",
    categoriaId: "stipendio",
    importoCent: 180000,
  }),
  m("5", { descrizione: "Caffè", eliminato: true }),
  m("6", { descrizione: "Pane", data: "2026-12-01" }),
];
const ids = (elenco) => elenco.map((x) => x.id).join(",");
const filtri = (diversi) => ({ ...filtriVuoti(), ...diversi });

test("CA-11.1 «caffe» trova «Caffè» e «CAFFÈ», senza maiuscole né accenti", () => {
  assert.equal(normalizzaRicerca("  CAFFÈ "), "caffe");
  assert.equal(
    ids(filtraMovimenti(movimenti, filtri({ testo: "caffe" }))),
    "1,2,3",
  );
  assert.equal(
    ids(filtraMovimenti(movimenti, filtri({ testo: "Caffè al" }))),
    "2",
  );
});

test("i movimenti eliminati non compaiono mai", () => {
  assert.ok(
    !filtraMovimenti(movimenti, filtriVuoti()).some((x) => x.eliminato),
  );
});

test("filtro per tipo e per una o più categorie", () => {
  assert.equal(
    ids(filtraMovimenti(movimenti, filtri({ tipo: "entrata" }))),
    "4",
  );
  assert.equal(
    ids(
      filtraMovimenti(
        movimenti,
        filtri({ categorie: ["ristoranti", "stipendio"] }),
      ),
    ),
    "1,2,4",
  );
});

test("intervallo di date con estremi inclusi, anche con un solo estremo", () => {
  assert.equal(
    ids(
      filtraMovimenti(movimenti, filtri({ da: "2026-12-01", a: "2026-12-10" })),
    ),
    "1,2,4,6",
  );
  assert.equal(
    ids(filtraMovimenti(movimenti, filtri({ a: "2026-11-30" }))),
    "3",
  );
});

test("i filtri si combinano", () => {
  const r = filtraMovimenti(
    movimenti,
    filtri({ tipo: "uscita", testo: "caffe", da: "2026-12-01" }),
  );
  assert.equal(ids(r), "1,2");
});

test("CA-11.2 il totale è la somma dei risultati", () => {
  const r = filtraMovimenti(movimenti, filtri({ testo: "caffe" }));
  assert.equal(totali(r).saldoCent, -(120 + 150 + 899));
});

test("filtriAttivi: spazi nella ricerca non contano", () => {
  assert.equal(filtriAttivi(filtriVuoti()), false);
  assert.equal(filtriAttivi(filtri({ testo: "   " })), false);
  assert.equal(filtriAttivi(filtri({ categorie: ["spesa"] })), true);
});
