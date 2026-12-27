/* =====================================================================
   CLASSLAB · SPESE — MODALITÀ PROVA (/spese/?demo)
   Dati inventati, nessuna chiamata allo script. Le modifiche restano nella
   scheda del browser (sessionStorage): si può inviare una richiesta da una
   vista e approvarla da un'altra. «Azzera i dati» riparte da capo.
   Viste: ?demo=presidente (anche solo ?demo), vice, consigliere, info,
   volontario, studente (?demo=nuovo vale come studente).
   ===================================================================== */
window.SpeseDemo = (function () {
  var L = window.SpeseLogica, CHIAVE = 'speseDemo_v3';
  var viste = [
    { id: 'presidente', nome: 'Presidente' }, { id: 'vice', nome: 'Vicepresidente' }, { id: 'consigliere', nome: 'Consigliere' },
    { id: 'info', nome: 'info@' }, { id: 'volontario', nome: 'Volontario (liv. 3)' }, { id: 'studente', nome: 'Studente (liv. 5)' }
  ];
  var P = 'presidente.prova@classlab.it', V = 'vice.prova@classlab.it', C = 'consigliere.prova@classlab.it', M = 'mario.rossi@classlab.it', A = 'anna.bianchi@classlab.it', U = 'luca.verdi@classlab.it', G = 'giada.neri@classlab.it', I = 'info.prova@classlab.it';
  var persone = {}; // email → [nome, livello]
  persone[P] = ['Presidente Prova', 1]; persone[V] = ['Vicepresidente Prova', 1]; persone[C] = ['Consigliere Prova', 1]; persone[I] = ['Info Prova', 1];
  persone[M] = ['Mario Rossi', 3]; persone[A] = ['Anna Bianchi', 3]; persone[U] = ['Luca Verdi', 4]; persone[G] = ['Giada Neri', 5];
  var cariche = { presidente: P, consiglio: [V, C] };
  var q = (location.search.match(/demo=(\w+)/) || [])[1];
  if (q === 'nuovo') q = 'studente';
  var vista = viste.some(function (v) { return v.id === q; }) ? q : 'presidente';
  var mail = { presidente: P, vice: V, consigliere: C, info: I, volontario: M, studente: G }[vista];
  var io = { email: mail, nome: persone[mail][0], livello: persone[mail][1], organizzatore: [P, V, I].indexOf(mail) >= 0, presidente: mail === P,
    consigliere: cariche.consiglio.indexOf(mail) >= 0, paga: mail === P || mail === V, condiviso: mail === I };

  function due(n) { return String(n).padStart(2, '0'); }
  function iso(d) { return d.getFullYear() + '-' + due(d.getMonth() + 1) + '-' + due(d.getDate()); }
  function oggi() { return iso(new Date()); }
  function giorni(n) { var d = new Date(); d.setDate(d.getDate() - n); return iso(d); }
  function adesso() { return oggi() + ' ' + new Date().toTimeString().slice(0, 5); }

  function iniziali() {
    var LAB = L.ATTIVITA[0], MAT = 'Materiali, reagenti, strumentazione e kit';
    function ric(o) { return Object.assign({ senzaScontrino: 0, avvisi: '', compilata: '', confermata: '', consiglio: false, decisioneConsiglio: '', ritardo: '' }, o); }
    return {
      contatore: 8, avvisoSpento: {},
      conti: (function () { var c = {}; c[M] = { nome: 'Mario Rossi', intestatario: 'Mario Rossi', iban: 'IT60 X054 2811 1010 0000 0123 456' }; c[A] = { nome: 'Anna Bianchi', intestatario: 'Anna Bianchi', iban: 'IT60 X054 2811 1010 0000 0123 456' }; return c; })(),
      richieste: [
        ric({ codice: 'SP-2026-0007', inviata: giorni(0) + ' 19:20', email: M, nome: 'Mario Rossi', totale: 12.4, stato: 'Da confermare', compilata: A,
          voci: [{ n: 1, data: giorni(1), attivita: LAB, categoria: MAT, motivo: 'Guanti in nitrile per elettroforesi', importo: 12.4, scontrino: true, link: '#' }] }),
        ric({ codice: 'SP-2026-0006', inviata: giorni(1) + ' 18:42', email: P, nome: 'Presidente Prova', totale: 58, stato: 'Inviata', consiglio: true,
          voci: [{ n: 1, data: giorni(2), attivita: LAB, categoria: 'Pasto in trasferta', motivo: 'Cena dopo il laboratorio a Padova', importo: 58, quantita: 1, condivisa: ['Mario Rossi', 'Anna Bianchi'], autDa: 'Consiglio Direttivo', autIl: giorni(10), scontrino: true, link: '#' }] }),
        ric({ codice: 'SP-2026-0005', inviata: giorni(2) + ' 18:42', email: A, nome: 'Anna Bianchi', totale: 21.6, stato: 'Inviata', senzaScontrino: 1,
          voci: [{ n: 1, data: giorni(3), attivita: LAB, categoria: MAT, motivo: 'Pipette per elettroforesi', importo: 15.2, scontrino: true, link: '#' },
            { n: 2, data: giorni(3), attivita: LAB, categoria: L.CATEGORIE[0], motivo: 'Autobus andata e ritorno, I.C. Roiano', importo: 2.7, autDa: 'Presidente', autIl: giorni(8), scontrino: false },
            { n: 3, data: giorni(3), attivita: LAB, categoria: 'Auto o moto propria', motivo: 'Trasporto dei kit', importo: 3.7, quantita: 9.25, partenza: 'Trieste', arrivo: 'Muggia', autDa: 'Presidente', autIl: giorni(8), scontrino: false }] }),
        ric({ codice: 'SP-2026-0004', inviata: giorni(40) + ' 21:10', email: M, nome: 'Mario Rossi', totale: 46.9, stato: 'Inviata',
          voci: [{ n: 1, data: giorni(42), attivita: LAB, categoria: 'Stampe, cancelleria e posta', motivo: 'Stampa schede di laboratorio per 3 classi', importo: 46.9, scontrino: true, link: '#' }] }),
        ric({ codice: 'SP-2026-0003', inviata: giorni(6) + ' 09:15', email: U, nome: 'Luca Verdi', totale: 50, stato: 'Approvata', gestitaDa: P, decisa: giorni(4) + ' 19:00',
          voci: [{ n: 1, data: giorni(8), attivita: LAB, categoria: 'Treno', motivo: 'Treno Trieste–Pordenone per uscita a Travesio', importo: 50, autDa: 'Presidente', autIl: giorni(12), scontrino: true, link: '#' }] }),
        ric({ codice: 'SP-2026-0002', inviata: giorni(12) + ' 20:01', email: M, nome: 'Mario Rossi', totale: 18.5, stato: 'Rimborsata', conto: 'Conto ClassLab', rimborsata: giorni(9), gestitaDa: P, decisa: giorni(11) + ' 21:40',
          voci: [{ n: 1, data: giorni(14), categoria: 'Eventi', motivo: 'Richiesta vecchia, con le categorie di prima', importo: 18.5, scontrino: true, link: '#' }] }),
        ric({ codice: 'SP-2026-0001', inviata: giorni(20) + ' 22:30', email: A, nome: 'Anna Bianchi', totale: 35, stato: 'Respinta', motivoRifiuto: 'Spesa non autorizzata prima.', gestitaDa: P, decisa: giorni(19) + ' 19:05',
          voci: [{ n: 1, data: giorni(21), categoria: 'Altro', motivo: 'Cena dopo il laboratorio', importo: 35, scontrino: true, link: '#' }] })
      ],
      log: [ // scheda «Log» del foglio, dal più vecchio
        [giorni(40) + ' 21:10', M, 'SP-2026-0004', 'Inviata', '€ 46,90, 1 voci, 0 senza scontrino'],
        [giorni(20) + ' 22:30', A, 'SP-2026-0001', 'Inviata', '€ 35,00, 1 voci, 0 senza scontrino'],
        [giorni(19) + ' 19:05', P, 'SP-2026-0001', 'respingi', 'Spesa non autorizzata prima.'],
        [giorni(12) + ' 20:01', M, 'SP-2026-0002', 'Inviata', '€ 18,50, 1 voci, 0 senza scontrino'],
        [giorni(11) + ' 21:40', P, 'SP-2026-0002', 'approva', ''],
        [giorni(9) + ' 18:12', V, 'SP-2026-0002', 'rimborsa', 'Conto ClassLab, ' + giorni(9)],
        [giorni(6) + ' 09:15', U, 'SP-2026-0003', 'Inviata', '€ 50,00, 1 voci, 0 senza scontrino'],
        [giorni(4) + ' 19:00', P, 'SP-2026-0003', 'approva', ''],
        [giorni(2) + ' 18:42', A, 'SP-2026-0005', 'Inviata', '€ 21,60, 3 voci, 1 senza scontrino'],
        [giorni(1) + ' 18:42', P, 'SP-2026-0006', 'Inviata', '€ 58,00, 1 voci, 0 senza scontrino'],
        [giorni(0) + ' 19:20', A, 'SP-2026-0007', 'Inserita per altri', 'per Mario Rossi, € 12,40, 1 voci, 0 senza scontrino']
      ].map(function (x) { return { quando: x[0], chi: x[1], codice: x[2], azione: x[3], dettagli: x[4] }; })
    };
  }
  var D;
  try { D = JSON.parse(sessionStorage.getItem(CHIAVE)); } catch (e) { /* memoria del browser non disponibile */ }
  D = D || iniziali();
  function salva() { try { sessionStorage.setItem(CHIAVE, JSON.stringify(D)); } catch (e) { /* idem */ } }
  function log(codice, azione, dettagli) { D.log.push({ quando: adesso(), chi: io.email, codice: codice, azione: azione, dettagli: dettagli || '' }); }
  function rispondi(x) { salva(); return new Promise(function (ok) { setTimeout(function () { ok(JSON.parse(JSON.stringify(x))); }, 250); }); }
  function errore(t) { return Promise.reject(new Error(t)); }
  function trova(c) { return D.richieste.filter(function (r) { return r.codice === c; })[0]; }
  function storico(email) {
    var out = [];
    D.richieste.forEach(function (r) { if (r.email === email && r.stato !== 'Respinta') r.voci.forEach(function (v) { if (L.mancaDoc(v)) out.push(v); }); });
    return out;
  }
  return {
    attivo: true, viste: viste, vista: vista, io: io,
    azzera: function () { try { sessionStorage.removeItem(CHIAVE); } catch (e) { /* idem */ } location.reload(); },
    avvio: function () {
      var conto = D.conti[io.email];
      var d = { utente: io, cariche: cariche, gestori: [P, V], conto: conto ? { intestatario: conto.intestatario, iban: conto.iban } : null,
        persone: Object.keys(persone).filter(function (e) { return e !== io.email && e !== I; }).map(function (e) { return { email: e, nome: persone[e][0] }; }).sort(function (a, b) { return a.nome.localeCompare(b.nome); }),
        richieste: io.organizzatore ? D.richieste : D.richieste.filter(function (r) { return r.email === io.email || r.compilata === io.email || (io.consigliere && L.puoDecidere(io.email, r, cariche)); }),
        storico: storico(io.email), oggi: oggi(), test: true, maxFileMb: 10, avvisoContoSpento: !!D.avvisoSpento[io.email] };
      if (io.organizzatore) { d.conti = D.conti; d.urlFoglio = '#'; d.log = D.log; }
      return rispondi(d);
    },
    invia: function (r) {
      var terzi = !!r.per && r.per !== io.email, b = terzi ? r.per : io.email;
      var e = L.valida(r, { oggi: oggi(), contoSalvato: !!D.conti[b], storico: storico(b), terzi: terzi, livello: io.livello });
      if (io.condiviso && !terzi) e.errori.push('Scegli la persona che ha sostenuto le spese.');
      if (e.errori.length) return errore(e.errori.join(' '));
      if (!terzi && r.conto) D.conti[b] = { nome: io.nome, intestatario: r.conto.intestatario, iban: L.ibanLeggibile(r.conto.iban) };
      var codice = 'SP-' + oggi().slice(0, 4) + '-' + String(D.contatore++).padStart(4, '0');
      var n = { codice: codice, inviata: adesso(), email: b, nome: persone[b][0], totale: e.totale, stato: terzi ? 'Da confermare' : 'Inviata', senzaScontrino: e.senzaScontrino,
        avvisi: e.avvisi.filter(function (a) { return /^Spesa \d/.test(a); }).join(' · '), compilata: terzi ? io.email : '', confermata: '', ritardo: r.ritardo || '', dipendente: !!r.dipendente, decisioneConsiglio: '',
        voci: r.voci.map(function (v, i) { var o = Object.assign({}, v, { n: i + 1, importo: L.importoVoce(v), quantita: L.numero(v.quantita) || 0, link: v.file ? '#' : '' }); delete o.file; if (!L.serveAutorizzazione(v)) o.autDa = o.autIl = ''; return o; }) };
      n.consiglio = e.consiglio || L.delPresidente(n, cariche);
      D.richieste.unshift(n);
      log(codice, terzi ? 'Inserita per altri' : 'Inviata', (terzi ? 'per ' + n.nome + ', ' : '') + L.euro(e.totale) + ', ' + r.voci.length + ' voci, ' + e.senzaScontrino + ' senza scontrino');
      return rispondi({ codice: codice, totale: e.totale, avvisi: e.avvisi, daConfermare: terzi });
    },
    conferma: function (codice, d) {
      var r = trova(codice);
      var come = L.comeConferma(io.email, r, [P, V]);
      if (!come || (come === 'gestore' && !d.ok)) return errore('Non puoi confermare questa richiesta.');
      if (d.ok) {
        var err = L.erroriDichiarazioni(r.voci, { livello: io.livello, dipendente: r.dipendente, gestore: come === 'gestore' }, d.dichiarazioni);
        if (err.length) return errore(err.join(' '));
        r.stato = 'Inviata'; r.confermata = adesso(); r.confermataDa = io.email; log(codice, 'conferma', come === 'gestore' ? 'al posto di ' + r.nome : '');
      } else {
        if (String(d.motivo || '').trim().length < 5) return errore('Scrivi perché non confermi la richiesta.');
        r.stato = 'Respinta'; r.gestitaDa = io.email; r.motivoRifiuto = 'Non confermata da ' + io.nome + ': ' + d.motivo; log(codice, 'non conferma', r.motivoRifiuto);
      }
      return rispondi({ codice: codice, stato: r.stato });
    },
    avvisoConto: function (spento) { D.avvisoSpento[io.email] = !!spento; return rispondi({ avvisoContoSpento: !!spento }); },
    salvaConto: function (c) {
      if (!L.ibanValido(c.iban)) return errore('IBAN non valido: controllalo.');
      D.conti[io.email] = { nome: io.nome, intestatario: c.intestatario, iban: L.ibanLeggibile(c.iban) };
      log('', 'Conto aggiornato', L.ibanMascherato(c.iban));
      return rispondi({ intestatario: c.intestatario, iban: L.ibanLeggibile(c.iban) });
    },
    decidi: function (codice, azione, d) {
      var r = trova(codice), prima = r.stato, dett = '';
      if (azione === 'rimborsa' || azione === 'nota') { if (!io.paga) return errore('Non puoi segnare bonifici o note su questa richiesta.'); }
      else if (!L.puoDecidere(io.email, r, cariche)) return errore('Non puoi decidere su questa richiesta.');
      if (azione === 'approva') {
        if (L.serveConsiglio(r, cariche)) {
          if (String(d.consiglio || '').trim().length < 5) return errore('Scrivi data e modo della decisione del Consiglio Direttivo.');
          r.decisioneConsiglio = d.consiglio; dett = 'Consiglio Direttivo: ' + d.consiglio;
        }
        r.stato = 'Approvata'; r.gestitaDa = io.email; r.decisa = adesso();
      }
      if (azione === 'respingi') {
        if (String(d.motivo || '').trim().length < 5) return errore('Scrivi il motivo del rifiuto: arriva al volontario.');
        r.stato = 'Respinta'; r.motivoRifiuto = dett = d.motivo; r.gestitaDa = io.email; r.decisa = adesso();
      }
      if (azione === 'rimborsa') { r.stato = 'Rimborsata'; r.conto = L.CONTI[0]; r.rimborsata = d.data; dett = r.conto + ', ' + d.data; }
      if (azione === 'riapri') {
        r.stato = r.compilata && !r.confermata ? 'Da confermare' : 'Inviata';
        r.conto = r.rimborsata = r.motivoRifiuto = r.gestitaDa = r.decisa = r.decisioneConsiglio = '';
        dett = 'era ' + prima + (r.stato === 'Da confermare' ? ', ora Da confermare' : '');
      }
      if (azione === 'nota') r.note = dett = d.testo;
      log(codice, azione, dett);
      return rispondi({ codice: codice, stato: r.stato });
    }
  };
})();
