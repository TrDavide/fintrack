// Pagina privacy: mostra solo la lingua scelta nell'app (privacy.html?lingua=it|en).
// Senza script la pagina resta leggibile con entrambe le lingue.

const ARTICOLI = { it: "italiano", en: "english" };
const TESTI = {
  it: { torna: "← Torna a FinTrack", nome: "Italiano" },
  en: { torna: "← Back to FinTrack", nome: "English" },
};

/** Lingua dal parametro dell'indirizzo: solo "it" o "en", altrimenti italiano. */
function linguaRichiesta() {
  const valore = new URLSearchParams(location.search).get("lingua");
  return valore === "en" ? "en" : "it";
}

function mostraLingua(lingua) {
  const altra = lingua === "en" ? "it" : "en";
  document.documentElement.lang = lingua;
  document.getElementById(ARTICOLI[lingua]).hidden = false;
  document.getElementById(ARTICOLI[altra]).hidden = true;
  document.getElementById("torna").textContent = TESTI[lingua].torna;
  const cambia = document.getElementById("cambia-lingua");
  cambia.href = `?lingua=${altra}`;
  cambia.lang = altra;
  cambia.textContent = TESTI[altra].nome;
}

mostraLingua(linguaRichiesta());
