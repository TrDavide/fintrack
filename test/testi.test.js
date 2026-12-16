import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formattaData,
  formattaGiorno,
  formattaImporto,
  formattaMovimento,
  formattaSaldo,
  impostaLingua,
  nomeCategoria,
  t,
} from "../js/testi.js";

test("importi in italiano (CA-5.3)", () => {
  impostaLingua("it");
  assert.equal(formattaImporto(123456), "1.234,56 €");
  assert.equal(formattaMovimento(4550, "uscita"), "−45,50 €");
  assert.equal(formattaMovimento(4550, "entrata"), "+45,50 €");
  assert.equal(formattaSaldo(-100), "−1,00 €");
  assert.equal(formattaSaldo(0), "0,00 €");
});

test("importi in inglese (CA-5.3)", () => {
  impostaLingua("en");
  assert.equal(formattaImporto(123456), "€1,234.56");
  assert.equal(formattaMovimento(4550, "uscita"), "−€45.50");
});

test("date: 16/12/2026 in entrambe le lingue, giorno breve per lingua (CA-2.9)", () => {
  impostaLingua("it");
  assert.equal(formattaData("2026-12-16"), "16/12/2026");
  assert.equal(formattaGiorno("2026-12-16"), "mer 16 dic");
  impostaLingua("en");
  assert.equal(formattaData("2026-12-16"), "16/12/2026");
  assert.equal(formattaGiorno("2026-12-16"), "Wed 16 Dec");
});

test("le predefinite non rinominate sono tradotte, le altre no (CA-3.8)", () => {
  impostaLingua("en");
  assert.equal(
    nomeCategoria({ id: "bollette", nome: "Bollette", rinominata: false }),
    "Bills",
  );
  assert.equal(
    nomeCategoria({ id: "bollette", nome: "Luce e gas", rinominata: true }),
    "Luce e gas",
  );
  assert.equal(
    nomeCategoria({ id: "abc-123", nome: "Palestra", rinominata: false }),
    "Palestra",
  );
});

test("una lingua sconosciuta torna all'italiano", () => {
  impostaLingua("fr");
  assert.equal(t("nav.movimenti"), "Movimenti");
});

test("ogni chiave esiste in entrambe le lingue", async () => {
  const sorgente = await import("node:fs").then((fs) =>
    fs.readFileSync(new URL("../js/testi.js", import.meta.url), "utf8"),
  );
  const blocchi = sorgente.split(/\n  en: \{/);
  const chiavi = (testo) =>
    new Set([...testo.matchAll(/^\s+"([\w.-]+)":/gm)].map((x) => x[1]));
  const it = chiavi(blocchi[0]);
  const en = chiavi(blocchi[1]);
  assert.deepEqual(
    [...it].filter((k) => !en.has(k)),
    [],
  );
  assert.deepEqual(
    [...en].filter((k) => !it.has(k)),
    [],
  );
});
