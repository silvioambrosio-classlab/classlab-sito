/* =====================================================================
   CLASSLAB · ANAGRAFICA — script Apps Script
   ---------------------------------------------------------------------
   Va incollato in un progetto Apps Script COLLEGATO al foglio Google
   "ClassLab – Anagrafica" (Estensioni → Apps Script).
   Istruzioni complete: docs/anagrafica/LEGGIMI.md

   Una scheda per ogni persona del team: nome, cognome, tipo (volontario,
   socio, entrambi, studente FSL, altro), qualifica di peer educator (data e
   ambito), ore di attività all'anno, note.

   Solo doPost (RISERVATO): ogni chiamata porta il token Google; lo script lo
   verifica (firma, scadenza, dominio, client) e accetta solo il LIVELLO 1.
   Il livello si legge dallo script dei turni (funzione chiSono, scheda
   "Ruoli"), così si cambia in un solo posto: la pagina /permessi/.
   Gli organizzatori qui sotto entrano sempre, anche se lo script dei turni
   non risponde.

   Non rinominare le schede e non inserire colonne in mezzo: eventuali colonne
   nuove vanno aggiunte solo in fondo.
   ===================================================================== */

var ORGANIZZATORI = ['silvio.ambrosio@classlab.it', 'giulio.prodan@classlab.it', 'info@classlab.it'];
var LIVELLI_AMMESSI = [1];
var DOMINIO = 'classlab.it';
// Stesso ID client e stesso script dei turni di turni/config.js
var CLIENT_ID = '318339263635-lc75399bm8rarehjpcvt5q8cvoi2dcm9.apps.googleusercontent.com';
var TURNI_API = 'https://script.google.com/macros/s/AKfycby6FpmUMQUF2AbGRPQj7nTzzxkhwkMtBife1WvF5B89fu5Gn1_iYHuON6ODYdf1BYHX/exec';
var CACHE_LIVELLO_SEC = 120; // un cambio di livello vale entro 2 minuti

var SCHEDE = {
  Persone: ['id', 'nome', 'cognome', 'email', 'nome_turni', 'tipo', 'peer', 'peer_data', 'peer_ambito',
            'ore_anno', 'note', 'creata_il', 'creata_da', 'modificata_il', 'modificata_da'],
  Log: ['quando', 'chi', 'azione', 'id', 'dettaglio']
};
var COLONNE_TESTO = ['id', 'peer_data', 'creata_il', 'modificata_il', 'quando'];

// Voci dei menu a tendina (la pagina le legge da qui)
var OPZIONI = {
  tipo: ['Volontario', 'Socio', 'Entrambi', 'Studente FSL', 'Altro'],
  peer: ['Sì', 'No'],
  peer_ambito: ['Biologia', 'Fisica', 'Entrambi']
};
var MAX = { nome: 60, cognome: 60, email: 120, nome_turni: 40, note: 2000 };
var MAX_ORE = 2000;
var MAX_IMPORT = 300;

/* ---------- ingressi ---------- */

var AZIONI = {
  chiSono: function (utente) { return { email: utente, livello: 1 }; },
  elenco: elenco_,
  salva: salva_,
  elimina: elimina_,
  importa: importa_
};

function doGet() {
  return rispondi_({ ok: false, errore: 'Richiesta non valida.' });
}

function doPost(e) {
  var richiesta;
  try { richiesta = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (err) { return rispondi_({ ok: false, errore: 'Richiesta non valida.' }); }

  var utente = verificaToken_(richiesta.token);
  if (!utente.ok) return rispondi_({ ok: false, auth: !utente.riprova, errore: utente.errore });
  // Account @classlab.it ma non di livello 1: rifiutato dal server, non dalla pagina
  if (!ammesso_(utente.email, richiesta.token)) {
    return rispondi_({ ok: false, errore: 'Pagina riservata ai gestori (livello 1).' });
  }
  if (!AZIONI.hasOwnProperty(richiesta.fn)) return rispondi_({ ok: false, errore: 'Funzione non valida.' });

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var args = Array.isArray(richiesta.args) ? richiesta.args : [];
    var dati = AZIONI[richiesta.fn].apply(null, [utente.email].concat(args));
    return rispondi_({ ok: true, dati: dati });
  } catch (err) {
    return rispondi_({ ok: false, errore: String(err && err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function rispondi_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- verifica del token Google ---------- */

function verificaToken_(token) {
  var scaduta = { ok: false, errore: 'Sessione scaduta: accedi di nuovo.' };
  if (!token || typeof token !== 'string' || token.split('.').length !== 3) return scaduta;
  if (token.indexOf('cls1.') === 0) return verificaSessione_(token, scaduta);
  try {
    var r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token), { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return scaduta;
    var t = JSON.parse(r.getContentText());
    var email = String(t.email || '').toLowerCase();
    if (t.aud !== CLIENT_ID) return scaduta;
    if (!t.exp || Number(t.exp) * 1000 <= Date.now()) return scaduta;
    if (String(t.email_verified) !== 'true' || t.hd !== DOMINIO) return scaduta;
    if (!email || email.split('@')[1] !== DOMINIO) return scaduta;
    return { ok: true, email: email };
  } catch (err) {
    return scaduta;
  }
}

/** Sessione di 10 giorni dell'app ("cls1.…", dal 02/01/2027): la controlla lo script dei turni, che l'ha firmata. In cache 10 minuti. */
function verificaSessione_(token, scaduta) {
  var riprova = { ok: false, riprova: true, errore: 'Controllo dell\'accesso non riuscito: riprova tra poco.' };
  var cache = CacheService.getScriptCache();
  var chiave = 'ses_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token));
  var hit = cache.get(chiave);
  if (hit) return { ok: true, email: hit };
  try {
    var r = UrlFetchApp.fetch(TURNI_API, {
      method: 'post', contentType: 'text/plain;charset=utf-8', muteHttpExceptions: true, followRedirects: true,
      payload: JSON.stringify({ token: token, fn: 'verificaSessione', args: [] })
    });
    var j = JSON.parse(r.getContentText());
    if (!j.ok) return j.auth ? scaduta : riprova;
    var email = String(j.dati.email).toLowerCase();
    if (email.split('@')[1] !== DOMINIO) return scaduta;
    cache.put(chiave, email, Math.max(1, Math.min(600, Math.floor(j.dati.exp - Date.now() / 1000))));
    return { ok: true, email: email };
  } catch (err) {
    return riprova;
  }
}

/* ---------- livello (dallo script dei turni) ---------- */

function ammesso_(email, token) {
  if (ORGANIZZATORI.indexOf(email) >= 0) return true;
  return LIVELLI_AMMESSI.indexOf(livello_(email, token)) >= 0;
}

function livello_(email, token) {
  var cache = CacheService.getScriptCache();
  var chiave = 'liv_' + email;
  var hit = cache.get(chiave);
  if (hit) return Number(hit);
  var liv = 0;
  try {
    var r = UrlFetchApp.fetch(TURNI_API, {
      method: 'post', contentType: 'text/plain;charset=utf-8', muteHttpExceptions: true, followRedirects: true,
      payload: JSON.stringify({ token: token, fn: 'chiSono', args: [] })
    });
    var j = JSON.parse(r.getContentText());
    liv = j && j.ok && j.dati && j.dati.livello ? Number(j.dati.livello) : 0;
  } catch (err) {
    liv = 0;
  }
  if (liv) cache.put(chiave, String(liv), CACHE_LIVELLO_SEC);
  return liv;
}

/* ---------- azioni ---------- */

function elenco_(utente) {
  var persone = tabella_('Persone').map(pubblica_).sort(ordina_);
  return { persone: persone, opzioni: OPZIONI, io: { email: utente } };
}

function salva_(utente, dati) {
  var p = valida_(dati || {});
  var f = foglio_('Persone');
  var ora = adesso_();
  if (p.id) {
    var n = rigaDi_(p.id);
    if (!n) throw new Error('Scheda non trovata: forse è stata eliminata. Ricarica la pagina.');
    var vecchia = oggetto_(f, n);
    var nuova = Object.assign({}, vecchia, p, { modificata_il: ora, modificata_da: utente });
    f.getRange(n, 1, 1, SCHEDE.Persone.length).setValues([riga_(nuova)]);
    log_(utente, 'modifica', p.id, nomeCompleto_(nuova) + cambi_(vecchia, nuova));
  } else {
    controllaDoppione_(p);
    p.id = nuovoId_();
    Object.assign(p, { creata_il: ora, creata_da: utente, modificata_il: ora, modificata_da: utente });
    f.appendRow(riga_(p));
    log_(utente, 'nuova', p.id, nomeCompleto_(p));
  }
  var out = elenco_(utente);
  out.salvata = p.id;
  return out;
}

function elimina_(utente, id) {
  var n = rigaDi_(String(id || ''));
  if (!n) throw new Error('Scheda non trovata.');
  var f = foglio_('Persone');
  var vecchia = oggetto_(f, n);
  f.deleteRow(n);
  log_(utente, 'eliminata', vecchia.id, nomeCompleto_(vecchia) + ' · ' + JSON.stringify(pubblica_(vecchia)));
  return elenco_(utente);
}

/** Aggiunge le persone che non ci sono ancora (stessa email, stesso nome e cognome o stesso nome nei turni). */
function importa_(utente, lista) {
  if (!Array.isArray(lista) || !lista.length) throw new Error('Nessun nome da importare.');
  if (lista.length > MAX_IMPORT) throw new Error('Troppi nomi in una volta (massimo ' + MAX_IMPORT + ').');
  var esistenti = tabella_('Persone');
  var f = foglio_('Persone');
  var ora = adesso_();
  var aggiunti = 0, saltati = 0;
  lista.forEach(function (x) {
    var p;
    try { p = valida_({ nome: x && x.nome, cognome: x && x.cognome, email: x && x.email, nome_turni: x && x.nome_turni, peer: 'No' }); }
    catch (err) { saltati++; return; }
    if (trovaUguale_(esistenti, p)) { saltati++; return; }
    p.id = nuovoId_();
    Object.assign(p, { creata_il: ora, creata_da: utente, modificata_il: ora, modificata_da: utente });
    f.appendRow(riga_(p));
    esistenti.push(p);
    aggiunti++;
  });
  log_(utente, 'import', '', aggiunti + ' aggiunte, ' + saltati + ' già presenti o non valide');
  var out = elenco_(utente);
  out.aggiunti = aggiunti;
  out.saltati = saltati;
  return out;
}

/* ---------- controlli ---------- */

function valida_(d) {
  var p = {};
  p.id = testo_(d.id, 40);
  p.nome = testo_(d.nome, MAX.nome);
  p.cognome = testo_(d.cognome, MAX.cognome);
  p.email = testo_(d.email, MAX.email).toLowerCase();
  p.nome_turni = testo_(d.nome_turni, MAX.nome_turni);
  p.tipo = testo_(d.tipo, 40);
  p.peer = testo_(d.peer, 10) || 'No';
  p.peer_data = testo_(d.peer_data, 10);
  p.peer_ambito = testo_(d.peer_ambito, 20);
  p.ore_anno = testo_(d.ore_anno, 10).replace(',', '.');
  p.note = testo_(d.note, MAX.note, true);

  if (!p.nome) throw new Error('Scrivi almeno il nome.');
  if (p.email && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(p.email)) throw new Error('Email non valida.');
  if (p.tipo && OPZIONI.tipo.indexOf(p.tipo) < 0) throw new Error('Tipo non valido.');
  if (OPZIONI.peer.indexOf(p.peer) < 0) throw new Error('Peer educator: scegli Sì o No.');
  if (p.peer === 'Sì') {
    if (p.peer_data) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(p.peer_data) || isNaN(new Date(p.peer_data + 'T12:00:00').getTime())) throw new Error('Data della qualifica non valida.');
      if (p.peer_data > adesso_().slice(0, 10)) throw new Error('La data della qualifica non può essere nel futuro.');
      if (p.peer_data < '1990-01-01') throw new Error('Data della qualifica non valida.');
    }
    if (p.peer_ambito && OPZIONI.peer_ambito.indexOf(p.peer_ambito) < 0) throw new Error('Ambito della qualifica non valido.');
  } else {
    p.peer_data = '';
    p.peer_ambito = '';
  }
  if (p.ore_anno) {
    if (!/^\d+(\.\d+)?$/.test(p.ore_anno)) throw new Error('Ore di attività: scrivi un numero.');
    var ore = Number(p.ore_anno);
    if (ore > MAX_ORE) throw new Error('Ore di attività: massimo ' + MAX_ORE + ' all\'anno.');
    p.ore_anno = String(Math.round(ore * 10) / 10);
  }
  return p;
}

function controllaDoppione_(p) {
  var u = trovaUguale_(tabella_('Persone'), p);
  if (u) throw new Error('Esiste già una scheda per ' + nomeCompleto_(u) + '.');
}

function trovaUguale_(elenco, p) {
  var nc = norm_(p.nome + ' ' + p.cognome), nt = norm_(p.nome_turni);
  return elenco.filter(function (x) {
    if (p.email && x.email && x.email === p.email) return true;
    if (p.cognome && norm_(x.nome + ' ' + x.cognome) === nc) return true;
    if (nt && norm_(x.nome_turni) === nt) return true;
    return false;
  })[0] || null;
}

/* ---------- utilità ---------- */

function testo_(v, max, aCapo) {
  var s = v == null ? '' : String(v);
  s = aCapo ? s.replace(/\r\n?/g, '\n') : s.replace(/\s+/g, ' ');
  return s.trim().slice(0, max);
}

function norm_(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

function nomeCompleto_(p) { return (p.nome + ' ' + p.cognome).trim(); }

function ordina_(a, b) {
  return (a.cognome || a.nome).localeCompare(b.cognome || b.nome, 'it', { sensitivity: 'base' }) ||
         a.nome.localeCompare(b.nome, 'it', { sensitivity: 'base' });
}

function pubblica_(r) {
  var o = {};
  SCHEDE.Persone.forEach(function (k) { o[k] = r[k] == null ? '' : String(r[k]); });
  return o;
}

function cambi_(a, b) {
  var campi = ['nome', 'cognome', 'email', 'nome_turni', 'tipo', 'peer', 'peer_data', 'peer_ambito', 'ore_anno', 'note'];
  var c = campi.filter(function (k) { return String(a[k] || '') !== String(b[k] || ''); });
  return c.length ? ' · ' + c.join(', ') : ' · nessun cambio';
}

/** Il foglio dei dati: quello a cui è collegato lo script (come nella versione 1), altrimenti quello salvato da setup() (proprietà FOGLIO_ID). */
function file_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) return ss;
  var id = PropertiesService.getScriptProperties().getProperty('FOGLIO_ID');
  if (!id) throw new Error('Lo script non trova il suo foglio: esegui setup() dallo script.');
  return SpreadsheetApp.openById(id);
}

function foglio_(nome) {
  var f = file_().getSheetByName(nome);
  if (!f) throw new Error('Manca la scheda "' + nome + '": esegui setup() dallo script.');
  return f;
}

function tabella_(nome) {
  var valori = foglio_(nome).getDataRange().getValues();
  var intest = valori[0].map(String);
  return valori.slice(1).filter(function (riga) { return riga.join('') !== ''; }).map(function (riga) {
    var o = {};
    intest.forEach(function (h, i) { o[h] = cella_(riga[i]); });
    return o;
  });
}

function cella_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, 'Europe/Rome', 'yyyy-MM-dd');
  return v == null ? '' : String(v);
}

function rigaDi_(id) {
  if (!id) return 0;
  var valori = foglio_('Persone').getDataRange().getValues();
  var col = valori[0].map(String).indexOf('id');
  for (var i = 1; i < valori.length; i++) if (String(valori[i][col]) === id) return i + 1;
  return 0;
}

function oggetto_(f, n) {
  var intest = f.getRange(1, 1, 1, f.getLastColumn()).getValues()[0].map(String);
  var riga = f.getRange(n, 1, 1, intest.length).getValues()[0];
  var o = {};
  intest.forEach(function (h, i) { o[h] = cella_(riga[i]); });
  return o;
}

/** Valori nell'ordine delle colonne; il testo che inizia con = + - @ non diventa una formula. */
function riga_(o) {
  return SCHEDE.Persone.map(function (k) {
    var v = o[k] == null ? '' : String(o[k]);
    return /^[=+\-@]/.test(v) ? "'" + v : v;
  });
}

function nuovoId_() { return 'P' + Utilities.getUuid().replace(/-/g, '').slice(0, 10); }

function adesso_() { return Utilities.formatDate(new Date(), 'Europe/Rome', 'yyyy-MM-dd HH:mm:ss'); }

function log_(chi, azione, id, dettaglio) {
  foglio_('Log').appendRow([adesso_(), chi, azione, id || '', String(dettaglio || '').slice(0, 4000)]);
}

/* ---------- da eseguire una volta dall'editor ---------- */

function setup() {
  // Script collegato al foglio: usa quel foglio. Script creato da script.google.com: crea il foglio.
  var props = PropertiesService.getScriptProperties();
  var ss = null;
  var id = props.getProperty('FOGLIO_ID');
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (err) { ss = null; } }
  if (!ss) ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) ss = SpreadsheetApp.create('ClassLab – Anagrafica');
  props.setProperty('FOGLIO_ID', ss.getId());
  Object.keys(SCHEDE).forEach(function (nome) {
    var f = ss.getSheetByName(nome) || ss.insertSheet(nome);
    var cols = SCHEDE[nome];
    if (f.getLastRow() === 0) f.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
    f.setFrozenRows(1);
    cols.forEach(function (c, i) { if (COLONNE_TESTO.indexOf(c) >= 0) f.getRange(2, i + 1, f.getMaxRows() - 1, 1).setNumberFormat('@'); });
  });
  Logger.log('Schede pronte: ' + Object.keys(SCHEDE).join(', ') + ' nel foglio "' + ss.getName() + '": ' + ss.getUrl());
}
