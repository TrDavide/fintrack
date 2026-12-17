# FinTrack — tracker personale di entrate e uscite

Web app statica, pubblicata con GitHub Pages, che chiunque abbia il link può usare
per registrare le proprie entrate e uscite con le loro categorie e vedere le statistiche
per giorno, settimana, mese, anno e categoria.

Principi fondamentali:
- **Local-first:** l'app funziona subito, senza account, salvando i dati nel browser (IndexedDB).
- **Sincronizzazione facoltativa con Google:** chi accede con il proprio account Google ritrova
  i dati su tutti i dispositivi. I dati vengono salvati nel **Google Drive dell'utente**, nella
  cartella nascosta riservata all'app (`appDataFolder`).
- **Nessun server nostro:** noi sviluppatori non riceviamo né conserviamo i dati degli utenti,
  e un utente non può vedere quelli di un altro.
- **Italiano e inglese:** interfaccia in italiano (predefinita) con la possibilità di passare
  all'inglese. Tutti i testi stanno in `js/testi.js`.

Nome dell'app: **FinTrack** (decisione del 17/12/2026, prima si chiamava Bilancio). I nomi interni
che l'utente non vede restano `bilancio` (database IndexedDB, file `bilancio.json` su Drive, prefisso
della cache `bilancio-`): cambiarli farebbe sparire i dati di chi usa già l'app.

Organizzazione GitHub: `project-moneytracking`, repository `fintrack` (pubblica, solo codice;
decisione del 16/12/2026). Sito: `https://project-moneytracking.github.io/fintrack/`,
pubblicato con GitHub Pages dal branch `main`.

## Stato del progetto

Fase attuale: **7 — rifiniture: filtri e budget** (ultima fase del piano).

1. Prototipo: inserimento dei movimenti, elenco, gestione categorie, salvataggio in IndexedDB
2. Statistiche e grafici per periodo e per categoria
3. Backup e persistenza: export/import del file JSON, export CSV, richiesta di storage persistente
4. Pubblicazione su GitHub Pages, con pagina sulla privacy
5. Sincronizzazione con Google Drive (accesso con Google facoltativo)
6. App installabile (PWA: manifest + service worker) e funzionamento offline
7. Rifiniture: filtri, budget per categoria

Aggiornare questa sezione quando si passa alla fase successiva.
I dettagli funzionali sono nella specifica (`SPEC.md`), quando esiste.

## Stack (deciso)

- HTML + CSS + JavaScript vanilla con moduli ES (`<script type="module">`).
  Nessun framework, nessun build step.
- IndexedDB tramite Dexie.js v4 per i dati nel browser.
- Stile tutto in `css/style.css`, senza librerie CSS (Pico CSS tolto il 17/12/2026 con il nuovo
  design). Tema "Giorno" chiaro e "Notte" scuro automatico (`prefers-color-scheme`), colori del logo:
  blu notte `#0f1b36`, gradiente `#19e38f` → `#2f7bf5`. Colori e misure sono variabili CSS in `:root`;
  `charts.js` legge `--colore-*`.
- Carattere Inter (variabile, sottoinsieme latin) copiato in `vendor/inter/`, licenza SIL OFL 1.1.
- Logo: `icone/icona.svg` (angoli arrotondati), `icona-maskable.svg` (Android), `icona-piena.svg`
  (iPhone, quadrato pieno), ridisegnati in SVG dal logo di Alessandro; i PNG si rigenerano con
  `strumenti/crea-icone.js`.
- Chart.js v4 per i grafici, nella versione `chart.umd.min.js` caricata come script classico
  (`<script src defer>`): la versione a moduli importa `@kurkle/color` per nome e senza build
  non si carica. Solo `charts.js` usa `window.Chart`.
- Niente libreria per le date (Day.js tolto il 16/12/2026: la sua versione a moduli non si carica
  senza build). Settimane ISO da lunedì a domenica, mesi e periodi sono funzioni pure in `stats.js`.
- Importi formattati con `Intl.NumberFormat` in `it-IT` o `en-GB` secondo la lingua, sempre in euro
  (`style: 'currency', currency: 'EUR', useGrouping: 'always'`). Tutto in `js/testi.js`.
- Fase 5: Google Identity Services (token model, `google.accounts.oauth2.initTokenClient`)
  e Drive API v3 chiamata con `fetch` (niente `gapi`).
- Le librerie sono copiate in `vendor/` (versioni annotate in `vendor/VERSIONI.md`).
  Unica eccezione: lo script di Google Identity Services, che va caricato da
  `https://accounts.google.com/gsi/client`.
- Chiedere prima di aggiungere una nuova libreria.

## Struttura

```
fintrack/
├── index.html
├── privacy.html       # dove finiscono i dati e come cancellarli
├── manifest.webmanifest # nome, colori e icone dell'app installabile
├── service-worker.js  # salva i file dell'app per l'uso offline (mai le richieste a Google)
├── .nojekyll          # Pages serve i file senza elaborarli
├── css/style.css
├── icone/             # icona dell'app: SVG e PNG (192, 512, maskable, apple-touch-icon)
├── js/
│   ├── main.js        # avvio e navigazione tra le schermate
│   ├── testi.js       # testi in italiano e inglese, formati di importi e date
│   ├── config.js      # Client ID OAuth (pubblico, non è un segreto)
│   ├── storage.js     # unico punto di accesso a IndexedDB
│   ├── model.js       # validazione di movimenti, categorie e file importati/scaricati
│   ├── stats.js       # calcoli (funzioni pure)
│   ├── charts.js      # grafici Chart.js
│   ├── backup.js      # export/import JSON, export CSV
│   ├── auth.js        # accesso con Google, token in memoria
│   ├── sync.js        # sincronizzazione con Google Drive (appDataFolder)
│   ├── merge.js       # unione dei dati tra dispositivi (funzioni pure)
│   ├── privacy.js     # privacy.html: mostra solo la lingua scelta (?lingua=it|en), "Chiudi" se aperta dall'app
│   ├── icone.js       # icone delle categorie predefinite (solo interfaccia)
│   ├── ui.js          # strumenti comuni dell'interfaccia (elementi, finestre, avvisi)
│   ├── ui-movimenti.js    # schermata Movimenti e modulo del movimento
│   ├── ui-categorie.js    # schermata Categorie
│   ├── ui-statistiche.js  # schermata Statistiche
│   ├── ui-backup.js       # export/import dall'interfaccia, promemoria, persistenza
│   ├── ui-impostazioni.js # Impostazioni, Benvenuto, lingua
│   └── ui-sincronizzazione.js # accesso Google, stato, riepilogo, Esci
├── vendor/            # librerie esterne copiate in locale
├── data/esempio.json  # solo dati INVENTATI, per sviluppo e test
├── test/              # test delle funzioni pure (node --test)
├── strumenti/         # prove nel browser (Chrome senza finestra, Google finto), solo per sviluppo
├── package.json       # solo per i test: nessuna dipendenza, nessun build
├── .gitignore         # include CLAUDE.local.md
└── README.md
```

## Modello dei dati

Database IndexedDB `bilancio`, tabelle Dexie:
`movimenti: 'id, data, tipo, categoriaId, aggiornatoIl'`, `categorie: 'id, tipo, aggiornatoIl'` e
`impostazioni: 'chiave'` (preferenze di questo dispositivo: lingua, benvenuto visto, ultimo export…;
non vanno nel backup e non si sincronizzano).

```json
{
  "versione": 2,
  "categorie": [
    {
      "id": "casa", "nome": "Casa e affitto", "tipo": "uscita", "colore": "#257de0",
      "rinominata": false, "budgetMensileCent": 40000, "creatoIl": "2026-12-16T11:08:00Z",
      "aggiornatoIl": "2026-12-16T11:08:00Z", "eliminato": false
    }
  ],
  "movimenti": [
    {
      "id": "uuid generato con crypto.randomUUID()",
      "data": "2026-12-16",
      "tipo": "uscita",
      "importoCent": 4550,
      "categoriaId": "casa",
      "descrizione": "Quota dicembre",
      "creatoIl": "2026-12-16T11:08:00Z",
      "aggiornatoIl": "2026-12-16T11:08:00Z",
      "eliminato": false
    }
  ]
}
```

Lo stesso formato si usa per il file di backup e per il file `bilancio.json` su Drive.

Regole:
- Importi sempre in **centesimi interi** (`importoCent`). Mai float per i soldi.
  La conversione in euro si fa solo per mostrarli.
- Date in formato ISO `AAAA-MM-GG`; nell'interfaccia si mostrano come `16/12/2026`.
  `creatoIl` e `aggiornatoIl` sono timestamp ISO in UTC.
- Ogni modifica aggiorna `aggiornatoIl`.
- **Eliminazione logica:** eliminare significa impostare `eliminato: true` e aggiornare
  `aggiornatoIl`, non cancellare il record. Serve perché gli altri dispositivi vengano a saperlo.
  Elenchi, statistiche ed export CSV ignorano i record eliminati.
- I movimenti puntano alla categoria con `categoriaId`, mai con il nome.
- Le categorie predefinite hanno `id` fissi (es. `casa`, `stipendio`). Finché `rinominata` è
  `false` il nome mostrato è la traduzione in `testi.js` (`nome` conserva quello italiano);
  quando l'utente cambia il nome si salva il suo e `rinominata` diventa `true`.
  Appena create hanno `creatoIl` e `aggiornatoIl` fissi (`2000-01-01T00:00:00.000Z`): sono identiche
  su ogni dispositivo e qualsiasi modifica dell'utente vince nell'unione con Drive.
- `tipo` vale solo `"entrata"` o `"uscita"`; una categoria ha lo stesso tipo dei suoi movimenti.
- `budgetMensileCent` (versione 2, fase 7): `null` oppure centesimi interi > 0, solo per le categorie
  di uscita. È un budget al mese: le Statistiche, con il periodo Mese, mostrano speso/budget.
- Versione 2 (16/12/2026): i file della versione 1 (backup e Drive) si convertono con `convertiFile`
  in `model.js` prima del controllo; IndexedDB passa alla versione 2 con `upgrade()` in `storage.js`.
- Una categoria usata da almeno un movimento non eliminato non si può eliminare.
- Se il formato cambia, aumentare `versione` e gestire la migrazione (Dexie `version().upgrade()`
  e conversione dei file vecchi in `backup.js` e `sync.js`).

## Storage locale

- Tutto l'accesso ai dati locali passa da `js/storage.js`; nessun altro modulo usa
  IndexedDB o localStorage.
  Funzioni: `elencaMovimenti()`, `aggiungiMovimento(m)`, `aggiornaMovimento(m)`,
  `eliminaMovimento(id)`, `elencaCategorie()`, `salvaCategoria(c)`, `eliminaCategoria(id)`,
  `esportaTutto()`, `sostituisciTutto(dati)`, `richiediPersistenza()`; inoltre
  `ripristinaMovimento(id)`, `creaCategorieIniziali()`, `spostaEdEliminaCategoria(daId, aId)`,
  `leggiImpostazione(chiave)`, `salvaImpostazione(chiave, valore)`; per la fase 5
  `unisciDati(remoto)`, `sostituisciOvunqueDati(dati, remoto)`, `svuotaDati()`, `cancellaTutto()`.
- `storage.js` valida ogni record con `model.js` prima di salvarlo.
- Dopo il primo salvataggio chiamare `navigator.storage.persist()` e mostrare l'esito
  nelle impostazioni.
- Senza accesso Google, l'app ricorda di fare un backup (es. ultimo export più vecchio di 30 giorni).
- L'import sostituisce tutti i dati: chiedere conferma e suggerire prima un export.
  Il file viene controllato per intero (`erroriFile` in `model.js`, max 10 MB): se anche un solo
  record non è valido si rifiuta tutto. `sostituisciTutto` lo ricontrolla prima di scrivere.
- Con Google collegato l'import "sostituisce ovunque" (decisione del 16/12/2026): dopo una seconda
  conferma, i record del file ricevono `aggiornatoIl` attuale e tutti gli altri conosciuti (locali e
  su Drive) vengono eliminati logicamente; poi si sincronizza, così vale anche sugli altri dispositivi.
- CSV per Excel: solo movimenti non eliminati, UTF-8 con BOM; in italiano `;` e virgola decimale,
  in inglese `,` e punto; uscite con il meno; testi che iniziano con `= + - @` preceduti da `'`.

## Sincronizzazione con Google Drive (fase 5)

- Accesso facoltativo: l'app resta pienamente usabile senza account.
- Scope OAuth: **solo** `https://www.googleapis.com/auth/drive.appdata`. Nessun altro scope:
  l'app non deve poter vedere gli altri file dell'utente.
- `auth.js`: token client di Google Identity Services. Il token d'accesso resta **solo in
  memoria** (mai in localStorage, IndexedDB, URL o log). Quando scade se ne chiede uno nuovo
  con `requestAccessToken()` partendo da un clic dell'utente. "Esci" revoca il token con
  `google.accounts.oauth2.revoke`.
- `sync.js`: un solo file `bilancio.json` in `appDataFolder`
  (cerca con `files.list?spaces=appDataFolder`, scarica con `alt=media`,
  crea o aggiorna con l'endpoint di upload).
- Algoritmo di sincronizzazione: scaricare il file remoto → validarlo con `model.js` →
  unirlo ai dati locali con `merge.js` → salvare il risultato in locale → caricarlo su Drive.
- `merge.js` (funzioni pure): unione per `id`; se lo stesso record esiste da entrambe le parti
  vince quello con `aggiornatoIl` più recente; le eliminazioni logiche si propagano come
  qualsiasi altra modifica.
- `merge.js` rende anche coerente il risultato: una categoria eliminata altrove ma usata da un
  movimento non eliminato torna attiva; le categorie doppie (stesso tipo e stesso campo `nome`,
  senza maiuscole) si fondono nella più vecchia (`creatoIl`, poi `id` minore).
- Al primo accesso su un dispositivo che ha già dati locali: unire, non sovrascrivere.
- Riconoscere l'account: `about?fields=user(permissionId,emailAddress)` (basta `drive.appdata`).
  Sul dispositivo si salva solo l'impronta SHA-256 di `permissionId` (`ultimoAccount`); l'email
  resta in memoria, solo per mostrarla.
- Sincronizzare dopo ogni salvataggio, al ritorno online, quando si torna sull'app (`visibilitychange`),
  ogni 2 minuti mentre è aperta e con il pulsante "Sincronizza ora" (decisione del 17/12/2026).
- Rinnovo al tocco: Google dà un token solo dopo un clic, quindi se il token manca o scade entro
  10 minuti lo si chiede al primo tocco qualsiasi nell'app (`rinnovaAlTocco`, in fase di cattura).
  Mai con una finestra di dialogo aperta o su "Esci"; se l'utente chiude la finestra di Google,
  niente più rinnovi automatici fino a "Sincronizza ora". `hint` = email in memoria.
- All'apertura, se l'utente è già collegato, il token non c'è più (è solo in memoria): l'app carica
  subito lo script di Google e mostra un avviso con "Sincronizza ora"; basta un tocco qualsiasi.
  Mostrare lo stato: ultima sincronizzazione, errori, offline.
- Client ID OAuth in `js/config.js`: è pubblico e può stare nel codice. Non esiste client secret.

## App installabile e offline (fase 6)

- `manifest.webmanifest` con `start_url` e `scope` relativi (`./`): il sito sta in `/fintrack/`.
- `service-worker.js` salva alla prima visita tutti i file elencati in `FILE` e li serve dalla
  cache; le richieste verso altre origini (Google) non le tocca mai e non le salva.
- `VERSIONE` è l'impronta dei file salvati: dopo ogni modifica ai file dell'app eseguire
  `npm run versione` (il test `test/service-worker.test.js` fallisce se ci si dimentica o se un
  file dell'app manca da `FILE`). Gli utenti ricevono la nuova versione alla riapertura successiva.
- Le cache hanno il prefisso `bilancio-` e si cancellano solo quelle: l'origine è condivisa.
- Le icone PNG si rigenerano dagli SVG con `node strumenti/crea-icone.js http://localhost:8123/`.

## Statistiche

- Tutte derivano da `raggruppa(movimenti, per, tipo)` in `stats.js`.
  Chiavi: giorno `AAAA-MM-GG`, settimana ISO `AAAA-Www`, mese `AAAA-MM`, anno `AAAA`,
  categoria `categoriaId`. Prima si filtra il periodo, poi si raggruppa.
- Saldo = entrate − uscite. Tutti i calcoli in centesimi.
- Le date restano stringhe `AAAA-MM-GG`; per contare i giorni si usa `Date` in UTC, mai l'ora
  locale, così il fuso orario non sposta le date.
- Ogni grafico ha accanto la tabella con gli stessi valori (accessibilità).
- Filtri dell'elenco (fase 7): `filtraMovimenti(movimenti, filtri)` in `stats.js` (tipo, categorie,
  date, ricerca senza maiuscole né accenti). I filtri restano solo in memoria.
- Budget: `avanzamentoBudget(movimenti, categorie, mese)` in `stats.js`.
- `stats.js`, `model.js` e `merge.js` contengono solo funzioni pure (niente DOM, niente
  storage, niente rete), così si possono testare in isolamento.

## Sicurezza e privacy (obbligatorio)

I dati sono finanziari e appartengono agli utenti. Chi controlla il codice pubblicato
controlla anche ciò che il codice fa con il token dell'utente: integrità del codice
e assenza di XSS sono la priorità.

- Il testo inserito dall'utente va nel DOM solo con `textContent` o creando nodi.
  Mai `innerHTML`, `insertAdjacentHTML` o template string con dati dell'utente.
- `index.html` contiene una Content Security Policy in un tag `<meta http-equiv>`, con base
  `default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'`.
  Dalla fase 5 si aggiungono solo le origini Google necessarie: quelle indicate dalla guida
  "Content Security Policy" di Google Identity Services (`script-src` …`/gsi/client`,
  `style-src` …`/gsi/style`, `frame-src` e `connect-src` `https://accounts.google.com/gsi/`)
  e `https://www.googleapis.com` in `connect-src`; in `connect-src` anche
  `https://oauth2.googleapis.com`, che lo script di Google usa per la revoca del token in "Esci"
  (approvato il 16/12/2026). Niente script inline e niente attributi `onclick`. Se la CSP blocca
  qualcosa, correggere il codice; non allargare la CSP senza chiedere.
- Nessuna richiesta di rete verso terzi oltre a Google (solo per chi ha fatto l'accesso):
  niente CDN, analytics, font esterni o tracker.
- Tutto ciò che arriva da fuori (file importato, file scaricato da Drive) è input non fidato:
  validarlo con `model.js` prima di salvarlo.
- Validare ogni movimento prima di salvarlo: data valida, importo intero maggiore di zero,
  tipo ammesso, categoria esistente.
- Nessun segreto o dato reale nella repository.
- Tutti i siti Pages dell'organizzazione condividono l'origine `project-moneytracking.github.io`
  e quindi lo stesso spazio del browser: non pubblicare altri siti Pages in questa organizzazione.
- Lo script di Google Identity Services si carica solo quando l'utente sceglie di accedere
  (o è già collegato), così chi non usa Google non manda nessuna richiesta a Google.
- `privacy.html` (italiano e inglese; i link dell'app aggiungono `?lingua=…&da=app` e `js/privacy.js` mostra
  solo quella lingua). Dall'app si apre in una nuova scheda (`target="_blank"`), perché uscire dalla pagina
  farebbe perdere il token, che è solo in memoria; con `da=app` "Torna" diventa "Chiudi" e chiude la
  scheda (decisione del 17/12/2026). Spiega: dove sono i dati (browser e, se collegato, Google Drive dell'utente),
  che noi non li riceviamo, quale permesso Google viene chiesto, come cancellarli
  (Drive → Impostazioni → Gestisci app → elimina i dati nascosti dell'app).

## Come lavorare

- Avvio in locale: Live Server di VS Code, oppure `npx serve .` o `python3 -m http.server`.
  Non aprire `index.html` con un doppio clic: con `file://` i moduli ES non si caricano.
  Per provare l'accesso Google in locale, l'indirizzo locale (es. `http://localhost:5500`)
  deve essere tra le origini autorizzate del Client ID.
- Test delle funzioni pure: `npm test` (oppure `node --test "test/*.test.js"`), nessuna dipendenza.
- Prova nel browser con i criteri di `SPEC.md`: avviare il server (`python3 -m http.server 8123`)
  e poi `node strumenti/prova-browser.js http://localhost:8123/ screenshot` (serve Chrome).
  Sincronizzazione (due browser, Google e Drive finti, nessun account vero):
  `node strumenti/prova-sincronizzazione.js http://localhost:8123/ screenshot`.
  Offline e installazione (avvia da sé un server sulla porta 8124):
  `node strumenti/prova-offline.js screenshot`.
- Prima di ogni sessione: `git pull`.
- Ogni attività su un branch dedicato (`feat/...`, `fix/...`). Mai commit diretti su `main`,
  salvo richiesta esplicita di Alessandro nella sessione (anche per il codice dell'app).
- Commit piccoli, messaggi in italiano all'imperativo (es. "Aggiungi grafico per categoria").
- Ogni modifica arriva su `main` con una Pull Request approvata dall'altro socio.
- Una funzionalità alla volta, verificata nel browser prima di passare alla successiva.

## Convenzioni di codice

- Interfaccia, nomi di variabili e funzioni, commenti: in italiano.
- `const` e `let`, mai `var`. Niente variabili globali: solo moduli.
- Funzioni brevi, con un solo compito.
- Formattazione con Prettier (impostazioni predefinite).
