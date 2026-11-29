/* =====================================================================
   CLASSLAB · SPESE — MODALITÀ PROVA (/spese/?demo)
   Dati inventati, tutto resta nel browser: nessuna chiamata allo script.
   /spese/?demo            → vista organizzatore
   /spese/?demo=volontario → vista di un volontario
   ===================================================================== */
window.SpeseDemo = (function () {
  var L = window.SpeseLogica;
  var volontario = /demo=volontario/.test(location.search);
  var nuovo = /demo=nuovo/.test(location.search); // volontario senza richieste né conto
  var io = nuovo ? { email: 'giada.neri@classlab.it', nome: 'Giada Neri', livello: 4, organizzatore: false }
    : volontario ? { email: 'mario.rossi@classlab.it', nome: 'Mario Rossi', livello: 3, organizzatore: false }
    : { email: 'silvio.ambrosio@classlab.it', nome: 'Silvio Ambrosio', livello: 1, organizzatore: true };
  var avvisoSpento = false;
  function oggi() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function giorni(n) { var d = new Date(Date.now() - n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  var contatore = 6;
  var conti = {
    'mario.rossi@classlab.it': { nome: 'Mario Rossi', intestatario: 'Mario Rossi', iban: 'IT60 X054 2811 1010 0000 0123 456' },
    'anna.bianchi@classlab.it': { nome: 'Anna Bianchi', intestatario: 'Anna Bianchi', iban: 'IT02 L123 4512 3451 2345 6789 012' },
    'luca.verdi@classlab.it': { nome: 'Luca Verdi', intestatario: 'Luca Verdi', iban: 'IT60 X054 2811 1010 0000 0123 456' }
  };
  var richieste = [
    { codice: 'SP-2026-0005', inviata: giorni(0) + ' 18:42', email: 'anna.bianchi@classlab.it', nome: 'Anna Bianchi', totale: 23.6, stato: 'Inviata', senzaScontrino: 1, avvisi: '',
      voci: [{ n: 1, data: giorni(1), categoria: 'Materiali didattici', motivo: 'Guanti in nitrile e pipette per elettroforesi', importo: 15.2, scontrino: true, link: '#' },
             { n: 2, data: giorni(1), categoria: 'Trasporti', motivo: 'Biglietto autobus andata e ritorno, I.C. Roiano', importo: 8.4, scontrino: false }] },
    { codice: 'SP-2026-0004', inviata: giorni(2) + ' 21:10', email: 'mario.rossi@classlab.it', nome: 'Mario Rossi', totale: 46.9, stato: 'Inviata', senzaScontrino: 0, avvisi: '',
      voci: [{ n: 1, data: giorni(3), categoria: 'Stampa e cancelleria', motivo: 'Stampa schede di laboratorio per 3 classi', importo: 46.9, scontrino: true, link: '#' }] },
    { codice: 'SP-2026-0003', inviata: giorni(6) + ' 09:15', email: 'luca.verdi@classlab.it', nome: 'Luca Verdi', totale: 62, stato: 'Approvata', senzaScontrino: 0, avvisi: '', gestitaDa: 'giulio.prodan@classlab.it',
      voci: [{ n: 1, data: giorni(8), categoria: 'Materiali didattici', motivo: 'Cipolle, sale e detersivo per estrazione DNA', importo: 12, scontrino: true, link: '#' },
             { n: 2, data: giorni(8), categoria: 'Trasporti', motivo: 'Treno Trieste–Pordenone per uscita a Travesio', importo: 50, scontrino: true, link: '#' }] },
    { codice: 'SP-2026-0002', inviata: giorni(12) + ' 20:01', email: 'mario.rossi@classlab.it', nome: 'Mario Rossi', totale: 18.5, stato: 'Rimborsata', senzaScontrino: 0, avvisi: '',
      conto: 'Silvio (personale)', rimborsata: giorni(9), gestitaDa: 'silvio.ambrosio@classlab.it',
      voci: [{ n: 1, data: giorni(14), categoria: 'Eventi', motivo: 'Acqua e merenda per giornata di formazione', importo: 18.5, scontrino: true, link: '#' }] },
    { codice: 'SP-2026-0001', inviata: giorni(20) + ' 22:30', email: 'anna.bianchi@classlab.it', nome: 'Anna Bianchi', totale: 35, stato: 'Respinta', senzaScontrino: 1, avvisi: '',
      motivoRifiuto: 'Spesa non concordata prima con gli organizzatori.', gestitaDa: 'giulio.prodan@classlab.it',
      voci: [{ n: 1, data: giorni(21), categoria: 'Altro', motivo: 'Cena dopo il laboratorio', importo: 35, scontrino: false }] }
  ];
  function attesa(x) { return new Promise(function (ok) { setTimeout(function () { ok(JSON.parse(JSON.stringify(x))); }, 350); }); }
  function storico() {
    var out = [];
    richieste.forEach(function (r) { if (r.email === io.email && r.stato !== 'Respinta') r.voci.forEach(function (v) { if (!v.scontrino) out.push({ data: v.data, importo: v.importo }); }); });
    return out;
  }
  return {
    attivo: true,
    avvio: function () {
      var d = { utente: io, conto: conti[io.email] ? { intestatario: conti[io.email].intestatario, iban: conti[io.email].iban } : null,
        richieste: io.organizzatore ? richieste : richieste.filter(function (r) { return r.email === io.email; }),
        storico: storico(), oggi: oggi(), test: true, maxFileMb: 10, avvisoContoSpento: avvisoSpento };
      if (io.organizzatore) { d.conti = conti; d.urlFoglio = '#'; }
      return attesa(d);
    },
    invia: function (r) {
      var e = L.valida(r, { oggi: oggi(), contoSalvato: !!conti[io.email], storico: storico() });
      if (e.errori.length) return Promise.reject(new Error(e.errori.join(' ')));
      if (r.conto) conti[io.email] = { nome: io.nome, intestatario: r.conto.intestatario, iban: L.ibanLeggibile(r.conto.iban) };
      var codice = 'SP-2026-' + String(contatore++).padStart(4, '0');
      richieste.unshift({ codice: codice, inviata: oggi() + ' ' + new Date().toTimeString().slice(0, 5), email: io.email, nome: io.nome, totale: e.totale,
        stato: 'Inviata', senzaScontrino: e.senzaScontrino, avvisi: '',
        voci: r.voci.map(function (v, i) { return { n: i + 1, data: v.data, categoria: v.categoria, motivo: v.motivo, importo: L.cent(L.numero(v.importo)), scontrino: !!v.file, link: v.file ? '#' : '' }; }) });
      return attesa({ codice: codice, totale: e.totale, avvisi: e.avvisi });
    },
    avvisoConto: function (spento) { avvisoSpento = !!spento; return attesa({ avvisoContoSpento: avvisoSpento }); },
    salvaConto: function (c) {
      if (!L.ibanValido(c.iban)) return Promise.reject(new Error('IBAN non valido: controllalo.'));
      conti[io.email] = { nome: io.nome, intestatario: c.intestatario, iban: L.ibanLeggibile(c.iban) };
      return attesa({ intestatario: c.intestatario, iban: L.ibanLeggibile(c.iban) });
    },
    decidi: function (codice, azione, d) {
      var r = richieste.filter(function (x) { return x.codice === codice; })[0];
      if (azione === 'approva') { r.stato = 'Approvata'; r.gestitaDa = io.email; }
      if (azione === 'respingi') { r.stato = 'Respinta'; r.motivoRifiuto = d.motivo; r.gestitaDa = io.email; }
      if (azione === 'rimborsa') { r.stato = 'Rimborsata'; r.conto = d.conto; r.rimborsata = d.data; }
      if (azione === 'riapri') { r.stato = 'Inviata'; r.conto = ''; r.rimborsata = ''; r.motivoRifiuto = ''; }
      if (azione === 'nota') r.note = d.testo;
      return attesa({ codice: codice, stato: r.stato });
    }
  };
})();
