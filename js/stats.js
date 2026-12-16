// Calcoli sui movimenti. Solo funzioni pure: niente DOM, niente storage, niente rete.
// Tutti gli importi sono in centesimi interi.

/** Movimenti non eliminati con data compresa tra `da` e `a` (inclusi, AAAA-MM-GG). */
export function filtraPeriodo(movimenti, da, a) {
  return movimenti.filter((m) => !m.eliminato && m.data >= da && m.data <= a);
}

/** Primo e ultimo giorno del mese "AAAA-MM". */
export function limitiMese(mese) {
  const [anno, numero] = mese.split("-").map(Number);
  const giorni = new Date(Date.UTC(anno, numero, 0)).getUTCDate();
  return { da: `${mese}-01`, a: `${mese}-${String(giorni).padStart(2, "0")}` };
}

/** Mese "AAAA-MM" spostato di `passi` mesi (anche negativi). */
export function spostaMese(mese, passi) {
  const [anno, numero] = mese.split("-").map(Number);
  const totale = anno * 12 + (numero - 1) + passi;
  const nuovoAnno = Math.floor(totale / 12);
  const nuovoMese = (totale % 12) + 1;
  return `${nuovoAnno}-${String(nuovoMese).padStart(2, "0")}`;
}

/** Totale delle entrate, delle uscite e saldo dei movimenti non eliminati. */
export function totali(movimenti) {
  let entrateCent = 0;
  let usciteCent = 0;
  for (const m of movimenti) {
    if (m.eliminato) continue;
    if (m.tipo === "entrata") entrateCent += m.importoCent;
    else if (m.tipo === "uscita") usciteCent += m.importoCent;
  }
  return { entrateCent, usciteCent, saldoCent: entrateCent - usciteCent };
}

/**
 * Raggruppa per giorno, dal più recente; dentro ogni giorno il movimento
 * creato per ultimo viene prima. Restituisce [{ data, movimenti }].
 */
export function perGiornoDecrescente(movimenti) {
  const ordinati = [...movimenti].sort(
    (x, y) =>
      y.data.localeCompare(x.data) || y.creatoIl.localeCompare(x.creatoIl),
  );
  const gruppi = [];
  for (const m of ordinati) {
    const ultimo = gruppi[gruppi.length - 1];
    if (ultimo && ultimo.data === m.data) ultimo.movimenti.push(m);
    else gruppi.push({ data: m.data, movimenti: [m] });
  }
  return gruppi;
}
