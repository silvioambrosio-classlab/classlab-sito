/* =====================================================================
   CLASSLAB · ANAGRAFICA — MODALITÀ PROVA (/anagrafica/?demo)
   Dati inventati, tutto resta nel browser: nessuna chiamata agli script.
   Imita le risposte di docs/anagrafica/Code.gs e, per l'import, quelle
   dello script dei turni (elencoPermessi e getDati).
   ===================================================================== */
window.AnagraficaDemo = (function () {
  var OPZIONI = {
    tipo: ['Volontario', 'Socio', 'Entrambi', 'Studente FSL', 'Altro'],
    peer: ['Sì', 'No'],
    peer_ambito: ['Biologia', 'Fisica', 'Entrambi']
  };
  var io = { email: 'silvio.ambrosio@classlab.it' };
  var n = 3;
  function p(id, nome, cognome, x) {
    return Object.assign({ id: id, nome: nome, cognome: cognome, email: '', nome_turni: '', tipo: '', peer: 'No', peer_data: '', peer_ambito: '',
      ore_anno: '', note: '', creata_il: '2026-10-01 10:00:00', creata_da: io.email, modificata_il: '2026-11-20 18:30:00', modificata_da: io.email }, x || {});
  }
  var persone = [
    p('Pdemo00001', 'Mario', 'Rossi', { email: 'mario.rossi@classlab.it', nome_turni: 'Mario', tipo: 'Entrambi', peer: 'Sì', peer_data: '2024-03-15', peer_ambito: 'Biologia', note: 'Disponibile soprattutto il martedì.\nHa la macchina per le uscite fuori Trieste.' }),
    p('Pdemo00002', 'Anna', 'Bianchi', { email: 'anna.bianchi@classlab.it', nome_turni: 'Anna B.', tipo: 'Volontario' }),
    p('Pdemo00003', 'Luca', 'Verdi', { tipo: 'Studente FSL', note: 'Liceo Oberdan, progetto FSL 2026-27.' })
  ];
  var turni = {
    permessi: { dominio: 'classlab.it', utenti: [
      { email: 'mario.rossi@classlab.it', nome: 'Mario' },
      { email: 'anna.bianchi@classlab.it', nome: 'Anna B.' },
      { email: 'giulia.esposito@classlab.it', nome: 'Giulia' },
      { email: 'info@classlab.it', nome: '' }
    ] },
    // giornate relative a oggi, per vedere ore svolte e in programma
    dati: { team: ['Mario', 'Anna B.', 'Giulia', 'Paolo T.', 'Sara'], giornate: [
      g(-400, '2025/26', [t('9-11', ['Mario']), t('11-13', ['Mario', 'Anna B.'])]),
      g(-40, '2026/27', [t('8:30-10:30', ['Mario', 'Sara']), t('10:30-12:30', ['Mario']), t('9-11', ['Elena M.'])]),
      g(-10, '2026/27', [t('9-11', ['Mario', 'Anna B.']), t('10-12', ['Mario'])]),           // sovrapposti: 3 ore, non 4
      g(-5, '2026/27', [t('9-11', ['Mario'])], true),                                        // da riprogrammare: non conta
      g(20, '2026/27', [t('9-12', ['Mario', 'Giulia'])])
    ] }
  };

  function g(giorni, anno, turni, rip) {
    var d = new Date(); d.setDate(d.getDate() + giorni);
    var iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    return { data: iso, anno: anno, riprogrammare: !!rip, turni: turni };
  }
  function t(orario, persone) { return { orario: orario, posti: [{ tipo: 'team', persone: persone }] }; }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function copia(x) { return JSON.parse(JSON.stringify(x)); }
  function attesa(x) { return new Promise(function (ok) { setTimeout(function () { ok(copia(x)); }, 300); }); }
  function errore(m) { return new Promise(function (ok, ko) { setTimeout(function () { ko(new Error(m)); }, 300); }); }
  function adesso() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + ' ' + d.toTimeString().slice(0, 8); }
  function ordina(a, b) { return (a.cognome || a.nome).localeCompare(b.cognome || b.nome, 'it', { sensitivity: 'base' }) || a.nome.localeCompare(b.nome, 'it'); }
  function elenco(extra) { return Object.assign({ persone: persone.slice().sort(ordina), opzioni: OPZIONI, io: io }, extra || {}); }
  function uguale(x, d) {
    return (d.email && x.email === d.email) || (d.cognome && norm(x.nome + ' ' + x.cognome) === norm(d.nome + ' ' + d.cognome)) ||
      (d.nome_turni && norm(x.nome_turni) === norm(d.nome_turni));
  }

  return {
    elenco: function () { return attesa(elenco()); },
    salva: function (d) {
      d = Object.assign({}, d);
      if (!String(d.nome || '').trim()) return errore('Scrivi almeno il nome.');
      if (d.ore_anno && !/^\d+([.,]\d+)?$/.test(d.ore_anno)) return errore('Ore di attività: scrivi un numero.');
      if (d.peer !== 'Sì') { d.peer_data = ''; d.peer_ambito = ''; }
      d.ore_anno = d.ore_anno ? String(Number(String(d.ore_anno).replace(',', '.'))) : '';
      if (d.id) {
        var i = persone.findIndex(function (x) { return x.id === d.id; });
        if (i < 0) return errore('Scheda non trovata.');
        persone[i] = Object.assign({}, persone[i], d, { modificata_il: adesso(), modificata_da: io.email });
      } else {
        if (persone.some(function (x) { return uguale(x, d); })) return errore('Esiste già una scheda con questo nome.');
        d.id = 'Pdemo' + String(++n).padStart(5, '0');
        persone.push(p(d.id, d.nome, d.cognome, Object.assign(d, { creata_il: adesso(), modificata_il: adesso() })));
      }
      return attesa(elenco({ salvata: d.id }));
    },
    elimina: function (id) {
      persone = persone.filter(function (x) { return x.id !== id; });
      return attesa(elenco());
    },
    importa: function (lista) {
      var a = 0, s = 0;
      lista.forEach(function (d) {
        if (!d.nome || persone.some(function (x) { return uguale(x, d); })) { s++; return; }
        persone.push(p('Pdemo' + String(++n).padStart(5, '0'), d.nome, d.cognome || '', { email: d.email || '', nome_turni: d.nome_turni || '' }));
        a++;
      });
      return attesa(elenco({ aggiunti: a, saltati: s }));
    },
    // finto script dei turni, usato solo dall'import
    turni: function (fn) {
      if (fn === 'elencoPermessi') return attesa(turni.permessi);
      if (fn === 'getDati') return attesa(turni.dati);
      return errore('Funzione non valida.');
    }
  };
})();
