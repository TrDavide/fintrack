// Test del budget mensile per categoria (fase 7).
import { test } from "node:test";
import assert from "node:assert/strict";
import { avanzamentoBudget } from "../js/stats.js";

const categoria = (id, budgetMensileCent, diverso = {}) => ({
  id,
  tipo: "uscita",
  budgetMensileCent,
  eliminato: false,
  ...diverso,
});
const movimento = (categoriaId, importoCent, diverso = {}) => ({
  id: `${categoriaId}-${importoCent}`,
  data: "2026-12-10",
  tipo: "uscita",
  importoCent,
  categoriaId,
  eliminato: false,
  ...diverso,
});

const categorie = [
  categoria("spesa", 40000),
  categoria("ristoranti", 2000),
  categoria("svago", 10000),
  categoria("casa", null),
  categoria("vecchia", 5000, { eliminato: true }),
  categoria("stipendio", null, { tipo: "entrata" }),
];
const movimenti = [
  movimento("spesa", 11600),
  movimento("ristoranti", 1500),
  movimento("ristoranti", 700),
  movimento("ristoranti", 9999, { eliminato: true }),
  movimento("ristoranti", 500, { data: "2026-11-30" }),
  movimento("casa", 65000),
  movimento("vecchia", 100),
];

test("speso del mese, percentuale e superamento per le categorie con budget", () => {
  const r = avanzamentoBudget(movimenti, categorie, "2026-12");
  assert.deepEqual(r, [
    {
      categoriaId: "ristoranti",
      spesoCent: 2200,
      budgetCent: 2000,
      restanteCent: -200,
      percentuale: 110,
      superato: true,
    },
    {
      categoriaId: "spesa",
      spesoCent: 11600,
      budgetCent: 40000,
      restanteCent: 28400,
      percentuale: 29,
      superato: false,
    },
    {
      categoriaId: "svago",
      spesoCent: 0,
      budgetCent: 10000,
      restanteCent: 10000,
      percentuale: 0,
      superato: false,
    },
  ]);
});

test("budget esattamente raggiunto: 100% ma non superato", () => {
  const [r] = avanzamentoBudget(
    [movimento("svago", 10000)],
    [categoria("svago", 10000)],
    "2026-12",
  );
  assert.equal(r.percentuale, 100);
  assert.equal(r.superato, false);
});

test("senza budget impostati l'elenco è vuoto", () => {
  assert.deepEqual(
    avanzamentoBudget(movimenti, [categoria("casa", null)], "2026-12"),
    [],
  );
});
