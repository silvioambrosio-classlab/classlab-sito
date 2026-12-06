/* Prova in locale di Code.gs con un finto Apps Script e dati inventati.
   Uso:  node docs/anagrafica/test-locale.js
   Non usa Google: il login vero e il foglio reale si possono provare solo online. */
const fs = require('fs'), vm = require('vm'), assert = require('assert');

function nuovoMondo() {
  const fogli = {};
  const scritti = [];             // valori grezzi passati al foglio (con l'apostrofo)
  // come Google Fogli: "'=x" viene salvato come testo "=x"
  const salva = r => { scritti.push(r.slice()); return r.map(v => typeof v === 'string' && v[0] === "'" ? v.slice(1) : v); };
  const mkFoglio = () => {
    const righe = [];
    return {
      righe,
      getDataRange: () => ({ getValues: () => righe.map(r => r.slice()) }),
      getLastColumn: () => (righe[0] || []).length,
      getLastRow: () => righe.length,
      getMaxRows: () => 1000,
      setFrozenRows() {},
      getRange: (r, c, nr, nc) => ({
        getValues: () => [righe[r - 1].slice(c - 1, c - 1 + nc)],
        setValues: v => { righe[r - 1] = salva(v[0]); return { setFontWeight() {} }; },
        setNumberFormat() {}
      }),
      appendRow: r => righe.push(salva(r)),
      deleteRow: n => righe.splice(n - 1, 1)
    };
  };
  const token = {};               // token finto -> risposta di tokeninfo
  const livelli = {};             // email -> livello restituito da chiSono dei turni
  const chiamateTurni = [];
  const cacheMem = {};
  const props = {};
  const sandbox = {
    console, Date, JSON, Array, Object, String, Number, isNaN, Math, encodeURIComponent,
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ t, setMimeType() { return this; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    CacheService: { getScriptCache: () => ({ get: k => cacheMem[k] || null, put: (k, v) => { cacheMem[k] = v; } }) },
    Logger: { log() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    Utilities: {
      getUuid: () => require('crypto').randomUUID(),
      formatDate: d => d.toISOString().slice(0, 19).replace('T', ' ')
    },
    UrlFetchApp: {
      fetch: (url, opt) => {
        if (url.indexOf('tokeninfo') >= 0) {
          const r = token[decodeURIComponent(url.split('id_token=')[1])];
          return { getResponseCode: () => (r ? 200 : 400), getContentText: () => JSON.stringify(r || {}) };
        }
        const req = JSON.parse(opt.payload);
        chiamateTurni.push(req.fn);
        const email = (token[req.token] || {}).email;
        const liv = livelli[email];
        return { getResponseCode: () => 200, getContentText: () => JSON.stringify(liv ? { ok: true, dati: { livello: liv } } : { ok: false, errore: 'x' }) };
      }
    },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ss,
      openById: id => { if (id !== 'FOGLIO1') throw new Error('no'); return ss; }
    }
  };
  const ss = { getId: () => 'FOGLIO1', getName: () => 'ClassLab – Anagrafica', getUrl: () => 'u',
    getSheetByName: n => fogli[n] || null, insertSheet: n => (fogli[n] = mkFoglio(n)) };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(__dirname + '/Code.gs', 'utf8'), sandbox);
  vm.runInContext('setup()', sandbox);
  const post = (tok, fn, ...args) => JSON.parse(vm.runInContext('doPost', sandbox)({ postData: { contents: JSON.stringify({ token: tok, fn, args }) } }).t);
  const CID = vm.runInContext('CLIENT_ID', sandbox);
  const futuro = Math.floor(Date.now() / 1000) + 3000;
  const tk = (nome, email, extra) => { token[nome + '.x.y'] = Object.assign({ aud: CID, email, email_verified: 'true', hd: 'classlab.it', exp: futuro }, extra || {}); return nome + '.x.y'; };
  return { post, fogli, tk, livelli, chiamateTurni, scritti, props };
}

let ok = 0;
function prova(nome, f) { try { f(); ok++; console.log('  ok  ' + nome); } catch (e) { console.log('FAIL  ' + nome + '\n      ' + e.message); process.exitCode = 1; } }

const M = nuovoMondo();
const SILVIO = M.tk('SILVIO', 'silvio.ambrosio@classlab.it');
const GESTORE = M.tk('GESTORE', 'davide.costanzo@classlab.it'); M.livelli['davide.costanzo@classlab.it'] = 1;
const OPER = M.tk('OPER', 'mario.rossi@classlab.it'); M.livelli['mario.rossi@classlab.it'] = 3;
const IGNOTO = M.tk('IGNOTO', 'nuovo.utente@classlab.it');
const SCADUTO = M.tk('SCADUTO', 'silvio.ambrosio@classlab.it', { exp: 1000 });
const ESTERNO = M.tk('ESTERNO', 'silvio.ambrosio@gmail.com', { hd: undefined });

prova('setup salva l\'ID del foglio', () => assert.strictEqual(M.props.FOGLIO_ID, 'FOGLIO1'));
prova('setup crea le schede', () => {
  assert.strictEqual(M.fogli.Persone.righe[0].slice(0, 3).join(), 'id,nome,cognome');
  assert.ok(M.fogli.Log);
});
prova('token scaduto o esterno: rifiutato con auth', () => {
  assert.strictEqual(M.post(SCADUTO, 'elenco').auth, true);
  assert.strictEqual(M.post(ESTERNO, 'elenco').auth, true);
  assert.strictEqual(M.post('falso', 'elenco').auth, true);
});
prova('organizzatore entra senza chiedere ai turni', () => {
  const n = M.chiamateTurni.length;
  const r = M.post(SILVIO, 'elenco');
  assert.ok(r.ok); assert.deepStrictEqual(r.dati.persone, []);
  assert.strictEqual(M.chiamateTurni.length, n);
  assert.deepStrictEqual([...r.dati.opzioni.tipo], ['Volontario', 'Socio', 'Entrambi', 'Studente FSL', 'Altro']);
});
prova('livello 1 dai turni: entra', () => assert.ok(M.post(GESTORE, 'elenco').ok));
prova('livello 3 o sconosciuto: rifiutato', () => {
  const r = M.post(OPER, 'elenco'); assert.ok(!r.ok); assert.ok(/livello 1/.test(r.errore)); assert.ok(!r.auth);
  assert.ok(!M.post(IGNOTO, 'elenco').ok);
});
prova('livello in cache: una sola chiamata ai turni', () => {
  const n = M.chiamateTurni.length; M.post(GESTORE, 'elenco'); M.post(GESTORE, 'elenco');
  assert.strictEqual(M.chiamateTurni.length, n);
});
prova('funzione sconosciuta', () => assert.ok(!M.post(SILVIO, 'cancellaTutto').ok));

let idAnna;
prova('nuova scheda completa', () => {
  const r = M.post(SILVIO, 'salva', { nome: ' Anna ', cognome: 'Decarli', tipo: 'Entrambi', peer: 'Sì', peer_data: '2024-05-10', peer_ambito: 'Biologia', ore_anno: '42,5', note: 'Riga 1\nRiga 2' });
  assert.ok(r.ok, r.errore);
  const a = r.dati.persone[0]; idAnna = a.id;
  assert.strictEqual(r.dati.salvata, a.id);
  assert.strictEqual(a.nome, 'Anna'); assert.strictEqual(a.ore_anno, '42.5'); assert.strictEqual(a.note, 'Riga 1\nRiga 2');
  assert.strictEqual(a.creata_da, 'silvio.ambrosio@classlab.it');
});
prova('doppione rifiutato', () => {
  const r = M.post(SILVIO, 'salva', { nome: 'anna', cognome: 'DECARLI' }); assert.ok(!r.ok); assert.ok(/già/.test(r.errore));
});
prova('modifica: peer No svuota data e ambito', () => {
  const r = M.post(GESTORE, 'salva', { id: idAnna, nome: 'Anna', cognome: 'Decarli', tipo: 'Volontario', peer: 'No', peer_data: '2024-05-10', peer_ambito: 'Fisica', ore_anno: '' });
  assert.ok(r.ok, r.errore);
  const a = r.dati.persone[0];
  assert.strictEqual(a.peer_data, ''); assert.strictEqual(a.peer_ambito, ''); assert.strictEqual(a.tipo, 'Volontario');
  assert.strictEqual(a.creata_da, 'silvio.ambrosio@classlab.it'); assert.strictEqual(a.modificata_da, 'davide.costanzo@classlab.it');
  assert.strictEqual(M.fogli.Persone.righe.length, 2);
});
prova('valori non validi rifiutati', () => {
  [{ nome: '' }, { nome: 'X', tipo: 'Capo' }, { nome: 'X', peer: 'Forse' }, { nome: 'X', peer: 'Sì', peer_data: '2999-01-01' },
   { nome: 'X', peer: 'Sì', peer_ambito: 'Chimica' }, { nome: 'X', ore_anno: 'tante' }, { nome: 'X', ore_anno: '5000' }, { nome: 'X', email: 'no' }]
    .forEach(d => assert.ok(!M.post(SILVIO, 'salva', d).ok, JSON.stringify(d)));
});
prova('testo che sembra una formula resta testo', () => {
  const r = M.post(SILVIO, 'salva', { nome: '=HYPERLINK("x")', cognome: 'Prova' });
  assert.ok(r.ok);
  assert.ok(M.scritti.some(x => x[1] === '\'=HYPERLINK("x")'));
  assert.ok(r.dati.persone.some(p => p.nome === '=HYPERLINK("x")'));
});
prova('import: aggiunge solo chi manca', () => {
  const r = M.post(SILVIO, 'importa', [
    { nome: 'Anna', cognome: 'Decarli', email: 'anna.decarli@classlab.it' },   // già presente (nome e cognome)
    { nome: 'Giulio', cognome: 'Prodan', email: 'giulio.prodan@classlab.it', nome_turni: 'Giulio' },
    { nome: 'Marta', cognome: 'B.', nome_turni: 'Marta B.' },
    { nome: 'Giulio', cognome: 'P.', nome_turni: 'giulio' },                    // stesso nome nei turni
    { nome: '' }                                                                // non valido
  ]);
  assert.ok(r.ok, r.errore);
  assert.strictEqual(r.dati.aggiunti, 2); assert.strictEqual(r.dati.saltati, 3);
  assert.deepStrictEqual(r.dati.persone.map(p => p.nome + ' ' + p.cognome), ['Marta B.', 'Anna Decarli', 'Giulio Prodan', '=HYPERLINK("x") Prova']);
});
prova('elimina e scrive nel log', () => {
  const id = M.post(SILVIO, 'elenco').dati.persone.find(p => p.cognome === 'Prova').id;
  const r = M.post(SILVIO, 'elimina', id); assert.ok(r.ok);
  assert.ok(!r.dati.persone.some(p => p.id === id));
  assert.ok(M.fogli.Log.righe.some(x => x[2] === 'eliminata' && x[3] === id));
  assert.ok(!M.post(SILVIO, 'elimina', id).ok);
});
prova('operatore non può scrivere', () => {
  assert.ok(!M.post(OPER, 'salva', { nome: 'Hacker' }).ok);
  assert.ok(!M.post(OPER, 'importa', [{ nome: 'Hacker' }]).ok);
});

console.log('\n' + ok + ' prove superate' + (process.exitCode ? ', ALCUNE FALLITE' : ''));
