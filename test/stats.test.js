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
