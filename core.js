/* Ma vie — cœur : données, navigation, formulaires, graphiques partagés */
(() => {
const A = (window.App = {});
A.COLS = ['biz', 'ops', 'actions', 'notes', 'ideas', 'expenses', 'wallets', 'trades', 'instruments', 'dividends', 'events', 'skills', 'practice', 'milestones', 'habits', 'days', 'sport', 'goals', 'settings', 'accounts', 'reviews', 'recur', 'bank', 'push', 'remind', 'nstate', 'items'];
A.MODULES = [
  { id: 'accueil', name: 'Accueil', short: 'Accueil' },
  { id: 'business', name: 'Business', short: 'Business' },
  { id: 'investissements', name: 'Investissements', short: 'Invest.' },
  { id: 'notifs', name: 'Notifications', short: 'Notifs' },
  { id: 'reglages', name: 'Réglages', short: 'Réglages' }
];
A.views = {}; A.acts = {}; A.changes = {};

/* ---------- utilitaires ---------- */
const pad = (A.pad = (n) => String(n).padStart(2, '0'));
const isoDay = (A.isoDay = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()));
A.TODAY = isoDay(new Date());
A.esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const NF = {};
A.money = (n, signed, cur) => { cur = cur || 'EUR'; NF[cur] = NF[cur] || new Intl.NumberFormat('fr-FR', { style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol' }); return (signed && n > 0.004 ? '+' : '') + NF[cur].format(n || 0).replace('-', '−'); };
const NP = {};
/* prix unitaire : plus de décimales pour les petits prix (crypto à moins de 10) */
A.price = (n, cur) => { n = +n || 0; if (Math.abs(n) >= 10) return A.money(n, false, cur); cur = cur || 'EUR'; NP[cur] = NP[cur] || new Intl.NumberFormat('fr-FR', { style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol', minimumFractionDigits: 2, maximumFractionDigits: 6 }); return NP[cur].format(n).replace('-', '−'); };
A.pct = (r, signed = true) => (r == null || !isFinite(r)) ? '—' : (signed && r > 0.00004 ? '+' : '') + (r * 100).toFixed(2).replace('.', ',').replace('-', '−') + ' %';
A.hours = (h) => { const m = Math.round((h || 0) * 60); return Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + pad(m % 60) : ''); };
A.monthAdd = (m, k) => { const [y, mo] = m.split('-').map(Number); const d = new Date(y, mo - 1 + k, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
A.monthLong = (m) => { const [y, mo] = m.split('-').map(Number); const s = new Date(y, mo - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); return s[0].toUpperCase() + s.slice(1); };
A.monthShort = (m) => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleDateString('fr-FR', { month: 'short' }).replace('.', ''); };
A.dayLabel = (iso) => iso ? new Date(iso.slice(0, 10) + 'T00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: iso.slice(0, 4) === A.TODAY.slice(0, 4) ? undefined : 'numeric' }) : '';
A.dayLong = (iso) => { const s = new Date(iso + 'T00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); return s[0].toUpperCase() + s.slice(1); };
A.addDays = (iso, k) => { const d = new Date(iso + 'T00:00'); d.setDate(d.getDate() + k); return isoDay(d); };
A.weekStart = (iso) => { const d = new Date(iso + 'T00:00'); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return isoDay(d); };
A.uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).replace(/-/g, '');
A.num = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.').replace(/[\s  ]/g, '')); return isFinite(n) ? n : NaN; };
A.dec = (v) => (v == null || v === '' ? '' : String(v).replace('.', ','));
A.sum = (arr, f) => arr.reduce((s, x) => s + (f ? f(x) : x), 0);
A.now = () => new Date().toISOString();
A.cls = (v) => (v < -0.004 ? 'neg' : v > 0.004 ? 'pos' : '');

/* ---------- état ---------- */
const S = (A.S = { loaded: {}, month: A.TODAY.slice(0, 7), db: null, mode: 'wait', readOnly: false, slow: false, error: false, ui: {} });
A.COLS.forEach((c) => (S[c] = []));
A.get = (col, id) => S[col].find((x) => x.id === id);
A.setting = (id) => A.get('settings', id) || {};
/* modules affichés dans le menu : Vie perso (santé) masqué par défaut, réactivable dans Réglages */
A.hiddenMods = () => A.setting('app').hidden ?? [];
A.strip = (row) => { const { id, ...d } = row; return d; };

/* ---------- stockage ---------- */
A.put = async (col, id, data) => {
  if (S.readOnly) return A.toast('Tes données sont en lecture seule ici');
  if (!S.db) { const a = S[col]; const i = a.findIndex((x) => x.id === id); const row = { id, ...data }; if (i < 0) a.push(row); else a[i] = row; A.render(); return; }
  try { await S.db.collection(col).doc(id).set(data); } catch (e) { A.dbError(e); }
};
A.patch = (col, id, changes) => { const r = A.get(col, id); return A.put(col, id, { ...(r ? A.strip(r) : {}), ...changes }); };
A.del = async (col, id) => {
  if (!S.db) { S[col] = S[col].filter((x) => x.id !== id); return; }
  await S.db.collection(col).doc(id).delete();
};
A.remove = async (col, id, label) => {
  const row = A.get(col, id); if (!row) return;
  try { await A.del(col, id); } catch (e) { return A.dbError(e); }
  if (!S.db) A.render();
  A.toast(label, () => A.put(col, id, A.strip(row)));
};
A.removeMany = async (groups) => {
  try { for (const [col, rows] of groups) for (const r of rows) await A.del(col, r.id); } catch (e) { A.dbError(e); }
  if (!S.db) A.render();
};
A.dbError = (e) => {
  const code = e && e.code;
  if (code === 'invalid_argument' || code === 'revoked') { S.readOnly = true; A.render(); A.toast('Impossible d’enregistrer : tu n’as pas le droit de modifier ces données'); }
  else if (code === 'quota_exceeded') A.toast('La base est pleine : supprime d’anciennes données pour continuer');
  else A.toast(navigator.onLine === false ? 'Pas de réseau : la modification n’a pas été enregistrée.' : 'L’enregistrement a échoué. Réessaie dans un instant.');
};
async function connect() {
  const db = A.dbProvider ? await A.dbProvider() : null;
  if (!db) { S.mode = 'local'; A.COLS.forEach((c) => (S.loaded[c] = true)); A.render(); return; }
  S.db = db; S.mode = 'db';
  const timer = setTimeout(() => { S.slow = true; A.render(); }, 10000);
  let queued = false;
  const later = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; A.render(); }); };
  A.COLS.forEach((col) => {
    db.collection(col).onSnapshot((snap) => {
      S[col] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      S.loaded[col] = true;
      if (!snap.metadata.fromCache && A.COLS.every((c) => S.loaded[c])) { clearTimeout(timer); S.slow = false; }
      later();
    }, (e) => { clearTimeout(timer); S.loaded[col] = true; S.slow = false; if (e.code === 'revoked') S.readOnly = true; S.error = true; later(); });
  });
  if (db.loadAll) db.loadAll().then(() => { S.error = false; S.offline = false; clearTimeout(timer); S.slow = false; later(); if (A.refreshPrices) setTimeout(() => A.refreshPrices(false), 1200); }).catch((e) => { clearTimeout(timer); S.slow = false; if (e && e.code === 'invalid_argument') S.error = true; else S.offline = true; A.COLS.forEach((c) => (S.loaded[c] = true)); later(); });
}

/* ---------- morceaux d'interface ---------- */
A.status = () => {
  if (S.offline) return '<p class="banner">Hors connexion : tu vois tes dernières données enregistrées sur cet appareil. Les modifications seront possibles dès le retour du réseau.</p>';
  if (S.error) return '<p class="banner">Une partie de tes données n’a pas pu être chargée. Recharge la page plus tard.</p>';
  if (S.slow) return '<p class="banner">Tes données mettent du temps à arriver : ce que tu vois n’est peut-être pas à jour</p>';
  if (S.mode === 'local') return '<p class="banner">Mode essai : rien n’est enregistré</p>';
  if (S.readOnly) return '<p class="banner">Lecture seule : tu peux consulter mais pas modifier</p>';
  return '';
};
/* en-tête en panneau : titre (avec sélecteur), grand chiffre, pastille, 2 boutons et un menu « ••• » pour le reste */
const menuItem = (m) => m === '-' ? '<hr>' : m[0].startsWith('#')
  ? `<a href="${A.esc(m[0])}"${m[2] ? ' class="on" aria-current="page"' : ''}>${m[1]}</a>`
  : `<button type="button" data-act="${m[0]}"${m[2] != null && m[2] !== '' ? ` data-id="${A.esc(m[2])}"` : ''}>${m[1]}</button>`;
A.menu = (items) => `<div class="menu">${items.filter(Boolean).map(menuItem).join('')}</div>`;
A.hero = (o) => {
  const acts = Array.isArray(o.acts) ? o.acts.filter(Boolean).join('') : (o.acts || ''), more = (o.more || []).filter(Boolean);
  const h1 = `<h1 class="${o.small ? 'ph-k' : 'ph-t'}">${o.title}</h1>`;
  return `<section class="ph">${o.back ? `<a class="ph-back" href="#${A.esc(o.back[0])}">‹ ${o.back[1]}</a>` : ''}`
    + (o.sw ? `<details class="sw"><summary>${h1}<span class="caret" aria-hidden="true">▾</span></summary>${A.menu(o.sw)}</details>` : h1)
    + (o.sub ? `<p class="ph-sub">${o.sub}</p>` : '') + (o.nav || '')
    + (o.label ? `<p class="ph-l">${o.label}</p>` : '') + (o.value != null ? `<p class="ph-v ${o.vcls || ''}">${o.value}</p>` : '')
    + (o.chip ? `<span class="ph-chip ${o.ccls || ''}">${o.chip}</span>` : '') + (o.ring || '') + (o.extra || '')
    + (acts || more.length ? `<div class="ph-acts">${acts}${more.length ? `<details class="more"><summary class="btn" aria-label="Plus d’actions">•••</summary>${A.menu(more)}</details>` : ''}</div>` : '')
    + '</section>';
};
/* anneau de progression (objectifs) : r de 0 à 1, texte au centre */
A.ring = (r, txt, size, col) => { const R = 15, C = 2 * Math.PI * R, p = Math.max(0, Math.min(1, r || 0)), c = col || 'var(--accent-line)';
  return `<svg class="ring" width="${size || 76}" height="${size || 76}" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="${R}" fill="none" stroke="currentColor" stroke-opacity=".18" stroke-width="4"></circle>${p > 0 ? `<circle cx="20" cy="20" r="${R}" fill="none" style="stroke:${c}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${(C * p).toFixed(2)} ${C.toFixed(2)}" transform="rotate(-90 20 20)"></circle>` : ''}<text x="20" y="23.4" text-anchor="middle" style="fill:${c}" font-size="${String(txt).length > 4 ? 8.5 : 9.5}" font-weight="800">${txt}</text></svg>`; };
A.head = (kicker, title, buttons, extra) => A.hero({ sub: kicker, title, acts: buttons, extra });
A.monthName = (m) => A.monthLong(m).split(' ')[0].toLowerCase();
A.kpi = (label, value, sub, cls, href) => `<${href ? `a href="${href}"` : 'div'} class="card kpi"${href ? ' style="text-decoration:none;color:inherit"' : ''}><p class="lbl">${label}</p><div class="v ${cls || ''}">${value}</div>${sub ? `<p class="lbl">${sub}</p>` : ''}</${href ? 'a' : 'div'}>`;
A.monthNav = (label) => {
  const isCur = S.month === A.TODAY.slice(0, 7);
  return `<div class="head" style="align-items:center"><div class="bar"><button class="btn sm" type="button" data-act="month" data-d="-1" aria-label="Mois précédent">‹</button><strong style="min-width:150px;text-align:center">${A.esc(A.monthLong(S.month))}</strong><button class="btn sm" type="button" data-act="month" data-d="1" aria-label="Mois suivant"${isCur ? ' disabled' : ''}>›</button>${isCur ? '' : '<button class="btn ghost sm" type="button" data-act="month" data-d="0">Ce mois-ci</button>'}</div>${label ? `<p class="lbl">${A.esc(label)}</p>` : ''}</div>`;
};
A.seg = (key, opts, cur) => `<div class="segb" role="group">${opts.map(([v, l]) => `<button type="button" class="${v === cur ? 'on' : ''}" aria-pressed="${v === cur}" data-act="ui" data-k="${key}" data-v="${v}">${l}</button>`).join('')}</div>`;
A.ui = (k, def) => (S.ui[k] ?? def);
/* courbe lisse (monotone, sans dépassement) dans un repère 0..1000 */
const smooth = (P) => {
  const n = P.length; if (n < 2) return '';
  if (n === 2) return `M${P[0][0]},${P[0][1]}L${P[1][0]},${P[1][1]}`;
  const dx = [], m = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = (P[i + 1][0] - P[i][0]) || 1e-6; m[i] = (P[i + 1][1] - P[i][1]) / dx[i]; }
  const t = [m[0]];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  t[n - 1] = m[n - 2];
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) { t[i] = 0; t[i + 1] = 0; continue; }
    const a = t[i] / m[i], b = t[i + 1] / m[i], q = a * a + b * b;
    if (q > 9) { const k = 3 / Math.sqrt(q); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; }
  }
  let d = `M${P[0][0].toFixed(1)},${P[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) d += `C${(P[i][0] + dx[i] / 3).toFixed(1)},${(P[i][1] + t[i] * dx[i] / 3).toFixed(1)} ${(P[i + 1][0] - dx[i] / 3).toFixed(1)},${(P[i + 1][1] - t[i + 1] * dx[i] / 3).toFixed(1)} ${P[i + 1][0].toFixed(1)},${P[i + 1][1].toFixed(1)}`;
  return d;
};
A.smooth = smooth;
A.kfmt = (v) => { const a = Math.abs(v); const t = a >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : a >= 1e4 ? Math.round(v / 1e3) + 'k' : a >= 1e3 ? (v / 1e3).toFixed(1) + 'k' : a >= 10 || v === Math.round(v) ? String(Math.round(v)) : v.toFixed(1); return t.replace('.0k', 'k').replace('.', ','); };
const nice = (mx) => { if (mx <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(mx))), f = mx / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; };
let cvId = 0;
/* série mensuelle ou hebdomadaire : [{label, v, cur, title, c}] ; opts : cls (spend, acc), max, goal, aria */
A.spark = (vals, w = 100, h = 30, color = 'var(--gain)') => {
  if (!vals || vals.length < 2) return '<span class="lbl">—</span>';
  const mn = Math.min(...vals), mx = Math.max(...vals), r = (mx - mn) || 1;
  const pts = vals.map((v, i) => (i * w / (vals.length - 1)).toFixed(1) + ',' + (h - 2 - (v - mn) / r * (h - 4)).toFixed(1)).join(' ');
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true" style="width:100%;max-width:120px;height:${h}px"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
};
/* courbe : points [{d, v, b}] (b = seconde série facultative) */
A.line = (pts, opts = {}) => {
  if (pts.length < 2) return `<p class="lbl">${opts.empty || 'Pas encore assez de données pour tracer la courbe.'}</p>`;
  const t0 = new Date(pts[0].d).getTime(), t1 = new Date(pts[pts.length - 1].d).getTime() || t0 + 1;
  const vals = pts.flatMap((p) => [p.v, p.b]).filter((x) => x != null && isFinite(x));
  let mn = Math.min(0, ...vals), mx = Math.max(...vals); if (mx === mn) mx = mn + 1;
  const X = (d) => (((new Date(d).getTime() - t0) / ((t1 - t0) || 1)) * 1000).toFixed(1), Y = (v) => (290 - (v - mn) / (mx - mn) * 280).toFixed(1);
  const path = (k) => smooth(pts.filter((p) => p[k] != null && isFinite(p[k])).map((p) => [+X(p.d), +Y(p[k])]));
  const main = path('v'), sec = path('b');
  const ticks = [0, 0.5, 1].map((f) => mn + (mx - mn) * f);
  return `<div class="line"><svg viewBox="0 0 1000 300" preserveAspectRatio="none" role="img" aria-label="${A.esc(opts.aria || '')}">
    ${ticks.map((v) => `<line x1="0" x2="1000" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--rule)" vector-effect="non-scaling-stroke"/>`).join('')}
    ${mn < 0 ? `<line x1="0" x2="1000" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--line)" vector-effect="non-scaling-stroke"/>` : ''}
    <defs><linearGradient id="evo-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--curve-fill)" stop-opacity="1"/><stop offset="1" stop-color="var(--curve-fill)" stop-opacity="0"/></linearGradient></defs>
    <path d="${main}L1000,${Y(Math.max(mn, 0))}L0,${Y(Math.max(mn, 0))}Z" fill="url(#evo-g)"/>
    ${sec ? `<path d="${sec}" fill="none" stroke="var(--muted2)" stroke-width="1.5" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>` : ''}
    <path d="${main}" fill="none" stroke="var(--gain)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>
    <div class="yax">${ticks.slice().reverse().map((v) => `<span>${A.esc(opts.fmt ? opts.fmt(v) : Math.round(v))}</span>`).join('')}</div></div>
    <div class="xax"><span>${A.esc(A.dayLabel(pts[0].d))}</span><span>${A.esc(A.dayLabel(A.isoDay(new Date((t0 + t1) / 2))))}</span><span>${A.esc(A.dayLabel(pts[pts.length - 1].d))}</span></div>`;
};
/* courbe d'évolution : grand chiffre au-dessus, courbe lisse, pointillés pour l'investi, on la parcourt du doigt ou de la souris */
A.evoLabel = (a, mode, cur, last) => {
  const [d, v, b] = a;
  if (mode === 'm') return { v: b, d: '', c: a[3] || '', t: d };
  if (mode === 's') return { v: A.money(v, false, cur), d: '', c: '', t: last ? 'Aujourd’hui' : A.dayLabel(d) };
  return mode === 'p'
    ? { v: (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2).replace('.', ',') + ' %', d: 'de plus-value', c: v > 0.004 ? 'pos' : v < -0.004 ? 'neg' : '', t: last ? 'Aujourd’hui' : A.dayLabel(d) }
    : { v: A.money(v, false, cur), d: A.money(v - b, true, cur) + ' · ' + A.pct(b ? (v - b) / b : 0), c: A.cls(v - b), t: last ? 'Aujourd’hui' : A.dayLabel(d) };
};
const areaTo = (p, y0) => p + 'L1000,' + y0 + 'L0,' + y0 + 'Z';
A.evo = (pts, o = {}) => {
  const n = pts.length, id = 'ev' + (++cvId), pm = o.mode === 'p', ps = o.mode === 's';
  const vals = pts.flatMap((p) => pm || ps ? [p.v] : [p.v, p.b]).filter((x) => x != null && isFinite(x));
  let mn = Math.min(...vals), mx = Math.max(...vals); if (pm) { mn = Math.min(mn, 0); mx = Math.max(mx, 0); }
  const pad = (mx - mn) * 0.14 || Math.abs(mx) * 0.1 || 1; mn -= pad; mx += pad * 0.6;
  const Y = (v) => +(300 - (v - mn) / (mx - mn) * 300).toFixed(1), X = (i) => i * 1000 / (n - 1);
  const ys = pts.map((p) => Y(p.v)), yb = pm || ps ? null : pts.map((p) => Y(p.b));
  const d = smooth(ys.map((y, i) => [X(i), y])), db = yb ? smooth(yb.map((y, i) => [X(i), y])) : '';
  const L = A.evoLabel([pts[n - 1].d, pts[n - 1].v, pts[n - 1].b], o.mode, o.cur, true);
  const data = JSON.stringify(pts.map((p) => pm ? [p.d, +p.v.toFixed(3)] : ps ? [p.d, +p.v.toFixed(2)] : [p.d, +p.v.toFixed(2), +p.b.toFixed(2)]));
  return `<div class="evo" data-mode="${pm ? 'p' : ps ? 's' : 'v'}" data-cur="${A.esc(o.cur || 'EUR')}" data-pts='${A.esc(data)}'>
    <div class="ev-head"><span class="ev-v">${A.esc(L.v)}</span><span class="ev-d ${L.c}">${A.esc(L.d)}</span><span class="ev-date">${A.esc(L.t)}</span></div>
    <div class="ev-plot"><svg viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true" data-ys="${ys.join(',')}"${yb ? ` data-yb="${yb.join(',')}"` : ''} data-y0="300">
      <defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--accent-line);stop-opacity:.24"/><stop offset="1" style="stop-color:var(--accent-line);stop-opacity:0"/></linearGradient></defs>
      ${pm ? `<line class="ev-zero" x1="0" x2="1000" y1="${Y(0)}" y2="${Y(0)}"/>` : ''}
      <path class="ev-area" d="${areaTo(d, 300)}" fill="url(#${id}g)"/>
      ${db ? `<path class="ev-inv" d="${db}"/>` : ''}
      <path class="ev-line" d="${d}"/>
    </svg><i class="ev-cur"></i><i class="ev-dot"></i><i class="ev-end" style="left:100%;top:${(ys[n - 1] / 3).toFixed(2)}%"></i></div>
    <div class="ev-x"><span>${A.esc(A.dayLabel(pts[0].d))}</span>${pm || ps ? '' : '<span class="ev-key"><i></i>investi</span>'}<span>Aujourd’hui</span></div>
  </div>`;
};
/* courbe mois par mois (ou semaine par semaine) : même style que l'évolution, sans grille ni graduations ;
   le chiffre au-dessus suit le doigt, la partie sous zéro passe en orange */
A.bars = (series, opts = {}) => {
  if (!series.length) return '';
  if (series.length === 1) series = [series[0], series[0]];
  const n = series.length, id = 'mc' + (++cvId), vals = series.map((x) => +x.v || 0);
  let mn = Math.min(0, ...vals), mx = Math.max(0, ...vals, opts.max || 0, opts.goal || 0); if (mx === mn) mx = mn + 1;
  const span = mx - mn; mx += span * 0.16; if (mn < 0) mn -= span * 0.1;
  const signed = mn < 0, Y = (v) => +(300 - (v - mn) / (mx - mn) * 300).toFixed(1), X = (i) => i * 1000 / (n - 1);
  const ys = vals.map(Y), y0 = Y(0), d = smooth(ys.map((y, i) => [X(i), y])), area = areaTo(d, y0);
  let ci = series.findIndex((x) => x.cur); if (ci < 0) ci = n - 1;
  const col = opts.color || (opts.cls === 'spend' || opts.cls === 'acc' ? 'var(--accent-line)' : 'var(--gain)');
  const fmt = (v) => opts.fmt ? opts.fmt(v) : A.money(v, signed);
  const data = series.map((x, i) => { const t = String(x.title || ''), k = t.indexOf(' : '); return [k > 0 ? t.slice(0, k) : (x.label || ''), vals[i], k > 0 ? t.slice(k + 3) : fmt(vals[i]), signed ? A.cls(vals[i]) : '']; });
  const L = A.evoLabel(data[ci], 'm');
  const short = series.every((x) => String(x.label || '').length <= 3);
  const xl = series.map((x, i) => `<span class="${i === ci ? 'on' : ''}" style="left:${(X(i) / 10).toFixed(2)}%">${A.esc(short ? x.label : String(x.label || '').charAt(0).toUpperCase())}</span>`).join('');
  const yg = opts.goal ? Y(opts.goal) : null;
  return `<div class="evo mc" data-mode="m" data-ci="${ci}" data-pts='${A.esc(JSON.stringify(data))}' style="--ev-c:${col}" role="img" aria-label="${A.esc(opts.aria || '')}">
    <div class="ev-head"><span class="ev-v ${L.c}">${A.esc(L.v)}</span><span class="ev-d"></span><span class="ev-date">${A.esc(L.t)}</span></div>
    <div class="ev-plot"><svg viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true" data-ys="${ys.join(',')}" data-y0="${y0}"${yg != null ? ` data-yg="${yg}"` : ''}>
      <defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--ev-c);stop-opacity:.22"/><stop offset="1" style="stop-color:var(--ev-c);stop-opacity:0"/></linearGradient>
      ${signed ? `<linearGradient id="${id}n" x1="0" y1="1" x2="0" y2="0"><stop offset="0" style="stop-color:var(--loss);stop-opacity:.22"/><stop offset="1" style="stop-color:var(--loss);stop-opacity:0"/></linearGradient>
      <clipPath id="${id}a"><rect class="ev-ca" x="-20" y="-40" width="1040" height="${y0 + 43}"/></clipPath><clipPath id="${id}b"><rect class="ev-cb" x="-20" y="${y0 + 3}" width="1040" height="${337 - y0}"/></clipPath>` : ''}</defs>
      ${signed ? `<line class="ev-zero z0" x1="0" x2="1000" y1="${y0}" y2="${y0}"/>` : ''}
      ${yg != null ? `<line class="ev-goal" x1="0" x2="1000" y1="${yg}" y2="${yg}"/>` : ''}
      <path class="ev-area" d="${area}" fill="url(#${id}g)"${signed ? ` clip-path="url(#${id}a)"` : ''}/>
      ${signed ? `<path class="ev-area" d="${area}" fill="url(#${id}n)" clip-path="url(#${id}b)"/>` : ''}
      <path class="ev-line" d="${d}"${signed ? ` clip-path="url(#${id}a)"` : ''}/>
      ${signed ? `<path class="ev-line n" d="${d}" clip-path="url(#${id}b)"/>` : ''}
    </svg><i class="ev-cur"></i><i class="ev-dot"></i><i class="ev-end${vals[ci] < 0 ? ' neg' : ''}" style="left:${(X(ci) / 10).toFixed(2)}%;top:${(ys[ci] / 3).toFixed(2)}%"></i></div>
    <div class="ev-x abs">${xl}</div>
  </div>`;
};
const parseYs = (s) => (s ? s.split(',').map(Number) : null);
const evoAnimate = (el) => {
  const svg = el.querySelector('svg'); if (!svg) return;
  const ds = svg.dataset, ys = parseYs(ds.ys), yb = parseYs(ds.yb), y0 = +(ds.y0 || 300), yg = ds.yg != null ? +ds.yg : null, prev = svg._prev;
  svg._prev = { ys, yb, y0, yg };
  if (!prev || A.calm.matches || prev.ys.length !== ys.length || (prev.y0 === y0 && prev.ys.every((y, i) => y === ys[i]))) return;
  const q = (s) => svg.querySelector(s), lines = svg.querySelectorAll('.ev-line'), areas = svg.querySelectorAll('.ev-area'), inv = q('.ev-inv');
  const ca = q('.ev-ca'), cb = q('.ev-cb'), z0 = q('.z0'), goal = q('.ev-goal');
  const fromB = prev.yb || ys, t0 = performance.now(), D = 480, ease = (t) => 1 - Math.pow(1 - t, 3), N = ys.length;
  const path = (arr) => smooth(arr.map((y, i) => [i * 1000 / (N - 1), y])), mix = (a, b, k) => a + (b - a) * k;
  cancelAnimationFrame(svg._raf);
  const step = (now) => {
    const k = ease(Math.min(1, (now - t0) / D)), p = path(ys.map((y, i) => mix(prev.ys[i], y, k))), c0 = +mix(prev.y0, y0, k).toFixed(1);
    lines.forEach((l) => l.setAttribute('d', p)); areas.forEach((a) => a.setAttribute('d', areaTo(p, c0)));
    if (inv && yb) inv.setAttribute('d', path(yb.map((y, i) => mix(fromB[i], y, k))));
    if (ca && cb) { ca.setAttribute('height', c0 + 43); cb.setAttribute('y', c0 + 3); cb.setAttribute('height', 337 - c0); }
    if (z0) { z0.setAttribute('y1', c0); z0.setAttribute('y2', c0); }
    if (goal && yg != null && prev.yg != null) { const g = mix(prev.yg, yg, k); goal.setAttribute('y1', g); goal.setAttribute('y2', g); }
    if (k < 1) svg._raf = requestAnimationFrame(step);
  };
  step(t0); svg._raf = requestAnimationFrame(step);
};
const evoPts = (el) => { if (el._raw !== el.dataset.pts) { el._raw = el.dataset.pts; el._pts = JSON.parse(el.dataset.pts); } return el._pts; };
const evoShow = (el, i) => {
  const pts = evoPts(el), n = pts.length, mode = el.dataset.mode, rest = i == null;
  if (rest) i = el.dataset.ci != null ? +el.dataset.ci : n - 1;
  const L = A.evoLabel(pts[i], mode, el.dataset.cur, rest || i >= n - 1), q = (s) => el.querySelector(s);
  q('.ev-v').textContent = L.v; q('.ev-v').className = 'ev-v ' + (mode === 'm' ? L.c : '');
  q('.ev-d').textContent = L.d; q('.ev-d').className = 'ev-d ' + (mode === 'm' ? '' : L.c); q('.ev-date').textContent = L.t;
  const ys = parseYs(q('svg').dataset.ys), x = (i / (n - 1) * 100).toFixed(2) + '%', dot = q('.ev-dot');
  q('.ev-cur').style.left = x; dot.style.left = x; dot.style.top = (ys[i] / 3).toFixed(2) + '%'; dot.classList.toggle('neg', mode === 'm' && pts[i][1] < 0);
  el.querySelectorAll('.ev-x.abs span').forEach((s, k) => s.classList.toggle('on', k === i));
};
const evoBind = (el) => {
  if (el._bound) return; el._bound = true;
  const plot = el.querySelector('.ev-plot');
  const at = (e) => { const r = plot.getBoundingClientRect(), n = evoPts(el).length; return Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * (n - 1)); };
  const move = (e) => { el.classList.add('scrub'); evoShow(el, at(e)); };
  const off = () => { el.classList.remove('scrub'); evoShow(el, null); };
  plot.addEventListener('pointerdown', move); plot.addEventListener('pointermove', move);
  plot.addEventListener('pointerleave', off); plot.addEventListener('pointercancel', off); plot.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') off(); });
};
A.afterPaint = () => document.querySelectorAll('.evo').forEach((el) => { evoBind(el); evoAnimate(el); if (!el.classList.contains('scrub')) evoShow(el, null); });
A.PALETTE = ['var(--accent)', '#7D8DA6', '#86AD97', '#C49A7A', '#9C9CA3', '#6E9FA8', '#B58C9E', '#A3B07A', '#5F6670', '#C9B98A'];
A.donut = (rows, center, unit) => {
  const tot = A.sum(rows, (r) => r.v) || 1; let acc = 0;
  const bg = 'conic-gradient(' + rows.map((r, i) => { const a = acc; acc += r.v / tot * 100; return `${r.c || A.PALETTE[i % 10]} ${a.toFixed(2)}% ${acc.toFixed(2)}%`; }).join(', ') + ')';
  return `<div class="donutw"><div class="donut" role="img" aria-label="${A.esc(rows.map((r) => r.name + ' ' + A.pct(r.v / tot, false)).join(', '))}" style="background:${rows.length ? bg : 'var(--rule)'}"><div><b>${A.esc(center)}</b><span>${A.esc(unit)}</span></div></div>
  <div class="legend">${rows.map((r, i) => `<div><i style="background:${r.c || A.PALETTE[i % 10]}"></i><span>${A.esc(r.name)}</span><b>${A.pct(r.v / tot, false)}</b></div>`).join('')}</div></div>`;
};
A.treemap = (items) => {
  const out = [];
  const lay = (list, x, y, w, h) => {
    if (!list.length) return;
    if (list.length === 1) { out.push({ ...list[0], x, y, w, h }); return; }
    const tot = A.sum(list, (i) => i.v); let acc = 0, k = 0;
    while (k < list.length - 1 && acc + list[k].v <= tot / 2) acc += list[k++].v;
    if (k === 0) { acc = list[0].v; k = 1; }
    const f = acc / tot;
    if (w >= h) { lay(list.slice(0, k), x, y, w * f, h); lay(list.slice(k), x + w * f, y, w * (1 - f), h); }
    else { lay(list.slice(0, k), x, y, w, h * f); lay(list.slice(k), x, y + h * f, w, h * (1 - f)); }
  };
  lay(items.filter((i) => i.v > 0).sort((a, b) => b.v - a.v), 0, 0, 100, 100);
  return `<div class="tmap" role="img" aria-label="Carte : taille selon le poids, couleur selon la performance">${out.map((t) => `<div style="left:${t.x}%;top:${t.y}%;width:${t.w}%;height:${t.h}%"><div style="background:${t.bg}"><b>${A.esc(t.name)}</b><span>${A.esc(t.sub || '')}</span></div></div>`).join('')}</div>`;
};
A.tone = (r) => `color-mix(in srgb, var(--${r >= 0 ? 'gain' : 'loss'}) ${Math.round(Math.min(70, 14 + Math.abs(r) * 400))}%, var(--card))`;
A.heat = (rows) => `<div class="scroll end"><div class="heat"><span></span>${['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'].map((m) => `<span class="hm">${m}</span>`).join('')}<span class="hm">Année</span>
  ${rows.map((r) => `<span class="hy">${r.year}</span>${r.cells.map((c) => `<span class="hc" style="background:${c.bg}" title="${A.esc(c.title || '')}">${A.esc(c.t)}</span>`).join('')}<span class="hc" style="background:${r.total.bg}">${A.esc(r.total.t)}</span>`).join('')}</div></div>`;
A.hbars = (rows, fmt) => {
  const maxP = Math.max(0, ...rows.map((r) => r.v)), maxN = Math.max(0, ...rows.map((r) => -r.v));
  const S2 = Math.max(maxP, 3 * maxN) || 1;
  return `<div class="hbars">${rows.map((r) => `<div><b>${A.esc(r.name)}</b><span class="nb"><i style="width:${r.v < 0 ? Math.min(100, -r.v / (S2 / 3) * 100) : 0}%"></i></span><span class="pb"><i style="width:${r.v > 0 ? r.v / S2 * 100 : 0}%"></i></span><em class="${A.cls(r.v)}">${A.esc(fmt(r.v))}</em><small>${A.esc(r.amt || '')}</small></div>`).join('')}</div>`;
};

/* ---------- formulaires ---------- */
const dlg = document.getElementById('dlg'), form = document.getElementById('dlgForm');
let onSave = null;
A.open = (title, body, save, submitLabel, danger) => {
  form.innerHTML = `<h2 class="h" style="font-size:20px">${title}</h2>${body}<p class="err" id="formErr"></p><div class="bar" style="justify-content:flex-end"><button class="btn" type="button" data-close>Annuler</button><button class="btn pri${danger ? ' danger' : ''}" type="submit">${submitLabel || 'Enregistrer'}</button></div>`;
  onSave = save;
  dlg.showModal();
  const first = form.querySelector('input:not([type=radio]):not([type=checkbox]),select,textarea'); if (first) first.focus();
};
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const fd = {}; new FormData(form).forEach((v, k) => { if (k in fd) fd[k] = [].concat(fd[k], v); else fd[k] = v; });
  const msg = onSave ? onSave(fd, form) : null;
  if (typeof msg === 'string') { form.querySelector('#formErr').textContent = msg; return; }
  A.closeDlg();
});
A.closeDlg = () => { if (!dlg.open || dlg.classList.contains('closing')) return; if (A.calm.matches) { dlg.close(); return; } dlg.classList.add('closing'); setTimeout(() => { dlg.classList.remove('closing'); dlg.close(); }, 160); };
dlg.addEventListener('cancel', (e) => { e.preventDefault(); A.closeDlg(); });
dlg.addEventListener('click', (e) => { if (e.target === dlg) A.closeDlg(); });
form.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) A.closeDlg(); });
form.addEventListener('change', (e) => { const f = A.changes[e.target.dataset.on]; if (f) f(e.target, form); });
form.addEventListener('input', (e) => { const f = A.changes[e.target.dataset.oninput]; if (f) f(e.target, form); });
A.radios = (name, opts, cur) => `<div class="seg" role="radiogroup">${opts.map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}"${v === cur ? ' checked' : ''} data-on="${name}"><span>${l}</span></label>`).join('')}</div>`;
A.options = (opts, cur) => opts.map(([v, l]) => `<option value="${A.esc(v)}"${v === cur ? ' selected' : ''}>${A.esc(l)}</option>`).join('');
A.field = (label, inner, extra) => `<label class="f"${extra || ''}>${label}${inner}</label>`;

/* ---------- message ---------- */
const tEl = document.getElementById('toast'), tMsg = document.getElementById('toastMsg'), tUndo = document.getElementById('toastUndo');
let tTimer = null, tFn = null;
A.toast = (msg, undo) => { tMsg.textContent = msg; tFn = undo || null; tUndo.hidden = !undo; tEl.hidden = false; clearTimeout(tTimer); tTimer = setTimeout(() => (tEl.hidden = true), undo ? 7000 : 3500); };
tUndo.addEventListener('click', () => { if (tFn) tFn(); tFn = null; tEl.hidden = true; });

/* ---------- navigation ---------- */
A.route = () => {
  const h = (location.hash || '').slice(1);
  if (h.startsWith('biz-')) return { mod: 'business', sub: h.slice(4) };
  if (h.startsWith('pf-')) return { mod: 'investissements', sub: 'pf', id: h.slice(3) };
  if (h === 'inv-dividendes') return { mod: 'investissements', sub: 'div' };
  if (h === 'inv-calendrier') return { mod: 'investissements', sub: 'cal' };
  if (h === 'inv-import') return { mod: 'investissements', sub: 'imp' };
  if (h === 'inv-transactions') return { mod: 'investissements', sub: 'tx' };
  if (h.startsWith('tx-')) return { mod: 'investissements', sub: 'tx', id: h.slice(3) };
  return { mod: A.MODULES.some((m) => m.id === h) ? h : 'accueil' };
};
const ready = () => A.COLS.every((c) => S.loaded[c]);
/* fluidité : sur la même page on ne remplace que ce qui change (les transitions CSS jouent, rien ne clignote) */
A.calm = matchMedia('(prefers-reduced-motion: reduce)');
let lastKey = '';
const MORPH = { morphStyle: 'innerHTML', ignoreActiveValue: true, callbacks: {
  beforeAttributeUpdated: (name, el, how) => !(name === 'open' && el.tagName === 'DETAILS' && how === 'remove'),
  afterNodeAdded: (n) => { if (n.nodeType === 1 && n.matches('tr,.item,.kpi,.card,.chip')) n.classList.add('fresh'); }
} };
const paint = (el, html, same) => { if (same && window.Idiomorph) { try { Idiomorph.morph(el, html, MORPH); return; } catch (e) { console.error(e); } } el.innerHTML = html; };
/* chiffres qui défilent jusqu'à leur valeur quand une page arrive (en-tête et tuiles) ; s'arrête net si l'écran change entre-temps */
let enterT = 0; const NFD = {};
const fmtNum = (v, d) => (NFD[d] = NFD[d] || new Intl.NumberFormat('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d })).format(v);
A.countUp = (root) => {
  root.querySelectorAll('.ph-v, .kpi .v').forEach((el, i) => {
    if (i > 8) return;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let node;
    while ((node = w.nextNode())) if (/\d/.test(node.nodeValue)) break;
    if (!node) return;
    const txt = node.nodeValue, m = txt.match(/\d[\d\u202f\u00a0 ]*(?:,\d+)?/); if (!m) return;
    const raw = m[0].trim(), dec = (raw.split(',')[1] || '').length, target = parseFloat(raw.replace(/[\u202f\u00a0 ]/g, '').replace(',', '.'));
    if (!isFinite(target) || target === 0) return;
    const pre = txt.slice(0, m.index), post = txt.slice(m.index + raw.length), t0 = performance.now(), dur = 750; let last = null;
    const step = (now) => {
      if (last !== null && node.nodeValue !== last) return;
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      last = k < 1 ? pre + fmtNum(target * e, dec) + post : txt; node.nodeValue = last;
      if (k < 1) requestAnimationFrame(step);
    };
    node.nodeValue = last = pre + fmtNum(0, dec) + post; requestAnimationFrame(step);
  });
};
A.render = () => {
  const rt = A.route();
  const nav = document.getElementById('nav'), sl = nav.scrollLeft;
  const hid = A.hiddenMods();
  paint(nav, A.MODULES.filter((m) => !hid.includes(m.id) || m.id === rt.mod).map((m) => `<a class="nav${m.id === rt.mod ? ' on' : ''}" href="#${m.id}"${m.id === rt.mod ? ' aria-current="page"' : ''}><span class="nl">${m.name}</span><span class="ns">${m.short || m.name}</span></a>`).join(''), nav.children.length > 0);
  nav.scrollLeft = sl;
  const setl = document.querySelector('.setlink'); if (setl) { setl.classList.toggle('on', rt.mod === 'reglages'); setl.toggleAttribute('aria-current', rt.mod === 'reglages'); }
  const on = nav.querySelector('.on'), nr = nav.getBoundingClientRect(), or = on && on.getBoundingClientRect();
  if (or && nr.width && (or.left < nr.left || or.right > nr.right)) nav.scrollLeft += or.left - nr.left - 8;
  const main = document.getElementById('main');
  if (!ready()) { main.innerHTML = '<p class="lbl">Chargement de tes données…</p>' + A.status(); lastKey = ''; return; }
  const key = [rt.mod, rt.sub || '', rt.id || ''].join('/'), same = key === lastKey;
  const y = window.scrollY;
  let html;
  try { html = (A.views[rt.mod] || A.views.accueil)(rt); }
  catch (e) { console.error(e); html = '<p class="banner">Cet écran a rencontré un problème d’affichage. Tes données ne sont pas touchées.</p>'; }
  paint(main, html, same);
  try { A.afterPaint && A.afterPaint(); } catch (e) { console.error(e); }
  if (!same && !A.calm.matches) { main.classList.remove('enter'); void main.offsetWidth; main.classList.add('enter'); clearTimeout(enterT); enterT = setTimeout(() => main.classList.remove('enter'), 1000); A.countUp(main); }
  if (!same) { main.querySelectorAll('.fresh').forEach((n) => n.classList.remove('fresh')); main.querySelectorAll('.scroll.end').forEach((e) => (e.scrollLeft = e.scrollWidth)); window.scrollTo(0, y); }
  lastKey = key;
  const m = A.MODULES.find((x) => x.id === rt.mod);
  document.title = (rt.mod === 'accueil' ? 'Ma vie' : (A.pageTitle || m.name) + ' · Ma vie'); A.pageTitle = null;
};

/* ---------- événements ---------- */
A.acts.month = (el) => { const d = +el.dataset.d; S.month = d === 0 ? A.TODAY.slice(0, 7) : A.monthAdd(S.month, d); A.render(); };
A.acts.ui = (el) => { S.ui[el.dataset.k] = el.dataset.v; A.render(); };
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b || b.type === 'checkbox' || b.closest('dialog')) return;
  const f = A.acts[b.dataset.act]; if (f) { e.preventDefault(); f(b, b.dataset.id); }
});
document.addEventListener('change', (e) => {
  const c = e.target; if (c.closest('dialog')) return;
  const f = A.acts[c.dataset.act]; if (f && (c.type === 'checkbox' || c.tagName === 'SELECT')) f(c, c.dataset.id);
});
const closeMenus = (keep) => document.querySelectorAll('details.more[open],details.sw[open]').forEach((d) => { if (d !== keep) d.removeAttribute('open'); });
document.addEventListener('click', (e) => { const d = e.target.closest('details.more,details.sw'); closeMenus(d && !e.target.closest('.menu a,.menu button') ? d : null); }, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenus(); });
A.smooth = (fn) => { if (document.startViewTransition && !A.calm.matches && !document.hidden) document.startViewTransition(fn); else fn(); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') return; if (A.refreshPrices) setTimeout(() => A.refreshPrices(false), 1500); });
window.addEventListener('hashchange', () => { S.ui.limit = null; A.render(); window.scrollTo(0, 0); });
/* un menu déroulant ne sort jamais de l'écran : à l'ouverture, on le décale si besoin */
document.addEventListener('toggle', (e) => {
  const d = e.target; if (!(d instanceof HTMLDetailsElement) || !d.open) return;
  const m = d.querySelector(':scope > .menu'); if (!m) return;
  m.style.marginLeft = '';
  const r = m.getBoundingClientRect(), vw = document.documentElement.clientWidth, pad = 10;
  const dx = r.left < pad ? pad - r.left : r.right > vw - pad ? vw - pad - r.right : 0;
  if (dx) m.style.marginLeft = Math.round(dx) + 'px';
}, true);

/* ---------- thème ---------- */
const themeBtn = document.getElementById('themeBtn');
const isDark = () => (document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
const applyTheme = (t) => { if (t) document.documentElement.dataset.theme = t; themeBtn.textContent = isDark() ? 'Mode clair' : 'Mode sombre'; };
/* couleurs de nuit gardées par défaut (demandé) : passées une fois en sombre sur chaque appareil ; le bouton Mode clair reste là */
try { if (localStorage.getItem('night-v') !== '1') { localStorage.setItem('theme', 'dark'); localStorage.setItem('night-v', '1'); } } catch (e) {}
try { applyTheme(localStorage.getItem('theme')); } catch (e) { applyTheme(null); }
/* thèmes : couleurs, police et formes ; choisis sur chaque appareil, comme le mode clair ou sombre */
A.LOOKS = [["", "Néon", "Noir profond et vert acide, le thème d’origine"], ["flux", "Flux", "Gris bleuté et encre, police Plus Jakarta, flux colorés"], ["nuit", "Nuit", "Indigo, violet et bleu pétrole, cartes en verre sombre (clair : lavande givrée)"], ["verre", "Verre", "Fond brun fumé et lueur rose, cartes en verre (clair : pastel givré)"], ["encre", "Encre", "Bleu électrique, titres à empattements"], ["terre", "Terre cuite", "Brun chaud et terracotta, police humaniste"], ["foret", "Forêt", "Vert mousse, formes arrondies"], ["mono", "Monochrome", "Noir et blanc, angles droits"], ["terminal", "Terminal", "Ambre sur noir, tout en chasse fixe"], ["lavande", "Lavande", "Lilas doux, boutons en pastille"], ["ocean", "Océan", "Sarcelle profonde, police géométrique"], ["rose", "Rose", "Rose vif, titres façon magazine"], ["gazette", "Gazette", "Journal : tout en empattements, filets et encre rouge"], ["aurore", "Aurore", "Nuit indigo, dégradé du violet à l’orangé"]];
const barColor = () => requestAnimationFrame(() => { const el = document.querySelector('.side') || document.body; const col = getComputedStyle(el).backgroundColor; document.querySelectorAll('meta[name=theme-color]').forEach((m) => m.setAttribute('content', col)); });
/* le style Flux, choisi sur la planche de maquettes : appliqué une fois sur chaque appareil, modifiable ensuite dans Réglages */
try { if (localStorage.getItem('style-v') !== '3') { localStorage.setItem('look', 'nuit'); localStorage.setItem('design', 'verre'); localStorage.setItem('style-v', '3'); } } catch (e) {} /* style Nuit + Couleurs, choisi sur la planche (avant : Flux) */
const applyLook = (l) => { const r = document.documentElement; if (l && A.LOOKS.some((x) => x[0] === l)) r.dataset.look = l; else delete r.dataset.look; };
try { applyLook(localStorage.getItem('look') || ''); } catch (e) {}
A.look = () => document.documentElement.dataset.look || '';
/* mises en page : structure de l'appli (menu, en-tête, blocs), indépendante des couleurs */
A.DESIGNS = [["", "Classique", "Menu à gauche, en-tête centré dans un panneau"], ["flux", "Flux", "En-tête posé sans cadre, gros chiffre, cartes arrondies, menu en pastille sombre"], ["verre", "Verre", "Cartes en verre dépoli, en-tête sombre mis en avant, menu en verre flou"], ["editorial", "Éditorial", "Une de journal : grand titre, filets, tout à gauche"], ["dock", "Dock", "Appli de poche : menu en pastille flottante, en-tête en couleur"], ["bento", "Bento", "Mosaïque : l’en-tête en grand carré, chaque chiffre en tuile"], ["console", "Console", "Rail à gauche, l’en-tête reste fixé pendant que tu défiles"], ["brutal", "Brutaliste", "Gros traits noirs, ombres franches, capitales"], ["compact", "Compact", "Dense : en-tête sur une ligne, chiffres en bande"], ["fil", "Fil", "Chronologie : une ligne relie chaque bloc"], ["affiche", "Affiche", "Le chiffre du moment en très grand, sur toute la largeur"], ["ascii", "Terminal", "Chasse fixe, pointillés, crochets et invite de commande"], ["ios", "iOS", "Comme une appli de l’iPhone : grands titres, groupes arrondis"]];
const applyDesign = (d) => { const r = document.documentElement; if (d && A.DESIGNS.some((x) => x[0] === d)) r.dataset.design = d; else delete r.dataset.design; };
try { applyDesign(localStorage.getItem('design') || ''); } catch (e) {}
A.design = () => document.documentElement.dataset.design || '';
A.setDesign = (d) => { A.smooth(() => { applyDesign(d); A.render(); }); try { localStorage.setItem('design', d || ''); } catch (e) {} setTimeout(barColor, 80); window.scrollTo(0, 0); };
A.isDark = () => isDark();
A.setLook = (l) => { A.smooth(() => { applyLook(l); A.render(); }); try { localStorage.setItem('look', l || ''); } catch (e) {} setTimeout(barColor, 60); };
if (A.look()) setTimeout(barColor, 0);
themeBtn.addEventListener('click', () => { const t = isDark() ? 'light' : 'dark'; A.smooth(() => applyTheme(t)); try { localStorage.setItem('theme', t); } catch (e) {} setTimeout(barColor, 60); });

A.start = () => { A.render(); connect(); };
})();
