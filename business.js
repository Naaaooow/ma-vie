/* Ma vie — module Business : une page d'ensemble + une page par business, même modèle */
(() => {
const A = window.App, S = A.S, esc = A.esc;
const STATUS = { actif: ['Actif', 'ok'], lancement: ['Lancement', 'acc'], idee: ['Idée', ''], pause: ['En pause', 'warn'], archive: ['Archivé', ''] };
const HORIZONS = ['Dans 1 à 2 ans', 'Dans 3 à 5 ans', 'Dans 5 ans ou plus'];
const CERT = ['Pas sûr', 'À creuser', 'Probable'];
const liveBiz = (A.liveBiz = () => S.biz.filter((b) => b.status !== 'archive').sort((a, b) => (a.created || '').localeCompare(b.created || '')));
const bizName = (A.bizName = (id) => A.get('biz', id)?.name || 'Sans business');
let current = null;

const totals = (A.bizTotals = (ops, m) => {
  let inn = 0, out = 0, h = 0;
  for (const o of ops) { if (!o.date || (m && o.date.slice(0, m.length) !== m)) continue; if (o.kind === 'in') inn += o.amount || 0; else if (o.kind === 'out') out += o.amount || 0; else if (o.kind === 'time') h += o.hours || 0; }
  return { inn, out, res: inn - out, h };
});
const last12 = (ops) => { const r = []; for (let k = -11; k <= 0; k++) { const m = A.monthAdd(S.month, k); r.push({ m, res: totals(ops, m).res }); } return r; };
const todo = (A.bizTodo = (bizId) => S.actions.filter((x) => !x.done && (!bizId || x.biz === bizId)).sort((x, y) => (x.due || '9999').localeCompare(y.due || '9999') || (x.created || '').localeCompare(y.created || '')));

const actionRow = (A.actionRow = (a) => {
  const late = a.due && a.due < A.TODAY && !a.done;
  return `<div class="item${a.done ? ' done' : ''}"><input type="checkbox" data-act="act-toggle" data-id="${esc(a.id)}" ${a.done ? 'checked' : ''} aria-label="Fait : ${esc(a.title)}">
  <div class="grow"><div class="t" style="font-weight:600">${esc(a.title)}</div><div class="lbl">${esc(bizName(a.biz))}${a.due ? ' · ' + (late ? '<span class="neg">en retard, ' : '') + 'pour le ' + esc(A.dayLabel(a.due)) + (late ? '</span>' : '') : ''}</div></div>
  <button class="btn ghost sm" type="button" data-act="act-del" data-id="${esc(a.id)}">Supprimer</button></div>`;
});
A.onboardBiz = () => `<div class="empty"><h2 class="h">Commence par ton premier business</h2><p style="margin:0;max-width:460px">Ajoute le trading pour saisir tes premières opérations. Tu pourras ajouter d’autres business quand tu veux.</p>
  <div class="bar" style="justify-content:center"><button class="btn pri" type="button" data-act="biz-quick">Créer « Trading »</button><button class="btn" type="button" data-act="biz-new">Autre nom</button></div></div>`;
function chips(active) {
  const list = liveBiz().concat(S.biz.filter((b) => b.id === active && b.status === 'archive'));
  return `<nav class="bar" aria-label="Choisir un business"><a class="chip${active ? '' : ' on'}" href="#business"${active ? '' : ' aria-current="page"'}>Tous</a>` +
    list.map((b) => `<a class="chip${b.id === active ? ' on' : ''}" href="#biz-${esc(b.id)}"${b.id === active ? ' aria-current="page"' : ''}>${esc(b.name)}</a>`).join('') +
    '<button class="chip add" type="button" data-act="biz-new">+ Ajouter un business</button></nav>';
}
function kpis(ops) {
  const t = totals(ops, S.month);
  return `<div class="kpis">${A.kpi('Entrées', A.money(t.inn), 'Gains, ventes, revenus')}${A.kpi('Sorties', A.money(t.out), 'Pertes, frais, achats')}${A.kpi('Temps passé', A.hours(t.h), t.h > 0 ? A.money(t.res / t.h) + ' par heure' : 'Sur le mois')}</div>`;
}
function heroNums(ops) {
  const t = totals(ops, S.month), pm = A.monthAdd(S.month, -1), d = t.res - totals(ops, pm).res;
  return { label: 'Résultat de ' + esc(A.monthName(S.month)), value: A.money(t.res, true), vcls: A.cls(t.res), chip: ops.length ? A.money(d, true) + ' vs ' + esc(A.monthName(pm)) : '', ccls: A.cls(d) };
}
const bizSw = (A.bizSw = (active) => [['#business', 'Tous les business', !active], ...liveBiz().concat(S.biz.filter((b) => b.id === active && b.status === 'archive')).map((b) => ['#biz-' + b.id, esc(b.name), b.id === active]), '-', ['biz-new', '+ Ajouter un business']]);
function chart(ops) {
  const s = last12(ops).map((x) => ({ label: A.monthShort(x.m), v: x.res, cur: x.m === S.month, title: A.monthLong(x.m) + ' : ' + A.money(x.res, true) }));
  return `<section class="card" style="flex:2 1 440px"><div><h2 class="h">Résultat par mois</h2><p class="lbl" style="margin-top:4px">12 derniers mois, en € · sous la ligne zéro : perte</p></div>
    ${ops.length ? A.bars(s, { aria: 'Résultat des 12 derniers mois' }) : '<p class="lbl">Le graphique se remplit dès la première opération</p>'}</section>`;
}
function actions(bizId) {
  const acts = bizId ? S.actions.filter((a) => a.biz === bizId) : S.actions;
  const t = todo(bizId), done = acts.filter((a) => a.done), show = A.ui('bizDone', '0') === '1';
  return `<section class="card accent" style="flex:1 1 300px"><div class="head"><h2 class="h">Prochaines actions</h2><button class="btn sm" type="button" data-act="act-new">+ Action</button></div>
    ${t.length ? `<div class="list">${t.map(actionRow).join('')}</div>` : '<p class="lbl">Aucune action en cours</p>'}
    ${done.length ? `<button class="btn ghost sm" type="button" data-act="ui" data-k="bizDone" data-v="${show ? '0' : '1'}" style="align-self:flex-start">${show ? 'Masquer' : 'Voir'} les ${done.length} faites</button>${show ? `<div class="list">${done.map(actionRow).join('')}</div>` : ''}` : ''}</section>`;
}
function journal(ops) {
  const lim = S.ui.limit || 30;
  const sorted = ops.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.created || '').localeCompare(a.created || ''));
  const rows = sorted.slice(0, lim).map((o) => {
    const amt = o.kind === 'time' ? `<td class="n">${A.hours(o.hours)}</td>` : `<td class="n ${o.kind === 'in' ? 'pos' : 'neg'}" style="font-weight:600">${o.kind === 'in' ? '+' : '−'}${esc(A.money(o.amount))}</td>`;
    return `<tr><td>${esc(A.dayLabel(o.date))}</td><td style="font-weight:600">${esc(o.label || (o.kind === 'time' ? 'Temps passé' : '—'))}</td>${amt}<td style="color:var(--ink2)">${esc(o.note || '')}</td><td class="n"><button class="btn ghost sm" type="button" data-act="op-edit" data-id="${esc(o.id)}">Modifier</button><button class="btn ghost sm" type="button" data-act="op-del" data-id="${esc(o.id)}">Supprimer</button></td></tr>`;
  }).join('');
  return `<section class="card"><div class="head"><h2 class="h">Journal des opérations</h2><span class="lbl">${sorted.length} au total</span></div>
    ${sorted.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>Libellé</th><th class="n">Montant</th><th>Note</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
    ${sorted.length > lim ? '<button class="btn" type="button" data-act="more" style="align-self:flex-start">Voir plus</button>' : ''}` : '<div class="empty"><p style="margin:0">Aucune opération pour l’instant</p><button class="btn pri" type="button" data-act="op-new">+ Première opération</button></div>'}</section>`;
}
function notes(bizId, title, empty) {
  const n = S.notes.filter((x) => x.biz === bizId).sort((a, b) => (b.created || '').localeCompare(a.created || ''));
  return `<section class="card"><div class="head"><h2 class="h">${title || 'Notes et idées'}</h2><button class="btn sm" type="button" data-act="note-new">+ Note</button></div>
    ${n.length ? `<div class="list" style="gap:8px">${n.map((x) => `<div style="display:flex;gap:8px;align-items:flex-start"><div class="note" style="flex:1">${esc(x.text)}</div><button class="btn ghost sm" type="button" data-act="note-del" data-id="${esc(x.id)}">Supprimer</button></div>`).join('')}</div>` : `<p class="lbl">${empty || 'Tes leçons, idées et règles à retenir pour ce business'}</p>`}</section>`;
}
A.BIZ_STATUS = STATUS; A.bizChips = chips; A.bizActions = actions; A.bizNotes = notes;
A.bizParts = { heroNums: (ops) => heroNums(ops), kpis: (ops) => kpis(ops), chart: (ops) => chart(ops), journal: (ops) => journal(ops), gerer: (b, ops) => gerer(b, ops), bizSw: (id) => bizSw(id), totals: (ops, m) => totals(ops, m) };
function ideas() {
  const cards = S.ideas.slice().sort((a, b) => (a.created || '').localeCompare(b.created || '')).map((i) => {
    const c = Math.max(0, Math.min(2, i.certainty ?? 0));
    const needs = String(i.needs || '').split('\n').map((x) => x.trim()).filter(Boolean);
    return `<article class="card"><div class="head" style="align-items:baseline"><h3 class="h" style="font-size:17px">${esc(i.name)}</h3><span class="pill">${esc(HORIZONS[i.horizon ?? 1] || '')}</span></div>
    <div><p class="lbl" style="font-size:12px">Certitude : ${esc(CERT[c].toLowerCase())}</p><div class="cert" style="margin-top:6px">${[0, 1, 2].map((k) => `<i class="${k <= c ? 'f' : ''}"></i>`).join('')}</div></div>
    ${needs.length ? `<div><p class="lbl">Pour me lancer, il me faut :</p><ul style="margin:4px 0 0;padding-left:18px;font-size:14px">${needs.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
    ${i.skills ? `<p class="lbl">Compétences liées : ${esc(i.skills)}</p>` : ''}
    <div class="bar" style="margin-top:auto"><button class="btn sm pri" type="button" data-act="idea-launch" data-id="${esc(i.id)}">Lancer ce business</button><button class="btn sm" type="button" data-act="idea-edit" data-id="${esc(i.id)}">Modifier</button><button class="btn ghost sm" type="button" data-act="idea-del" data-id="${esc(i.id)}">Supprimer</button></div></article>`;
  }).join('');
  return `<section style="display:flex;flex-direction:column;gap:12px"><div><h2 class="h">Idées pour plus tard</h2><p class="lbl" style="margin-top:4px">Business possibles dans quelques années. Rien n’est sûr : ils ne comptent pas dans tes chiffres.</p></div>
  <div class="grid3">${cards}<button class="empty" type="button" data-act="idea-new" style="background:none;cursor:pointer;font:inherit"><span class="h" style="font-size:18px;">+ Noter une idée</span><span class="lbl">Même floue : tu la préciseras plus tard</span></button></div></section>`;
}
const opBtns = '<button class="btn" type="button" data-act="time-new">+ Temps passé</button><button class="btn pri" type="button" data-act="op-new">+ Opération</button>';

A.views.business = (rt) => {
  current = rt.sub || null;
  if (current) return page(current);
  const title = S.biz.length ? A.hero({ title: 'Business', sw: bizSw(null), nav: A.monthNav(''), ...heroNums(S.ops),
    acts: ['<button class="btn pri" type="button" data-act="op-new">+ Opération</button>', '<button class="btn" type="button" data-act="time-new">+ Temps passé</button>'],
    more: [['act-new', '+ Action'], ['biz-new', '+ Ajouter un business'], ['idea-new', '+ Noter une idée']] }) : A.hero({ title: 'Business' });
  if (!S.biz.length) return `${A.status()}${title}${A.onboardBiz()}${ideas()}`;
  const rows = S.biz.slice().sort((a, b) => (a.status === 'archive') - (b.status === 'archive') || (a.created || '').localeCompare(b.created || '')).map((b) => {
    const o = S.ops.filter((x) => x.biz === b.id), tm = totals(o, S.month), y = A.sum(last12(o), (x) => x.res), na = todo(b.id)[0], st = STATUS[b.status] || STATUS.actif;
    return `<tr class="${b.status === 'archive' ? 'dim' : ''}"><td><a href="#biz-${esc(b.id)}" style="font-weight:600;color:var(--ink)">${esc(b.name)}</a></td><td><span class="pill ${st[1]}">${st[0]}</span></td><td class="n ${A.cls(tm.res)}">${A.money(tm.res, true)}</td><td class="n ${A.cls(y)}">${A.money(y, true)}</td><td class="n">${A.hours(tm.h)}</td><td>${na ? esc(na.title) : '<span class="lbl">—</span>'}</td><td class="n"><a class="btn sm" href="#biz-${esc(b.id)}">Gérer</a></td></tr>`;
  }).join('');
  return `${A.status()}${title}${kpis(S.ops)}
  <div class="row">${chart(S.ops)}${actions(null)}</div>
  <section class="card"><div class="head"><div><h2 class="h">Mes business</h2><p class="lbl" style="margin-top:4px">Chaque business a sa page : clique sur son nom pour le gérer</p></div><button class="btn sm" type="button" data-act="biz-new">+ Ajouter un business</button></div>
    <div class="scroll"><table class="stack"><thead><tr><th>Business</th><th>Statut</th><th class="n">Résultat du mois</th><th class="n">Sur 12 mois</th><th class="n">Temps du mois</th><th>Prochaine action</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></section>
  ${ideas()}`;
};
function page(id) {
  const b = A.get('biz', id);
  if (!b) return `${A.status()}<div class="empty"><h2 class="h">Ce business n’existe plus</h2><a class="btn" href="#business">Revenir aux business</a></div>`;
  A.pageTitle = b.name;
  if (b.tpl === 'trading' && A.tradingPage) return A.tradingPage(b);
  if (b.tpl && A.TPLS && A.TPLS[b.tpl]) return A.TPLS[b.tpl].page(b);
  const st = STATUS[b.status] || STATUS.actif, ops = S.ops.filter((o) => o.biz === id), archived = b.status === 'archive';
  return `${A.status()}
  ${A.hero({ back: ['business', 'Business'], title: esc(b.name), sw: bizSw(id), sub: esc(st[0]), nav: A.monthNav(''), ...heroNums(ops),
    acts: ['<button class="btn pri" type="button" data-act="op-new">+ Opération</button>', '<button class="btn" type="button" data-act="time-new">+ Temps passé</button>'],
    more: [['act-new', '+ Action'], '-', ['biz-edit', 'Renommer ou changer le statut', id], ['biz-archive', archived ? 'Réactiver' : 'Archiver', id], ['goto', 'Gérer ce business', 'gerer']] })}
  ${archived ? `<p class="banner">Ce business est archivé : il n’apparaît plus dans les filtres, mais ses chiffres restent. <button class="btn sm" type="button" data-act="biz-archive" data-id="${esc(id)}" style="margin-left:8px">Réactiver</button></p>` : ''}
  ${kpis(ops)}
  <div class="row">${chart(ops)}${actions(id)}</div>
  ${journal(ops)}${notes(id)}
  ${A.recurCard ? A.recurCard(id) : ''}
  ${gerer(b, ops)}`;
}
function gerer(b, ops) {
  const id = b.id, archived = b.status === 'archive';
  return `<section class="card" id="gerer" tabindex="-1"><div><h2 class="h">Gérer ce business</h2><p class="lbl" style="margin-top:4px">Créé le ${esc(A.dayLabel((b.created || '').slice(0, 10)))} · ${ops.length} opération${ops.length > 1 ? 's' : ''}</p></div>
    <div class="bar"><button class="btn" type="button" data-act="biz-edit" data-id="${esc(id)}">Renommer, statut ou modèle</button><button class="btn" type="button" data-act="biz-archive" data-id="${esc(id)}">${archived ? 'Réactiver' : 'Archiver'}</button><button class="btn ghost" type="button" data-act="biz-del" data-id="${esc(id)}" style="color:var(--loss)">Supprimer</button></div></section>`;
}

/* ---------- formulaires ---------- */
const bizOptions = (sel) => A.options(liveBiz().map((b) => [b.id, b.name]), sel);
const defBiz = () => (current && liveBiz().some((b) => b.id === current) ? current : liveBiz()[0]?.id);
function needBiz() { if (!liveBiz().length) { A.toast('Ajoute d’abord un business'); formBiz(); return true; } return false; }
A.changes.kind = (el, f) => { const k = f.querySelector('input[name=kind]:checked')?.value; f.querySelector('#amtWrap').hidden = k === 'time'; f.querySelector('#hWrap').hidden = k !== 'time'; };
function formOp(op, kind) {
  if (needBiz()) return;
  const o = op || { kind: kind || 'in', date: A.TODAY, biz: defBiz() };
  A.open(op ? 'Modifier l’opération' : 'Nouvelle opération', `
  ${A.radios('kind', [['in', 'Entrée'], ['out', 'Sortie'], ['time', 'Temps passé']], o.kind)}
  <div class="two">${A.field('Date', `<input type="date" name="date" value="${esc(o.date)}" required>`)}${A.field('Business', `<select name="biz">${bizOptions(o.biz)}</select>`)}</div>
  ${A.field('Libellé', `<input name="label" value="${esc(o.label || '')}" placeholder="Ex. Trade NVDA, frais de plateforme" maxlength="120">`)}
  ${A.field('Montant (€)', `<input name="amount" inputmode="decimal" value="${esc(A.dec(o.amount))}" placeholder="0,00">`, ' id="amtWrap"')}
  ${A.field('Durée (heures)', `<input name="hours" inputmode="decimal" value="${esc(A.dec(o.hours))}" placeholder="Ex. 1,5">`, ' id="hWrap"')}
  ${A.field('Note', `<input name="note" value="${esc(o.note || '')}" placeholder="Facultatif" maxlength="300">`)}
  ${A.recurFields ? A.recurFields(op) : ''}`, (f) => {
    if (!f.date) return 'Choisis une date.';
    const data = { ...(op ? A.strip(op) : {}), kind: f.kind, date: f.date, biz: f.biz, label: f.label.trim(), note: f.note.trim(), created: o.created || A.now() };
    if (f.kind === 'time') { const h = A.num(f.hours); if (!(h > 0)) return 'Indique une durée en heures, par exemple 1,5.'; data.hours = Math.round(h * 100) / 100; delete data.amount; }
    else { const a = A.num(f.amount); if (!(a > 0)) return 'Indique un montant positif. Choisis « Sortie » pour une perte ou un frais.'; data.amount = Math.round(a * 100) / 100; delete data.hours; }
    if (A.recurApply) { const e = A.recurApply(f, data, op); if (e) return e; }
    A.put('ops', op ? op.id : A.uid(), data);
    if (!op) A.toast('Opération ajoutée');
  }, op ? 'Enregistrer' : 'Ajouter');
  A.changes.kind(null, document.getElementById('dlgForm'));
}
function formBiz(b) {
  const s = (b && b.status) || 'actif';
  A.open(b ? 'Modifier le business' : 'Nouveau business', `
  ${A.field('Nom', `<input name="name" value="${esc(b ? b.name : '')}" placeholder="Ex. Trading" maxlength="60" required>`)}
  <div class="two">${A.field('Statut', `<select name="status">${A.options(Object.entries(STATUS).map(([k, v]) => [k, v[0]]), s)}</select>`)}${A.field('Modèle de page', `<select name="tpl" data-on="tpl-pick">${A.options(tplList(), (b && b.tpl) || '')}</select>`)}</div>
  <p class="lbl tpl-desc" style="margin:0">${esc(tplDesc((b && b.tpl) || ''))}</p>
  ${b ? '<p class="lbl">« Archivé » le retire des filtres sans effacer ses opérations. Changer de modèle ne supprime rien.</p>' : ''}`, (f) => {
    const name = f.name.trim(); if (!name) return 'Donne un nom à ce business.';
    const id = b ? b.id : A.uid();
    A.put('biz', id, { ...(b ? A.strip(b) : {}), name, status: f.status, tpl: f.tpl || '', created: (b && b.created) || A.now() });
    if (!b) { location.hash = 'biz-' + id; A.toast('Business ajouté'); }
  }, b ? 'Enregistrer' : 'Ajouter');
}
const tplList = () => [['', 'Générique'], ['trading', 'Trading']].concat(Object.entries(A.TPLS || {}).map(([k, t]) => [k, t.name]));
const tplDesc = (k) => k === 'trading' ? 'Comptes, prop firms, charges, plan de risque et revue du mois.' : k && A.TPLS && A.TPLS[k] ? A.TPLS[k].desc : 'Entrées, sorties, temps passé : la base pour n’importe quel business.';
A.changes['tpl-pick'] = (el, form) => { const p = form.querySelector('.tpl-desc'); if (p) p.textContent = tplDesc(el.value); };
function formDelBiz(b) {
  const ops = S.ops.filter((o) => o.biz === b.id), acts = S.actions.filter((a) => a.biz === b.id), nts = S.notes.filter((n) => n.biz === b.id);
  const accs = S.accounts.filter((a) => a.biz === b.id), revs = S.reviews.filter((r) => r.biz === b.id), its = (S.items || []).filter((i) => i.biz === b.id);
  const parts = [[ops.length, 'opération'], [acts.length, 'action'], [nts.length, 'note'], [accs.length, 'compte'], [its.length, 'fiche']].filter((p) => p[0]).map(([n, w]) => n + ' ' + w + (n > 1 ? 's' : ''));
  A.open('Supprimer « ' + esc(b.name) + ' » ?', `<p style="margin:0">${parts.length ? 'Supprimé avec lui : ' + esc(parts.join(', ')) + '. ' : ''}C’est définitif.</p><p class="lbl">Pour le garder sans le voir dans tes filtres, archive-le plutôt</p>`, () => {
    A.removeMany([['ops', ops], ['actions', acts], ['notes', nts], ['accounts', accs], ['reviews', revs], ['items', its], ['biz', [b]]]);
    location.hash = 'business'; A.toast('« ' + b.name + ' » supprimé');
  }, 'Supprimer définitivement', true);
}
function formAction() {
  if (needBiz()) return;
  A.open('Nouvelle action', `${A.field('À faire', '<input name="title" placeholder="Ex. Noter les trades de la semaine" maxlength="140" required>')}
  <div class="two">${A.field('Pour le', '<input type="date" name="due">')}${A.field('Business', `<select name="biz">${bizOptions(defBiz())}</select>`)}</div>`, (f) => {
    const title = f.title.trim(); if (!title) return 'Écris l’action à faire.';
    A.put('actions', A.uid(), { title, due: f.due || '', biz: f.biz, done: false, created: A.now() });
  }, 'Ajouter');
}
function formNote() {
  if (needBiz()) return;
  A.open('Nouvelle note', `${A.field('Note', '<textarea name="text" maxlength="2000" placeholder="Une leçon, une règle, une idée…" required></textarea>')}${A.field('Business', `<select name="biz">${bizOptions(defBiz())}</select>`)}`, (f) => {
    const text = f.text.trim(); if (!text) return 'Écris ta note.';
    A.put('notes', A.uid(), { text, biz: f.biz, created: A.now() });
  }, 'Ajouter');
}
function formIdea(i) {
  const v = i || { horizon: 1, certainty: 1 };
  A.open(i ? 'Modifier l’idée' : 'Nouvelle idée de business', `
  ${A.field('Nom de l’idée', `<input name="name" value="${esc(v.name || '')}" maxlength="80" required>`)}
  <div class="two">${A.field('Quand', `<select name="horizon">${A.options(HORIZONS.map((h, k) => [String(k), h]), String(v.horizon))}</select>`)}${A.field('Certitude', `<select name="certainty">${A.options(CERT.map((c, k) => [String(k), c]), String(v.certainty))}</select>`)}</div>
  ${A.field('Pour me lancer, il me faut (une ligne par point)', `<textarea name="needs" maxlength="1000" placeholder="Un capital de départ&#10;Une compétence à apprendre">${esc(v.needs || '')}</textarea>`)}
  ${A.field('Compétences liées', `<input name="skills" value="${esc(v.skills || '')}" maxlength="160" placeholder="Facultatif">`)}`, (f) => {
    const name = f.name.trim(); if (!name) return 'Donne un nom à ton idée.';
    A.put('ideas', i ? i.id : A.uid(), { name, horizon: +f.horizon, certainty: +f.certainty, needs: f.needs.trim(), skills: f.skills.trim(), created: (i && i.created) || A.now() });
  }, i ? 'Enregistrer' : 'Ajouter');
}
A.formAction = formAction; A.formOp = formOp;

Object.assign(A.acts, {
  'op-new': () => formOp(), 'time-new': () => formOp(null, 'time'),
  'op-edit': (el, id) => { const o = A.get('ops', id); if (!o) return; const it = o.item && A.get('items', o.item); if (it && A.editItem) return A.editItem(it); if (o.form && A.OP_FORMS && A.OP_FORMS[o.form]) return A.OP_FORMS[o.form](o); formOp(o); },
  'op-del': (el, id) => A.remove('ops', id, 'Opération supprimée'),
  'biz-new': () => formBiz(),
  'biz-quick': () => { const nid = A.uid(); A.put('biz', nid, { name: 'Trading', status: 'actif', tpl: 'trading', tax: 30, created: A.now() }); location.hash = 'biz-' + nid; A.toast('Business « Trading » créé'); },
  'biz-edit': (el, id) => A.get('biz', id) && formBiz(A.get('biz', id)),
  'biz-archive': (el, id) => { const x = A.get('biz', id); if (!x) return; const back = x.status === 'archive'; A.patch('biz', id, { status: back ? 'actif' : 'archive' }); A.toast(back ? 'Business réactivé' : 'Business archivé'); },
  'biz-del': (el, id) => A.get('biz', id) && formDelBiz(A.get('biz', id)),
  'act-new': () => formAction(),
  'act-del': (el, id) => A.remove('actions', id, 'Action supprimée'),
  'act-toggle': (el, id) => A.patch('actions', id, { done: el.checked, doneAt: el.checked ? A.TODAY : '' }),
  'note-new': () => formNote(),
  'note-del': (el, id) => A.remove('notes', id, 'Note supprimée'),
  'idea-new': () => formIdea(),
  'idea-edit': (el, id) => A.get('ideas', id) && formIdea(A.get('ideas', id)),
  'idea-del': (el, id) => A.remove('ideas', id, 'Idée supprimée'),
  'idea-launch': (el, id) => {
    const i = A.get('ideas', id); if (!i) return; const nid = A.uid();
    A.put('biz', nid, { name: i.name, status: 'lancement', created: A.now() });
    A.del('ideas', id).catch(A.dbError); location.hash = 'biz-' + nid;
    A.toast('« ' + i.name + ' » est devenu un business', () => { A.put('ideas', id, A.strip(i)); A.del('biz', nid).then(() => { if (!S.db) A.render(); }).catch(A.dbError); location.hash = 'business'; });
  },
  more: () => { S.ui.limit = (S.ui.limit || 30) + 30; A.render(); },
  goto: (el, id) => { const g = document.getElementById(id); if (g) { g.scrollIntoView({ behavior: 'smooth', block: 'center' }); g.focus({ preventScroll: true }); } }
});
})();
