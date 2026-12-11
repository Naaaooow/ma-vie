/* Ma vie — Notifications : activer sur l'appareil, rappels perso, chaînes YouTube, rappels automatiques.
   L'envoi se fait côté serveur (fonction « notifs », toutes les 5 minutes), même quand l'appli est fermée. */
(() => {
const A = window.App, S = A.S, esc = A.esc;
const PUBLIC_KEY = 'BLoktDDLNiXeoJc21kMcwACLhXFimVsO2Dq1AmWpI26L6IV9icooDhDSgGM3QkiMUG_JM0eSIVZ_5aXoc9DTk4M'; /* clé publique (la privée reste sur le serveur) */
const cfg = () => { const { id, ...c } = A.setting('notifs'); return { biz: true, bizDays: 3, bizHour: 19, div: true, divHour: 9, yt: [], ...c }; };
const saveCfg = (ch) => A.put('settings', 'notifs', { ...cfg(), ...ch });
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33) ^ s.charCodeAt(i); return 'p' + (h >>> 0).toString(36) + s.length.toString(36); };
const key = () => { const b = atob(PUBLIC_KEY.replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
const device = () => /iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad/.test(navigator.userAgent) ? 'iPad' : /Android/.test(navigator.userAgent) ? 'Android' : /Windows/.test(navigator.userAgent) ? 'PC Windows' : /Mac/.test(navigator.userAgent) ? 'Mac' : 'Appareil';

/* état de cet appareil : on | off | denied | ios-home | unsupported */
let DEV = { state: 'checking' }, REG = null, checking = false;
async function check() {
  if (checking) return; checking = true;
  try {
    if (!supported) DEV = { state: isIOS && !standalone ? 'ios-home' : 'unsupported' };
    else {
      REG = (await navigator.serviceWorker.getRegistration()) || await Promise.race([navigator.serviceWorker.ready, new Promise((ok) => setTimeout(() => ok(null), 4000))]);
      if (!REG) throw new Error('pas de service worker');
      const sub = await REG.pushManager.getSubscription();
      DEV = Notification.permission === 'denied' ? { state: 'denied' } : { state: sub ? 'on' : 'off', sub };
      if (sub && !S.push.some((p) => p.endpoint === sub.endpoint)) saveSub(sub); /* réinscrit si le serveur l'avait oublié */
    }
  } catch (e) { DEV = { state: 'unsupported' }; }
  checking = false; A.render();
}
const saveSub = (sub) => { const j = sub.toJSON(); return A.put('push', hash(j.endpoint), { endpoint: j.endpoint, keys: j.keys, device: device(), created: A.now() }); };
function enable() {
  if (!REG) { A.toast('Un instant, puis réessaie'); check(); return; }
  /* appelé tout de suite au toucher (l'iPhone l'exige) : la demande d'autorisation s'affiche */
  REG.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key() }).then(async (sub) => {
    await saveSub(sub); await saveCfg({ tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris' });
    DEV = { state: 'on', sub }; A.render(); A.toast('Notifications activées : une notif d’essai arrive');
    setTimeout(() => A.callFn('notifs', { action: 'test' }).catch(() => {}), 800);
  }).catch((e) => { console.error(e); DEV = { state: Notification.permission === 'denied' ? 'denied' : 'off' }; A.render(); A.toast(Notification.permission === 'denied' ? 'Notifications refusées' : 'Impossible d’activer les notifications ici'); });
}
async function disable() {
  const sub = DEV.sub || (REG && await REG.pushManager.getSubscription());
  if (sub) { try { await A.del('push', hash(sub.endpoint)); } catch (e) {} await sub.unsubscribe().catch(() => {}); }
  DEV = { state: 'off' }; A.render(); A.toast('Notifications désactivées sur cet appareil');
}
async function test() {
  A.toast('Envoi…');
  try { const { data, error } = await A.callFn('notifs', { action: 'test' }); if (error || !data || !data.ok) throw error || new Error(data && data.error); A.toast('Notif d’essai envoyée : elle arrive dans quelques secondes'); }
  catch (e) { console.error(e); A.toast('L’envoi n’a pas marché'); }
}

/* textes */
const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const hm = (t) => (t || '09:00').replace(/^0(\d)/, '$1').replace(':', ' h ').replace(/ h 00$/, ' h');
const when = (r) => {
  const t = hm(r.time), d = r.date || A.TODAY;
  if (r.repeat === 'day') return 'Chaque jour à ' + t;
  if (r.repeat === 'week') return 'Chaque ' + DAYS[new Date(d + 'T00:00').getDay()] + ' à ' + t;
  if (r.repeat === 'month') return 'Le ' + (+d.slice(8) === 1 ? '1er' : +d.slice(8)) + ' de chaque mois à ' + t;
  return 'Le ' + A.dayLabel(d) + ' à ' + t;
};
const past = (r) => (!r.repeat || r.repeat === 'none') && (r.date + 'T' + (r.time || '09:00')) < new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
const ago = (iso) => { const m = Math.round((Date.now() - Date.parse(iso)) / 6e4); return m < 1 ? 'à l’instant' : m < 60 ? 'il y a ' + m + ' min' : m < 1440 ? 'il y a ' + Math.round(m / 60) + ' h' : A.dayLabel(new Date(iso).toISOString().slice(0, 10)); };
const sw = (act, on, label) => `<label class="tg"><input type="checkbox" data-act="${act}"${on ? ' checked' : ''} aria-label="${esc(label)}"><i></i></label>`;
const STATE = {
  checking: ['Vérification…', ''],
  on: ['Activées sur cet appareil', 'Tu les reçois même quand l’appli est fermée.'],
  off: ['Pas encore activées sur cet appareil', 'Touche « Activer » : ton téléphone ou ton ordinateur te demandera l’autorisation.'],
  denied: ['Bloquées sur cet appareil', isIOS ? 'Pour les autoriser : Réglages de l’iPhone → Notifications → Ma vie → Autoriser les notifications.' : 'Pour les autoriser : clique sur le cadenas à gauche de l’adresse → Notifications → Autoriser.'],
  'ios-home': ['Ouvre Ma vie depuis son icône', 'Sur iPhone, les notifications ne marchent que dans l’appli installée sur l’écran d’accueil, pas dans Safari.'],
  unsupported: ['Pas possible sur ce navigateur', 'Essaie avec Chrome ou Edge sur ordinateur, ou l’appli installée sur ton iPhone.']
};

A.views.notifs = () => {
  if (DEV.state === 'checking') setTimeout(check);
  const c = cfg(), [stT, stD] = STATE[DEV.state] || STATE.checking, on = DEV.state === 'on';
  const add = '<button class="btn pri" type="button" data-act="rem-new">+ Rappel</button>';
  const hero = A.hero({ title: 'Notifications', sub: esc(stT), extra: stD ? `<p class="ph-note">${esc(stD)}</p>` : '',
    acts: [DEV.state === 'off' ? '<button class="btn pri" type="button" data-act="notif-on">Activer sur cet appareil</button>' : add],
    more: [on ? ['notif-test', 'Envoyer une notif d’essai'] : null, ['yt-new', '+ Chaîne YouTube'], DEV.state === 'off' ? ['rem-new', '+ Rappel'] : null, on ? '-' : null, on ? ['notif-off', 'Désactiver sur cet appareil'] : null] });
  const rems = S.remind.slice().sort((a, b) => (!!a.off - !!b.off) || past(a) - past(b) || (a.time || '').localeCompare(b.time || ''));
  const remList = rems.length ? `<div class="list">${rems.map((r) => `<div class="item nt${r.off || past(r) ? ' off' : ''}"><span class="grow"><b>${esc(r.title || 'Rappel')}</b><span class="lbl">${esc(when(r))}${r.off ? ' · en pause' : past(r) ? ' · passé' : ''}${r.note ? ' · ' + esc(r.note) : ''}</span></span>
      <details class="more"><summary class="btn sm" aria-label="Actions pour ${esc(r.title || 'ce rappel')}">•••</summary>${A.menu([['rem-edit', 'Modifier', r.id], r.off ? ['rem-go', 'Reprendre', r.id] : ['rem-pause', 'Mettre en pause', r.id], '-', ['rem-del', 'Supprimer', r.id]])}</details></div>`).join('')}</div>`
    : '<p class="lbl">Aucun rappel pour l’instant. Un texte, une date, une heure, une fois ou en boucle (chaque jour, semaine ou mois).</p>';
  const ytList = c.yt.length ? `<div class="list">${c.yt.map((y) => `<div class="item nt"><span class="grow"><b>${esc(y.name)}</b><span class="lbl">Une notif à chaque nouvelle vidéo</span></span>
      <details class="more"><summary class="btn sm" aria-label="Actions pour ${esc(y.name)}">•••</summary>${A.menu([['#' + 'yt-open-' + y.id, 'Ouvrir la chaîne'], ['yt-del', 'Ne plus suivre', y.id]]).replace(`href="#yt-open-${esc(y.id)}"`, `href="${esc(y.url || 'https://www.youtube.com/channel/' + y.id)}" target="_blank" rel="noopener"`)}</details></div>`).join('')}</div>`
    : '<p class="lbl">Aucune chaîne suivie.</p>';
  const log = (A.get('nstate', 'state') || {}).log || [];
  return `${A.status()}${hero}
  <section class="card"><div class="head"><div><h2 class="h">Mes rappels</h2><p class="lbl" style="margin-top:4px">Tu choisis le texte, le jour et l’heure</p></div><button class="btn sm" type="button" data-act="rem-new">+ Ajouter</button></div>${remList}</section>
  <section class="card"><div class="head"><div><h2 class="h">Chaînes YouTube</h2><p class="lbl" style="margin-top:4px">Prévenu quelques minutes après chaque nouvelle vidéo</p></div><button class="btn sm" type="button" data-act="yt-new">+ Ajouter</button></div>${ytList}</section>
  <section class="card"><h2 class="h">Automatiques</h2><div class="list">
    <div class="item nt"><span class="grow"><b>Rappel business</b><span class="lbl">Si rien n’est noté dans un business depuis
      <select class="mini" data-act="notif-bizdays" aria-label="Nombre de jours">${A.options([2, 3, 5, 7, 14].map((n) => [String(n), n + ' jours']), String(c.bizDays))}</select>, vers
      <select class="mini" data-act="notif-bizhour" aria-label="Heure du rappel">${A.options([8, 12, 18, 19, 20, 21].map((h) => [String(h), h + ' h']), String(c.bizHour))}</select></span></span>${sw('notif-biz', c.biz, 'Rappel business')}</div>
    <div class="item nt"><span class="grow"><b>Dividendes</b><span class="lbl">Le jour où un dividende attendu doit tomber, vers 9 h</span></span>${sw('notif-div', c.div, 'Dividendes')}</div>
  </div></section>
  ${log.length ? `<section class="card"><h2 class="h">Dernières notifications</h2><div class="list">${log.slice(0, 8).map((l) => `<div class="item nt"><span class="grow"><b>${esc(l.title || '')}</b><span class="lbl">${esc(l.body || '')}</span></span><span class="lbl" style="white-space:nowrap">${esc(ago(l.at))}</span></div>`).join('')}</div></section>` : ''}`;
};

function formRem(r) {
  const v = r || { date: A.TODAY, time: '09:00', repeat: 'none' };
  A.open(r ? 'Modifier le rappel' : 'Nouveau rappel', `
    ${A.field('Texte', `<input name="title" value="${esc(v.title || '')}" placeholder="Ex. Faire le point sur mes trades" maxlength="80" required>`)}
    ${A.field('Détail', `<input name="note" value="${esc(v.note || '')}" placeholder="Facultatif" maxlength="160">`)}
    <div class="two">${A.field('Date', `<input type="date" name="date" value="${esc(v.date)}" required>`)}${A.field('Heure', `<input type="time" name="time" value="${esc(v.time || '09:00')}" required>`)}</div>
    ${A.field('Répéter', `<select name="repeat">${A.options([['none', 'Une seule fois'], ['day', 'Chaque jour'], ['week', 'Chaque semaine'], ['month', 'Chaque mois']], v.repeat || 'none')}</select>`)}
    ${DEV.state === 'on' ? '' : '<p class="lbl" style="margin:0">Pense à activer les notifications sur ton téléphone pour le recevoir.</p>'}`, (f) => {
    if (!f.title.trim()) return 'Écris le texte du rappel.';
    if (!f.date || !f.time) return 'Choisis la date et l’heure.';
    A.put('remind', r ? r.id : A.uid(), { title: f.title.trim(), note: f.note.trim(), date: f.date, time: f.time, repeat: f.repeat, off: false, created: A.now() });
    A.toast(r ? 'Rappel modifié' : 'Rappel ajouté : ' + when({ date: f.date, time: f.time, repeat: f.repeat }).toLowerCase());
  }, r ? 'Enregistrer' : 'Ajouter');
}
function formYt() {
  A.open('Suivre une chaîne YouTube', `${A.field('Lien ou nom de la chaîne', '<input name="url" placeholder="Ex. youtube.com/@NomDeLaChaine" required>')}
    <p class="lbl" style="margin:0">Copie le lien de la chaîne depuis YouTube (bouton Partager), ou écris son @nom.</p><p class="lbl" id="ytMsg" style="margin:0"></p>`, (f, form) => {
    const msg = form.querySelector('#ytMsg'), btn = form.querySelector('button[type=submit]'); if (!f.url.trim()) return 'Colle le lien de la chaîne.';
    msg.textContent = 'Recherche de la chaîne…'; btn.disabled = true;
    A.callFn('notifs', { action: 'yt', url: f.url.trim() }).then(({ data, error }) => {
      btn.disabled = false;
      if (error || !data || !data.ok || !data.channel) { msg.textContent = 'Je ne trouve pas cette chaîne. Vérifie le lien.'; return; }
      const ch = data.channel, c = cfg();
      if (c.yt.some((y) => y.id === ch.id)) { A.closeDlg(); A.toast('Tu suis déjà ' + ch.name); return; }
      saveCfg({ yt: c.yt.concat([{ id: ch.id, name: ch.name, url: ch.url }]) }); A.closeDlg(); A.toast('Tu suis maintenant ' + ch.name);
    }).catch(() => { btn.disabled = false; msg.textContent = 'Pas de connexion : réessaie.'; });
    return '';
  }, 'Suivre');
}
Object.assign(A.acts, {
  'notif-on': () => enable(),
  'notif-off': () => disable(),
  'notif-test': () => test(),
  'notif-biz': (el) => { saveCfg({ biz: el.checked }); A.toast(el.checked ? 'Rappel business activé' : 'Rappel business désactivé'); },
  'notif-div': (el) => { saveCfg({ div: el.checked }); A.toast(el.checked ? 'Notifs de dividendes activées' : 'Notifs de dividendes désactivées'); },
  'notif-bizdays': (el) => saveCfg({ bizDays: +el.value }),
  'notif-bizhour': (el) => saveCfg({ bizHour: +el.value }),
  'rem-new': () => formRem(),
  'rem-edit': (el, id) => { const r = A.get('remind', id); if (r) formRem(r); },
  'rem-pause': (el, id) => { A.patch('remind', id, { off: true }); A.toast('Rappel en pause'); },
  'rem-go': (el, id) => { A.patch('remind', id, { off: false, created: A.now() }); A.toast('Rappel repris'); },
  'rem-del': (el, id) => A.remove('remind', id, 'Rappel supprimé'),
  'yt-new': () => formYt(),
  'yt-del': (el, id) => { const c = cfg(), y = c.yt.find((x) => x.id === id); saveCfg({ yt: c.yt.filter((x) => x.id !== id) }); A.toast('Tu ne suis plus ' + (y ? y.name : 'cette chaîne'), () => saveCfg({ yt: cfg().yt.concat(y ? [y] : []) })); }
});
})();
