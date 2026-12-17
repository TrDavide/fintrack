# FinTrack

Tracker personale di entrate e uscite: un sito statico, gratuito, senza server. I dati restano
nel browser di chi lo usa (IndexedDB) e, se l'utente accede con Google, nel suo Google Drive.

- Specifica funzionale: [`SPEC.md`](SPEC.md)
- Decisioni tecniche e regole di lavoro: [`CLAUDE.md`](CLAUDE.md)

## Provarlo in locale

I moduli ES non funzionano aprendo `index.html` con un doppio clic: serve un piccolo server.

```sh
python3 -m http.server 8123
# poi aprire http://localhost:8123/
```

(oppure Live Server di VS Code, o `npx serve .`)

## Test

```sh
npm test                                   # funzioni pure, con il test runner di Node
python3 -m http.server 8123 &              # in un altro terminale
node strumenti/prova-browser.js http://localhost:8123/ screenshot   # prova in Chrome
node strumenti/prova-sincronizzazione.js http://localhost:8123/ screenshot   # Google Drive finto
node strumenti/prova-offline.js screenshot   # app installabile e senza rete
npm run versione                           # dopo ogni modifica ai file dell'app
```

Sito pubblicato: https://project-moneytracking.github.io/fintrack/

La prova nel browser segue i criteri di accettazione di `SPEC.md`, salva gli screenshot nella
cartella indicata e controlla che non ci siano errori in console, violazioni della CSP o
richieste verso altre origini.

## Autori
Nappi Alessandro,
Trucci Davide
