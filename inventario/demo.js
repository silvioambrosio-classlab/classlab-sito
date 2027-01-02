/* =====================================================================
   CLASSLAB · INVENTARIO — MODALITÀ PROVA (/inventario/?demo)
   Scatole, materiali e quantità inventati. Tutto resta nel browser: nessuna
   chiamata allo script. Ricaricando la pagina si riparte da capo.
   ===================================================================== */
window.InventarioDemo = (function () {
  var L = InvLogica, IO = 'utente.prova@classlab.it';
  var luoghi = [{ codice: 'L01', nome: 'Laboratorio' }, { codice: 'L02', nome: 'Magazzino' }];
  var scatole = [
    { codice: 'Z01', nome: 'Parete nord', area: '', luogo: 'L01', tipo: 'Zona' },
    { codice: 'M01', nome: 'Mobile microscopia', area: '', luogo: 'L01', tipo: 'Mobile' },
    { codice: 'S01', nome: 'Plastica da laboratorio', area: 'Z01', luogo: 'L01', tipo: 'Scatola' },
    { codice: 'S02', nome: 'Vetrini e coloranti', area: 'M01', luogo: 'L01', tipo: 'Scatola' },
    { codice: 'S03', nome: 'Protezione e pulizia', area: '', luogo: 'L02', tipo: 'Scatola' }
  ];
  var articoli = [
    ['A0001', 'S01', 'Eppendorf', 'pezzi', 240, 100], ['A0002', 'S01', 'Pipette Pasteur', 'pezzi', 62, 80],
    ['A0003', 'S01', 'Puntali P10', 'scatole', 5, 2], ['A0004', 'S01', 'Falcon 15 mL', 'pezzi', 34, 20],
    ['A0005', 'S01', 'Parafilm', 'rotoli', 1, 1], ['A0006', 'S02', 'Vetrini', 'pezzi', 150, 60],
    ['A0007', 'S02', 'Vetrini coprioggetto', 'pezzi', 90, 100], ['A0008', 'S02', 'Blu di metilene', 'flaconi', 2, 1],
    ['A0009', 'S02', 'Tamponi', 'pezzi', 0, 40], ['A0010', 'S03', 'Guanti taglia M', 'scatole', 4, 2],
    ['A0011', 'S03', 'Guanti taglia S', 'scatole', 3, 2], ['A0012', 'S03', 'Carta assorbente', 'rotoli', 6, null]
  ].map(function (a) { return { id: a[0], scatola: a[1], nome: a[2], unita: a[3], quantita: a[4], soglia: a[5], pezzi: null }; });
  var movimenti = [], log = [];
  var locali = window.INVENTARIO_LOCALE; // solo anteprima sul PC: dati veri messi da server.js, mai pubblicati

  function adesso(meno) {
    var d = new Date(Date.now() - (meno || 0) * 36e5), z = function (n) { return String(n).padStart(2, '0'); };
    return z(d.getDate()) + '/' + z(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + z(d.getHours()) + ':' + z(d.getMinutes());
  }
  function aggiungi(op, righe, nota, chi, meno) {
    righe.forEach(function (m) { movimenti.unshift(Object.assign({ op: op, t: Date.now() - (meno || 0) * 36e5, quando: adesso(meno), chi: chi || IO, nota: nota || '' }, m)); });
  }
  if (locali) { luoghi = locali.luoghi || []; scatole = locali.scatole; articoli = locali.articoli; movimenti = locali.movimenti; log = locali.log || []; }
  else {
  aggiungi('prova-vecchia-1', [{ id: 'A0009', scatola: 'S02', nome: 'Tamponi', tipo: 'Prelievo', variazione: -21, prima: 21, dopo: 0 }], 'Uscita Epiteliali', 'collega.prova@classlab.it', 50);
  aggiungi('prova-vecchia-2', [{ id: 'A0010', scatola: 'S03', nome: 'Guanti taglia M', tipo: 'Carico', variazione: 3, prima: 1, dopo: 4 }], '', 'collega.prova@classlab.it', 26);
  }

  function annota(righe) { righe.forEach(function (m) { log.unshift(Object.assign({ t: Date.now(), quando: adesso(), chi: IO }, m)); }); }
  function risposta(f) {
    return new Promise(function (ok, ko) { setTimeout(function () { try { ok(JSON.parse(JSON.stringify(f()))); } catch (e) { ko(e); } }, 200); });
  }
  function tutto() { return { luoghi: luoghi, scatole: scatole, articoli: articoli, movimenti: movimenti, totaleMovimenti: movimenti.length, log: log, totaleLog: log.length, utente: IO, gestore: true, urlFoglio: '', avvisi: [] }; }
  function scrivi(op, righe, nota) {
    righe.forEach(function (m) { articoli.filter(function (a) { return a.id === m.id; })[0].quantita = m.dopo; });
    aggiungi(op, righe, nota);
  }
  return {
    avvio: function () { return risposta(tutto); },
    registra: function (r) { return risposta(function () { if (!movimenti.some(function (m) { return m.op === r.op; })) scrivi(r.op, L.registra(articoli, r), r.nota); return tutto(); }); },
    annulla: function (op) { return risposta(function () { scrivi(L.opAnnullo(op), L.annulla(articoli, movimenti, op), ''); return tutto(); }); },
    salvaLuogo: function (l) { return risposta(function () {
      var n = L.luogo(luoghi, l), v = luoghi.filter(function (x) { return x.codice === n.codice; })[0];
      annota(L.modifiche('luogo', v, n));
      if (v) Object.assign(v, n); else luoghi.push(n); return tutto(); }); },
    salvaScatola: function (s) { return risposta(function () {
      var n = L.scatola(scatole, luoghi, s, articoli), v = scatole.filter(function (x) { return x.codice === n.codice; })[0];
      annota(L.modifiche('scatola', v, n));
      if (v) Object.assign(v, n); else scatole.push(n);
      scatole.forEach(function (x) { if (x.area === n.codice) x.luogo = n.luogo; }); return tutto(); }); },
    salvaArticolo: function (a) { return risposta(function () {
      var n = L.articolo(articoli, scatole, a), v = articoli.filter(function (x) { return x.id === n.id; })[0];
      annota(L.modifiche('articolo', v, n));
      if (v) Object.assign(v, n); else { articoli.push(n); aggiungi('nuovo-' + n.id, [{ id: n.id, scatola: n.scatola, nome: n.nome, tipo: 'Conta', variazione: n.quantita, prima: 0, dopo: n.quantita }], 'Nuovo materiale'); }
      return tutto(); }); }
  };
})();
