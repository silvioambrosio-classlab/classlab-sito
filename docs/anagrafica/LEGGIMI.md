# Anagrafica: messa online dello script

La pagina è **/anagrafica/** (scheda "Anagrafica" in area team, solo livello 1).
Finché `anagrafica/config.js` non ha l'indirizzo dello script, la pagina lo dice. Per vederla con dati inventati: **/anagrafica/?demo**.

Da fare **una volta sola**, dopo aver caricato il sito aggiornato. Conviene farlo con l'account **info@classlab.it**, come per le spese.

1. Crea un foglio Google chiamato **"ClassLab – Anagrafica"** nel Drive di info@ (o nel Drive condiviso). **Non condividerlo** con altri: contiene dati personali. Le persone di livello 1 lo usano dalla pagina, non serve che vedano il foglio.
2. Nel foglio: **Estensioni → Apps Script**. Rinomina il progetto in **"ClassLab - Anagrafica"**, cancella il contenuto di `Code.gs` e incolla il file `docs/anagrafica/Code.gs` di questo repository.
3. Scegli la funzione `setup` e premi **Esegui** (concedi i permessi). Crea le schede `Persone` e `Log` e si ricorda quale foglio usare. Se lo script è stato creato da script.google.com invece che dal foglio, `setup` crea da solo il foglio "ClassLab – Anagrafica": il suo indirizzo compare nel registro di esecuzione.
4. **Distribuisci → Nuova distribuzione → App web**: esegui come **te stesso**, accesso **Chiunque**. Copia l'indirizzo che finisce con `/exec`.
5. Incolla l'indirizzo in `anagrafica/config.js` (`API_URL`), aumenta il numero dopo `config.js?v=` dentro `anagrafica/index.html` e carica i due file sul sito.
6. Apri **/anagrafica/**, premi **Importa da turni e email**, controlla nomi e cognomi e conferma.

## Chi può entrare

Solo chi è al **livello 1** nella pagina /permessi/. Lo script lo chiede allo script dei turni (funzione `chiSono`), quindi il livello si cambia in un solo posto; il cambio vale entro 2 minuti.
Silvio, Giulio e info@ entrano sempre (elenco `ORGANIZZATORI` in cima a `Code.gs`), anche se lo script dei turni non risponde.
Il controllo è nello script, non nella pagina: un altro account @classlab.it viene rifiutato anche conoscendo l'indirizzo.

## Import dei nomi

Il pulsante **Importa da turni e email** legge dallo script dei turni, con la sessione di chi è collegato:

- l'elenco dei permessi (`elencoPermessi`): dalle email `nome.cognome@classlab.it` ricava nome e cognome, con il nome usato nei turni;
- i turni (`getDati`): i nomi del team e quelli segnati nei turni prenotati. Un nome come "Anna D." viene collegato alla persona trovata nelle email, se è una sola; altrimenti diventa una scheda nuova.

Prima di importare si vede l'elenco: nome e cognome si possono correggere e chi non va importato si toglie. Chi ha già una scheda (stessa email, stesso nome e cognome o stesso nome nei turni) non viene riproposto, quindi l'import si può ripetere.
L'elenco dei permessi è riservato a Silvio, Giulio e info@: se importa un'altra persona di livello 1 arrivano solo i nomi dei turni.

## Ore di attività

Non si scrivono: la pagina le calcola ogni volta dai turni (`getDati` dello script dei turni).
Per ogni anno scolastico somma la durata dei turni in cui compare il **nome nei turni** della scheda (Modifica → Collegamenti), in qualsiasi posto (team, FSL, da affiancare). Le giornate da riprogrammare non contano; due turni sovrapposti nello stesso giorno contano una volta sola. Le ore dei giorni passati sono "svolte", quelle da oggi in poi "in programma".
Si vedono solo gli anni le cui giornate sono ancora nei fogli dei turni. La colonna `ore_anno` del foglio non è più usata.

## Il foglio

- `Persone`: una riga per persona. Colonne: `id, nome, cognome, email, nome_turni, tipo, peer, peer_data, peer_ambito, ore_anno, note, creata_il, creata_da, modificata_il, modificata_da`.
- `Log`: ogni creazione, modifica (con i campi cambiati), eliminazione (con una copia dei dati) e import.

Non rinominare le schede e non inserire colonne in mezzo: colonne nuove solo in fondo.
Le voci dei menu a tendina (tipo, peer educator, ambito) sono in `OPZIONI` in cima a `Code.gs`: la pagina le legge da lì.

## Quando modifichi lo script

**Distribuisci → Gestisci distribuzioni → matita → Versione: Nuova versione**. L'indirizzo `/exec` resta lo stesso.

## Prove in locale

`node docs/anagrafica/test-locale.js` prova lo script con un finto Apps Script e dati inventati.
