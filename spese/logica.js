/* =====================================================================
   CLASSLAB · SPESE — LOGICA CONDIVISA
   ---------------------------------------------------------------------
   Stesso file in due posti (tenerli identici):
     - sito:        spese/logica.js
     - Apps Script: Logica.js (progetto "ClassLab - Spese", account info@)
   Funzioni pure: nessun accesso a fogli, rete o pagina.
   Regole: «Regolamento rimborsi spese» (Drive › Documenti team › Regolamenti).
   Quando cambia l'Allegato A si aggiornano le costanti qui sotto.
   ===================================================================== */
var SpeseLogica = (function () {
  /* ---------- importi e soglie (Allegato A) ---------- */
  var LIMITI = { giorno: 10, mese: 150 };   // art. 6: spese senza scontrino, limiti inderogabili
  var RISTORO_GIORNO = 3;                   // ristoro e caffetteria senza scontrino
  var SOGLIA_AUTORIZZAZIONE = 50;           // oltre: serve l'autorizzazione del Presidente
  var SOGLIA_CONSIGLIO = 500;               // oltre: serve la delibera del Consiglio Direttivo
  var EURO_KM = 0.40;
  var MAX_PASTO = 20, MAX_NOTTE = 70;
  var GIORNI = { richiesta: 60, urgente: 7, verifica: 30, bonifico: 90, contestazione: 15 };
  var MAX_VOCI = 20;
  var MAX_IMPORTO = 5000;                   // per singola voce: oltre è quasi certamente un errore di battitura

  var STATI = ['Da confermare', 'Inviata', 'Approvata', 'Respinta', 'Rimborsata'];
  var CONTI = ['Conto ClassLab'];
  var AUTORIZZAZIONI = ['Presidente', 'Consiglio Direttivo', 'Nessuna: chiedo la ratifica'];

  var LAB = 'Laboratorio nelle scuole', EVE = 'Evento divulgativo', FOR = 'Attività di formazione', RIU = 'Riunione degli organi associativi', TRA = 'Trasporto di materiali';
  var ATTIVITA = [LAB, EVE, FOR, RIU, TRA, 'Gestione dell\'associazione', 'Altra attività'];

  /**
   * Tipologie di spesa (art. 2 e Allegato A).
   * aut:      serve sempre l'autorizzazione preventiva (art. 4)
   * senzaDoc: attività per cui la spesa è ammessa senza scontrino; assente = mai
   * quantita: 'pasti' | 'notti' | 'km' (campo in più nel modulo)
   */
  var TIPI = [
    { nome: 'Mezzi pubblici urbani ed extraurbani', gruppo: 'Trasporti', aut: true, senzaDoc: [LAB, EVE, FOR, RIU] },
    { nome: 'Treno', gruppo: 'Trasporti', aut: true, nota: 'Seconda classe o tariffa equivalente.' },
    { nome: 'Auto o moto propria', gruppo: 'Trasporti', aut: true, quantita: 'km', nota: 'Solo se i mezzi pubblici mancano, hanno orari incompatibili o se trasporti materiali. Il rimborso spetta solo a chi guida. Gli scontrini del carburante non servono e non sono ammessi.' },
    { nome: 'Pedaggi', gruppo: 'Trasporti', aut: true },
    { nome: 'Parcheggi', gruppo: 'Trasporti', aut: true, senzaDoc: [LAB, EVE, TRA] },
    { nome: 'Bike sharing e scooter sharing', gruppo: 'Trasporti', aut: true, senzaDoc: [LAB, EVE] },
    { nome: 'Car sharing', gruppo: 'Trasporti', aut: true },
    { nome: 'Taxi', gruppo: 'Trasporti', aut: true, nota: 'Solo senza alternative ragionevoli o per il trasporto di materiali. Scrivi la ragione nel motivo.' },
    { nome: 'Pasto in trasferta', gruppo: 'Vitto e alloggio', aut: true, quantita: 'pasti', nota: 'Solo fuori dal Comune di Trieste o per attività di oltre 6 ore. Bevande alcoliche escluse.' },
    { nome: 'Ristoro e caffetteria', gruppo: 'Vitto e alloggio', aut: true, senzaDoc: [LAB, EVE, FOR, RIU], nota: 'Senza scontrino: massimo 3 € al giorno e solo per attività di oltre 4 ore consecutive.' },
    { nome: 'Pernottamento', gruppo: 'Vitto e alloggio', aut: true, quantita: 'notti' },
    { nome: 'Materiali, reagenti, strumentazione e kit', gruppo: 'Materiali', nota: 'Meglio uno scontrino parlante o una fattura intestata a ClassLab ODV (CF 90179350328).' },
    { nome: 'Materiali acquistati d\'urgenza', gruppo: 'Materiali', urgente: true, senzaDoc: [LAB], nota: 'Avvisa il Presidente prima dell\'acquisto. Inserisci la spesa entro 7 giorni. Senza scontrino: solo piccoli materiali di consumo per i laboratori nelle scuole.' },
    { nome: 'Iscrizione a corsi o eventi di formazione', gruppo: 'Formazione', aut: true },
    { nome: 'Stampe, cancelleria e posta', gruppo: 'Gestione' },
    { nome: 'Spese amministrative', gruppo: 'Gestione' },
    { nome: 'Spese per la carica sociale', gruppo: 'Cariche sociali', nota: 'Solo per i componenti degli organi associativi.' },
    { nome: 'Altra spesa', gruppo: 'Altro', consiglio: true, nota: 'Tipologia non prevista dal regolamento: decide il Consiglio Direttivo.' }
  ];
  var CATEGORIE = TIPI.map(function (t) { return t.nome; });
  function tipo(nome) { return TIPI.filter(function (t) { return t.nome === nome; })[0] || null; }

  var DICHIARAZIONI = {
    principale: 'Dichiaro sotto la mia responsabilità, ai sensi degli artt. 46 e 47 del D.P.R. 445/2000 e dell\'art. 17 del D.Lgs. 117/2017 (Codice del Terzo Settore), che le spese elencate sono state effettivamente sostenute personalmente, sono strettamente inerenti alle attività istituzionali o ai progetti dell\'associazione e sono state autorizzate come indicato in ogni voce. Dichiaro inoltre che l\'importo richiesto costituisce esclusivamente il rimborso di spese effettive (senza alcun compenso o maggiorazione) e che non ho richiesto né otterrò altri rimborsi per le medesime voci da soggetti terzi. Sono consapevole delle sanzioni penali previste dall\'art. 76 del D.P.R. 445/2000 in caso di dichiarazioni false o mendaci.',
    dipendente: 'Dichiaro sotto la mia responsabilità, ai sensi degli artt. 46 e 47 del D.P.R. 445/2000, che ho sostenuto personalmente le spese elencate come dipendente o collaboratore retribuito, nell\'esecuzione dell\'incarico, e che sono state autorizzate come indicato in ogni voce. Dichiaro inoltre che l\'importo richiesto costituisce esclusivamente il rimborso di spese effettive e che non ho richiesto né otterrò altri rimborsi per le medesime voci. Sono consapevole delle sanzioni penali previste dall\'art. 76 del D.P.R. 445/2000 in caso di dichiarazioni false o mendaci.',
    allego: 'Allego copia leggibile della documentazione giustificativa della spesa (fattura, ricevuta o documento fiscale). Mi impegno a conservare l\'originale fino all\'approvazione del rendiconto e a mostrarlo su richiesta (art. 5 del regolamento).',
    senzaDoc: 'Per le spese senza scontrino: dichiaro di averle sostenute come volontario. Dichiaro che rientrano nei limiti previsti dall\'art. 17, comma 4, del D.Lgs. 117/2017 (non oltre € 10 al giorno e € 150 al mese) e nelle tipologie ammesse dall\'Allegato A del regolamento.',
    km: 'Dichiaro che ho guidato io il veicolo e che i chilometri indicati sono quelli effettivamente percorsi.',
    fsl: 'Se partecipo come studente in FSL o in stage: dichiaro che la convenzione con il mio ente di provenienza non mette queste spese a carico dell\'ente (art. 1 del regolamento).',
    terzi: 'Inserisco questa richiesta per conto della persona indicata, che ha sostenuto le spese ed è d\'accordo. La persona riceve un\'email, controlla le spese e firma le dichiarazioni. Un gestore può confermare al suo posto, se tutte le spese hanno lo scontrino. Prima della conferma la richiesta non può essere approvata.',
    gestore: 'Confermo come gestore, al posto della persona indicata. Ho verificato con lei che ha sostenuto queste spese per ClassLab e che è d\'accordo con la richiesta.'
  };
  var ORDINE_DICH = ['terzi', 'gestore', 'principale', 'dipendente', 'allego', 'senzaDoc', 'km', 'fsl'];

  function cent(x) { return Math.round((Number(x) + 1e-9) * 100) / 100; }
  function euro(x) {
    var n = cent(x || 0), s = Math.abs(n).toFixed(2).split('.');
    s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (n < 0 ? '-' : '') + '€ ' + s[0] + ',' + s[1];
  }
  /** "12,50" / "12.50" / "1.234,5" → 12.5 ; non valido → NaN */
  function numero(v) {
    if (typeof v === 'number') return v;
    var s = String(v == null ? '' : v).trim().replace(/[€\s]/g, '');
    if (!s) return NaN;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    return /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
  }

  function normalizzaIban(iban) { return String(iban || '').replace(/\s+/g, '').toUpperCase(); }
  /** Controllo ISO 13616 (mod 97). Per l'Italia anche la lunghezza (27). */
  function ibanValido(iban) {
    var s = normalizzaIban(iban);
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false;
    if (s.slice(0, 2) === 'IT' && s.length !== 27) return false;
    var r = s.slice(4) + s.slice(0, 4), resto = 0;
    for (var i = 0; i < r.length; i++) {
      var c = r.charAt(i), v = c >= 'A' && c <= 'Z' ? String(c.charCodeAt(0) - 55) : c;
      for (var j = 0; j < v.length; j++) resto = (resto * 10 + Number(v.charAt(j))) % 97;
    }
    return resto === 1;
  }
  function ibanLeggibile(iban) { return normalizzaIban(iban).replace(/(.{4})/g, '$1 ').trim(); }
  function ibanMascherato(iban) { var s = normalizzaIban(iban); return s ? s.slice(0, 4) + ' •••• ' + s.slice(-4) : ''; }

  /** true se nel conto c'è almeno un campo scritto (intestatario o IBAN). */
  function contoCompilato(c) { return !!(c && (String(c.intestatario || '').trim() || normalizzaIban(c.iban))); }

  /* ---------- date ('AAAA-MM-GG') ---------- */
  function dataValida(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return false;
    var d = new Date(s + 'T00:00:00Z');
    return !isNaN(d) && d.toISOString().slice(0, 10) === s;
  }
  function piuGiorni(iso, n) { return new Date(Date.parse(String(iso).slice(0, 10) + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10); }
  function ggmm(iso) { var p = String(iso).slice(0, 10).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  /** Ultimo giorno utile per chiedere il rimborso (art. 8): 60 giorni; spese di dicembre entro il 1° gennaio. */
  function scadenzaRichiesta(data) {
    return data.slice(5, 7) === '12' ? (Number(data.slice(0, 4)) + 1) + '-01-01' : piuGiorni(data, GIORNI.richiesta);
  }
  function inRitardo(v, oggi) { return dataValida(v.data) && oggi > scadenzaRichiesta(v.data); }

  /* ---------- voci ---------- */
  function isKm(v) { return v.categoria === 'Auto o moto propria'; }
  /** Voce che richiede uno scontrino e non ce l'ha. I chilometri si provano con il report di viaggio, non con lo scontrino. */
  function mancaDoc(v) { return !v.scontrino && !isKm(v); }
  /** Importo della voce: per i chilometri lo calcola il gestionale. */
  function importoVoce(v) { return isKm(v) ? cent(numero(v.quantita) * EURO_KM) : cent(numero(v.importo)); }
  function serveAutorizzazione(v) {
    var t = tipo(v.categoria);
    return !!((t && t.aut) || importoVoce(v) > SOGLIA_AUTORIZZAZIONE);
  }

  /** Persone tra cui è divisa la spesa: chi ha pagato + i nomi in v.condivisa. Conta solo per pasti e notti. */
  function condivisibile(v) { var t = tipo(v.categoria); return !!t && (t.quantita === 'pasti' || t.quantita === 'notti'); }
  function nPersone(v) { return 1 + (condivisibile(v) ? (v.condivisa || []).length : 0); }

  /** "Laboratorio nelle scuole · Trieste → Muggia, 24 km · autorizzata da Presidente il 01/12/2026" */
  function dettagliVoce(v) {
    var t = tipo(v.categoria), p = [v.attivita];
    if (isKm(v)) p.push(v.partenza + ' → ' + v.arrivo + ', ' + String(v.quantita).replace('.', ',') + ' km');
    else if (t && t.quantita && v.quantita) p.push(v.quantita + ' ' + (Number(v.quantita) === 1 ? { pasti: 'pasto', notti: 'notte' }[t.quantita] : t.quantita) + (nPersone(v) > 1 ? ' a persona' : ''));
    if (nPersone(v) > 1) p.push('per ' + nPersone(v) + ' persone, con ' + v.condivisa.join(', '));
    if (v.autDa) p.push(v.autIl ? 'autorizzata da ' + v.autDa + ' il ' + ggmm(v.autIl) : 'non autorizzata: chiede la ratifica');
    return p.filter(Boolean).join(' · ');
  }

  /** Quali caselle servono. chi = {terzi:bool, livello:n, dipendente:bool} */
  function dichiarazioniRichieste(voci, chi) {
    chi = chi || {};
    if (chi.terzi) return { terzi: true };
    if (chi.gestore) return { gestore: true };
    var dip = !!chi.dipendente, o = { principale: !dip, dipendente: dip, allego: false, senzaDoc: false, km: false, fsl: !dip && Number(chi.livello) === 5 };
    (voci || []).forEach(function (v) { if (isKm(v)) o.km = true; else if (v.scontrino) o.allego = true; else if (!dip) o.senzaDoc = true; });
    return o;
  }
  var ERR_DICH = { terzi: 'Conferma la casella sulla richiesta per un\'altra persona.', gestore: 'Conferma la casella del gestore.', principale: 'Conferma la dichiarazione principale.', dipendente: 'Conferma la dichiarazione principale.', allego: 'Conferma la casella sulla documentazione allegata.',
    senzaDoc: 'Conferma la casella sulle spese senza documento fiscale.', km: 'Conferma la casella sui chilometri.', fsl: 'Conferma la casella sulla convenzione FSL o stage.' };
  function erroriDichiarazioni(voci, chi, d) {
    var serve = dichiarazioniRichieste(voci, chi);
    return ORDINE_DICH.filter(function (k) { return serve[k] && !(d || {})[k]; }).map(function (k) { return ERR_DICH[k]; });
  }

  /**
   * Spese senza scontrino oltre i limiti.
   * storico: voci già inviate per la stessa persona (non respinte) [{data, importo, categoria, scontrino:bool}]
   * → [{tipo:'giorno'|'mese'|'ristoro', chiave, totale, limite}]
   */
  function oltreLimiti(storico, nuove) {
    var g = {}, m = {}, b = {}, toccati = { g: {}, m: {}, b: {} };
    function somma(v, nuova) {
      var imp = importoVoce(v);
      if (!mancaDoc(v) || !v.data || !(imp > 0)) return;
      var d = String(v.data).slice(0, 10), mm = d.slice(0, 7), r = v.categoria === 'Ristoro e caffetteria';
      g[d] = cent((g[d] || 0) + imp); m[mm] = cent((m[mm] || 0) + imp);
      if (r) b[d] = cent((b[d] || 0) + imp);
      if (nuova) { toccati.g[d] = 1; toccati.m[mm] = 1; if (r) toccati.b[d] = 1; }
    }
    (storico || []).forEach(function (v) { somma(v, false); });
    (nuove || []).forEach(function (v) { somma(v, true); });
    var out = [];
    function controlla(tocc, tot, limite, nome) { Object.keys(tocc).sort().forEach(function (k) { if (tot[k] > limite) out.push({ tipo: nome, chiave: k, totale: tot[k], limite: limite }); }); }
    controlla(toccati.b, b, RISTORO_GIORNO, 'ristoro');
    controlla(toccati.g, g, LIMITI.giorno, 'giorno');
    controlla(toccati.m, m, LIMITI.mese, 'mese');
    return out;
  }
  function testoLimite(o) {
    if (o.tipo !== 'mese') {
      return (o.tipo === 'ristoro' ? 'Ristoro senza scontrino il ' : 'Senza scontrino il ') + ggmm(o.chiave) + ': ' + euro(o.totale) + ' (limite ' + euro(o.limite) + ' al giorno)';
    }
    var q = o.chiave.split('-'), mesi = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
    return 'Senza scontrino a ' + mesi[Number(q[1]) - 1] + ' ' + q[0] + ': ' + euro(o.totale) + ' (limite ' + euro(o.limite) + ' al mese)';
  }

  /** Avvisi di una voce (non bloccano). consiglio: true se la voce richiede una decisione del Consiglio Direttivo. */
  function controllaVoce(v, oggi, dipendente) {
    var t = tipo(v.categoria), imp = importoVoce(v), q = numero(v.quantita), avvisi = [], consiglio = false;
    function cd(testo) { consiglio = true; avvisi.push(testo); }
    if (!t) return { avvisi: avvisi, consiglio: false };
    var tetto = t.quantita === 'pasti' ? MAX_PASTO : t.quantita === 'notti' ? MAX_NOTTE : 0, p = nPersone(v);
    if (tetto && q > 0 && imp > cent(q * p * tetto)) {
      avvisi.push('oltre il limite di ' + euro(tetto) + (t.quantita === 'pasti' ? ' a pasto' : ' a notte') + ' per persona (massimo ' + euro(q * p * tetto) + ' per ' + p + (p === 1 ? ' persona' : ' persone') + ')');
    }
    if (dipendente && isKm(v)) avvisi.push('chilometri di un dipendente o collaboratore: valgono il contratto e la normativa fiscale (art. 7)');
    if (isKm(v) && q > 0) { // kmMappa: andata e ritorno calcolati dalla mappa della pagina
      var m = numero(v.kmMappa), virgola = function (n) { return String(n).replace('.', ','); };
      if (!(m > 0)) avvisi.push('chilometri scritti a mano, senza calcolo della mappa (' + virgola(q) + ' km)');
      else if (Math.abs(q - m) > 0.001) avvisi.push('chilometri modificati a mano: ' + virgola(q) + ' km invece dei ' + virgola(m) + ' km calcolati dalla mappa');
    }
    if (dataValida(v.data) && oggi) {
      if (inRitardo(v, oggi)) cd('richiesta fuori termine (scadeva il ' + ggmm(scadenzaRichiesta(v.data)) + ')');
      if (t.urgente && oggi > piuGiorni(v.data, GIORNI.urgente)) avvisi.push('acquisto urgente inserito dopo ' + GIORNI.urgente + ' giorni');
    }
    if (t.consiglio) cd('tipologia non prevista dal regolamento');
    if (serveAutorizzazione(v)) {
      if (v.autDa === AUTORIZZAZIONI[2]) cd('senza autorizzazione preventiva: serve la ratifica');
      else if (dataValida(v.autIl) && dataValida(v.data) && v.autIl > v.data) cd('autorizzazione successiva alla spesa: serve la ratifica');
    }
    if (imp > SOGLIA_CONSIGLIO && v.autDa !== AUTORIZZAZIONI[1]) cd('oltre ' + euro(SOGLIA_CONSIGLIO) + ' senza delibera preventiva del Consiglio');
    return { avvisi: avvisi, consiglio: consiglio };
  }

  /**
   * Controlla una richiesta prima dell'invio (pagina e server).
   * r = { voci:[{data, attivita, categoria, motivo, importo, quantita, kmMappa, partenza, arrivo, condivisa:['Nome', …], autDa, autIl, scontrino:bool}],
   *       dichiarazioni:{…}, conto:{intestatario, iban}|null, ritardo:'', dipendente:bool }
   * opz = { oggi, contoSalvato:bool, storico:[…], terzi:bool, livello:n }
   * → { errori:[], avvisi:[], totale, senzaScontrino, consiglio:bool }
   */
  function valida(r, opz) {
    opz = opz || {};
    var errori = [], avvisi = [], voci = (r && r.voci) || [], totale = 0, senza = 0, consiglio = false, tardi = false;
    var oggi = opz.oggi || '9999-12-31', dip = !!(r && r.dipendente);
    if (!voci.length) errori.push('Aggiungi almeno una spesa.');
    if (voci.length > MAX_VOCI) errori.push('Massimo ' + MAX_VOCI + ' spese per richiesta: dividila in più richieste.');
    voci.forEach(function (v, i) {
      var n = 'Spesa ' + (i + 1) + ': ', t = tipo(v.categoria), imp = importoVoce(v), q = numero(v.quantita);
      if (!dataValida(v.data)) errori.push(n + 'manca la data.');
      else if (v.data > oggi) errori.push(n + 'la data è nel futuro.');
      if (ATTIVITA.indexOf(v.attivita) < 0) errori.push(n + 'scegli l\'attività.');
      if (!t) errori.push(n + 'scegli una categoria.');
      if (String(v.motivo || '').trim().length < 5) errori.push(n + 'scrivi il motivo (almeno qualche parola).');
      if (t && t.quantita === 'km') {
        if (!(q > 0)) errori.push(n + 'scrivi i chilometri percorsi.');
        if (String(v.partenza || '').trim().length < 2 || String(v.arrivo || '').trim().length < 2) errori.push(n + 'scrivi il luogo di partenza e di arrivo.');
        if (v.scontrino) errori.push(n + 'per i chilometri non allegare scontrini. Inserisci pedaggi e parcheggi come spese separate.');
      } else if (t && t.quantita && !(q >= 1 && q === Math.floor(q))) errori.push(n + 'scrivi il numero di ' + t.quantita + ' per persona.');
      if (!(t && t.quantita === 'km' && !(q > 0))) {
        if (!(imp > 0)) errori.push(n + 'importo non valido.');
        else if (imp > MAX_IMPORTO) errori.push(n + 'importo oltre ' + euro(MAX_IMPORTO) + ': controlla o scrivi al Presidente.');
        else totale = cent(totale + imp);
      }
      if (t && serveAutorizzazione(v)) {
        if (AUTORIZZAZIONI.indexOf(v.autDa) < 0) errori.push(n + 'indica chi ha autorizzato la spesa.');
        else if (v.autDa !== AUTORIZZAZIONI[2]) {
          if (!dataValida(v.autIl)) errori.push(n + 'scrivi la data dell\'autorizzazione.');
          else if (v.autIl > oggi) errori.push(n + 'la data dell\'autorizzazione è nel futuro.');
        }
      }
      if (mancaDoc(v)) {
        senza++;
        if (dip) errori.push(n + 'dipendenti e collaboratori retribuiti devono allegare lo scontrino.');
        else if (t && !t.senzaDoc) errori.push(n + '«' + t.nome + '» richiede lo scontrino.');
        else if (t && ATTIVITA.indexOf(v.attivita) >= 0 && t.senzaDoc.indexOf(v.attivita) < 0) errori.push(n + '«' + t.nome + '» senza scontrino non è ammessa per «' + v.attivita + '».');
      }
      var c = controllaVoce(v, opz.oggi, dip);
      c.avvisi.forEach(function (a) { avvisi.push(n + a + '.'); });
      if (c.consiglio) consiglio = true;
      if (opz.oggi && inRitardo(v, oggi)) tardi = true;
    });
    if (tardi && String(r.ritardo || '').trim().length < 5) errori.push('Scrivi il motivo del ritardo: almeno una spesa è fuori termine.');
    if (!dip) oltreLimiti(opz.storico, voci).forEach(function (o) { errori.push(testoLimite(o) + '. Allega lo scontrino o togli la spesa.'); });
    errori = errori.concat(erroriDichiarazioni(voci, { terzi: opz.terzi, livello: opz.livello, dipendente: dip }, r && r.dichiarazioni));
    // Conto facoltativo: si controlla solo se la persona ha iniziato a compilarlo. Per conto terzi non si inserisce.
    var c = (r && r.conto) || null;
    if (!opz.terzi) {
      if (contoCompilato(c)) {
        if (String(c.intestatario || '').trim().length < 3) errori.push('Scrivi l\'intestatario del conto per il bonifico (o svuota i campi del conto).');
        if (!ibanValido(c.iban)) errori.push('IBAN non valido: controllalo (o svuota i campi del conto).');
      } else if (!opz.contoSalvato) avvisi.push('Nessun conto per il bonifico: potrai inserirlo da «Il mio conto».');
    }
    if (senza) avvisi.push(senza === 1 ? '1 spesa senza scontrino.' : senza + ' spese senza scontrino.');
    return { errori: errori, avvisi: avvisi, totale: totale, senzaScontrino: senza, consiglio: consiglio };
  }

  /* ---------- chi decide (art. 9) ----------
     cariche = { presidente:'email', consiglio:['email', …] (senza il presidente) }
     r = { email: chi riceve il rimborso, compilata: chi ha inserito la richiesta, consiglio:bool } */
  function coinvolto(email, r) { return email === r.email || (!!r.compilata && email === r.compilata); }
  /** true se la richiesta riguarda il Presidente: decide un altro componente del Consiglio. */
  function delPresidente(r, cariche) { return coinvolto(cariche.presidente, r); }
  function puoDecidere(email, r, cariche) {
    if (coinvolto(email, r)) return false;
    return delPresidente(r, cariche) ? cariche.consiglio.indexOf(email) >= 0 : email === cariche.presidente;
  }
  /**
   * Conferma di una richiesta per conto terzi: 'persona' (chi ha speso, firma le dichiarazioni), 'gestore' (al suo posto) o ''.
   * Senza scontrino serve l'autocertificazione di chi ha speso (art. 6): il gestore non può sostituirlo.
   */
  function comeConferma(email, r, gestori) {
    if (r.stato !== 'Da confermare') return '';
    if (email === r.email) return 'persona';
    return gestori.indexOf(email) >= 0 && !(r.senzaScontrino > 0) ? 'gestore' : '';
  }
  /** true se per approvare va indicata la decisione del Consiglio Direttivo. */
  function serveConsiglio(r, cariche) { return !!r.consiglio || delPresidente(r, cariche); }
  /** Scadenza per chi gestisce: 30 giorni per la verifica, 90 per il bonifico. */
  function scadenzaGestione(r) {
    if (r.stato === 'Inviata') return { testo: 'da verificare entro il ', data: piuGiorni(r.confermata || r.inviata, GIORNI.verifica) };
    if (r.stato === 'Approvata' && r.decisa) return { testo: 'bonifico entro il ', data: piuGiorni(r.decisa, GIORNI.bonifico) };
    return null;
  }

  return {
    LIMITI: LIMITI, RISTORO_GIORNO: RISTORO_GIORNO, SOGLIA_AUTORIZZAZIONE: SOGLIA_AUTORIZZAZIONE, SOGLIA_CONSIGLIO: SOGLIA_CONSIGLIO, EURO_KM: EURO_KM,
    MAX_PASTO: MAX_PASTO, MAX_NOTTE: MAX_NOTTE, GIORNI: GIORNI, MAX_VOCI: MAX_VOCI, MAX_IMPORTO: MAX_IMPORTO, STATI: STATI, TIPI: TIPI, CATEGORIE: CATEGORIE,
    ATTIVITA: ATTIVITA, AUTORIZZAZIONI: AUTORIZZAZIONI, CONTI: CONTI, DICHIARAZIONI: DICHIARAZIONI, ORDINE_DICH: ORDINE_DICH,
    cent: cent, euro: euro, numero: numero, tipo: tipo, isKm: isKm, mancaDoc: mancaDoc, importoVoce: importoVoce, condivisibile: condivisibile, nPersone: nPersone, dettagliVoce: dettagliVoce, serveAutorizzazione: serveAutorizzazione,
    normalizzaIban: normalizzaIban, ibanValido: ibanValido, ibanLeggibile: ibanLeggibile, ibanMascherato: ibanMascherato, contoCompilato: contoCompilato,
    dataValida: dataValida, piuGiorni: piuGiorni, ggmm: ggmm, scadenzaRichiesta: scadenzaRichiesta, inRitardo: inRitardo, scadenzaGestione: scadenzaGestione,
    dichiarazioniRichieste: dichiarazioniRichieste, erroriDichiarazioni: erroriDichiarazioni, oltreLimiti: oltreLimiti, testoLimite: testoLimite, controllaVoce: controllaVoce,
    valida: valida, puoDecidere: puoDecidere, comeConferma: comeConferma, delPresidente: delPresidente, serveConsiglio: serveConsiglio
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SpeseLogica;
