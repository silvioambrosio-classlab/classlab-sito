/* =====================================================================
   CLASSLAB · INVENTARIO — GENERATORE DI QR CODE
   Crea i QR nel browser, senza servizi esterni. Correzione d'errore M
   (il codice si legge anche con il 15% rovinato), versioni 1-6, fino a
   106 caratteri: basta per gli indirizzi delle scatole.
     ClassLabQR.matrice(testo) → righe di true/false
     ClassLabQR.svg(testo)     → immagine SVG
   ===================================================================== */
var ClassLabQR = (function () {
  // versione: [codeword di dati, codeword di correzione per blocco, blocchi]
  var V = [null, [16, 10, 1], [28, 16, 1], [44, 26, 1], [64, 18, 2], [86, 24, 2], [108, 16, 4]];

  function mul(x, y) { var z = 0; for (var i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z & 255; }
  function divisore(g) {
    var r = new Array(g).fill(0), k = 1; r[g - 1] = 1;
    for (var i = 0; i < g; i++) { for (var j = 0; j < g; j++) { r[j] = mul(r[j], k); if (j + 1 < g) r[j] ^= r[j + 1]; } k = mul(k, 2); }
    return r;
  }
  function resto(dati, div) {
    var r = div.map(function () { return 0; });
    dati.forEach(function (b) { var f = b ^ r.shift(); r.push(0); div.forEach(function (c, i) { r[i] ^= mul(c, f); }); });
    return r;
  }

  function codeword(byte, ver) {
    var c = V[ver], bit = [], i;
    function metti(v, n) { for (var k = n - 1; k >= 0; k--) bit.push((v >>> k) & 1); }
    metti(4, 4); metti(byte.length, 8); byte.forEach(function (b) { metti(b, 8); });
    metti(0, Math.min(4, c[0] * 8 - bit.length)); while (bit.length % 8) bit.push(0);
    for (var p = 0xec; bit.length < c[0] * 8; p ^= 0xec ^ 0x11) metti(p, 8);
    var dati = []; for (i = 0; i < bit.length; i += 8) dati.push(parseInt(bit.slice(i, i + 8).join(''), 2));
    var n = c[0] / c[2], div = divisore(c[1]), blocchi = [], out = [];
    for (i = 0; i < c[2]; i++) { var d = dati.slice(i * n, (i + 1) * n); blocchi.push([d, resto(d, div)]); }
    [[0, n], [1, c[1]]].forEach(function (x) { for (var j = 0; j < x[1]; j++) blocchi.forEach(function (b) { out.push(b[x[0]][j]); }); });
    return out;
  }

  var MASCHERE = [
    function (x, y) { return (x + y) % 2 === 0; }, function (x, y) { return y % 2 === 0; },
    function (x) { return x % 3 === 0; }, function (x, y) { return (x + y) % 3 === 0; },
    function (x, y) { return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; }, function (x, y) { return x * y % 2 + x * y % 3 === 0; },
    function (x, y) { return (x * y % 2 + x * y % 3) % 2 === 0; }, function (x, y) { return ((x + y) % 2 + x * y % 3) % 2 === 0; }
  ];

  function matrice(testo) {
    var byte = Array.from(new TextEncoder().encode(testo)), ver = 1;
    while (ver <= 6 && byte.length > V[ver][0] - 2) ver++;
    if (ver > 6) throw new Error('Testo troppo lungo per il QR.');
    var L = 17 + 4 * ver, m = [], fissi = [], i, x, y;
    for (i = 0; i < L; i++) { m.push(new Array(L).fill(false)); fissi.push(new Array(L).fill(false)); }
    function metti(x, y, v) { if (x >= 0 && y >= 0 && x < L && y < L) { m[y][x] = !!v; fissi[y][x] = true; } }
    for (i = 0; i < L; i++) { metti(6, i, i % 2 === 0); metti(i, 6, i % 2 === 0); }
    [[3, 3], [L - 4, 3], [3, L - 4]].forEach(function (c) {
      for (var a = -4; a <= 4; a++) for (var b = -4; b <= 4; b++) { var d = Math.max(Math.abs(a), Math.abs(b)); metti(c[0] + a, c[1] + b, d !== 2 && d !== 4); }
    });
    if (ver > 1) for (x = -2; x <= 2; x++) for (y = -2; y <= 2; y++) metti(L - 7 + x, L - 7 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);

    function formato(k) {
      var r = k; for (var i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      var b = ((k << 10) | r) ^ 0x5412, g = function (i) { return (b >>> i) & 1; }, i2;
      for (i2 = 0; i2 <= 5; i2++) metti(8, i2, g(i2));
      metti(8, 7, g(6)); metti(8, 8, g(7)); metti(7, 8, g(8));
      for (i2 = 9; i2 < 15; i2++) metti(14 - i2, 8, g(i2));
      for (i2 = 0; i2 < 8; i2++) metti(L - 1 - i2, 8, g(i2));
      for (i2 = 8; i2 < 15; i2++) metti(8, L - 15 + i2, g(i2));
      metti(8, L - 8, 1);
    }
    formato(0);

    var cw = codeword(byte, ver), n = 0;
    for (var d = L - 1; d >= 1; d -= 2) {
      if (d === 6) d = 5;
      for (var v = 0; v < L; v++) for (var j = 0; j < 2; j++) {
        x = d - j; y = ((d + 1) & 2) === 0 ? L - 1 - v : v;
        if (!fissi[y][x] && n < cw.length * 8) { m[y][x] = ((cw[n >>> 3] >>> (7 - (n & 7))) & 1) === 1; n++; }
      }
    }
    function maschera(k) { for (var y = 0; y < L; y++) for (var x = 0; x < L; x++) if (!fissi[y][x] && MASCHERE[k](x, y)) m[y][x] = !m[y][x]; }
    var meglio = 0, min = Infinity;
    for (i = 0; i < 8; i++) { maschera(i); formato(i); var p = penalita(m); if (p < min) { min = p; meglio = i; } maschera(i); }
    maschera(meglio); formato(meglio);
    return m;
  }

  function penalita(m) {
    var L = m.length, p = 0, scuri = 0;
    for (var giro = 0; giro < 2; giro++) for (var y = 0; y < L; y++) {
      var s = ''; for (var x = 0; x < L; x++) s += (giro ? m[x][y] : m[y][x]) ? '1' : '0';
      (s.match(/0{5,}|1{5,}/g) || []).forEach(function (t) { p += t.length - 2; });
      for (var i = 0; i + 11 <= L; i++) { var t = s.substr(i, 11); if (t === '10111010000' || t === '00001011101') p += 40; }
    }
    for (var a = 0; a < L; a++) for (var b = 0; b < L; b++) {
      if (m[a][b]) scuri++;
      if (a + 1 < L && b + 1 < L && m[a][b] === m[a][b + 1] && m[a][b] === m[a + 1][b] && m[a][b] === m[a + 1][b + 1]) p += 3;
    }
    return p + Math.floor(Math.abs(scuri * 20 / (L * L) - 10)) * 10;
  }

  function svg(testo) {
    var m = matrice(testo), L = m.length + 8, d = '';
    m.forEach(function (r, y) { r.forEach(function (v, x) { if (v) d += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z'; }); });
    return '<svg viewBox="0 0 ' + L + ' ' + L + '" shape-rendering="crispEdges" role="img" aria-label="QR code"><path fill="#fff" d="M0 0h' + L + 'v' + L + 'H0z"/><path fill="#000" d="' + d + '"/></svg>';
  }
  return { matrice: matrice, svg: svg };
})();
