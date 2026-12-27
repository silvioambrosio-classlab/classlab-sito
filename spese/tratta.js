/* =====================================================================
   CLASSLAB · SPESE — TRATTA IN AUTO (rimborso chilometrico)
   ---------------------------------------------------------------------
   Categoria «Auto o moto propria»: la persona sceglie partenza e arrivo
   (elenco dei luoghi, ricerca di un indirizzo o clic sulla mappa) e la
   pagina calcola i chilometri di andata e ritorno su strada.
   Se un servizio non risponde, i chilometri si scrivono a mano.

   Servizi esterni gratuiti, senza chiave (uso moderato, max 1 richiesta/s):
     - mappa:    tile.openstreetmap.org
     - indirizzi: photon.komoot.io
     - percorso: routing.openstreetmap.de (OSRM, FOSSGIS)
   Ricevono solo gli indirizzi e i punti cercati, mai nome o email.
   L'attribuzione sotto la mappa è obbligatoria: non toglierla.

   Usa le funzioni della pagina: voce, campo, esc.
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

  /* ---------- modulo ---------- */
  function casella(v, k) {
    var c = CAMPI[k], id = c.id + v.id;
    return '<div class="luogo" onfocusout="Tratta.esci(event,this)"><label class="campo" for="' + id + '"><b class="punto ' + c.lettera + '">' + c.lettera + '</b> ' + c.nome + '</label>' +
      '<input type="text" id="' + id + '" value="' + esc(v[k]) + '" placeholder="Scegli una scuola o scrivi un indirizzo" autocomplete="off" maxlength="200" ' +
      'onfocus="Tratta.proponi(\'' + v.id + '\',\'' + k + '\')" oninput="Tratta.scrivi(\'' + v.id + '\',\'' + k + '\',this.value)" onkeydown="Tratta.tasto(event,\'' + v.id + '\',\'' + k + '\')">' +
      '<div class="sugg" id="s-' + id + '"></div></div>';
  }
  function html(v) {
    return '<div class="due">' + casella(v, 'partenza') + casella(v, 'arrivo') + '</div>' +
      '<div class="larga"><div class="mappa" id="map-' + v.id + '"></div>' +
      '<p class="sotto" style="margin-top:6px">Puoi anche cliccare sulla mappa: prima la partenza, poi l\'arrivo. Trascina A o B per spostarli. Gli indirizzi che cerchi vanno ai servizi di OpenStreetMap, senza il tuo nome.</p></div>' +
      '<div class="due"><div><label class="campo" for="q-' + v.id + '">Km totali, andata e ritorno</label>' +
      '<input type="text" id="q-' + v.id + '" class="imp" inputmode="decimal" value="' + esc(v.quantita) + '" oninput="Tratta.aMano(\'' + v.id + '\',this.value)"></div>' +
      '<div class="small muted" style="align-self:end;padding-bottom:10px" id="tr-' + v.id + '" role="status">' + esc(v.esito || '') + '</div></div>' +
      '<p class="sotto">I chilometri comprendono andata e ritorno. Rimborso: ' + SpeseLogica.euro(SpeseLogica.EURO_KM) + ' al km. Se hai fatto una strada diversa, correggi il numero e scrivi perché nel motivo: chi approva riceve un avviso.</p>';
  }
  function esito(v, t) { v.esito = t; var e = $('tr-' + v.id); if (e) e.textContent = t; }
  function scriviKm(v, q) { var e = $('q-' + v.id); if (e) e.value = q; campo(v.id, 'quantita', q); }

  /* ---------- suggerimenti ---------- */
  function mostra(v, k, lista, nota) {
    var box = $('s-' + CAMPI[k].id + v.id); if (!box) return;
    ultime = lista;
    box.innerHTML = lista.map(function (l, i) { return '<button type="button" onclick="Tratta.scegli(\'' + v.id + '\',\'' + k + '\',' + i + ')">' + esc(l.testo) + '</button>'; }).join('') + (nota ? '<p>' + esc(nota) + '</p>' : '');
  }
  function chiudiElenchi() { document.querySelectorAll('.sugg').forEach(function (s) { s.innerHTML = ''; }); }
  function locali(q) {
    var parole = semplice(q).split(/\s+/).filter(Boolean);
    return LUOGHI.filter(function (l) { var t = semplice(l.testo); return parole.every(function (p) { return t.indexOf(p) >= 0; }); });
  }
  function proponi(id, k) { chiudiElenchi(); var v = voce(id); if (!v[CAMPI[k].p]) mostra(v, k, locali(v[k])); else mostra(v, k, LUOGHI); }
  function scrivi(id, k, testo) {
    var v = voce(id), trovati = locali(testo), n = ++attesa;
    campo(id, k, testo);
    if (v[CAMPI[k].p]) { v[CAMPI[k].p] = null; annullaPercorso(v); disegnaPunti(v); } // il testo non corrisponde più al punto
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
    if (e.key === 'Enter') { e.preventDefault(); if (ultime.length && $('s-' + CAMPI[k].id + id).firstChild) scegli(id, k, 0); }
    if (e.key === 'Escape') chiudiElenchi();
  }
  function esci(e, box) { if (!box.contains(e.relatedTarget)) { attesa++; box.querySelector('.sugg').innerHTML = ''; } }
  function scegli(id, k, i) { var l = ultime[i]; attesa++; chiudiElenchi(); if (l) fissa(voce(id), k, l); }

  /* ---------- punti e percorso ---------- */
  function fissa(v, k, l) {
    v[CAMPI[k].p] = { lat: l.lat, lon: l.lon };
    var e = $(CAMPI[k].id + v.id); if (e) e.value = l.testo;
    campo(v.id, k, l.testo);
    annullaPercorso(v); disegnaPunti(v); calcola(v);
  }
  function daMappa(v, k, ll) {
    var lat = +ll.lat.toFixed(6), lon = +ll.lng.toFixed(6), p = CAMPI[k].p;
    fissa(v, k, { testo: 'Punto sulla mappa (' + lat.toFixed(5) + ', ' + lon.toFixed(5) + ')', lat: lat, lon: lon });
    var punto = v[p];
    indirizzoDi(lat, lon).then(function (t) {
      if (!t || v[p] !== punto) return;
      var e = $(CAMPI[k].id + v.id); if (e) e.value = t;
      if (voce(v.id)) campo(v.id, k, t);
    });
  }
  function annullaPercorso(v) {
    v.giro = (v.giro || 0) + 1; v.linea = null; v.kmMappa = ''; v.mano = false;
    if (v.calcolati) { v.calcolati = false; scriviKm(v, ''); }
    esito(v, '');
  }
  function calcola(v) {
    if (!v.pA || !v.pB) return;
    var giro = v.giro, a = v.pA.lon + ',' + v.pA.lat, b = v.pB.lon + ',' + v.pB.lat;
    esito(v, 'Calcolo il percorso…');
    leggi('https://routing.openstreetmap.de/routed-car/route/v1/driving/' + a + ';' + b + ';' + a + '?overview=full&geometries=geojson').then(function (r) {
      if (giro !== v.giro || !voce(v.id) || !SpeseLogica.isKm(v)) return;
      var x = r.routes && r.routes[0];
      if (r.code !== 'Ok' || !x) throw new Error('nessun percorso');
      if (r.waypoints.some(function (w) { return w.distance > 500; })) { esito(v, 'Un punto è lontano da una strada: spostalo sulla mappa.'); return; }
      if (!(x.distance >= 100)) { esito(v, 'Partenza e arrivo coincidono: scegli due luoghi diversi.'); return; }
      v.linea = x.geometry; v.kmMappa = km(x.distance);
      if (v.mano) campo(v.id, 'quantita', v.quantita); // km già scritti a mano: restano, con l'avviso
      else { v.calcolati = true; scriviKm(v, v.kmMappa); }
      esito(v, 'Andata ' + km(x.legs[0].distance) + ' km, ritorno ' + km(x.legs[1].distance) + ' km.');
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
      m.on('click', function (e) { if (!v.pA) daMappa(v, 'partenza', e.latlng); else if (!v.pB) daMappa(v, 'arrivo', e.latlng); });
      mappe[v.id] = { F: F, m: m, strati: F.layerGroup().addTo(m) };
      disegnaPunti(v);
    }).catch(function () { if (el.isConnected) el.innerHTML = '<p class="small muted" style="padding:12px;margin:0">Mappa non disponibile. Scegli i luoghi dai campi qui sopra o scrivi i km a mano.</p>'; });
  }
  function disegnaPunti(v) {
    var x = mappe[v.id]; if (!x) return;
    var F = x.F, limiti = F.latLngBounds([]);
    x.strati.clearLayers();
    if (v.linea) { var g = F.geoJSON(v.linea, { style: { color: '#0b77b8', weight: 5, opacity: .75 }, interactive: false }).addTo(x.strati); limiti.extend(g.getBounds()); }
    Object.keys(CAMPI).forEach(function (k) {
      var c = CAMPI[k], p = v[c.p]; if (!p) return;
      limiti.extend([p.lat, p.lon]);
      F.marker([p.lat, p.lon], { draggable: true, title: c.nome, alt: c.nome, icon: F.divIcon({ className: '', html: '<b class="punto ' + c.lettera + '">' + c.lettera + '</b>', iconSize: [26, 26] }) })
        .on('dragend', function (e) { daMappa(v, k, e.target.getLatLng()); }).addTo(x.strati);
    });
    if (v.pA && v.pB) x.m.fitBounds(limiti, { padding: [30, 30], maxZoom: 15 });
  }
  /** Da chiamare dopo ogni ridisegno della pagina: le mappe vecchie si chiudono, quelle visibili si ricreano. */
  function aggiorna(voci) {
    Object.keys(mappe).forEach(function (id) { mappe[id].m.remove(); delete mappe[id]; });
    voci.forEach(function (v) { if ($('map-' + v.id)) monta(v); });
  }

  return { html: html, aggiorna: aggiorna, proponi: proponi, scrivi: scrivi, tasto: tasto, esci: esci, scegli: scegli, aMano: aMano, LUOGHI: LUOGHI };
})();
