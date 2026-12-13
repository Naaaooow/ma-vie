/* Ma vie — garde-fou du démarrage : si l'appli reste sur « Chargement… », on dit pourquoi et on propose de recharger.
   Chargé avant tout le reste, sans dépendre des autres fichiers. */
(function () {
  var shown = false, errs = [];
  var stuck = function () { var m = document.getElementById('main'); return !!m && /Chargement/.test(m.textContent || '') && m.querySelectorAll('section,.card,.ph').length === 0; };
  var reset = function () {
    var done = function () { location.reload(); };
    try {
      var sw = navigator.serviceWorker ? navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); }) : Promise.resolve();
      sw.then(function () { return window.caches ? caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }) : null; }).then(done, done);
    } catch (e) { done(); }
  };
  var show = function (reason) {
    if (shown || !stuck()) return; shown = true;
    var m = document.getElementById('main');
    m.innerHTML = '<div class="card gatecard"><h1 class="h">L’appli n’arrive pas à démarrer</h1>' +
      '<p>Recharge-la. Si ça recommence, vide le cache : ça télécharge la dernière version, tes données restent en ligne.</p>' +
      '<div class="bar" style="margin-top:12px"><button class="btn pri" type="button" id="gReload">Recharger</button><button class="btn" type="button" id="gReset">Vider le cache et recharger</button></div>' +
      '<p class="lbl" id="gWhy" style="margin-top:12px;font-size:12px"></p></div>';
    document.getElementById('gWhy').textContent = 'Détail : ' + (errs.length ? errs.slice(0, 3).join(' · ') : reason);
    document.getElementById('gReload').addEventListener('click', function () { location.reload(); });
    document.getElementById('gReset').addEventListener('click', reset);
  };
  /* erreurs de code et fichiers qui ne se chargent pas (capture : un script introuvable ne remonte pas sinon) */
  window.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t !== window && t.tagName === 'SCRIPT') errs.push('fichier introuvable : ' + String(t.src || '').split('/').pop());
    else if (e.message) errs.push(e.message + (e.filename ? ' (' + String(e.filename).split('/').pop() + ':' + e.lineno + ')' : ''));
    setTimeout(function () { show('erreur au démarrage'); }, 2500);
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    var r = e.reason; errs.push(String((r && r.message) || r || 'promesse rejetée'));
    setTimeout(function () { show('erreur au démarrage'); }, 2500);
  });
  setTimeout(function () { show('le démarrage prend plus de 15 secondes'); }, 15000);
})();
