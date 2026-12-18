/* =====================================================================
   CLASSLAB · SPESE — LOGICA CONDIVISA
   ---------------------------------------------------------------------
   Stesso file in due posti (tenerli identici):
     - sito:        spese/logica.js
     - Apps Script: Logica.js (progetto "ClassLab - Spese", account info@)
   Funzioni pure: nessun accesso a fogli, rete o pagina.
   ===================================================================== */
var SpeseLogica = (function () {
  var LIMITI = { giorno: 10, mese: 150 };   // art. 17, c. 4, D.Lgs. 117/2017 (spese senza documento)
  var MAX_VOCI = 20;
  var MAX_IMPORTO = 5000;                   // per singola voce: oltre è quasi certamente un errore di battitura
  var STATI = ['Inviata', 'Approvata', 'Respinta', 'Rimborsata'];
  var CATEGORIE = ['Materiali didattici', 'Trasporti', 'Alloggio', 'Stampa e cancelleria', 'Sito e servizi IT', 'Eventi', 'Altro'];
  var CONTI = ['Conto ClassLab', 'Silvio (personale)'];

  var DICHIARAZIONI = {
    principale: 'Dichiaro sotto la mia responsabilità, ai sensi degli artt. 46 e 47 del D.P.R. 445/2000 e dell\'art. 17 del D.Lgs. 117/2017 (Codice del Terzo Settore), che le spese elencate sono state effettivamente sostenute personalmente, sono strettamente inerenti alle attività istituzionali o ai progetti dell\'associazione e sono state preventivamente autorizzate secondo le procedure interne. Dichiaro inoltre che l\'importo richiesto costituisce esclusivamente il rimborso di spese effettive (senza alcun compenso o maggiorazione) e che non ho richiesto né otterrò altri rimborsi per le medesime voci da soggetti terzi. Sono consapevole delle sanzioni penali previste dall\'art. 76 del D.P.R. 445/2000 in caso di dichiarazioni false o mendaci.',
    allego: 'Allego copia leggibile della documentazione giustificativa della spesa (fattura, ricevuta o documento fiscale) e mi impegno a conservarne/consegnarne l\'originale secondo quanto previsto dal regolamento interno dell\'associazione.',
    senzaDoc: 'Dichiaro che l\'eventuale voce priva di documento fiscale rientra nei limiti previsti dall\'art. 17, comma 4, del D.Lgs. 117/2017 (non oltre € 10/giorno e € 150/mese) e nelle tipologie ammesse dall\'organo sociale.'
  };

  function cent(x) { return Math.round(Number(x) * 100) / 100; }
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

  /** Quali caselle servono, date le voci. */
  function dichiarazioniRichieste(voci) {
    var conDoc = 0, senza = 0;
    (voci || []).forEach(function (v) { if (v.scontrino) conDoc++; else senza++; });
    return { principale: true, allego: conDoc > 0, senzaDoc: senza > 0 };
  }

  /**
   * Spese senza scontrino oltre i limiti.
   * storico: voci già inviate dalla stessa persona (non respinte) [{data:'AAAA-MM-GG', importo, scontrino:bool}]
   * nuove:   voci della richiesta in corso
   * → [{tipo:'giorno'|'mese', chiave:'AAAA-MM-GG'|'AAAA-MM', totale, limite}]
   */
  function oltreLimiti(storico, nuove, limiti) {
    limiti = limiti || LIMITI;
    var g = {}, m = {}, toccati = { g: {}, m: {} };
    function somma(v, nuova) {
      var imp = cent(numero(v.importo) || 0);
      if (v.scontrino || !v.data || !(imp > 0)) return;
      var d = String(v.data).slice(0, 10), mm = d.slice(0, 7);
      g[d] = cent((g[d] || 0) + imp); m[mm] = cent((m[mm] || 0) + imp);
      if (nuova) { toccati.g[d] = 1; toccati.m[mm] = 1; }
    }
    (storico || []).forEach(function (v) { somma(v, false); });
    (nuove || []).forEach(function (v) { somma(v, true); });
    var out = [];
    Object.keys(toccati.g).sort().forEach(function (d) { if (g[d] > limiti.giorno) out.push({ tipo: 'giorno', chiave: d, totale: g[d], limite: limiti.giorno }); });
    Object.keys(toccati.m).sort().forEach(function (k) { if (m[k] > limiti.mese) out.push({ tipo: 'mese', chiave: k, totale: m[k], limite: limiti.mese }); });
    return out;
  }
  function testoLimite(o) {
    if (o.tipo === 'giorno') {
      var p = o.chiave.split('-');
      return 'Senza scontrino il ' + p[2] + '/' + p[1] + '/' + p[0] + ': ' + euro(o.totale) + ' (limite ' + euro(o.limite) + ' al giorno)';
    }
    var q = o.chiave.split('-'), mesi = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
    return 'Senza scontrino a ' + mesi[Number(q[1]) - 1] + ' ' + q[0] + ': ' + euro(o.totale) + ' (limite ' + euro(o.limite) + ' al mese)';
  }

  /**
   * Controlla una richiesta prima dell'invio (pagina e server).
   * r = { voci:[{data, categoria, motivo, importo, scontrino:bool}], dichiarazioni:{principale, allego, senzaDoc},
   *       conto:{intestatario, iban} | null }
   * opz = { oggi:'AAAA-MM-GG', contoSalvato:bool, storico:[...] }
   * → { errori:[], avvisi:[], totale, senzaScontrino }
   */
  function valida(r, opz) {
    opz = opz || {};
    var errori = [], avvisi = [], voci = (r && r.voci) || [], totale = 0, senza = 0;
    var oggi = opz.oggi || '9999-12-31';
    var minData = String(Number(oggi.slice(0, 4)) - 1) + oggi.slice(4);
    if (!voci.length) errori.push('Aggiungi almeno una spesa.');
    if (voci.length > MAX_VOCI) errori.push('Massimo ' + MAX_VOCI + ' spese per richiesta: dividila in più richieste.');
    voci.forEach(function (v, i) {
      var n = 'Spesa ' + (i + 1) + ': ';
      var imp = numero(v.importo);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v.data || ''))) errori.push(n + 'manca la data.');
      else if (v.data > oggi) errori.push(n + 'la data è nel futuro.');
      else if (v.data < minData) errori.push(n + 'spesa di oltre un anno fa: chiedi prima agli organizzatori.');
      if (CATEGORIE.indexOf(v.categoria) < 0) errori.push(n + 'scegli una categoria.');
      if (String(v.motivo || '').trim().length < 5) errori.push(n + 'scrivi il motivo (almeno qualche parola).');
      if (!(imp > 0)) errori.push(n + 'importo non valido.');
      else if (imp > MAX_IMPORTO) errori.push(n + 'importo oltre ' + euro(MAX_IMPORTO) + ': controlla o contatta gli organizzatori.');
      else totale = cent(totale + imp);
      if (!v.scontrino) senza++;
    });
    var serve = dichiarazioniRichieste(voci), d = (r && r.dichiarazioni) || {};
    if (!d.principale) errori.push('Conferma la dichiarazione del volontario.');
    if (serve.allego && !d.allego) errori.push('Conferma la casella sulla documentazione allegata.');
    if (serve.senzaDoc && !d.senzaDoc) errori.push('Conferma la casella sulle spese senza documento fiscale.');
    // Conto facoltativo: si controlla solo se la persona ha iniziato a compilarlo
    var c = (r && r.conto) || null;
    if (contoCompilato(c)) {
      if (String(c.intestatario || '').trim().length < 3) errori.push('Scrivi l\'intestatario del conto per il bonifico (o svuota i campi del conto).');
      if (!ibanValido(c.iban)) errori.push('IBAN non valido: controllalo (o svuota i campi del conto).');
    } else if (!opz.contoSalvato) {
      avvisi.push('Nessun conto per il bonifico: potrai inserirlo da «Il mio conto».');
    }
    if (senza) avvisi.push(senza === 1 ? '1 spesa senza scontrino.' : senza + ' spese senza scontrino.');
    oltreLimiti(opz.storico, voci, LIMITI).forEach(function (o) { avvisi.push(testoLimite(o) + '.'); });
    return { errori: errori, avvisi: avvisi, totale: totale, senzaScontrino: senza };
  }

  return {
    LIMITI: LIMITI, MAX_VOCI: MAX_VOCI, MAX_IMPORTO: MAX_IMPORTO, STATI: STATI, CATEGORIE: CATEGORIE, CONTI: CONTI,
    DICHIARAZIONI: DICHIARAZIONI, cent: cent, euro: euro, numero: numero,
    normalizzaIban: normalizzaIban, ibanValido: ibanValido, ibanLeggibile: ibanLeggibile, ibanMascherato: ibanMascherato,
    contoCompilato: contoCompilato, dichiarazioniRichieste: dichiarazioniRichieste, oltreLimiti: oltreLimiti, testoLimite: testoLimite, valida: valida
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SpeseLogica;
