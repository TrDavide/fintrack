// Tutti i testi dell'interfaccia, in italiano e in inglese, e la formattazione
// di importi e date secondo la lingua scelta. Nessun altro modulo contiene testi.

import { ePredefinita } from "./model.js";

export const LINGUE = ["it", "en"];
export const LINGUA_PREDEFINITA = "it";

const LOCALE = { it: "it-IT", en: "en-GB" };

const TESTI = {
  it: {
    "app.titolo": "Bilancio",
    "app.chiudi": "Chiudi",
    "errore.avvio":
      "Impossibile aprire il database del browser. Se stai usando la navigazione privata, prova con una finestra normale.",
    "errore.salvataggio": "Impossibile salvare. Riprova.",
    "errore.lettura": "Impossibile leggere i dati. Riprova.",

    "nav.principale": "Navigazione principale",
    "nav.movimenti": "Movimenti",
    "nav.statistiche": "Statistiche",
    "nav.categorie": "Categorie",
    "nav.impostazioni": "Impostazioni",

    "benvenuto.titolo": "Benvenuto in Bilancio",
    "benvenuto.testo":
      "Registra entrate e uscite, organizzale per categoria e guarda dove vanno i tuoi soldi.",
    "benvenuto.privacy":
      "I tuoi dati restano in questo browser: noi non li vediamo.",
    "benvenuto.link-privacy": "Come trattiamo i dati",
    "benvenuto.inizia": "Inizia",

    "lingua.etichetta": "Lingua",
    "lingua.it": "Italiano",
    "lingua.en": "English",

    "riepilogo.titolo": "Riepilogo del mese",
    "riepilogo.entrate": "Entrate",
    "riepilogo.uscite": "Uscite",
    "riepilogo.saldo": "Saldo",

    "movimenti.titolo": "Movimenti",
    "movimenti.mese-precedente": "Mese precedente",
    "movimenti.mese-successivo": "Mese successivo",
    "movimenti.vuoto": "Tocca + per aggiungere il tuo primo movimento",
    "movimenti.vuoto-mese": "Nessun movimento in questo mese.",
    "filtri.titolo": "Filtri e ricerca",
    "filtri.cerca": "Cerca nella descrizione",
    "filtri.tipo": "Tipo",
    "filtri.tutti": "Entrate e uscite",
    "filtri.uscite": "Solo uscite",
    "filtri.entrate": "Solo entrate",
    "filtri.da": "Dal",
    "filtri.a": "Al",
    "filtri.categorie": "Categorie",
    "filtri.azzera": "Azzera filtri",
    "filtri.risultati.one": "1 risultato",
    "filtri.risultati.other": "{n} risultati",
    "filtri.totale": "Totale {totale}",
    "filtri.nessuno": "Nessun movimento corrisponde ai filtri.",
    "movimenti.aggiungi": "Aggiungi movimento",
    "movimenti.apri": "Modifica: {categoria}, {importo}",

    "tipo.uscita": "Uscita",
    "tipo.entrata": "Entrata",

    "modulo.titolo-nuovo": "Nuovo movimento",
    "modulo.titolo-modifica": "Modifica movimento",
    "modulo.tipo": "Tipo",
    "modulo.importo": "Importo (€)",
    "modulo.data": "Data",
    "modulo.categoria": "Categoria",
    "modulo.scegli-categoria": "Scegli una categoria",
    "modulo.descrizione": "Descrizione (facoltativa)",
    "modulo.salva": "Salva",
    "modulo.annulla": "Annulla",
    "modulo.elimina": "Elimina",
    "modulo.duplica": "Duplica",

    "importo.vuoto": "Inserisci un importo.",
    "importo.formato":
      "Scrivi l'importo come 45,50: al massimo 2 decimali, senza punti delle migliaia.",
    "importo.zero": "L'importo deve essere maggiore di zero.",
    "importo.troppo": "L'importo massimo è 9.999.999,99 €.",
    "data.non-valida": "Inserisci una data valida.",
    "data.fuori-intervallo": "La data deve essere tra il {min} e il {max}.",
    "categoria.mancante": "Scegli una categoria.",
    "categoria.tipo-diverso": "Scegli una categoria.",
    "descrizione.non-valida": "Descrizione non valida.",
    "descrizione.troppo-lunga": "Al massimo 200 caratteri.",
    "tipo.non-valido": "Scegli entrata o uscita.",
    "nome.vuoto": "Inserisci un nome.",
    "nome.troppo-lungo": "Al massimo 30 caratteri.",
    "nome.doppio": "Esiste già una categoria con questo nome.",
    "colore.non-valido": "Scegli un colore.",

    "avviso.salvato": "Movimento salvato",
    "avviso.eliminato": "Movimento eliminato",
    "avviso.annulla": "Annulla",
    "avviso.categoria-salvata": "Categoria salvata",
    "avviso.categoria-eliminata": "Categoria eliminata",

    "categorie.titolo": "Categorie",
    "categorie.uscite": "Uscite",
    "categorie.entrate": "Entrate",
    "categorie.aggiungi-uscita": "Aggiungi categoria di uscita",
    "categorie.aggiungi-entrata": "Aggiungi categoria di entrata",
    "categorie.modifica": "Modifica {nome}",

    "modulo-cat.titolo-nuova": "Nuova categoria",
    "modulo-cat.titolo-modifica": "Modifica categoria",
    "modulo-cat.nome": "Nome",
    "modulo-cat.colore": "Colore",
    "modulo-cat.budget": "Budget mensile (facoltativo)",
    "modulo-cat.budget-aiuto":
      "Quanto pensi di spendere al mese in questa categoria. Lascia vuoto per non avere un budget.",
    "categorie.budget": "Budget {importo} al mese",
    "budget.titolo": "Budget del mese",
    "budget.speso": "{speso} di {budget}",
    "budget.restano": "restano {importo}",
    "budget.superato-di": "superato di {importo}",
    "budget.superati.one": "1 budget superato",
    "budget.superati.other": "{n} budget superati",
    "budget.non-valido": "budget mensile non valido.",
    "budget.solo-uscite":
      "Il budget si può dare solo alle categorie di uscita.",
    "modulo-cat.tipo": "Tipo",
    "modulo-cat.tipo-fisso":
      "Il tipo di una categoria esistente non si può cambiare.",
    "modulo-cat.elimina": "Elimina categoria",

    "elimina-cat.titolo": "Eliminare «{nome}»?",
    "elimina-cat.testo": "La categoria non è usata da nessun movimento.",
    "elimina-cat.usata.one": "Usata da 1 movimento.",
    "elimina-cat.usata.other": "Usata da {n} movimenti.",
    "elimina-cat.sposta-in": "Per eliminarla, sposta i movimenti in:",
    "elimina-cat.sposta": "Sposta ed elimina",
    "elimina-cat.ultima":
      "È l'ultima categoria di questo tipo: non si può eliminare.",
    "elimina-cat.conferma": "Elimina",

    "colore.1": "Blu",
    "colore.2": "Arancio",
    "colore.3": "Acqua",
    "colore.4": "Giallo",
    "colore.5": "Magenta",
    "colore.6": "Verde",
    "colore.7": "Viola",
    "colore.8": "Rosso",
    "colore.9": "Marrone",
    "colore.10": "Ardesia",
    "colore.11": "Lampone",
    "colore.12": "Grigio",

    "statistiche.titolo": "Statistiche",
    "statistiche.periodo": "Periodo",
    "statistiche.vista": "Cosa mostrare",
    "statistiche.precedente": "Periodo precedente",
    "statistiche.successivo": "Periodo successivo",
    "statistiche.dal": "Dal",
    "statistiche.al": "Al",
    "statistiche.ultimi-3": "Ultimi 3 mesi",
    "statistiche.ultimi-12": "Ultimi 12 mesi",
    "statistiche.errore-periodo":
      "La data di fine deve essere uguale o successiva a quella di inizio.",
    "statistiche.vuoto": "Nessun movimento in questo periodo",
    "statistiche.andamento": "Andamento nel tempo",
    "statistiche.ripartizione": "Per categoria",
    "statistiche.totali": "Totali",
    "statistiche.descrizione-andamento":
      "Grafico a barre dell'andamento: i valori sono nella tabella Totali.",
    "statistiche.descrizione-ripartizione":
      "Grafico a barre per categoria: i valori sono nella tabella Totali.",
    "tabella.categoria": "Categoria",
    "tabella.totale": "Totale",
    "tabella.percentuale": "%",
    "tabella.numero": "Movimenti",
    "tabella.voce": "Voce",
    "tabella.importo": "Importo",
    "tabella.totale-riga": "Totale",
    "periodo.giorno": "Giorno",
    "periodo.settimana": "Settimana",
    "periodo.mese": "Mese",
    "periodo.anno": "Anno",
    "periodo.personalizzato": "Personalizzato",

    "impostazioni.titolo": "Impostazioni",
    "impostazioni.lingua-aiuto": "La scelta vale solo su questo dispositivo.",

    "backup.titolo": "Backup",
    "backup.spiegazione":
      "Salva una copia di tutti i tuoi dati in un file. Potrai reimportarla qui o su un altro dispositivo.",
    "backup.esporta": "Esporta backup",
    "backup.esporta-csv": "Esporta per Excel (CSV)",
    "backup.importa": "Importa backup",
    "backup.ultimo": "Ultimo backup: {data}.",
    "backup.mai": "Non hai ancora fatto un backup.",
    "backup.esportato": "Backup scaricato",
    "backup.csv-esportato": "File CSV scaricato",
    "backup.importato": "Dati importati",
    "backup.conferma-titolo": "Sostituire tutti i dati?",
    "backup.conferma-testo":
      "I dati attuali ({attuali}) verranno sostituiti da quelli del file ({nuovi}). Ti consigliamo di esportare prima i dati attuali.",
    "backup.conta.one": "1 movimento",
    "backup.conta.other": "{n} movimenti",
    "backup.esporta-prima": "Esporta prima",
    "backup.sostituisci": "Sostituisci",
    "backup.ovunque-titolo": "Sostituire anche su Google Drive?",
    "backup.ovunque-testo":
      "Sei collegato a Google: i dati del file sostituiranno anche quelli sul tuo Google Drive e, alla prossima sincronizzazione, quelli degli altri dispositivi. Tutto ciò che non è nel file verrà eliminato ovunque.",
    "backup.sostituisci-ovunque": "Sostituisci ovunque",
    "backup.errori-titolo": "Il file non è stato importato:",
    "backup.altri-errori": "… e altri {n} errori.",
    "import.dove.file": "File",
    "import.dove.categoria": "Categoria n. {n}",
    "import.dove.movimento": "Movimento n. {n}",
    "file.non-json": "non è un file JSON valido.",
    "file.non-valido": "non è un backup di Bilancio.",
    "file.versione": "è di una versione che questa app non conosce.",
    "file.troppo-grande": "supera i 10 MB.",
    "file.illeggibile": "non si riesce a leggere.",
    "file.senza-categorie":
      "deve contenere almeno una categoria di entrata e una di uscita.",
    "campi.in-piu": "contiene campi sconosciuti.",
    "id.mancante": "identificativo mancante o non valido.",
    "id.doppio": "identificativo ripetuto.",
    "timestamp.non-valido": "date di creazione o modifica non valide.",
    "eliminato.non-valido": "campo «eliminato» non valido.",
    "rinominata.non-valida": "campo «rinominata» non valido.",
    "nome.non-valido": "nome mancante o troppo lungo.",
    "movimento.non-valido": "non è un movimento.",
    "categoria.non-valida": "non è una categoria.",
    "promemoria.testo":
      "È da un po' che non salvi una copia dei tuoi dati. Se il browser li cancella, un backup ti permette di recuperarli.",
    "promemoria.esporta": "Esporta ora",
    "promemoria.dopo": "Più tardi",
    "google.titolo": "Sincronizzazione con Google Drive",
    "google.spiegazione":
      "Facoltativa: accedendo con Google ritrovi gli stessi dati su tutti i tuoi dispositivi. Vengono salvati nel tuo Google Drive, in una cartella nascosta che solo questa app può leggere.",
    "google.non-configurato":
      "L'accesso con Google non è ancora disponibile in questa versione dell'app.",
    "google.accedi": "Accedi con Google",
    "google.sincronizza": "Sincronizza ora",
    "google.esci": "Esci",
    "google.account": "Collegato come {email}",
    "google.account-senza-email": "Collegato a Google Drive",
    "google.stato.mai": "Non ancora sincronizzato.",
    "google.stato.ok": "Ultima sincronizzazione: {quando}.",
    "google.stato.in-corso": "Sincronizzazione in corso…",
    "google.stato.offline":
      "Sei offline: i dati si sincronizzeranno al ritorno della connessione.",
    "google.stato.serve-accesso":
      "Premi «Sincronizza ora» per ricollegarti a Google.",
    "google.errore.token":
      "Google ha chiesto un nuovo accesso: premi «Sincronizza ora».",
    "google.errore.rete":
      "Sincronizzazione non riuscita: controlla la connessione.",
    "google.errore.drive":
      "Sincronizzazione non riuscita: Google Drive ha risposto con un errore. Riprova più tardi.",
    "google.errore.file-non-valido":
      "Il file su Google Drive non è valido: non è stato usato e i dati di questo dispositivo sono invariati.",
    "google.errore.conflitto":
      "Un altro dispositivo sta sincronizzando: riprova tra poco.",
    "google.errore.dati":
      "Sincronizzazione non riuscita: l'unione ha prodotto dati non validi. I dati di questo dispositivo sono invariati.",
    "google.errore.accesso": "Accesso con Google non riuscito o annullato.",
    "google.errore.script":
      "Non riesco a contattare Google. Controlla la connessione e riprova.",
    "google.errore.permesso":
      "Senza il permesso per la cartella dell'app la sincronizzazione non può funzionare.",
    "google.avviso-apertura": "Tocca per sincronizzare con Google Drive",
    "google.avviso-continua": "Google è pronto: tocca per continuare",
    "google.avviso-riprova": "Google è pronto: ripeti l'operazione",
    "google.continua": "Continua",
    "google.sincronizzato": "Dati sincronizzati",
    "google.riepilogo-titolo": "Unire i dati?",
    "google.riepilogo-testo":
      "Su questo dispositivo: {locali}. Sul tuo Google Drive: {remoti}. Verranno uniti, nessun dato viene cancellato.",
    "google.unisci": "Unisci",
    "google.scarica-backup": "Scarica prima un backup",
    "google.account-diverso-titolo": "Account Google diverso",
    "google.account-diverso-testo":
      "I dati di questo dispositivo ({locali}) sono stati sincronizzati con un altro account Google. Vuoi unirli a quelli di questo account o cancellarli prima?",
    "google.cancella-prima": "Cancella prima",
    "google.esci-titolo": "Uscire da Google?",
    "google.esci-testo":
      "Vuoi lasciare i dati su questo dispositivo? I dati sul tuo Google Drive non vengono toccati.",
    "google.lascia": "Lascia",
    "google.cancella-dispositivo": "Cancella da questo dispositivo",
    "google.non-salvate-titolo": "Dati non ancora su Google Drive",
    "google.non-salvate-testo":
      "Non è stato possibile controllare che tutti i dati di questo dispositivo siano su Google Drive (sei offline, l'accesso è scaduto o Google non risponde). Se li cancelli ora, le modifiche non sincronizzate andranno perse.",
    "google.cancella-comunque": "Cancella comunque",
    "google.uscito": "Sei uscito da Google",
    "google.import-offline":
      "Sei offline: con Google collegato l'import si può fare solo con la connessione.",
    "google.errore.account":
      "Hai scelto un account Google diverso da quello collegato: operazione annullata. Premi «Sincronizza ora».",
    "privacy.titolo": "Privacy",
    "privacy.testo":
      "I tuoi dati restano nel browser e, se accedi con Google, nel tuo Google Drive. Noi non li vediamo.",
    "privacy.link": "Dove finiscono i dati e come cancellarli",
    "persistenza.titolo": "Salvataggio nel browser",
    "persistenza.attiva":
      "Protetto: il browser non cancellerà i dati per liberare spazio.",
    "persistenza.non-attiva":
      "Non protetto: se lo spazio scarseggia il browser potrebbe cancellare i dati. Fai backup regolari.",
    "persistenza.non-supportata":
      "Questo browser non permette di proteggere i dati: fai backup regolari.",
    "csv.data": "Data",
    "csv.tipo": "Tipo",
    "csv.categoria": "Categoria",
    "csv.importo": "Importo (€)",
    "csv.descrizione": "Descrizione",

    "categoria.casa": "Casa e affitto",
    "categoria.bollette": "Bollette",
    "categoria.spesa": "Spesa alimentare",
    "categoria.trasporti": "Trasporti",
    "categoria.ristoranti": "Ristoranti e bar",
    "categoria.salute": "Salute",
    "categoria.svago": "Svago",
    "categoria.abbigliamento": "Abbigliamento",
    "categoria.regali": "Regali",
    "categoria.altro-uscita": "Altro",
    "categoria.stipendio": "Stipendio",
    "categoria.rimborsi": "Rimborsi",
    "categoria.regali-ricevuti": "Regali ricevuti",
    "categoria.vendite": "Vendite",
    "categoria.altro-entrata": "Altro",
  },

  en: {
    "app.titolo": "Bilancio",
    "app.chiudi": "Close",
    "errore.avvio":
      "Unable to open the browser database. If you are in private browsing, try a normal window.",
    "errore.salvataggio": "Unable to save. Please try again.",
    "errore.lettura": "Unable to read the data. Please try again.",

    "nav.principale": "Main navigation",
    "nav.movimenti": "Transactions",
    "nav.statistiche": "Statistics",
    "nav.categorie": "Categories",
    "nav.impostazioni": "Settings",

    "benvenuto.titolo": "Welcome to Bilancio",
    "benvenuto.testo":
      "Record income and expenses, organise them by category and see where your money goes.",
    "benvenuto.privacy": "Your data stays in this browser: we never see it.",
    "benvenuto.link-privacy": "How we handle your data",
    "benvenuto.inizia": "Get started",

    "lingua.etichetta": "Language",
    "lingua.it": "Italiano",
    "lingua.en": "English",

    "riepilogo.titolo": "Month summary",
    "riepilogo.entrate": "Income",
    "riepilogo.uscite": "Expenses",
    "riepilogo.saldo": "Balance",

    "movimenti.titolo": "Transactions",
    "movimenti.mese-precedente": "Previous month",
    "movimenti.mese-successivo": "Next month",
    "movimenti.vuoto": "Tap + to add your first transaction",
    "movimenti.vuoto-mese": "No transactions this month.",
    "filtri.titolo": "Filters and search",
    "filtri.cerca": "Search in description",
    "filtri.tipo": "Type",
    "filtri.tutti": "Income and expenses",
    "filtri.uscite": "Expenses only",
    "filtri.entrate": "Income only",
    "filtri.da": "From",
    "filtri.a": "To",
    "filtri.categorie": "Categories",
    "filtri.azzera": "Clear filters",
    "filtri.risultati.one": "1 result",
    "filtri.risultati.other": "{n} results",
    "filtri.totale": "Total {totale}",
    "filtri.nessuno": "No transactions match the filters.",
    "movimenti.aggiungi": "Add transaction",
    "movimenti.apri": "Edit: {categoria}, {importo}",

    "tipo.uscita": "Expense",
    "tipo.entrata": "Income",

    "modulo.titolo-nuovo": "New transaction",
    "modulo.titolo-modifica": "Edit transaction",
    "modulo.tipo": "Type",
    "modulo.importo": "Amount (€)",
    "modulo.data": "Date",
    "modulo.categoria": "Category",
    "modulo.scegli-categoria": "Choose a category",
    "modulo.descrizione": "Description (optional)",
    "modulo.salva": "Save",
    "modulo.annulla": "Cancel",
    "modulo.elimina": "Delete",
    "modulo.duplica": "Duplicate",

    "importo.vuoto": "Enter an amount.",
    "importo.formato":
      "Write the amount like 45.50: at most 2 decimals, no thousands separators.",
    "importo.zero": "The amount must be greater than zero.",
    "importo.troppo": "The maximum amount is €9,999,999.99.",
    "data.non-valida": "Enter a valid date.",
    "data.fuori-intervallo": "The date must be between {min} and {max}.",
    "categoria.mancante": "Choose a category.",
    "categoria.tipo-diverso": "Choose a category.",
    "descrizione.non-valida": "Invalid description.",
    "descrizione.troppo-lunga": "At most 200 characters.",
    "tipo.non-valido": "Choose income or expense.",
    "nome.vuoto": "Enter a name.",
    "nome.troppo-lungo": "At most 30 characters.",
    "nome.doppio": "A category with this name already exists.",
    "colore.non-valido": "Choose a colour.",

    "avviso.salvato": "Transaction saved",
    "avviso.eliminato": "Transaction deleted",
    "avviso.annulla": "Undo",
    "avviso.categoria-salvata": "Category saved",
    "avviso.categoria-eliminata": "Category deleted",

    "categorie.titolo": "Categories",
    "categorie.uscite": "Expenses",
    "categorie.entrate": "Income",
    "categorie.aggiungi-uscita": "Add expense category",
    "categorie.aggiungi-entrata": "Add income category",
    "categorie.modifica": "Edit {nome}",

    "modulo-cat.titolo-nuova": "New category",
    "modulo-cat.titolo-modifica": "Edit category",
    "modulo-cat.nome": "Name",
    "modulo-cat.colore": "Colour",
    "modulo-cat.budget": "Monthly budget (optional)",
    "modulo-cat.budget-aiuto":
      "How much you plan to spend per month in this category. Leave empty for no budget.",
    "categorie.budget": "Budget {importo} per month",
    "budget.titolo": "This month's budget",
    "budget.speso": "{speso} of {budget}",
    "budget.restano": "{importo} left",
    "budget.superato-di": "over by {importo}",
    "budget.superati.one": "1 budget exceeded",
    "budget.superati.other": "{n} budgets exceeded",
    "budget.non-valido": "invalid monthly budget.",
    "budget.solo-uscite": "Only expense categories can have a budget.",
    "modulo-cat.tipo": "Type",
    "modulo-cat.tipo-fisso":
      "The type of an existing category cannot be changed.",
    "modulo-cat.elimina": "Delete category",

    "elimina-cat.titolo": "Delete “{nome}”?",
    "elimina-cat.testo": "No transaction uses this category.",
    "elimina-cat.usata.one": "Used by 1 transaction.",
    "elimina-cat.usata.other": "Used by {n} transactions.",
    "elimina-cat.sposta-in": "To delete it, move the transactions to:",
    "elimina-cat.sposta": "Move and delete",
    "elimina-cat.ultima":
      "This is the last category of this type: it cannot be deleted.",
    "elimina-cat.conferma": "Delete",

    "colore.1": "Blue",
    "colore.2": "Orange",
    "colore.3": "Aqua",
    "colore.4": "Yellow",
    "colore.5": "Magenta",
    "colore.6": "Green",
    "colore.7": "Violet",
    "colore.8": "Red",
    "colore.9": "Brown",
    "colore.10": "Slate",
    "colore.11": "Raspberry",
    "colore.12": "Grey",

    "statistiche.titolo": "Statistics",
    "statistiche.periodo": "Period",
    "statistiche.vista": "What to show",
    "statistiche.precedente": "Previous period",
    "statistiche.successivo": "Next period",
    "statistiche.dal": "From",
    "statistiche.al": "To",
    "statistiche.ultimi-3": "Last 3 months",
    "statistiche.ultimi-12": "Last 12 months",
    "statistiche.errore-periodo":
      "The end date must be the same as or after the start date.",
    "statistiche.vuoto": "No transactions in this period",
    "statistiche.andamento": "Over time",
    "statistiche.ripartizione": "By category",
    "statistiche.totali": "Totals",
    "statistiche.descrizione-andamento":
      "Bar chart over time: the values are in the Totals table.",
    "statistiche.descrizione-ripartizione":
      "Bar chart by category: the values are in the Totals table.",
    "tabella.categoria": "Category",
    "tabella.totale": "Total",
    "tabella.percentuale": "%",
    "tabella.numero": "Transactions",
    "tabella.voce": "Item",
    "tabella.importo": "Amount",
    "tabella.totale-riga": "Total",
    "periodo.giorno": "Day",
    "periodo.settimana": "Week",
    "periodo.mese": "Month",
    "periodo.anno": "Year",
    "periodo.personalizzato": "Custom",

    "impostazioni.titolo": "Settings",
    "impostazioni.lingua-aiuto": "This choice applies to this device only.",

    "backup.titolo": "Backup",
    "backup.spiegazione":
      "Save a copy of all your data to a file. You can import it again here or on another device.",
    "backup.esporta": "Export backup",
    "backup.esporta-csv": "Export for Excel (CSV)",
    "backup.importa": "Import backup",
    "backup.ultimo": "Last backup: {data}.",
    "backup.mai": "You have not made a backup yet.",
    "backup.esportato": "Backup downloaded",
    "backup.csv-esportato": "CSV file downloaded",
    "backup.importato": "Data imported",
    "backup.conferma-titolo": "Replace all data?",
    "backup.conferma-testo":
      "Your current data ({attuali}) will be replaced by the data in the file ({nuovi}). We recommend exporting your current data first.",
    "backup.conta.one": "1 transaction",
    "backup.conta.other": "{n} transactions",
    "backup.esporta-prima": "Export first",
    "backup.sostituisci": "Replace",
    "backup.ovunque-titolo": "Replace on Google Drive too?",
    "backup.ovunque-testo":
      "You are connected to Google: the file's data will also replace the data on your Google Drive and, at the next sync, on your other devices. Everything that is not in the file will be deleted everywhere.",
    "backup.sostituisci-ovunque": "Replace everywhere",
    "backup.errori-titolo": "The file was not imported:",
    "backup.altri-errori": "… and {n} more errors.",
    "import.dove.file": "File",
    "import.dove.categoria": "Category no. {n}",
    "import.dove.movimento": "Transaction no. {n}",
    "file.non-json": "is not a valid JSON file.",
    "file.non-valido": "is not a Bilancio backup.",
    "file.versione": "comes from a version this app does not know.",
    "file.troppo-grande": "is larger than 10 MB.",
    "file.illeggibile": "cannot be read.",
    "file.senza-categorie":
      "must contain at least one income and one expense category.",
    "campi.in-piu": "contains unknown fields.",
    "id.mancante": "missing or invalid identifier.",
    "id.doppio": "repeated identifier.",
    "timestamp.non-valido": "invalid creation or modification dates.",
    "eliminato.non-valido": "invalid “deleted” field.",
    "rinominata.non-valida": "invalid “renamed” field.",
    "nome.non-valido": "missing or too long name.",
    "movimento.non-valido": "is not a transaction.",
    "categoria.non-valida": "is not a category.",
    "promemoria.testo":
      "You haven't saved a copy of your data for a while. If the browser deletes it, a backup lets you recover it.",
    "promemoria.esporta": "Export now",
    "promemoria.dopo": "Later",
    "google.titolo": "Google Drive sync",
    "google.spiegazione":
      "Optional: sign in with Google to see the same data on all your devices. It is saved in your Google Drive, in a hidden folder that only this app can read.",
    "google.non-configurato":
      "Signing in with Google is not available yet in this version of the app.",
    "google.accedi": "Sign in with Google",
    "google.sincronizza": "Sync now",
    "google.esci": "Sign out",
    "google.account": "Signed in as {email}",
    "google.account-senza-email": "Connected to Google Drive",
    "google.stato.mai": "Not synced yet.",
    "google.stato.ok": "Last sync: {quando}.",
    "google.stato.in-corso": "Syncing…",
    "google.stato.offline":
      "You are offline: your data will sync when the connection is back.",
    "google.stato.serve-accesso": "Press “Sync now” to reconnect to Google.",
    "google.errore.token":
      "Google asked you to sign in again: press “Sync now”.",
    "google.errore.rete": "Sync failed: check your connection.",
    "google.errore.drive":
      "Sync failed: Google Drive returned an error. Please try again later.",
    "google.errore.file-non-valido":
      "The file on Google Drive is not valid: it was not used and the data on this device is unchanged.",
    "google.errore.conflitto":
      "Another device is syncing: please try again in a moment.",
    "google.errore.dati":
      "Sync failed: merging produced invalid data. The data on this device is unchanged.",
    "google.errore.accesso": "Google sign-in failed or was cancelled.",
    "google.errore.script":
      "Cannot reach Google. Check your connection and try again.",
    "google.errore.permesso":
      "Sync cannot work without permission for the app's folder.",
    "google.avviso-apertura": "Tap to sync with Google Drive",
    "google.avviso-continua": "Google is ready: tap to continue",
    "google.avviso-riprova": "Google is ready: please try again",
    "google.continua": "Continue",
    "google.sincronizzato": "Data synced",
    "google.riepilogo-titolo": "Merge your data?",
    "google.riepilogo-testo":
      "On this device: {locali}. On your Google Drive: {remoti}. They will be merged; no data will be deleted.",
    "google.unisci": "Merge",
    "google.scarica-backup": "Download a backup first",
    "google.account-diverso-titolo": "Different Google account",
    "google.account-diverso-testo":
      "The data on this device ({locali}) was synced with another Google account. Do you want to merge it with this account's data or delete it first?",
    "google.cancella-prima": "Delete first",
    "google.esci-titolo": "Sign out of Google?",
    "google.esci-testo":
      "Do you want to keep the data on this device? The data on your Google Drive is not touched.",
    "google.lascia": "Keep",
    "google.cancella-dispositivo": "Delete from this device",
    "google.non-salvate-titolo": "Data not yet on Google Drive",
    "google.non-salvate-testo":
      "It was not possible to check that all the data on this device is on Google Drive (you are offline, the sign-in has expired or Google is not responding). If you delete it now, unsynced changes will be lost.",
    "google.cancella-comunque": "Delete anyway",
    "google.uscito": "You signed out of Google",
    "google.import-offline":
      "You are offline: while connected to Google, importing needs a connection.",
    "google.errore.account":
      "You chose a different Google account from the connected one: cancelled. Press “Sync now”.",
    "privacy.titolo": "Privacy",
    "privacy.testo":
      "Your data stays in the browser and, if you sign in with Google, in your Google Drive. We never see it.",
    "privacy.link": "Where your data goes and how to delete it",
    "persistenza.titolo": "Browser storage",
    "persistenza.attiva":
      "Protected: the browser will not delete the data to free up space.",
    "persistenza.non-attiva":
      "Not protected: if space runs low the browser might delete the data. Make regular backups.",
    "persistenza.non-supportata":
      "This browser cannot protect the data: make regular backups.",
    "csv.data": "Date",
    "csv.tipo": "Type",
    "csv.categoria": "Category",
    "csv.importo": "Amount (€)",
    "csv.descrizione": "Description",

    "categoria.casa": "Home and rent",
    "categoria.bollette": "Bills",
    "categoria.spesa": "Groceries",
    "categoria.trasporti": "Transport",
    "categoria.ristoranti": "Restaurants and bars",
    "categoria.salute": "Health",
    "categoria.svago": "Leisure",
    "categoria.abbigliamento": "Clothing",
    "categoria.regali": "Gifts",
    "categoria.altro-uscita": "Other",
    "categoria.stipendio": "Salary",
    "categoria.rimborsi": "Refunds",
    "categoria.regali-ricevuti": "Gifts received",
    "categoria.vendite": "Sales",
    "categoria.altro-entrata": "Other",
  },
};

let lingua = LINGUA_PREDEFINITA;

export function impostaLingua(nuova) {
  lingua = LINGUE.includes(nuova) ? nuova : LINGUA_PREDEFINITA;
}

export function linguaCorrente() {
  return lingua;
}

/** Testo per `chiave` nella lingua corrente, con i segnaposto {nome} sostituiti. */
export function t(chiave, parametri = {}) {
  const modello = TESTI[lingua][chiave] ?? TESTI.it[chiave] ?? chiave;
  return modello.replace(/\{(\w+)\}/g, (intero, nome) =>
    nome in parametri ? String(parametri[nome]) : intero,
  );
}

/** Come `t`, scegliendo la forma singolare o plurale in base a `n`. */
export function tPlurale(chiave, n) {
  const forma = new Intl.PluralRules(LOCALE[lingua]).select(n);
  const completa = `${chiave}.${forma === "one" ? "one" : "other"}`;
  return t(completa, { n });
}

/** Nome mostrato di una categoria: tradotto per le predefinite non rinominate. */
export function nomeCategoria(c) {
  if (ePredefinita(c.id) && !c.rinominata) return t(`categoria.${c.id}`);
  return c.nome;
}

// ---------------------------------------------------------------- formati

const MENO = "−"; // segno meno tipografico

function formatoEuro() {
  return new Intl.NumberFormat(LOCALE[lingua], {
    style: "currency",
    currency: "EUR",
    useGrouping: "always", // in italiano altrimenti 1234,56 € resta senza punto
  });
}

/** Centesimi → "1.234,56 €" (it) o "€1,234.56" (en), senza segno. */
export function formattaImporto(cent) {
  return formatoEuro().format(Math.abs(cent) / 100);
}

/** Importo di un movimento con il segno: "−45,50 €" per le uscite, "+45,50 €" per le entrate. */
export function formattaMovimento(cent, tipo) {
  return `${tipo === "uscita" ? MENO : "+"}${formattaImporto(cent)}`;
}

/** Saldo con il segno del suo valore ("+", "−" o nessuno se zero). */
export function formattaSaldo(cent) {
  if (cent === 0) return formattaImporto(0);
  return `${cent < 0 ? MENO : "+"}${formattaImporto(cent)}`;
}

function daDataIso(data) {
  const [anno, mese, giorno] = data.split("-").map(Number);
  return new Date(Date.UTC(anno, mese - 1, giorno));
}

/** "2026-12-16" → "16/12/2026" in entrambe le lingue. */
export function formattaData(data) {
  return new Intl.DateTimeFormat(LOCALE[lingua], {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(daDataIso(data));
}

/** "2026-12-16" → "mer 16 dic" (it) o "Wed 16 Dec" (en). */
export function formattaGiorno(data) {
  const parti = new Intl.DateTimeFormat(LOCALE[lingua], {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).formatToParts(daDataIso(data));
  const valore = (tipo) =>
    (parti.find((p) => p.type === tipo)?.value ?? "").replace(".", "");
  return `${valore("weekday")} ${valore("day")} ${valore("month")}`;
}

/** 12.5 → "12,5%" (it) o "12.5%" (en). */
export function formattaPercentuale(valore) {
  return (
    new Intl.NumberFormat(LOCALE[lingua], {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(valore) + "%"
  );
}

/** Etichetta breve per l'asse del tempo: giorno "16", mese "dic", anno "2026". */
export function etichettaBreve(chiave, per) {
  if (per === "giorno") return String(Number(chiave.slice(8, 10)));
  if (per === "mese") {
    return new Intl.DateTimeFormat(LOCALE[lingua], {
      month: "short",
      timeZone: "UTC",
    })
      .format(daDataIso(`${chiave}-01`))
      .replace(".", "");
  }
  return chiave;
}

/** Timestamp ISO → "16/12/2026, 18:03" nell'ora locale del dispositivo. */
export function formattaDataOra(timestamp) {
  return new Intl.DateTimeFormat(LOCALE[lingua], {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(timestamp));
}

/** "2026-12-14" → "14/12" (inizio di una settimana sull'asse). */
export function formattaGiornoMese(data) {
  return formattaData(data).slice(0, 5);
}

/** "2026-12" → "dicembre 2026" (it) o "December 2026" (en). */
export function formattaMese(mese) {
  return new Intl.DateTimeFormat(LOCALE[lingua], {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(daDataIso(`${mese}-01`));
}
