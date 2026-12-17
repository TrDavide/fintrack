// Pagina privacy: mostra solo la lingua scelta nell'app (privacy.html?lingua=it|en).
// Senza script la pagina resta leggibile con entrambe le lingue.
// Dall'app si apre in una nuova scheda (privacy.html?…&da=app): i link per tornare
// diventano "Chiudi" e chiudono la scheda, così si ritrova l'app ancora collegata a Google.

const ARTICOLI = { it: "italiano", en: "english" };
const TESTI = {
  it: { torna: "← Torna a FinTrack", chiudi: "← Chiudi", nome: "Italiano" },
  en: { torna: "← Back to FinTrack", chiudi: "← Close", nome: "English" },
};

const parametri = new URLSearchParams(location.search);
const daApp = parametri.get("da") === "app";

/** Lingua dal parametro dell'indirizzo: solo "it" o "en", altrimenti italiano. */
function linguaRichiesta() {
  return parametri.get("lingua") === "en" ? "en" : "it";
}

/** Indirizzo della pagina in un'altra lingua, tenendo l'origine dall'app. */
function indirizzoLingua(lingua) {
  return `?lingua=${lingua}${daApp ? "&da=app" : ""}`;
}

/** Testo dei link per tornare: quello in cima segue la lingua scelta, gli altri il loro articolo. */
function aggiornaTorna(lingua) {
  for (const link of document.querySelectorAll("a.torna")) {
    const articolo = link.closest("article");
    const sua = articolo?.id === "english" ? "en" : articolo ? "it" : lingua;
    link.textContent = daApp ? TESTI[sua].chiudi : TESTI[sua].torna;
  }
}

function mostraLingua(lingua) {
  const altra = lingua === "en" ? "it" : "en";
  document.documentElement.lang = lingua;
  document.getElementById(ARTICOLI[lingua]).hidden = false;
  document.getElementById(ARTICOLI[altra]).hidden = true;
  aggiornaTorna(lingua);
  const cambia = document.getElementById("cambia-lingua");
  cambia.href = indirizzoLingua(altra);
  cambia.lang = altra;
  cambia.textContent = TESTI[altra].nome;
}

/** Chiude la scheda aperta dall'app; se il browser non lo permette, apre l'app qui. */
function chiudi(evento) {
  if (!daApp) return;
  evento.preventDefault();
  window.close();
  setTimeout(() => location.assign("./"), 300);
}

// Cambio lingua senza ricaricare e senza una nuova voce nella cronologia:
// una scheda con una sola pagina nella cronologia si può chiudere con window.close().
function cambiaLingua(evento) {
  evento.preventDefault();
  const lingua = document.documentElement.lang === "en" ? "it" : "en";
  history.replaceState(null, "", indirizzoLingua(lingua));
  mostraLingua(lingua);
  window.scrollTo(0, 0);
}

for (const link of document.querySelectorAll("a.torna"))
  link.addEventListener("click", chiudi);
document
  .getElementById("cambia-lingua")
  .addEventListener("click", cambiaLingua);
mostraLingua(linguaRichiesta());
