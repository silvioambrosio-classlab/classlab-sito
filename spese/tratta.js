/* =====================================================================
   CLASSLAB · SPESE — TRATTA IN AUTO (rimborso chilometrico)
   ---------------------------------------------------------------------
   Categoria «Auto o moto propria»: la persona sceglie partenza e arrivo
   (elenco dei luoghi, ricerca di un indirizzo o clic sulla mappa) e la
   pagina calcola i chilometri di andata e ritorno su strada.
   Si possono aggiungere tappe intermedie e luoghi presi dalla mappa.
   Se un servizio non risponde, i chilometri si scrivono a mano.

   Servizi esterni gratuiti, senza chiave (uso moderato, max 1 richiesta/s):
     - mappa:    tile.openstreetmap.org
     - indirizzi: photon.komoot.io
     - percorso: routing.openstreetmap.de (OSRM, FOSSGIS)
   Ricevono solo gli indirizzi e i punti cercati, mai nome o email.
   L'attribuzione sotto la mappa è obbligatoria: non toglierla.

   Usa le funzioni della pagina: voce, campo, esc, toast.
   ATTENZIONE: nella pagina «L» è SpeseLogica. Leaflet qui è window.leaflet.
   ===================================================================== */
window.Tratta = (function () {
  /* Per aggiungere una scuola: nome, indirizzo, latitudine, longitudine.
     Fonte: elenco INDIRIZZI di turni-api; «Scuola in Chiaro» (27/12/2026). */
  var LUOGHI = [
    ['Sede ClassLab', 'Strada di Guardiella 24, Trieste', 45.6542756, 13.8030989],
    ['Addobbati', 'Salita di Gretta 38/2, Trieste', 45.6667694, 13.7659951], // sede da verificare; punto: Salita di Gretta 34/2
    ['Codermatz', 'Via Pindemonte 11, Trieste', 45.6541485, 13.7971736],
    ['Collodi', 'Via San Pasquale 95, Trieste', 45.6458822, 13.8020604],
    ['Corsi', 'Via Sant\'Anastasio 15, Trieste', 45.6574002, 13.7762766],
    ['Dardi', 'Via Giotto 2, Trieste', 45.6526465, 13.7816423],
    ['De Morpurgo', 'Scala dei Campi Elisi 4, Trieste', 45.6394174, 13.7647597],
    ['Divisione Julia', 'Viale XX Settembre 26, Trieste', 45.65227, 13.78191],
    ['Filzi-Grego', 'Strada di Guardiella 9, Trieste', 45.6541118, 13.8018715],
    ['Fonda Savio - Manzoni', 'Via Pascoli 14, Trieste', 45.64655, 13.78287],
    ['Longo', 'Via Commerciale 162, Trieste', 45.6657547, 13.7852731],
    ['Manna', 'Via Sant\'Anastasio 13, Trieste', 45.6573447, 13.776108],
    ['Marin', 'Via Marco Praga 6, Trieste', 45.6268916, 13.7905412],
    ['Morpurgo', 'Via del Monte 3, Trieste', 45.6492064, 13.7744522],
    ['Saba', 'Salita di Gretta 34/2, Trieste', 45.6667782, 13.7659302],
    ['Tarabochia', 'Via dei Giacinti 7, Trieste', 45.6664393, 13.7708159],
    ['Nazario Sauro (Muggia)', 'Via D\'Annunzio 46, Muggia', 45.5984541, 13.7660668],
    ['A. Volta (Padova)', 'Via Sant\'Osvaldo 1, Padova', 45.39068, 11.89236],
    ['Santa Rita (Padova)', 'Via Marchesini 4, Padova', 45.39279, 11.887],
    ['Todesco (Padova)', 'Via Leopardi 16, Padova', 45.3940839, 11.8848214],
    ['Lizier (Travesio)', 'Via Centro Studi 20, Travesio', 46.1947326, 12.8685965]
  ].map(function (x) { return { testo: x[0] + ', ' + x[1], lat: x[2], lon: x[3] }; });

  var LEAFLET = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet';
  var ATTR = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · percorso: <a href="https://routing.openstreetmap.de/about.html" target="_blank" rel="noopener">OSRM/FOSSGIS</a> · indirizzi: <a href="https://photon.komoot.io" target="_blank" rel="noopener">Photon</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">correggi la mappa</a>';
  var CAMPI = { partenza: { p: 'pA', lettera: 'A', nome: 'Partenza', id: 'p-' }, arrivo: { p: 'pB', lettera: 'B', nome: 'Arrivo', id: 'a-' } };
  var MAX_TAPPE = 5, MIEI = 'classlab_spese_luoghi';
  var mappe = {}, caricamento = null, attesa = 0, ultime = [];

  function $(id) { return document.getElementById(id); }
  function semplice(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function km(m) { return String(Math.round(m / 100) / 10).replace('.', ','); }

  /* ---------- rete ---------- */
  function leggi(url) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 12000);
    return fetch(url, { signal: c.signal }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .finally(function () { clearTimeout(t); });
  }
  function nomeDi(f) {
    var p = f.properties, via = p.street ? p.street + (p.housenumber ? ' ' + p.housenumber : '') : '';
    return [p.name, via, p.city || p.county].filter(function (x, i, a) { return x && a.indexOf(x) === i; }).join(', ');
  }
  function cerca(q) {
    return leggi('https://photon.komoot.io/api/?limit=5&lat=45.65&lon=13.77&q=' + encodeURIComponent(q)).then(function (r) {
      return r.features.map(function (f) { return { testo: nomeDi(f), lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] }; })
        .filter(function (l, i, a) { return l.testo && a.findIndex(function (x) { return x.testo === l.testo; }) === i; }); // senza doppioni
    });
  }
  function indirizzoDi(lat, lon) {
    return leggi('https://photon.komoot.io/reverse?limit=1&lat=' + lat + '&lon=' + lon)
      .then(function (r) { return r.features[0] ? nomeDi(r.features[0]) : ''; }).catch(function () { return ''; });
  }
  function caricaLeaflet() {
    if (!caricamento) caricamento = new Promise(function (ok, ko) {
      var c = document.createElement('link'), s = document.createElement('script');
      c.rel = 'stylesheet'; c.href = LEAFLET + '.css'; c.integrity = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='; c.crossOrigin = '';
      s.src = LEAFLET + '.js'; s.integrity = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='; s.crossOrigin = '';
      s.onload = function () { ok(window.leaflet); }; s.onerror = function () { caricamento = null; ko(new Error('mappa')); };
      document.head.appendChild(c); document.head.appendChild(s);
    });
    return caricamento;
  }

  /* ---------- punti: partenza, tappe, arrivo ----------
     v.tappe = [{k, testo, p}] in ordine; v.viaRitorno: le tappe valgono anche al ritorno. */
  function tappe(v) { return v.tappe || (v.tappe = []); }
  function tappa(v, k) { return tappe(v).find(function (t) { return t.k === k; }); }
  function chiavi(v) { return ['partenza'].concat(tappe(v).map(function (t) { return t.k; }), 'arrivo'); }
  function dati(v, k) {
    if (CAMPI[k]) return CAMPI[k];
    var n = String(tappe(v).indexOf(tappa(v, k)) + 1);
    return { lettera: n, classe: 'T', nome: 'Tappa ' + n, id: k + '-' };
  }
  function testoDi(v, k) { return CAMPI[k] ? v[k] : tappa(v, k).testo; }
  function scriviTesto(v, k, t) { if (CAMPI[k]) campo(v.id, k, t); else if (tappa(v, k)) tappa(v, k).testo = t; }
  function puntoDi(v, k) { return CAMPI[k] ? v[CAMPI[k].p] : (tappa(v, k) || {}).p; }
  function mettiPunto(v, k, p) { if (CAMPI[k]) v[CAMPI[k].p] = p; else tappa(v, k).p = p; }
  function piene(v) { return tappe(v).filter(function (t) { return t.testo.trim(); }); }
  /** Testo dell'arrivo da inviare: «Muggia (tappe: …; …)». Lo script accetta 200 caratteri: se serve accorcia i nomi. */
  function arrivo(v) {
    var tt = piene(v).map(function (t) { return t.testo.trim(); }), a = String(v.arrivo || '').trim(), n = 200, s;
    if (!a || !tt.length) return a;
    function corto(x) { return x.length > n ? x.slice(0, n - 1).trim() + '…' : x; }
    do { s = corto(a) + ' (tappe: ' + tt.map(corto).join('; ') + (v.viaRitorno ? '; anche al ritorno' : '') + ')'; n -= 2; } while (s.length > 200);
    return s;
  }

  /* ---------- elenco personale (solo su questo dispositivo) ---------- */
  function miei() { try { return JSON.parse(localStorage.getItem(MIEI)) || []; } catch (e) { return []; } }
  function salvaMiei(l) { try { localStorage.setItem(MIEI, JSON.stringify(l)); return true; } catch (e) { return false; } }
  function luoghi() { return miei().map(function (l) { return { testo: l.testo, lat: l.lat, lon: l.lon, mio: true }; }).concat(LUOGHI); }
  function dimentica(id, k, i) {
    var l = ultime[i]; if (!l) return;
    salvaMiei(miei().filter(function (x) { return x.testo !== l.testo; }));
    toast('Tolto dal tuo elenco'); $(dati(voce(id), k).id + id).focus(); proponi(id, k);
  }

  /* ---------- modulo ---------- */
  function casella(v, k) {
    var c = dati(v, k), id = c.id + v.id, arg = '\'' + v.id + '\',\'' + k + '\'';
    return '<div class="luogo" onfocusout="Tratta.esci(event,this)"><label class="campo" for="' + id + '"><b class="punto ' + (c.classe || c.lettera) + '">' + c.lettera + '</b> ' + c.nome + '</label>' +
      (CAMPI[k] ? '' : '<button type="button" class="btn ghost small togli" aria-label="Togli la tappa ' + c.lettera + '" onclick="Tratta.togliTappa(' + arg + ')">Togli</button>') +
      '<input type="text" id="' + id + '" value="' + esc(testoDi(v, k)) + '" placeholder="Scegli una scuola o scrivi un indirizzo" autocomplete="off" maxlength="200" ' +
      'onfocus="Tratta.proponi(' + arg + ')" oninput="Tratta.scrivi(' + arg + ',this.value)" onkeydown="Tratta.tasto(event,' + arg + ')">' +
      '<div class="sugg" id="s-' + id + '"></div></div>';
  }
  function caselle(v) {
    var n = tappe(v).length;
    return '<div class="due">' + chiavi(v).map(function (k) { return casella(v, k); }).join('') + '</div>' +
      '<div class="tappe">' + (n < MAX_TAPPE ? '<button type="button" class="btn small" onclick="Tratta.nuovaTappa(\'' + v.id + '\')">+ Aggiungi una tappa</button>' : '<span class="small muted">Massimo ' + MAX_TAPPE + ' tappe.</span>') +
      (n ? '<label class="small"><input type="checkbox"' + (v.viaRitorno ? ' checked' : '') + ' onchange="Tratta.ritorno(\'' + v.id + '\',this.checked)"> Passo dalle tappe anche al ritorno</label>' : '') + '</div>';
  }
  function ridisegna(v) { var e = $('lu-' + v.id); if (e) e.innerHTML = caselle(v); }
  function html(v) {
    return '<div class="larga" id="lu-' + v.id + '">' + caselle(v) + '</div>' +
      '<div class="larga"><div class="mappa" id="map-' + v.id + '"></div>' +
      '<p class="sotto" style="margin-top:6px">Il posto non è nell\'elenco? Clicca sulla mappa: puoi usarlo come partenza, tappa o arrivo e salvarlo nel tuo elenco. Trascina i punti per spostarli. Gli indirizzi che cerchi vanno ai servizi di OpenStreetMap, senza il tuo nome.</p></div>' +
      '<div class="due"><div><label class="campo" for="q-' + v.id + '">Km totali, andata e ritorno</label>' +
      '<input type="text" id="q-' + v.id + '" class="imp" inputmode="decimal" value="' + esc(v.quantita) + '" oninput="Tratta.aMano(\'' + v.id + '\',this.value)"></div>' +
      '<div class="small muted" style="align-self:end;padding-bottom:10px" id="tr-' + v.id + '" role="status">' + esc(v.esito || '') + '</div></div>' +
      '<p class="sotto">I chilometri comprendono andata e ritorno. Rimborso: ' + SpeseLogica.euro(SpeseLogica.EURO_KM) + ' al km. Se hai fatto una strada diversa, correggi il numero e scrivi perché nel motivo: chi approva riceve un avviso.</p>';
  }
  function esito(v, t) { v.esito = t; var e = $('tr-' + v.id); if (e) e.textContent = t; }
  function scriviKm(v, q) { var e = $('q-' + v.id); if (e) e.value = q; campo(v.id, 'quantita', q); }

  /* ---------- suggerimenti ---------- */
  function mostra(v, k, lista, nota) {
    var box = $('s-' + dati(v, k).id + v.id); if (!box) return;
    ultime = lista;
    box.innerHTML = lista.map(function (l, i) { var arg = '(\'' + v.id + '\',\'' + k + '\',' + i + ')">';
      return '<div><button type="button" onclick="Tratta.scegli' + arg + (l.mio ? '★ ' : '') + esc(l.testo) + '</button>' + (l.mio ? '<button type="button" class="via" title="Togli dal tuo elenco" aria-label="Togli dal tuo elenco" onclick="Tratta.dimentica' + arg + '×</button>' : '') + '</div>'; }).join('') + (nota ? '<p>' + esc(nota) + '</p>' : '');
  }
  function chiudiElenchi() { document.querySelectorAll('.sugg').forEach(function (s) { s.innerHTML = ''; }); }
  function locali(q) {
    var parole = semplice(q).split(/\s+/).filter(Boolean);
    return luoghi().filter(function (l) { var t = semplice(l.testo); return parole.every(function (p) { return t.indexOf(p) >= 0; }); });
  }
  function proponi(id, k) { chiudiElenchi(); var v = voce(id); mostra(v, k, puntoDi(v, k) ? luoghi() : locali(testoDi(v, k))); }
  function scrivi(id, k, testo) {
    var v = voce(id), trovati = locali(testo), n = ++attesa;
    scriviTesto(v, k, testo);
    if (puntoDi(v, k) || !CAMPI[k]) { mettiPunto(v, k, null); annullaPercorso(v); disegnaPunti(v); if (!CAMPI[k]) calcola(v); } // il testo non corrisponde più al punto
    var via = testo.trim().length >= 4;
    mostra(v, k, trovati, via ? 'Cerco gli indirizzi…' : '');
    if (!via) return;
    setTimeout(function () {
      if (n !== attesa) return;
      cerca(testo.trim()).then(function (r) { if (n === attesa) mostra(v, k, trovati.concat(r), trovati.length + r.length ? '' : 'Nessun indirizzo trovato: clicca sulla mappa.'); })
        .catch(function () { if (n === attesa) mostra(v, k, trovati, 'Ricerca non disponibile: clicca sulla mappa o scrivi i km a mano.'); });
    }, 1000); // al massimo una richiesta al secondo
  }
  function tasto(e, id, k) {
    if (e.key === 'Enter') { e.preventDefault(); if (ultime.length && $('s-' + dati(voce(id), k).id + id).firstChild) scegli(id, k, 0); }
    if (e.key === 'Escape') chiudiElenchi();
  }
  function esci(e, box) { if (!box.contains(e.relatedTarget)) { attesa++; box.querySelector('.sugg').innerHTML = ''; } }
  function scegli(id, k, i) { var l = ultime[i]; attesa++; chiudiElenchi(); if (l) fissa(voce(id), k, l); }

  /* ---------- punti e percorso ---------- */
  function fissa(v, k, l) {
    mettiPunto(v, k, { lat: l.lat, lon: l.lon });
    var e = $(dati(v, k).id + v.id); if (e) e.value = l.testo;
    scriviTesto(v, k, l.testo);
    annullaPercorso(v); disegnaPunti(v); calcola(v);
  }
  function senzaNome(lat, lon) { return 'Punto sulla mappa (' + lat.toFixed(5) + ', ' + lon.toFixed(5) + ')'; }
  function nuovaTappa(id) {
    var v = voce(id), t = { k: 't' + Math.random().toString(36).slice(2, 8), testo: '', p: null };
    if (tappe(v).length >= MAX_TAPPE) return null;
    v.tappe.push(t); ridisegna(v); $(t.k + '-' + id).focus();
    return t.k;
  }
  function togliTappa(id, k) {
    var v = voce(id), usata = !!tappa(v, k).testo.trim();
    v.tappe = tappe(v).filter(function (t) { return t.k !== k; });
    if (!v.tappe.length) v.viaRitorno = false;
    ridisegna(v);
    if (usata) { annullaPercorso(v); disegnaPunti(v); calcola(v); }
  }
  function ritorno(id, si) { var v = voce(id); v.viaRitorno = si; if (piene(v).length) { annullaPercorso(v); disegnaPunti(v); calcola(v); } }

  /** Clic sulla mappa: scelta dell'uso del punto e salvataggio nell'elenco personale. */
  function menu(v, F, m, ll) {
    var l = { testo: senzaNome(ll.lat, ll.lng), lat: +ll.lat.toFixed(6), lon: +ll.lng.toFixed(6) }, d = document.createElement('div');
    var vuota = tappe(v).find(function (t) { return !t.testo.trim(); });
    d.className = 'menu-punto';
    d.innerHTML = '<p>Cerco l\'indirizzo…</p><div class="azioni"><button type="button" class="btn small" data-u="partenza">Partenza</button>' +
      (vuota || tappe(v).length < MAX_TAPPE ? '<button type="button" class="btn small" data-u="tappa">Tappa</button>' : '') + '<button type="button" class="btn small" data-u="arrivo">Arrivo</button></div>' +
      '<input type="text" maxlength="60" placeholder="Nome, es. Casa (facoltativo)" aria-label="Nome del luogo"><button type="button" class="btn small" data-u="salva">★ Salva nel mio elenco</button>';
    d.onclick = function (e) {
      var b = e.target.closest('button'), uso = b && b.dataset.u, k = uso; if (!uso) return;
      if (uso === 'salva') {
        var n = d.querySelector('input').value.trim(), x = { testo: (n ? n + ', ' : '') + l.testo, lat: l.lat, lon: l.lon };
        if (!salvaMiei(miei().filter(function (y) { return y.testo !== x.testo; }).concat(x))) { toast('Il browser non permette di salvare.'); return; }
        l = x; d.querySelector('p').textContent = l.testo; b.textContent = '✓ Salvato su questo dispositivo'; b.disabled = true; return;
      }
      if (uso === 'tappa') k = vuota && tappa(v, vuota.k) ? vuota.k : nuovaTappa(v.id);
      m.closePopup(); chiudiElenchi();
      if (k && l.testo === senzaNome(ll.lat, ll.lng)) daMappa(v, k, ll); // l'indirizzo arriva dopo
      else if (k) fissa(v, k, l);
    };
    var pop = F.popup({ minWidth: 230, maxWidth: 260 }).setLatLng(ll).setContent(d).openOn(m);
    indirizzoDi(l.lat, l.lon).then(function (t) { if (t && !d.querySelector('[data-u=salva]').disabled) l.testo = t; d.querySelector('p').textContent = l.testo; if (pop.isOpen()) pop.update(); });
  }
  function daMappa(v, k, ll) {
    var lat = +ll.lat.toFixed(6), lon = +ll.lng.toFixed(6);
    fissa(v, k, { testo: senzaNome(lat, lon), lat: lat, lon: lon });
    var punto = puntoDi(v, k);
    indirizzoDi(lat, lon).then(function (t) {
      if (!t || !voce(v.id) || puntoDi(v, k) !== punto) return;
      var e = $(dati(v, k).id + v.id); if (e) e.value = t;
      scriviTesto(v, k, t);
    });
  }
  function annullaPercorso(v) {
    v.giro = (v.giro || 0) + 1; v.linea = null; v.kmMappa = ''; v.mano = false;
    if (v.calcolati) { v.calcolati = false; scriviKm(v, ''); }
    esito(v, '');
  }
  function calcola(v) {
    if (!v.pA || !v.pB) return;
    var giro = v.giro, tt = piene(v);
    if (tt.some(function (t) { return !t.p; })) { esito(v, 'Scegli ogni tappa dall\'elenco o dalla mappa.'); return; }
    var mezzo = tt.map(function (t) { return t.p; }), giri = [v.pA].concat(mezzo, v.pB, v.viaRitorno ? mezzo.slice().reverse() : [], v.pA);
    function somma(legs) { return km(legs.reduce(function (s, l) { return s + l.distance; }, 0)); }
    esito(v, 'Calcolo il percorso…');
    leggi('https://routing.openstreetmap.de/routed-car/route/v1/driving/' + giri.map(function (p) { return p.lon + ',' + p.lat; }).join(';') + '?overview=full&geometries=geojson').then(function (r) {
      if (giro !== v.giro || !voce(v.id) || !SpeseLogica.isKm(v)) return;
      var x = r.routes && r.routes[0];
      if (r.code !== 'Ok' || !x) throw new Error('nessun percorso');
      if (r.waypoints.some(function (w) { return w.distance > 500; })) { esito(v, 'Un punto è lontano da una strada: spostalo sulla mappa.'); return; }
      if (!(x.distance >= 100)) { esito(v, 'Partenza e arrivo coincidono: scegli due luoghi diversi.'); return; }
      v.linea = x.geometry; v.kmMappa = km(x.distance);
      if (v.mano) campo(v.id, 'quantita', v.quantita); // km già scritti a mano: restano, con l'avviso
      else { v.calcolati = true; scriviKm(v, v.kmMappa); }
      esito(v, 'Andata ' + somma(x.legs.slice(0, tt.length + 1)) + ' km' + (tt.length ? ' con ' + tt.length + (tt.length === 1 ? ' tappa' : ' tappe') : '') + ', ritorno ' + somma(x.legs.slice(tt.length + 1)) + ' km' + (v.viaRitorno && tt.length ? ' con le stesse tappe' : '') + '.');
      disegnaPunti(v);
    }).catch(function () { if (giro === v.giro) esito(v, 'Calcolo non riuscito: scrivi i km a mano.'); });
  }
  function aMano(id, val) {
    var v = voce(id); v.mano = !!val; v.calcolati = !!v.kmMappa && SpeseLogica.numero(val) === SpeseLogica.numero(v.kmMappa);
    campo(id, 'quantita', val);
    if (v.kmMappa) esito(v, 'Calcolati dalla mappa: ' + v.kmMappa + ' km.'); else if (!v.pA || !v.pB) esito(v, '');
  }

  /* ---------- mappa ---------- */
  function monta(v) {
    if (v.pA && v.pB && !v.quantita) { annullaPercorso(v); calcola(v); }
    var el = $('map-' + v.id);
    caricaLeaflet().then(function (F) {
      if (!el.isConnected || el._leaflet_id) return;
      var m = F.map(el, { scrollWheelZoom: false, dragging: !F.Browser.mobile, attributionControl: true }).setView([45.65, 13.78], 12);
      m.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
      F.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: ATTR }).addTo(m);
      m.on('click', function (e) { menu(v, F, m, e.latlng); });
      mappe[v.id] = { F: F, m: m, strati: F.layerGroup().addTo(m) };
      disegnaPunti(v);
    }).catch(function () { if (el.isConnected) el.innerHTML = '<p class="small muted" style="padding:12px;margin:0">Mappa non disponibile. Scegli i luoghi dai campi qui sopra o scrivi i km a mano.</p>'; });
  }
  function disegnaPunti(v) {
    var x = mappe[v.id]; if (!x) return;
    var F = x.F, limiti = F.latLngBounds([]);
    x.strati.clearLayers();
    if (v.linea) { var g = F.geoJSON(v.linea, { style: { color: '#0b77b8', weight: 5, opacity: .75 }, interactive: false }).addTo(x.strati); limiti.extend(g.getBounds()); }
    chiavi(v).forEach(function (k) {
      var c = dati(v, k), p = puntoDi(v, k); if (!p) return;
      limiti.extend([p.lat, p.lon]);
      F.marker([p.lat, p.lon], { draggable: true, title: c.nome, alt: c.nome, icon: F.divIcon({ className: '', html: '<b class="punto ' + (c.classe || c.lettera) + '">' + c.lettera + '</b>', iconSize: [26, 26] }) })
        .on('dragend', function (e) { daMappa(v, k, e.target.getLatLng()); }).addTo(x.strati);
    });
    if (v.pA && v.pB) x.m.fitBounds(limiti, { padding: [30, 30], maxZoom: 15 });
  }
  /** Da chiamare dopo ogni ridisegno della pagina: le mappe vecchie si chiudono, quelle visibili si ricreano. */
  function aggiorna(voci) {
    Object.keys(mappe).forEach(function (id) { mappe[id].m.remove(); delete mappe[id]; });
    voci.forEach(function (v) { if ($('map-' + v.id)) monta(v); });
  }

  return { html: html, aggiorna: aggiorna, proponi: proponi, scrivi: scrivi, tasto: tasto, esci: esci, scegli: scegli, aMano: aMano, arrivo: arrivo, nuovaTappa: nuovaTappa, togliTappa: togliTappa, ritorno: ritorno, dimentica: dimentica, LUOGHI: LUOGHI };
})();
