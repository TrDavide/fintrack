# FinTrack — Specifica funzionale

Versione 1 · 16/12/2026 · stato: **bozza da approvare** (entrambi i soci)

Questo documento descrive **cosa** fa l'app. Le decisioni tecniche (stack, struttura dei file,
modello dei dati, regole di sicurezza) sono in `CLAUDE.md` e valgono sempre; qui sono citate solo
quando servono a capire un comportamento. Se questo documento e `CLAUDE.md` non sono d'accordo,
va segnalato e deciso insieme, non scelto da soli.

---

## 1. Obiettivo

Un tracker personale di entrate e uscite, **gratuito** e **privato**, pubblicato con GitHub Pages
dalla repository `project-moneytracking/fintrack` (`https://project-moneytracking.github.io/fintrack/`).
Chiunque abbia il link può:

- registrare entrate e uscite con importo, data, categoria e descrizione;
- gestire le proprie categorie;
- vedere statistiche, grafici e saldo per periodo e per categoria;
- ritrovare i dati ogni volta che torna, sullo stesso dispositivo (IndexedDB) e, se lo desidera,
  su tutti i suoi dispositivi accedendo con Google (fase 5).

Noi sviluppatori non vediamo mai i dati: non esiste un nostro server né un nostro database.

## 2. Utenti

- **Utente senza account** (il caso principale): apre il link e usa subito l'app; i dati restano
  in quel browser.
- **Utente con Google** (dalla fase 5): accede con il proprio account Google per avere gli stessi
  dati su PC e telefono; i dati stanno nel suo Google Drive, nella cartella nascosta dell'app.
- Lingua: italiano (predefinita) e inglese. Dispositivi: telefono e PC, con la stessa cura.
- Non ci sono ruoli, amministratori o utenti che condividono dati tra loro.

## 3. Fasi

Le fasi sono quelle di `CLAUDE.md`. Ogni funzionalità sotto indica la sua fase.

| Fase | Contenuto |
|------|-----------|
| 1 | Prototipo: benvenuto, movimenti (inserimento, elenco, modifica, eliminazione, duplica), categorie, impostazioni con lingua, salvataggio in IndexedDB |
| 2 | Statistiche e grafici per periodo e per categoria |
| 3 | Backup e persistenza: export/import JSON, export CSV, promemoria, storage persistente |
| 4 | Pubblicazione su GitHub Pages, pagina privacy |
| 5 | Accesso con Google e sincronizzazione su Drive (`appDataFolder`) |
| 6 | App installabile (PWA) e funzionamento offline |
| 7 | Rifiniture: filtri e ricerca, budget per categoria |

---

## 4. Funzionalità e criteri di accettazione

Ogni criterio (CA) è scritto in modo da poter essere verificato a mano nel browser o con un test.
Le regole di validazione stanno in `model.js` e vanno coperte da test automatici.

### 4.1 Primo utilizzo (fase 1)

Alla prima apertura compare una sola schermata di benvenuto (niente tour): cosa fa l'app,
la frase "I tuoi dati restano in questo browser: noi non li vediamo", il link alla pagina
privacy, il selettore della lingua e il pulsante "Inizia".

- **CA-1.1** Con un browser senza dati dell'app, all'apertura compare il benvenuto.
- **CA-1.2** Premendo "Inizia" vengono create le 15 categorie predefinite (§4.3) e si apre la
  schermata Movimenti vuota, con il testo "Tocca + per aggiungere il tuo primo movimento".
- **CA-1.3** Ricaricando la pagina il benvenuto non ricompare.
- **CA-1.4** Cambiando lingua nel benvenuto, la schermata si aggiorna subito e le categorie
  predefinite vengono mostrate con i nomi nella lingua scelta.
- **CA-1.5** Nessun dato di esempio viene inserito nei dati dell'utente. `data/esempio.json`
  serve solo a sviluppo e test e contiene solo dati inventati.

### 4.2 Movimenti (fase 1)

#### Campi

| Campo | Obbligatorio | Regole |
|-------|--------------|--------|
| Tipo | sì | `entrata` o `uscita`; due pulsanti in cima al modulo, **uscita** già selezionata |
| Importo | sì | maggiore di zero, al massimo 2 decimali, massimo 9.999.999,99 €; si accetta virgola o punto come separatore decimale, nessun separatore delle migliaia; tastiera numerica sul telefono; salvato in centesimi interi (`importoCent`) |
| Data | sì | predefinita oggi; ammessa dal 01/01/2000 al 31/12 dell'anno successivo a quello corrente; scelta con il calendario del browser |
| Categoria | sì | l'elenco mostra solo le categorie non eliminate del tipo scelto |
| Descrizione | no | al massimo 200 caratteri |

Non esistono altri campi (vedi §6).

#### Inserimento

Il pulsante "+" è sempre visibile e apre il modulo in una finestra sopra la pagina.

- **CA-2.1** Con importo `45,50`, data di oggi e una categoria, il salvataggio riesce, la finestra
  si chiude e il movimento compare in cima all'elenco come `−45,50 €`.
- **CA-2.2** `45.50` e `45,50` producono lo stesso movimento (`importoCent: 4550`).
- **CA-2.3** Vengono rifiutati, con un messaggio accanto al campo e senza salvare: importo vuoto,
  `0`, negativo, con 3 decimali (`1,234`), con separatore delle migliaia (`1.234,56`), con lettere,
  oltre 9.999.999,99; data vuota, prima del 01/01/2000 o dopo il 31/12 dell'anno successivo;
  categoria mancante; descrizione oltre 200 caratteri.
- **CA-2.4** Passando da "Uscita" a "Entrata" l'elenco delle categorie mostra solo quelle di entrata
  e la scelta precedente viene azzerata.
- **CA-2.5** Una descrizione come `<img src=x onerror=alert(1)>` viene mostrata come testo,
  identica a come è stata scritta, e non esegue nulla.

#### Elenco

La schermata Movimenti mostra in alto il riepilogo del mese (entrate, uscite, saldo) e sotto
i movimenti di quel mese, raggruppati per giorno dal più recente. Le frecce ‹ › cambiano mese.

- **CA-2.6** All'apertura è mostrato il mese corrente.
- **CA-2.7** Il riepilogo è uguale alla somma dei movimenti non eliminati del mese mostrato;
  saldo = entrate − uscite, calcolato in centesimi.
- **CA-2.8** Ogni riga mostra categoria (con il suo colore), descrizione se presente e importo
  con segno: uscite `−` in rosso, entrate `+` in verde. Il segno c'è sempre.
- **CA-2.9** Le intestazioni dei giorni hanno la forma `mer 16 dic` (in inglese `Wed 16 Dec`).
- **CA-2.10** I movimenti eliminati non compaiono e non entrano nei totali.

#### Modifica, eliminazione, duplica

Toccando un movimento si apre lo stesso modulo già compilato, con in più "Elimina" e "Duplica".

- **CA-2.11** Si può modificare ogni campo, anche il tipo (in quel caso la categoria va riscelta).
  Dopo il salvataggio `aggiornatoIl` è aggiornato e `creatoIl` è invariato.
- **CA-2.12** "Elimina" non chiede conferma: il movimento sparisce e compare per circa 5 secondi
  l'avviso "Movimento eliminato · Annulla".
- **CA-2.13** "Annulla" fa ricomparire il movimento identico. Nel database l'eliminazione è logica
  (`eliminato: true`) e l'annullamento la riporta a `false`, aggiornando `aggiornatoIl` entrambe
  le volte.
- **CA-2.14** "Duplica" apre un nuovo modulo con gli stessi tipo, importo, categoria e descrizione
  e la data di oggi; salvandolo nasce un movimento con un nuovo `id`.

### 4.3 Categorie (fase 1)

Categorie predefinite, ognuna con un colore e un `id` fisso (es. `casa`, `stipendio`):

- **Uscite (10):** Casa e affitto, Bollette, Spesa alimentare, Trasporti, Ristoranti e bar,
  Salute, Svago, Abbigliamento, Regali, Altro.
- **Entrate (5):** Stipendio, Rimborsi, Regali ricevuti, Vendite, Altro.

Gli `id` fissi servono a non creare doppioni quando si cambia lingua o si sincronizzano più
dispositivi. La schermata Categorie mostra due liste, Uscite ed Entrate, con "Aggiungi".

- **CA-3.1** Si può creare una categoria scegliendo tipo, nome e colore da una tavolozza di 12.
- **CA-3.2** Si possono cambiare nome e colore; il tipo di una categoria esistente non si può
  cambiare (il campo non è modificabile).
- **CA-3.3** Il nome è obbligatorio, al massimo 30 caratteri, e unico tra le categorie non eliminate
  dello stesso tipo senza distinguere maiuscole: con "Palestra" già presente, "palestra" è rifiutato.
- **CA-3.4** Il nuovo nome o colore si vede subito nell'elenco dei movimenti e nei grafici.
- **CA-3.5** Eliminare una categoria non usata chiede conferma e poi la elimina (logicamente).
- **CA-3.6** Eliminare una categoria usata mostra "Usata da N movimenti" e offre di spostarli in
  un'altra categoria dello stesso tipo; solo dopo lo spostamento la categoria viene eliminata.
  Senza spostamento l'eliminazione non avviene.
- **CA-3.7** Non si può eliminare l'ultima categoria rimasta di un tipo.
- **CA-3.8** Una categoria predefinita rinominata dall'utente mantiene il nome scelto anche
  cambiando lingua; quelle non rinominate vengono mostrate nella lingua scelta.

### 4.4 Statistiche (fase 2)

**Periodo.** Pulsanti Giorno, Settimana, Mese, Anno, Personalizzato; all'apertura è selezionato
il mese corrente. Le frecce ‹ › portano al periodo precedente o successivo. "Personalizzato" chiede
data di inizio e di fine, con le scorciatoie "Ultimi 3 mesi" e "Ultimi 12 mesi". Le settimane
vanno da lunedì a domenica (ISO).

**Cosa guardare.** Tre schede: Uscite, Entrate, Saldo.

**Grafici.**
- *Andamento nel tempo*, a barre. Dettaglio: per giorno in Settimana e Mese, per mese in Anno;
  in Personalizzato per giorno fino a 31 giorni, per settimana fino a 6 mesi, per mese oltre.
  Nella scheda Saldo: barre entrate e uscite affiancate e una linea per il saldo.
  Con il periodo Giorno il grafico dell'andamento non viene mostrato.
- *Ripartizione per categoria* (schede Uscite ed Entrate): barre orizzontali ordinate dalla più
  grande, con il colore della categoria.

**Tabella.** Categoria, totale, percentuale, numero di movimenti, riga del totale.
Nella scheda Saldo: entrate, uscite, saldo.

- **CA-4.1** Con i dati di `data/esempio.json`, i totali di ogni periodo coincidono con quelli
  calcolati a mano (test automatici su `stats.js`).
- **CA-4.2** Un movimento del 31/12 cade nel mese di dicembre e nell'anno corretto; un movimento
  di domenica cade nella settimana che inizia il lunedì precedente.
- **CA-4.3** Il periodo personalizzato include sia il giorno di inizio sia quello di fine;
  una data di fine precedente all'inizio viene rifiutata.
- **CA-4.4** Il dettaglio dell'andamento segue le regole sopra (es. 1/1–31/3 → per settimana;
  1/1–31/12 → per mese).
- **CA-4.5** Le percentuali della tabella sommano a 100% (±0,1% per arrotondamento).
- **CA-4.6** Senza movimenti nel periodo compare "Nessun movimento in questo periodo" al posto
  dei grafici.
- **CA-4.7** I grafici sono leggibili su uno schermo largo 360 px senza scorrere in orizzontale.
- **CA-4.8** I movimenti eliminati non entrano in nessun totale.

### 4.5 Impostazioni e lingua (fase 1, poi ampliate)

La schermata Impostazioni contiene: lingua (fase 1); backup e stato del salvataggio persistente
(fase 3); link alla pagina privacy (fase 4); accesso con Google (fase 5).

Tutti i testi dell'interfaccia stanno in `js/testi.js` (italiano e inglese) dalla fase 1.

- **CA-5.1** Cambiando lingua, tutti i testi visibili cambiano subito, senza ricaricare.
- **CA-5.2** La scelta resta dopo aver chiuso e riaperto il browser (è salvata solo su quel
  dispositivo).
- **CA-5.3** La valuta è sempre l'euro. Importi: `1.234,56 €` in italiano, `€1,234.56` in
  inglese. Date: `16/12/2026` in entrambe le lingue (formato `en-GB` per l'inglese).
- **CA-5.4** Nessun testo dell'interfaccia è scritto direttamente nell'HTML o nei moduli JS
  al di fuori di `js/testi.js`.

### 4.6 Navigazione e aspetto (fase 1)

Quattro schermate: Movimenti (iniziale), Statistiche, Categorie, Impostazioni. Sul telefono una
barra fissa in basso con le quattro voci; sul PC una barra in alto. Ogni schermata ha il suo
indirizzo (`#movimenti`, `#statistiche`, `#categorie`, `#impostazioni`).

- **CA-6.1** Il tasto "indietro" del browser riporta alla schermata precedente.
- **CA-6.2** Aprendo direttamente un indirizzo come `…/#statistiche` si apre quella schermata.
- **CA-6.3** Tutte le funzioni sono usabili su uno schermo largo 360 px e su un PC, senza
  scorrimento orizzontale.
- **CA-6.4** Il modulo del movimento si chiude con "Annulla", con il tasto Esc e con il tasto
  "indietro" senza salvare nulla.
- **CA-6.5** Tutti i comandi sono raggiungibili da tastiera e hanno un'etichetta leggibile
  dagli screen reader; le entrate e le uscite non si distinguono solo per il colore.

### 4.7 Backup e persistenza (fase 3)

**Export JSON.** Scarica `fintrack-backup-AAAA-MM-GG.json` nello stesso formato usato su Drive
(`CLAUDE.md`, "Modello dei dati"), **compresi** i record eliminati.

**Import JSON.** Prima controlla l'intero file; poi chiede conferma: "Sostituirà tutti i dati
attuali. Vuoi prima esportarli?".

**Export CSV.** Per aprire i dati in Excel: solo i movimenti non eliminati.

**Promemoria.** Solo per chi non ha fatto l'accesso con Google.

**Storage persistente.** Dopo il primo salvataggio l'app chiede `navigator.storage.persist()`
e mostra l'esito nelle impostazioni.

- **CA-7.1** Export seguito da import dello stesso file su un browser vuoto riproduce esattamente
  gli stessi dati (stesso contenuto JSON).
- **CA-7.2** Un file oltre 10 MB, non JSON, con `versione` sconosciuta o con anche un solo record
  non valido (importo non intero, data non valida, tipo sconosciuto, categoria inesistente,
  campi in più o mancanti, stringhe troppo lunghe) viene rifiutato per intero, con i primi errori
  elencati, e i dati attuali restano invariati.
- **CA-7.3** Annullando la conferma i dati attuali restano invariati.
- **CA-7.4** Il CSV ha le colonne data, tipo, categoria, importo, descrizione. In italiano usa
  `;` come separatore e la virgola decimale e si apre correttamente in Excel con le lettere
  accentate (UTF-8 con BOM); in inglese usa `,` e il punto.
- **CA-7.5** Nel CSV una descrizione che inizia con `=`, `+`, `-` o `@` viene scritta con un
  apostrofo davanti (protezione dalle formule).
- **CA-7.6** Il promemoria compare in cima all'elenco se esiste almeno un movimento, non c'è
  accesso Google e l'ultimo export ha più di 30 giorni (o non è mai stato fatto). "Esporta ora"
  scarica il backup; "Più tardi" lo nasconde per 7 giorni.
- **CA-7.7** Le impostazioni mostrano la data dell'ultimo export e se lo storage è persistente.

### 4.8 Pubblicazione e pagina privacy (fase 4)

- **CA-8.1** Il sito è raggiungibile dall'indirizzo GitHub Pages della repository.
- **CA-8.2** `privacy.html` spiega, in italiano e inglese: dove sono i dati (browser e, se
  collegato, Google Drive dell'utente); che noi non li riceviamo; quale permesso Google viene
  chiesto (`drive.appdata`) e perché; che su Drive i dati sono leggibili da Google come gli altri
  file dell'utente; come cancellarli dal browser e da Drive (Drive → Impostazioni → Gestisci app →
  elimina i dati nascosti dell'app).
- **CA-8.3** Nella scheda Rete degli strumenti per sviluppatori, usando l'app senza accesso Google,
  tutte le richieste vanno solo all'origine del sito.

### 4.9 Accesso con Google e sincronizzazione (fase 5)

Facoltativo: l'app resta pienamente usabile senza. Regole tecniche in `CLAUDE.md`
("Sincronizzazione con Google Drive").

**Primo accesso con dati già presenti.** Se sia il dispositivo sia Drive hanno dati, l'app mostra
un riepilogo ("Su questo dispositivo: 42 movimenti. Sul tuo Google Drive: 120 movimenti.
Verranno uniti, nessun dato viene cancellato.") con "Unisci", "Annulla" e il link "Scarica prima
un backup". Se una delle due parti è vuota, i dati vengono copiati senza domande.

**Categorie doppie.** Dopo l'unione, due categorie non eliminate dello stesso tipo con lo stesso
nome (senza distinguere maiuscole) vengono fuse: resta la più vecchia (`creatoIl`, o in mancanza
l'`id` minore), i movimenti dell'altra vi vengono spostati e l'altra viene eliminata logicamente.

**Esci.** Revoca il token e chiede "Vuoi lasciare i dati su questo dispositivo?": "Lascia"
(predefinito) oppure "Cancella da questo dispositivo" (per i PC condivisi). I dati su Drive non
vengono toccati.

**Account diverso.** Se si accede con un account Google diverso dall'ultimo usato in quel browser,
l'app non unisce in automatico ma chiede se unire i dati locali o cancellarli prima.

- **CA-9.1** L'unica autorizzazione chiesta a Google è `drive.appdata`.
- **CA-9.2** Il token non compare mai in localStorage, IndexedDB, URL o console.
- **CA-9.3** Un movimento inserito sul PC compare sul telefono dopo "Sincronizza ora"
  (o all'apertura), e viceversa; lo stesso per modifiche ed eliminazioni.
- **CA-9.4** Se lo stesso movimento è modificato su due dispositivi, vince la modifica con
  `aggiornatoIl` più recente su entrambi.
- **CA-9.5** Dopo l'unione il numero di movimenti è la somma di quelli distinti per `id`;
  nessun movimento va perso.
- **CA-9.6** Con "Palestra" creata su due dispositivi, dopo l'unione esiste una sola "Palestra"
  con tutti i movimenti.
- **CA-9.7** Un file su Drive non valido non viene salvato in locale; l'app mostra un errore e
  i dati locali restano invariati.
- **CA-9.8** Le impostazioni mostrano lo stato: ultima sincronizzazione, errore, offline.
- **CA-9.9** "Esci" → "Cancella da questo dispositivo" lascia il browser senza dati dell'app;
  riaccedendo, i dati tornano da Drive.

### 4.10 App installabile e offline (fase 6)

- **CA-10.1** Su Android/Chrome e su iPhone/Safari l'app si può aggiungere alla schermata Home
  e si apre a schermo intero.
- **CA-10.2** In modalità aereo l'app installata si apre e permette di inserire, vedere e
  modificare i movimenti; con Google collegato la sincronizzazione riprende al ritorno online.
- **CA-10.3** Pubblicando una nuova versione, gli utenti la ricevono alla riapertura successiva
  senza perdere dati.

### 4.11 Filtri, ricerca e budget (fase 7)

**Filtri e ricerca nell'elenco.** Pannello con tipo, una o più categorie, intervallo di date e
ricerca nella descrizione. In cima numero di risultati e totale. Pulsante "Azzera filtri".
I filtri non vengono salvati.

- **CA-11.1** "caffe" trova "Caffè" e "CAFFÈ" (ricerca senza maiuscole né accenti).
- **CA-11.2** Il totale mostrato coincide con la somma dei risultati visibili.
- **CA-11.3** Chiudendo e riaprendo l'app i filtri sono azzerati.

**Budget per categoria** (deciso il 16/12/2026). Solo mensile e solo per le categorie di uscita:
nel modulo della categoria un campo facoltativo "Budget mensile" (stesse regole dell'importo,
vuoto = nessun budget); nell'elenco delle categorie "Budget 400,00 € al mese". Nelle Statistiche,
con il periodo Mese e le schede Uscite o Saldo, il blocco "Budget del mese": per ogni categoria
speso e budget, barra, percentuale e "restano …" oppure, se superato, barra rossa e "superato di …";
in cima "N budget superati". Nessuna notifica. Nuovo campo `budgetMensileCent` sulla categoria:
formato versione 2, con conversione automatica dei backup e dei file su Drive della versione 1.

- **CA-11.4** Con un budget di 20,00 € e 22,00 € spesi nel mese, la barra è rossa, compare
  "superato di 2,00 €" e in cima "1 budget superato".
- **CA-11.5** Un backup della versione 1 si importa ancora; le categorie risultano senza budget.

---

## 5. Privacy e sicurezza

Le regole complete sono in `CLAUDE.md` ("Sicurezza e privacy") e sono obbligatorie. In sintesi,
con il modo di verificarle:

| Requisito | Verifica |
|-----------|----------|
| Nessun server o database nostro; noi non riceviamo dati | CA-8.3; revisione del codice: nessuna `fetch` verso altri indirizzi |
| Ogni utente vede solo i propri dati | i dati stanno solo nel suo browser e nel suo Drive (`appDataFolder`, accessibile solo a questa app con il suo account) |
| Unico permesso Google: `drive.appdata` | CA-9.1 |
| Token solo in memoria | CA-9.2 |
| Mai `innerHTML`/`insertAdjacentHTML` con dati dell'utente | CA-2.5; ricerca nel codice di `innerHTML` prima di ogni PR |
| Content Security Policy in `index.html` (base di `CLAUDE.md`), niente script inline né `onclick` | nessun errore CSP in console usando tutte le funzioni |
| Nessuna richiesta a terzi: niente CDN, analytics, font esterni, tracker; librerie in `vendor/` | CA-8.3 |
| Validazione di tutto ciò che arriva da fuori (import, Drive) e di ogni movimento prima del salvataggio | CA-2.3, CA-7.2, CA-9.7; test automatici su `model.js` |
| Protezione dalle formule nel CSV | CA-7.5 |
| Nessun segreto o dato reale nella repository | revisione di ogni PR |
| Nessun altro sito Pages nell'organizzazione | regola di `CLAUDE.md` |
| Trasparenza verso l'utente | `privacy.html` (CA-8.2) e frase nel benvenuto (§4.1) |

Limite dichiarato: su Google Drive i dati sono protetti da noi e dagli altri utenti, ma non sono
cifrati con una password dell'utente, quindi Google può leggerli come gli altri file dell'utente.
Va scritto in `privacy.html`.

## 6. Fuori ambito e idee future

Nessuna delle voci seguenti fa parte delle fasi 1–7. Restano come **idee future**, da valutare
dopo la fase 7 con una nuova specifica:

- Movimenti ricorrenti (es. affitto mensile). Nel frattempo c'è "Duplica" (§4.2). Richiederanno
  una nuova tabella e quindi `versione: 2` con migrazione.
- Valute diverse dall'euro e conversioni.
- Conti o metodi di pagamento, etichette, allegati e foto degli scontrini.
- Collegamento alle banche, import di estratti conto, import da CSV.
- Condivisione dei dati tra persone diverse (conti di coppia o di famiglia).
- Consigli finanziari, investimenti, tasse, previsioni.
- App nei negozi Android/iOS (in fase 6 c'è il sito installabile).
- Blocco dell'app con PIN e cifratura dei dati con una password.
- Notifiche push.
- ⚠ Un nostro server, un nostro database, account con email e password.
- ⚠ Pubblicità, statistiche di utilizzo, tracciamento.

Le voci con ⚠ sono in contrasto con i principi di `CLAUDE.md` e con i requisiti 2, 6 e 7
(nessun server nostro, tutto gratuito senza server, nessuna richiesta a terzi): vedi §8.

## 7. Modifiche da fare a CLAUDE.md

Decise in questa sessione, da applicare con una PR separata:

1. Aggiungere `js/testi.js` (testi in italiano e inglese) alla struttura e citare la lingua inglese
   nei principi; i formati diventano `it-IT` o `en-GB` secondo la lingua.
2. Regola sui commit: mai su `main`, salvo richiesta esplicita di Alessandro nella sessione,
   anche per il codice dell'app.
3. Le impostazioni locali (lingua, benvenuto già visto, data dell'ultimo export, promemoria
   rimandato, ultimo account Google) vanno salvate tramite `storage.js` e **non** vengono
   sincronizzate. Va deciso dove (es. una tabella `impostazioni` in IndexedDB).
4. Aggiungere il riferimento a questa specifica (`SPEC.md`) come fonte dei dettagli funzionali
   (già previsto da `CLAUDE.md`).

## 8. Domande aperte

1. **Voci ⚠ delle idee future.** Server nostro / account email e pubblicità / statistiche d'uso /
   tracciamento contraddicono `CLAUDE.md` e i requisiti di privacy. Proposta: spostarle in un
   elenco "mai", oppure tenerle sapendo che richiederebbero di rivedere i principi del progetto.
   Da decidere insieme al socio.
2. ~~**Riconoscere l'account Google**~~ — proposta in fase 5: identificativo dell'utente da
   `about.get` (accetta il permesso `drive.appdata`); sul dispositivo solo la sua impronta SHA-256,
   l'email solo in memoria. In attesa di conferma.
3. ~~**Import con Google collegato**~~ — deciso il 16/12/2026: "sostituisce ovunque", con una
   seconda conferma (vedi `CLAUDE.md`, "Storage locale").
4. ~~**Budget per categoria**~~ — deciso il 16/12/2026: mensile, solo uscite, barra nelle
   Statistiche del mese, nessuna notifica (vedi §4.11).
5. ~~**Nome e visibilità della repository:**~~ — deciso il 16/12/2026: si tiene `fintrack`, resa
   pubblica, con Pages da `main`.
6. **Nomi tradotti delle categorie predefinite** (CA-3.8): come distinguere nel modello dei dati
   una categoria predefinita mai rinominata (nome tradotto in base alla lingua) da una rinominata
   (nome dell'utente). Proposta: per le predefinite non rinominate `nome` resta il nome italiano
   e l'app mostra la traduzione in base all'`id`; rinominandola si salva il nome scelto e un
   indicatore. Da decidere prima di implementare le categorie in fase 1, perché tocca il formato.
7. **Tavolozza dei 12 colori** e colori delle categorie predefinite: da fissare in fase 1,
   verificando che siano distinguibili tra loro e leggibili in tema chiaro e scuro.
