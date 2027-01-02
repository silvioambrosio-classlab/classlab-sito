/* =====================================================================
   CLASSLAB · INVENTARIO — LOGICA COMUNE
   Questo file è identico in due posti: inventario/logica.js (sito) e
   Logica.js (script "ClassLab - Inventario"). Se lo cambi, copialo anche
   nell'altro posto. Non legge e non scrive dati: calcola soltanto.
   ===================================================================== */
var InvLogica = (function () {
  var TIPI = { prelievo: 'Prelievo', carico: 'Carico', conta: 'Conta', annullo: 'Annullamento' };

  /** "2,5" → 2.5; null se non è un numero da 0 in su. */
  function numero(v) {
    if (typeof v === 'number') return isFinite(v) && v >= 0 ? tondo(v) : null;
    var s = String(v == null ? '' : v).trim().replace(',', '.');
    return /^\d+(\.\d+)?$/.test(s) ? tondo(Number(s)) : null;
  }
  function tondo(n) { return Math.round(n * 100) / 100; }
  var SINGOLARE = { pezzi: 'pezzo', confezioni: 'confezione', scatole: 'scatola', rotoli: 'rotolo', flaconi: 'flacone', bottiglie: 'bottiglia', buste: 'busta' };
  /** Chi conta i pezzi uno a uno non ha "pezzi per confezione": il totale verrebbe moltiplicato due volte. */
  function contaPezzi(unita) { return /^(pezz[io]|pz\.?)$/i.test(String(unita).trim()); }
  /** "12 confezioni da 25 (300 pezzi)", "1 rotolo", "8 pezzi" */
  function descrivi(a) {
    var u = a.quantita === 1 ? SINGOLARE[a.unita] || a.unita : a.unita;
    return testo(a.quantita) + ' ' + u + (a.pezzi && !contaPezzi(a.unita) ? ' da ' + testo(a.pezzi) + ' (' + testo(a.quantita * a.pezzi) + ' pezzi)' : '');
  }
  function testo(n) { return String(tondo(n)).replace('.', ','); }

  /** Sotto scorta: la quantità è uguale o inferiore alla soglia. Senza soglia, solo quando è finito. */
  function stato(a) {
    if (a.quantita <= 0) return 'finito';
    return a.soglia != null && a.quantita <= a.soglia ? 'basso' : 'ok';
  }

  /**
   * Calcola una registrazione, senza scrivere nulla.
   * articoli: [{id, scatola, nome, quantita}]
   * r: {op, scatola, tipo: prelievo|carico|conta, righe: [{id, q, ultimo}], nota}
   * ultimo: la persona ha preso l'ultimo pezzo. Vale solo per i prelievi e anche senza quantità (movimento 0). La quantità non si corregge da sola: decide Giulio.
   * Restituisce i movimenti: [{id, scatola, nome, tipo, variazione, prima, dopo, ultimo}]. Se una riga non va, si ferma tutto.
   */
  function registra(articoli, r) {
    if (['prelievo', 'carico', 'conta'].indexOf(r.tipo) < 0) throw new Error('Tipo di registrazione non valido.');
    if (!/^[A-Za-z0-9-]{8,60}$/.test(String(r.op || ''))) throw new Error('Registrazione non valida: ricarica la pagina.');
    var righe = r.righe || [], visti = {};
    if (!righe.length || righe.length > 200) throw new Error('Scegli almeno un materiale.');
    return righe.map(function (x) {
      var a = articoli.filter(function (y) { return y.id === x.id && y.scatola === r.scatola; })[0];
      if (!a) throw new Error('Un materiale non è più qui: ricarica la pagina.');
      if (visti[a.id]) throw new Error('Materiale ripetuto: ' + a.nome + '.');
      visti[a.id] = true;
      var ultimo = r.tipo === 'prelievo' && x.ultimo === true;
      var q = ultimo && String(x.q == null ? '' : x.q).trim() === '' ? 0 : numero(x.q);
      if (q === null || (r.tipo !== 'conta' && q === 0 && !ultimo)) throw new Error('Quantità non valida per ' + a.nome + '.');
      if (r.tipo === 'prelievo' && q > a.quantita) {
        throw new Error(a.nome + ': qui risultano ' + testo(a.quantita) + (ultimo ? '. Scrivi ' + testo(a.quantita) + ' e lascia la spunta: Giulio corregge i conti.' : '. Se ne vedi di più, registra prima una conta.'));
      }
      var dopo = tondo(r.tipo === 'conta' ? q : r.tipo === 'carico' ? a.quantita + q : a.quantita - q);
      var m = { id: a.id, scatola: a.scatola, nome: a.nome, tipo: TIPI[r.tipo], variazione: tondo(dopo - a.quantita), prima: a.quantita, dopo: dopo };
      if (ultimo) m.ultimo = true;
      return m;
    });
  }

  /** Movimenti contrari a quelli dell'operazione. La storia resta: si aggiungono righe, non si cancellano. */
  function annulla(articoli, movimenti, op) {
    var suoi = movimenti.filter(function (m) { return m.op === op; });
    if (!suoi.length) throw new Error('Registrazione non trovata.');
    if (!annullabile(op)) throw new Error('Questa riga è una quantità iniziale o viene dal vecchio modulo: registra una conta.');
    if (suoi[0].tipo === TIPI.annullo) throw new Error('Un annullamento non si annulla: registra di nuovo.');
    if (movimenti.some(function (m) { return m.op === opAnnullo(op); })) throw new Error('Questa registrazione è già annullata.');
    return suoi.map(function (m) {
      var a = articoli.filter(function (y) { return y.id === m.id; })[0];
      if (!a) throw new Error(m.nome + ' non è più in inventario: correggi a mano.');
      var dopo = tondo(a.quantita - m.variazione);
      if (dopo < 0) throw new Error(a.nome + ': la quantità diventerebbe negativa. Registra una conta.');
      return { id: a.id, scatola: a.scatola, nome: a.nome, tipo: TIPI.annullo, variazione: tondo(-m.variazione), prima: a.quantita, dopo: dopo };
    });
  }
  /** Nota del movimento: "Ultimo pezzo" resta scritto nella storia. */
  function notaDi(m, nota) { return m.ultimo ? 'Ultimo pezzo' + (nota ? ' · ' + nota : '') : nota || ''; }
  function annullabile(op) { return !/^(nuovo|modulo)-/.test(op); }
  function opAnnullo(op) { return 'annullo-' + op; }

  /** Prossimo codice libero: S01, S02… oppure A0001, A0002… */
  function prossimo(codici, lettera, cifre) {
    var max = codici.reduce(function (m, c) {
      var x = new RegExp('^' + lettera + '(\\d+)$').exec(String(c)); return x ? Math.max(m, Number(x[1])) : m;
    }, 0);
    return lettera + String(max + 1).padStart(cifre, '0');
  }

  function campo(v, max, nome, obbligatorio) {
    v = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
    if (obbligatorio && !v) throw new Error('Scrivi ' + nome + '.');
    if (v.length > max) throw new Error('Testo troppo lungo: ' + nome + '.');
    return v;
  }
  function uguale(a, b) { return String(a).trim().toLowerCase() === String(b).trim().toLowerCase(); }

  /** Un luogo contiene mobili e zone. I materiali stanno direttamente nel mobile o nella zona. Tutti e due hanno un QR, il luogo no.
      Nel codice e nel foglio "scatola" = mobile o zona: il nome viene dalla prima versione. */
  var POSTI = ['Mobile', 'Zona'];

  /** Controlla un luogo da salvare (per esempio "Laboratorio"). Senza codice = nuovo. Il luogo non ha QR. */
  function luogo(tutti, l) {
    var vecchio = l.codice ? tutti.filter(function (x) { return x.codice === l.codice; })[0] : null;
    if (l.codice && !vecchio) throw new Error('Luogo non trovato: ricarica la pagina.');
    var nome = campo(l.nome, 60, 'il nome del luogo', true);
    if (tutti.some(function (x) { return uguale(x.nome, nome) && x !== vecchio; })) throw new Error('Esiste già un luogo con questo nome.');
    return { codice: vecchio ? vecchio.codice : prossimo(tutti.map(function (x) { return x.codice; }), 'L', 2), nome: nome };
  }

  /** Controlla un mobile o una zona da salvare. Senza codice = nuovo.
      Il codice nasce dal tipo (M01, Z01) e poi non cambia più: è nel QR. I codici S01, S02… vengono dalle versioni precedenti e restano validi. */
  function scatola(tutte, luoghi, s) {
    var vecchia = s.codice ? tutte.filter(function (x) { return x.codice === s.codice; })[0] : null;
    if (s.codice && !vecchia) throw new Error('Codice non trovato: ricarica la pagina.');
    var tipo = s.tipo || (vecchia ? vecchia.tipo : POSTI[0]);
    if (POSTI.indexOf(tipo) < 0) throw new Error('Tipo non valido.');
    var nome = campo(s.nome, 60, 'il nome', true);
    if (!luoghi.some(function (x) { return x.codice === s.luogo; })) throw new Error('Scegli il luogo.');
    if (tutte.some(function (x) { return x.luogo === s.luogo && uguale(x.nome, nome) && x !== vecchia; })) throw new Error('In questo luogo esiste già «' + nome + '».');
    return { codice: vecchia ? vecchia.codice : prossimo(tutte.map(function (x) { return x.codice; }), tipo.charAt(0), 2), nome: nome, luogo: s.luogo, tipo: tipo };
  }

  /** Controlla un materiale da salvare. La quantità si scrive solo alla creazione: poi cambia con i movimenti.
      usati: codici già presenti nei movimenti, da non riassegnare anche se il materiale è stato tolto. */
  function articolo(tutti, scatole, a, usati) {
    var vecchio = a.id ? tutti.filter(function (x) { return x.id === a.id; })[0] : null;
    if (a.id && !vecchio) throw new Error('Materiale non trovato: ricarica la pagina.');
    if (!scatole.some(function (x) { return x.codice === a.scatola; })) throw new Error('Mobile o zona non trovati: ricarica la pagina.');
    var nome = campo(a.nome, 80, 'il nome del materiale', true);
    if (tutti.some(function (x) { return x.scatola === a.scatola && uguale(x.nome, nome) && x !== vecchio; })) throw new Error('Qui c\'è già ' + nome + '.');
    var senzaSoglia = String(a.soglia == null ? '' : a.soglia).trim() === '', soglia = senzaSoglia ? null : numero(a.soglia);
    if (!senzaSoglia && soglia === null) throw new Error('La scorta minima deve essere un numero.');
    var senzaPezzi = String(a.pezzi == null ? '' : a.pezzi).trim() === '', pezzi = senzaPezzi ? null : numero(a.pezzi);
    if (!senzaPezzi && !(pezzi >= 1)) throw new Error('I pezzi per confezione devono essere un numero.');
    var unita = campo(a.unita, 20, "l'unità", false) || 'pezzi';
    if (pezzi !== null && contaPezzi(unita)) throw new Error('Se conti in pezzi, lascia vuoto «Pezzi in ogni confezione». Se conti le confezioni, scrivi «confezioni» come unità.');
    var q = vecchio ? vecchio.quantita : numero(a.quantita);
    if (q === null) throw new Error('Scrivi la quantità presente ora.');
    return { id: vecchio ? vecchio.id : prossimo(tutti.map(function (x) { return x.id; }).concat(usati || []), 'A', 4), scatola: a.scatola,
      nome: nome, unita: unita, quantita: q, soglia: soglia, pezzi: pezzi };
  }

  var CAMPI = {
    luogo: [['nome', 'Nome']],
    scatola: [['nome', 'Nome'], ['tipo', 'Tipo'], ['luogo', 'Luogo']],
    articolo: [['nome', 'Nome'], ['scatola', 'Mobile o zona'], ['unita', 'Unità'], ['pezzi', 'Pezzi per confezione'], ['soglia', 'Scorta minima']]
  };
  /** "Zona creata", "Mobile modificato"… */
  function azione(cosa, nuovo, verbo) {
    var nome = cosa === 'luogo' ? 'Luogo' : cosa === 'articolo' ? 'Materiale' : nuovo.tipo;
    return nome + ' ' + verbo + (nome === 'Zona' ? 'a' : 'o');
  }
  /** Righe del log per un luogo, un mobile, una zona o un materiale salvato: una per ogni campo cambiato, una sola se è nuovo, nessuna se è uguale. */
  function modifiche(cosa, vecchio, nuovo) {
    var valore = function (x) { return x == null ? '' : typeof x === 'number' ? testo(x) : String(x); };
    var riga = function (azione, campo, prima, dopo) {
      return { azione: azione, scatola: cosa === 'luogo' ? '' : cosa === 'scatola' ? nuovo.codice : nuovo.scatola, codice: nuovo.codice || nuovo.id, nome: nuovo.nome, campo: campo, prima: prima, dopo: dopo };
    };
    if (!vecchio) {
      return [riga(azione(cosa, nuovo, 'creat'), '', '',
        CAMPI[cosa].filter(function (c) { return valore(nuovo[c[0]]); }).map(function (c) { return c[1] + ': ' + valore(nuovo[c[0]]); }).join(' · '))];
    }
    return CAMPI[cosa].filter(function (c) { return valore(vecchio[c[0]]) !== valore(nuovo[c[0]]); })
      .map(function (c) { return riga(azione(cosa, nuovo, 'modificat'), c[1], valore(vecchio[c[0]]), valore(nuovo[c[0]])); });
  }

  return { TIPI: TIPI, modifiche: modifiche, numero: numero, testo: testo, descrivi: descrivi, annullabile: annullabile, stato: stato, registra: registra, annulla: annulla, opAnnullo: opAnnullo, notaDi: notaDi, POSTI: POSTI, luogo: luogo, scatola: scatola, articolo: articolo };
})();
