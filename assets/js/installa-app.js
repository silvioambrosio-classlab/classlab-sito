/* =====================================================================
   CLASSLAB – TASTO "AGGIUNGI ALLA SCHERMATA HOME"
   ---------------------------------------------------------------------
   Usato da: area-team.html, /turni/. Salva sul telefono (o sul computer)
   l'intera area team: nome, icona e pagina iniziale sono in
   /area-team-app.json, collegato nelle pagine con <link rel="manifest">.
   Ogni elemento con l'attributo data-installa diventa un tasto.
   Mettere "hidden" sul tasto: lo script lo mostra solo fuori dall'app.
   ===================================================================== */
(function () {
  var richiesta = null; // finestra di installazione del browser (Chrome, Edge)
  var finestra = null;

  function inApp() { return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; }
  function aggiorna() {
    document.querySelectorAll("[data-installa]").forEach(function (b) { b.hidden = inApp(); });
  }

  function passi() {
    var ua = navigator.userAgent;
    var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    var share = '<svg style="display:inline-block;vertical-align:-3px" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
    if (ios) return "<li>Apri questa pagina con <b>Safari</b> (o Chrome).</li>" +
      "<li>Tocca il pulsante <b>Condividi</b> " + share + " (in basso, o in alto su iPad; in Chrome è in alto a destra).</li>" +
      "<li>Scorri e scegli <b>Aggiungi alla schermata Home</b>, poi <b>Aggiungi</b>.</li>";
    if (/Android/.test(ua)) return "<li>Apri questa pagina con <b>Chrome</b>.</li>" +
      "<li>Tocca il menu <b>⋮</b> in alto a destra.</li>" +
      "<li>Scegli <b>Aggiungi a schermata Home</b> (o <b>Installa app</b>), poi conferma.</li>";
    return "<li>In Chrome o Edge, clicca l'icona di installazione nella barra degli indirizzi (a destra) oppure apri il menu <b>⋮</b>.</li>" +
      "<li>Scegli <b>Installa ClassLab Area team</b> (o <b>Installa questo sito come app</b>).</li>" +
      "<li>Per il telefono: apri <b>www.classlab.it/area-team.html</b> dal telefono e premi di nuovo questo tasto.</li>";
  }

  function guida() {
    if (!finestra) {
      finestra = document.createElement("dialog");
      finestra.setAttribute("aria-labelledby", "installa-titolo");
      finestra.style.cssText = "border:0;border-radius:14px;padding:20px;width:calc(100% - 32px);max-width:420px;box-sizing:border-box;margin:auto;color:#1d2330;line-height:1.5;box-shadow:0 12px 40px rgba(20,25,35,.3)";
      document.body.appendChild(finestra);
      finestra.addEventListener("click", function (e) {
        if (e.target === finestra || e.target.closest("[data-chiudi-guida]")) finestra.close();
      });
    }
    finestra.innerHTML = '<h3 id="installa-titolo" style="margin:0 0 8px;font-size:17px">Aggiungi l\'area team alla schermata Home</h3>' +
      '<p style="margin:0;font-size:14px;color:#6b7385">Avrai un\'icona ClassLab che apre l\'area team, con tutte le tue app.</p>' +
      '<ol style="padding-left:20px;margin:12px 0;display:grid;gap:6px;font-size:15px">' + passi() + "</ol>" +
      '<p style="margin:0;font-size:14px;color:#6b7385">Se hai già l\'icona «Turni», puoi eliminarla: i turni sono dentro l\'area team.</p>' +
      '<div style="text-align:right;margin-top:16px"><button type="button" data-chiudi-guida style="border:0;border-radius:8px;padding:9px 16px;font:inherit;font-size:14px;background:#14365f;color:#fff;cursor:pointer">Ho capito</button></div>';
    finestra.showModal();
  }

  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); richiesta = e; aggiorna(); });
  window.addEventListener("appinstalled", function () { richiesta = null; aggiorna(); });
  document.addEventListener("click", function (e) {
    if (!e.target.closest("[data-installa]")) return;
    if (richiesta) { var r = richiesta; richiesta = null; r.prompt(); } else guida();
  });
  aggiorna();
})();