# Sito ClassLab ODV

Sito statico di **classlab.it** (HTML, CSS e JavaScript, senza programmi da installare).
Si aggiorna caricando i file in questo repository: GitHub Pages pubblica da solo in circa un minuto.

## Dove vive tutto

| Cosa | Dove |
|---|---|
| Sito pubblico | GitHub Pages, ramo `main`, cartella principale |
| Indirizzo | www.classlab.it (file `CNAME`) |
| DNS | Aruba. `www` punta a GitHub. Non toccare i record della posta |
| Posta @classlab.it | Google Workspace. Non toccare i record MX |
| Iscrizioni delle scuole | Foglio Google, tramite uno script Apps Script (schede "Richieste" e "Classi") |
| Gestionale turni, permessi, adesioni | Script Apps Script dei turni, con il foglio "Turni ClassLab 26" e la sua copia per gli script |
| Checklist materiali | Foglio "ClassLab - Materiali" con il suo script Apps Script |
| Spese e rimborsi | Foglio "ClassLab - Spese" con il suo script Apps Script; scontrini su Drive |
| Anagrafica del team | Foglio "ClassLab – Anagrafica" con il suo script Apps Script (`docs/anagrafica/`) |
| Inventario della sede | Foglio "ClassLab - Inventario" con il suo script Apps Script |

In questo repository c'è solo il codice dello script dell'anagrafica. Il codice degli altri script sta nei rispettivi progetti Apps Script.

## Cosa modificare per cambiare i contenuti

Si cambiano solo questi file, senza toccare le pagine HTML.

- `assets/js/config.js`: indirizzo del modulo di iscrizione, email, dati legali, periodo delle attività, menu.
- `assets/js/partner-dati.js`: sponsor e collaboratori (con i loro loghi in `assets/img/`).
- `assets/js/laboratori-dati.js`: laboratori di biologia e percorsi di fisica. Alimenta anche il modulo di iscrizione.
- `assets/js/area-team-dati.js`: schede dell'area team e livelli di accesso di ciascuna.

L'email per le richieste (`email` in `config.js`) si cambia in un solo punto: i pulsanti "Scrivici" la leggono da lì.
Fanno eccezione le email personali dei volontari nella pagina Chi siamo, che sono scritte nella pagina stessa.

## Come aggiornare il sito

1. Su GitHub apri il repository e scegli **Add file → Upload files**.
2. Trascina i file modificati, mantenendo le cartelle.
3. **Non sovrascrivere i file `config.js`** con una copia vecchia: contengono gli indirizzi dei collegamenti. Sono in `assets/js/`, `turni/`, `materiali/`, `spese/`, `anagrafica/` e `inventario/`.
4. Premi **Commit changes** e attendi circa un minuto.

Dopo aver modificato un file JavaScript o CSS, cambia il valore dopo `?v=` nelle pagine che lo usano (per esempio `main.js?v=c887eb25`), altrimenti i browser possono mostrare la versione vecchia.

## Struttura

- Pagine pubbliche: `index`, `partecipa`, `laboratori`, `chi-siamo`, le quattro `edizione-…`, `404`.
- `assets/css/style.css`: grafica del sito. `assets/img/`: immagini e loghi (il logo ClassLab è in versione `.webp` leggera e `.png`).
- `assets/js/main.js`: menu, piè di pagina, schede dei laboratori e loghi dei partner. `assets/js/modulo.js`: modulo di iscrizione.
- `assets/js/team-auth.js`: accesso con Google per le pagine riservate.
- `area-team.html`: punto di ingresso dell'area riservata.
- `turni/`, `materiali/`, `adesioni/`, `spese/`, `anagrafica/`, `inventario/`, `permessi/`: pagine riservate, descritte sotto.
- `docs/anagrafica/`: script dell'anagrafica, istruzioni e prove in locale.
- Le pagine riservate non vengono indicizzate dai motori di ricerca (`noindex` nella pagina).

## Area team e livelli di accesso

L'accesso è con Google ed è limitato agli account **@classlab.it**. I controlli veri sono sul server (Apps Script), non solo nelle pagine.

| Pagina | Livelli che vedono la scheda |
|---|---|
| Gestionale turni (`/turni/`) | 1, 2, 3, 5 (il livello 5 in sola visualizzazione) |
| Checklist materiali (`/materiali/`) | 1, 2, 3, 4 |
| Documenti e formazione (cartella Drive) | 1, 2, 3, 4, 5 |
| Spese e rimborsi (`/spese/`) | 1, 2, 3, 4, 5 |
| Adesioni delle scuole (`/adesioni/`) | 1 |
| Anagrafica (`/anagrafica/`) | 1 |
| Inventario della sede (`/inventario/`) | 1 |
| Permessi del team (`/permessi/`) | Solo Silvio, Giulio e info@classlab.it |

I livelli sono: 1 Gestori, 2 Responsabile, 3 Operatori, 4 Fruitori, 5 Sola visualizzazione.
Chi ha un account @classlab.it ma non è nella scheda "Ruoli" è al livello 5.
I livelli delle persone si cambiano dalla pagina `/permessi/`. I livelli di ogni scheda sono in `assets/js/area-team-dati.js` e devono coincidere con i controlli degli script.

## Pagine riservate

### Gestionale turni

Date, scuole, classi e persone di turno. I volontari prendono e lasciano i turni.
Dalla scheda "Gestione" si modificano classe, orario e scuola e si cambiano i posti di un turno (da 1 a 4).
La checklist materiali si apre anche dentro questa pagina. Indirizzo dello script e ID per l'accesso Google: `turni/config.js`.

### Checklist materiali

Kit e materiali da preparare per ogni uscita, calcolati dai turni.

- **Kit per esperimento:** materiali per una classe, senza data né scuola. Queste spunte restano sul dispositivo.
- **Log:** ogni spunta messa o tolta nelle uscite viene registrata con il nome della persona. Lo leggono solo Silvio, Giulio e info@classlab.it.

### Adesioni delle scuole

Richieste arrivate dal modulo del sito: riassunti, controlli e calendario proposto. Il foglio delle richieste viene solo letto.
Prova senza accesso: `/adesioni/?demo` (dati inventati).

### Spese e rimborsi

Richieste di rimborso con scontrini, secondo il regolamento dei rimborsi. Una persona può inserire una spesa anche per conto di un'altra.
Prova senza accesso: `/spese/?demo` (dati inventati, nessuna email).

### Anagrafica

Una scheda per ogni persona: tipo (volontario, socio, entrambi, studente FSL, altro), qualifica di peer educator (data e ambito: biologia, fisica o entrambi) e note.
Le **ore di attività** si calcolano da sole dai turni, anno scolastico per anno scolastico (svolte e in programma), usando il "nome nei turni" della scheda.
Il pulsante **Importa da turni e email** crea le schede partendo dalle email @classlab.it e dai nomi segnati nei turni.

- **Controllo:** lo script "ClassLab - Anagrafica" accetta solo il livello 1, letto dallo script dei turni.
- **Messa online e modifiche allo script:** `docs/anagrafica/LEGGIMI.md`. Indirizzo dello script in `anagrafica/config.js`.
- **Prove:** `/anagrafica/?demo` (dati inventati, niente viene salvato); `node docs/anagrafica/test-locale.js` (script).

### Inventario della sede

Scatole dei materiali di consumo, ognuna con un QR: prelievi, carichi, conte ed elenco da comprare.
I QR stampati contengono l'indirizzo `/inventario/` e il codice della scatola: non cambiarli.
Prova senza accesso: `/inventario/?demo` (dati inventati).

## Regole da ricordare

- Il file **"Turni ClassLab 26"** di Giulio è la fonte dei turni. L'altro file ("NON CANCELLARE - Turni Classlab 26 (Script)") contiene lo script e va tenuto.
- Non rinominare le schede "Richieste" e "Classi" del foglio iscrizioni e non inserire colonne in mezzo. Lo stesso vale per i fogli di spese, anagrafica e inventario.
- Dopo una modifica al codice di Apps Script serve una **nuova versione** del deployment. Lo script dei turni ha due deployment (quello del vecchio link e quello usato dal sito): aggiornali entrambi.
- I file `logica.js` di `adesioni/`, `spese/` e `inventario/` hanno una copia nello script: le due copie devono restare identiche.
- Nei testi pubblici si usano "scuole" e "studenti".
