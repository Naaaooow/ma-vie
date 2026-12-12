/* Ma vie — Réglages : compte, installation sur l'iPhone, sauvegarde */
(() => {
const A = window.App, S = A.S, esc = A.esc;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

A.views.reglages = () => {
  const acc = A.account(), count = A.sum(A.COLS, (c) => S[c].length);
  let host = ''; try { host = new URL(acc.url).host; } catch (e) {}
  return `${A.status()}${A.head('', 'Réglages', '')}
  <div class="row" style="align-items:flex-start">
    <section class="card"><h2 class="h">Compte</h2><p style="margin:0">Connecté avec <b>${esc(acc.email)}</b>.</p><p class="lbl">Tes données sont privées : la base les réserve à ton compte</p>
      <button class="btn" type="button" data-act="signout" style="align-self:flex-start">Se déconnecter</button></section>
    <section class="card"><h2 class="h">Sur ton iPhone</h2>
      ${standalone() ? '<p style="margin:0">C’est bon : tu utilises déjà l’appli installée</p>' : `<ol class="steps" style="margin:0"><li>Ouvre ce site dans <b>Safari</b>.</li><li>Touche <b>Partager</b> (le carré avec une flèche).</li><li>Choisis <b>Sur l’écran d’accueil</b>, puis <b>Ajouter</b>.</li></ol><p class="lbl">L’icône « Ma vie » s’ouvre ensuite en plein écran, comme une appli.${isIOS ? '' : ' Sur ordinateur, Chrome et Edge proposent aussi « Installer » dans la barre d’adresse.'}</p>`}</section>
  </div>
  <section class="card"><div><h2 class="h">Design</h2><p class="lbl" style="margin-top:4px">La mise en page de l’appli sur cet appareil : place du menu, forme de l’en-tête, disposition des blocs. Il se combine avec les couleurs juste en dessous.</p></div>
    <div class="designs">${A.DESIGNS.map(([k, n, d]) => `<button type="button" class="dsg${A.design() === k ? ' on' : ''}" data-act="design-set" data-id="${esc(k)}" aria-pressed="${A.design() === k}"><img src="img/design-${k || 'classique'}-${A.isDark() ? 'dark' : 'light'}.jpg" alt="" loading="lazy" width="240" height="420"><b>${esc(n)}</b><span class="lbl">${esc(d)}</span>${A.design() === k ? '<span class="on-t">Utilisé en ce moment</span>' : ''}</button>`).join('')}</div></section>
  <section class="card"><div><h2 class="h">Couleurs</h2><p class="lbl" style="margin-top:4px">La palette et la police, sur cet appareil. Le bouton « Mode clair / sombre » en haut marche avec chacune.</p></div>
    <div class="looks">${A.LOOKS.map(([k, n, d]) => `<button type="button" class="look${A.look() === k ? ' on' : ''}" data-act="look-set" data-id="${esc(k)}" data-look-prev="${esc(k || 'neon')}" aria-pressed="${A.look() === k}"><span class="look-p"><span class="look-t">Aa</span><span class="look-v">+1 234 €</span><i></i></span><b>${esc(n)}</b><span class="lbl">${esc(d)}</span>${A.look() === k ? '<span class="on-t">Utilisé en ce moment</span>' : ''}</button>`).join('')}</div></section>
  <section class="card"><div><h2 class="h">Sauvegarde</h2><p class="lbl" style="margin-top:4px">${count} élément${count > 1 ? 's' : ''} enregistrés · ${lastBackup()}</p><p class="lbl" style="margin-top:4px">${isIOS ? 'Sur iPhone, choisis « Enregistrer dans Fichiers » pour la garder dans iCloud Drive.' : 'Le fichier arrive dans tes Téléchargements.'} Une copie par mois suffit.</p></div>
    <div class="bar"><button class="btn" type="button" data-act="export">Télécharger mes données</button><label class="btn" style="cursor:pointer">Importer une sauvegarde<input type="file" accept="application/json,.json" id="importFile" hidden></label></div></section>
  <section class="card"><div><h2 class="h">Modules affichés</h2><p class="lbl">Ce qui apparaît dans le menu. Masquer un module ne supprime rien</p></div>
    <div class="list">${A.MODULES.filter((m) => m.id !== 'accueil' && m.id !== 'reglages').map((m) => `<label class="item" style="cursor:pointer"><input type="checkbox" data-act="mod-toggle" data-id="${esc(m.id)}" ${A.hiddenMods().includes(m.id) ? '' : 'checked'}><span class="grow">${esc(m.name)}</span></label>`).join('')}</div></section>
  <section class="card"><h2 class="h">Base de données</h2><p style="margin:0">Projet Supabase : <b>${esc(host || '—')}</b></p><p class="lbl">Synchronisée entre tous tes appareils connectés à ce compte</p>
    ${acc.baked ? '' : '<button class="btn ghost sm" type="button" data-act="reset-cfg" style="align-self:flex-start;color:var(--loss)">Changer de base de données</button>'}</section>`;
};

/* dernière copie téléchargée : gardée dans les réglages, donc la même sur le téléphone et l'ordinateur */
const backupAt = () => (A.setting('backup').at || '').slice(0, 10);
const backupAge = () => { const d = backupAt(); return d ? Math.round((new Date(A.TODAY + 'T00:00') - new Date(d + 'T00:00')) / 864e5) : null; };
function lastBackup() {
  const d = backupAt(), age = backupAge();
  return !d ? 'aucune copie téléchargée pour l’instant' : 'dernière copie ' + (age === 0 ? 'aujourd’hui' : age === 1 ? 'hier' : 'le ' + esc(A.dayLabel(d)));
}
/* rappel discret sur l'accueil : seulement s'il y a des données depuis plus d'un mois et pas de copie depuis 30 jours */
A.backupNag = () => {
  const age = backupAge(); if (age != null && age < 30) return '';
  const firsts = A.COLS.flatMap((c) => S[c].map((r) => r.date || r.created || '')).filter((d) => /^\d{4}-\d{2}-\d{2}/.test(d)).sort();
  if (!firsts.length || firsts[0].slice(0, 10) > A.addDays(A.TODAY, -30)) return '';
  return `<p class="banner">${age == null ? 'Tu n’as pas encore de copie de tes données' : 'Ta dernière copie de tes données date de ' + age + ' jours'}. <button class="btn sm" type="button" data-act="export" style="margin-left:8px">Faire une copie</button></p>`;
};
async function exportData() {
  const out = { app: 'ma-vie', version: 1, exported: new Date().toISOString(), data: {} };
  A.COLS.forEach((c) => (out.data[c] = S[c].map((r) => ({ ...r }))));
  const name = 'ma-vie-sauvegarde-' + A.TODAY + '.json', text = JSON.stringify(out, null, 1), n = A.sum(A.COLS, (c) => S[c].length);
  const done = (msg) => { A.put('settings', 'backup', { at: new Date().toISOString(), n }); A.toast(msg); };
  if (isIOS || /Android/i.test(navigator.userAgent)) {
    try {
      const file = new File([text], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Sauvegarde Ma vie' }); return done('Copie enregistrée'); }
    } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  done('Copie téléchargée');
}
async function importData(file) {
  let j; try { j = JSON.parse(await file.text()); } catch (e) { return A.toast('Ce fichier n’est pas une sauvegarde valide'); }
  if (!j || j.app !== 'ma-vie' || !j.data) return A.toast('Ce fichier n’est pas une sauvegarde de Ma vie');
  const rows = []; A.COLS.forEach((c) => (j.data[c] || []).forEach((r) => { if (r && r.id) rows.push([c, r]); }));
  A.open('Importer cette sauvegarde ?', `<p style="margin:0">${rows.length} élément${rows.length > 1 ? 's' : ''} du ${esc(A.dayLabel((j.exported || '').slice(0, 10)))}. Les éléments déjà présents avec le même identifiant seront remplacés ; les autres sont gardés.</p>`, () => {
    (async () => { let n = 0; for (const [c, r] of rows) { await A.put(c, r.id, A.strip(r)); n++; if (n % 25 === 0) A.toast('Import… ' + n + ' / ' + rows.length); } A.toast('Import terminé : ' + n + ' éléments'); })();
  }, 'Importer');
}
document.addEventListener('change', (e) => { if (e.target.id === 'importFile' && e.target.files[0]) { importData(e.target.files[0]); e.target.value = ''; } });
Object.assign(A.acts, {
  'design-set': (el, id) => { A.setDesign(id || ''); A.toast('Design « ' + ((A.DESIGNS.find((x) => x[0] === (id || '')) || [])[1] || '') + ' »'); },
  'look-set': (el, id) => { A.setLook(id || ''); A.toast('Thème « ' + ((A.LOOKS.find((x) => x[0] === (id || '')) || [])[1] || '') + ' »'); },
  'mod-toggle': (el, id) => { const cur = A.hiddenMods().filter((x) => x !== id); A.put('settings', 'app', { ...A.strip(A.setting('app')), hidden: el.checked ? cur : cur.concat([id]) }); },
  signout: () => A.signOut(),
  export: () => exportData(),
  'reset-cfg': () => A.open('Changer de base de données ?', '<p style="margin:0">Tu seras déconnecté et l’appli te redemandera l’URL et la clé d’une base Supabase. Tes données restent dans l’ancienne base.</p>', () => { A.resetConfig(); }, 'Changer', true)
});
})();
