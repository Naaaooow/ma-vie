/* Ma vie — modèles de business, 2e partie : application/SaaS, coaching, agence, affiliation, événements */
(() => {
const A = window.App, S = A.S, esc = A.esc, T = A.TPLS;
const pri = (act, label, id) => `<button class="btn pri" type="button" data-act="${act}" data-id="${esc(id)}">${label}</button>`;
const sec = (act, label, id) => `<button class="btn" type="button" data-act="${act}" data-id="${esc(id)}">${label}</button>`;
const sm = (act, label, id) => `<button class="btn sm" type="button" data-act="${act}" data-id="${esc(id)}">${label}</button>`;
const bizOf = (el) => (el && el.dataset && el.dataset.id) || (location.hash.match(/^#biz-(.+)$/) || [])[1];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const opDate = (m) => (m === A.TODAY.slice(0, 7) ? A.TODAY : A.addDays(A.monthAdd(m, 1) + '-01', -1));
const del = (label) => (el, id) => { const i = A.get('items', id); if (i) { A.closeDlg(); A.removeItem(i, label); } };
const delBtn = (act, id, label) => `<button class="btn ghost" type="button" data-dlgact="${act}" data-id="${esc(id)}" style="color:var(--loss);align-self:flex-start">${label}</button>`;

/* ============ 6. APPLICATION / SAAS : revenu récurrent, clients gagnés et perdus, projection ============ */
const SAAS_COST = [['serveurs', 'Serveurs, hébergement'], ['outils', 'Outils, services'], ['pub', 'Publicité'], ['autre', 'Autre']];
const REL = [{ k: 'month', l: 'Mois', t: 'month', req: 1 }, { k: 'customers', l: 'Clients payants', t: 'int', req: 1, half: 1 }, { k: 'mrr', l: 'Revenu du mois', t: 'money', req: 1, half: 1, hint: 'Ce que tes abonnements rapportent ce mois-ci (revenu récurrent mensuel).' },
  { k: 'newC', l: 'Nouveaux clients', t: 'int', half: 1 }, { k: 'lost', l: 'Clients partis', t: 'int', half: 1 }];
const relOf = (biz, m) => A.get('items', biz + '-rel-' + m);
T.saas = { name: 'Application / SaaS', desc: 'Ton revenu récurrent mensuel, les clients gagnés et perdus chaque mois, et où tu en seras dans un an à ce rythme.', page(b) {
  const ops = A.opsOf(b.id), r = relOf(b.id, S.month) || {}, p = relOf(b.id, A.monthAdd(S.month, -1)) || {};
  const mrr = r.mrr || 0, cust = r.customers || 0, arpu = cust ? mrr / cust : 0, churn = p.customers ? (r.lost || 0) / p.customers : null, growth = p.mrr ? (mrr - p.mrr) / p.mrr : null;
  const costs = A.sumOps(ops, 'out', null, S.month), months = A.last12();
  const rels = months.map((m) => relOf(b.id, m)), mv = months.map((m, j) => ({ m, n: (rels[j] || {}).newC || 0, l: (rels[j] || {}).lost || 0 })), mvMax = Math.max(1, ...mv.map((x) => Math.max(x.n, x.l)));
  const dv = `<div class="dv">${mv.map((x) => `<div class="dv-c${x.m === S.month ? ' cur' : ''}" title="${esc(A.monthLong(x.m))} : +${x.n} / −${x.l}"><span class="dv-u"><i style="height:${(x.n / mvMax * 100).toFixed(1)}%"></i></span><span class="dv-d"><i style="height:${(x.l / mvMax * 100).toFixed(1)}%"></i></span><b>${esc(A.monthShort(x.m).charAt(0).toUpperCase())}</b></div>`).join('')}</div>
    <p class="lbl" style="margin:0">En haut : clients gagnés · en bas : clients partis</p>`;
  const hist = months.map((m) => relOf(b.id, m)).filter(Boolean).slice(-4), gs = hist.slice(1).map((x, j) => (hist[j].mrr ? x.mrr / hist[j].mrr - 1 : 0)), g = gs.length ? gs.reduce((s2, x) => s2 + x, 0) / gs.length : null;
  const proj = g == null || !mrr ? '<p class="lbl">Note au moins deux mois de suite pour voir une projection.</p>'
    : `<p class="proj"><b>${A.money(mrr * Math.pow(1 + g, 12))}</b> par mois dans un an</p><p class="lbl" style="margin:0">Si ton revenu continue d’évoluer de ${g >= 0 ? '+' : '−'}${A.pct1(Math.abs(g))} par mois, comme ces derniers mois. Soit ${A.money(mrr * Math.pow(1 + g, 12) * 12)} sur une année.</p>`;
  return A.tplPage(b, {
    hero: { label: 'Revenu récurrent de ' + esc(A.monthName(S.month)), value: A.money(mrr), chip: growth == null ? (cust ? cust + ' clients' : 'Note le relevé du mois') : `${growth >= 0 ? '+' : '−'}${A.pct1(Math.abs(growth))} vs ${A.monthName(A.monthAdd(S.month, -1))} · ${cust} clients`, ccls: growth == null ? '' : A.cls(growth) },
    acts: [pri('sa-rel', (r.mrr != null ? 'Modifier le relevé de ' : 'Relevé de ') + A.monthName(S.month), b.id), sec('sa-cost', '+ Coût', b.id)],
    body: `${A.tiles([['Par an', A.money(mrr * 12), 'revenu récurrent × 12'], ['Clients', String(cust), arpu ? A.money(arpu) + ' par client et par mois' : ''], ['Départs', churn == null ? '—' : A.pct1(churn), churn == null ? '' : (r.lost || 0) + ' client' + ((r.lost || 0) > 1 ? 's' : '') + ' parti' + ((r.lost || 0) > 1 ? 's' : ''), churn > 0.05 ? 'neg' : ''], ['Marge du mois', A.money(mrr - costs, true), costs ? A.money(costs) + ' de coûts' : 'Aucun coût noté', A.cls(mrr - costs)]])}
    <div class="row">${A.card('Revenu récurrent', '12 derniers mois', A.bars(months.map((m, j) => ({ label: A.monthShort(m), v: (rels[j] || {}).mrr || 0, cur: m === S.month, title: A.monthLong(m) + ' : ' + A.money((rels[j] || {}).mrr || 0) })), { aria: 'Revenu récurrent par mois', cls: 'acc' }), { flex: '2 1 420px' })}
    ${A.card('Dans un an', 'À ce rythme', proj, { flex: '1 1 280px', cls: 'proj-card' })}</div>
    ${A.card('Clients gagnés et perdus', '12 derniers mois', dv)}`
  });
} };
const relForm = (biz, m) => { const cur = relOf(biz, m), prev = relOf(biz, A.monthAdd(m, -1)) || {};
  A.itemForm('Relevé du mois', REL, cur || { month: m, customers: prev.customers, mrr: prev.mrr }, (v) => {
    const id = biz + '-rel-' + v.month, old = A.get('items', id), it = { ...(old ? A.strip(old) : {}), ...v, kind: 'rel', biz, created: (old && old.created) || A.now() };
    A.put('items', id, it); A.syncOps({ ...it, id }, [{ key: 'mrr', kind: 'in', amount: v.mrr, date: opDate(v.month), cat: 'abonnements', label: 'Abonnements · ' + A.monthName(v.month) }]);
    A.toast('Relevé de ' + A.monthName(v.month) + ' enregistré');
  }, 'Enregistrer', cur ? delBtn('sa-del', cur.id, 'Supprimer ce relevé') : ''); };
const saasCost = (biz, o) => A.itemForm(o ? 'Modifier le coût' : 'Coût', [{ k: 'date', l: 'Date', t: 'date', req: 1, half: 1 }, { k: 'amount', l: 'Montant', t: 'money', req: 1, half: 1 }, { k: 'cat', l: 'Pour', t: 'select', opts: SAAS_COST }, { k: 'label', l: 'Libellé', ph: 'Ex. Vercel, Stripe' }], o || { date: A.TODAY, cat: 'serveurs' }, (v) => {
  A.put('ops', o ? o.id : A.uid(), { ...(o ? A.strip(o) : {}), kind: 'out', biz, date: v.date, amount: v.amount, cat: v.cat, form: 'saas-cost', label: v.label || SAAS_COST.find((x) => x[0] === v.cat)[1], created: (o && o.created) || A.now() }); if (!o) A.toast('Coût ajouté');
}, o ? 'Enregistrer' : 'Ajouter');
A.OP_FORMS['saas-cost'] = (o) => saasCost(o.biz, o);
A.ITEM_EDIT.rel = (i) => relForm(i.biz, i.month);

/* ============ 7. COACHING / FORMATION : chaque élève, ses séances, ce que rapporte une heure ============ */
const ELV = [{ k: 'name', l: 'Élève', req: 1, half: 1 }, { k: 'offer', l: 'Offre', half: 1, ph: 'Ex. Accompagnement 3 mois' }, { k: 'price', l: 'Prix', t: 'money', half: 1 }, { k: 'paidDate', l: 'Payé le', t: 'date', half: 1 },
  { k: 'sessions', l: 'Séances prévues', t: 'int', half: 1 }, { k: 'length', l: 'Durée d’une séance (h)', t: 'num', half: 1, ph: '1' }, { k: 'start', l: 'Début', t: 'date', half: 1 }, { k: 'status', l: 'Statut', t: 'select', half: 1, opts: [['actif', 'En cours'], ['termine', 'Terminé']] }];
const syncElv = (i) => A.syncOps(i, [{ key: 'paye', kind: 'in', amount: i.price, date: i.paidDate, cat: 'paiement', label: 'Paiement · ' + i.name }]);
const sessOf = (i) => S.ops.filter((o) => o.item === i.id && o.cat === 'seance');
T.coach = { name: 'Coaching / formation', desc: 'Tes élèves et leurs séances, l’avancement de chacun, et ce que te rapporte une heure de coaching.', page(b) {
  const ops = A.opsOf(b.id), els = A.itemsOf(b.id, 'elv').sort((x, y) => (x.status === 'termine') - (y.status === 'termine') || (y.start || '').localeCompare(x.start || ''));
  const act = els.filter((i) => i.status !== 'termine'), sessM = ops.filter((o) => o.cat === 'seance' && A.inMonth(o.date, S.month)), hM = A.sum(sessM, (o) => o.hours || 0);
  const inM = A.sumOps(ops, 'in', null, S.month), y = A.last12()[0], in12 = A.sum(ops.filter((o) => o.kind === 'in' && (o.date || '') >= y), (o) => o.amount), h12 = A.sum(ops.filter((o) => o.kind === 'time' && (o.date || '') >= y), (o) => o.hours || 0);
  const priced = els.filter((i) => i.price > 0), per = priced.length ? A.sum(priced, (i) => i.price) / priced.length : 0, sales = ops.filter((o) => o.cat === 'formation' && A.inMonth(o.date, S.month));
  const row = (i) => { const s = sessOf(i), n = s.length, last = s.map((o) => o.date).sort().pop(), gap = last ? A.days(last) : null, pc = i.sessions ? Math.min(1, n / i.sessions) : 0;
    return `<li class="elv${i.status === 'termine' ? ' off' : ''}"><div class="elv-h"><div><b>${esc(i.name)}</b><span class="lbl">${esc(i.offer || '')}${i.price ? (i.offer ? ' · ' : '') + A.money(i.price) + (i.paidDate ? '' : ' <span class="neg">pas encore payé</span>') : ''}</span></div>
      <div class="bar">${i.status !== 'termine' ? sm('co-sess', '+ Séance', i.id) : ''}${sm('co-edit', 'Modifier', i.id)}</div></div>
      <div class="bud-bar"><i style="width:${(pc * 100).toFixed(1)}%"></i></div>
      <span class="lbl">${n}${i.sessions ? ' / ' + i.sessions : ''} séance${n > 1 ? 's' : ''}${last ? ' · dernière ' + (gap === 0 ? 'aujourd’hui' : 'il y a ' + gap + ' j') : ' · aucune séance'}${i.status !== 'termine' && gap != null && gap > 14 ? ' <span class="neg">· à relancer</span>' : ''}</span></li>`; };
  return A.tplPage(b, {
    hero: { label: 'Revenu de ' + esc(A.monthName(S.month)), value: A.money(inM), chip: `${act.length} élève${act.length > 1 ? 's' : ''} en cours · ${sessM.length} séance${sessM.length > 1 ? 's' : ''} ce mois` },
    acts: [pri('co-new', '+ Élève', b.id), sec('co-sale', '+ Vente de formation', b.id)],
    body: `${A.tiles([['Élèves en cours', String(act.length), els.length - act.length ? (els.length - act.length) + ' terminé' + (els.length - act.length > 1 ? 's' : '') : ''], ['Séances', String(sessM.length), A.hours(hM) + ' ce mois'],
      ['Par élève', per ? A.money(per) : '—', 'prix moyen d’un accompagnement'], ['Par heure', h12 ? A.money(in12 / h12) : '—', h12 ? 'sur 12 mois' : 'Ajoute des séances']])}
    ${A.card('Tes élèves', 'Avancement de chaque accompagnement', els.length ? `<ul class="elvs">${els.map(row).join('')}</ul>` : '<p class="lbl">Ajoute ton premier élève : offre, prix, nombre de séances.</p>', { btn: sm('co-new', '+ Élève', b.id) })}
    ${sales.length ? A.card('Formations vendues en ' + esc(A.monthName(S.month)), '', `<p class="proj"><b>${A.sum(sales, (o) => o.qty || 1)}</b> vente${A.sum(sales, (o) => o.qty || 1) > 1 ? 's' : ''} · ${A.money(A.sum(sales, (o) => o.amount))}</p>`) : ''}`
  });
} };
const elvForm = (biz, i) => A.itemForm(i ? 'Modifier l’élève' : 'Nouvel élève', ELV, i || { status: 'actif', start: A.TODAY, length: 1 }, (v) => {
  const id = i ? i.id : A.uid(), it = { ...(i ? A.strip(i) : {}), ...v, length: v.length || 1, kind: 'elv', biz: i ? i.biz : biz, created: (i && i.created) || A.now() };
  A.put('items', id, it); syncElv({ ...it, id }); A.toast(i ? 'Élève modifié' : 'Élève ajouté');
}, i ? 'Enregistrer' : 'Ajouter', i ? delBtn('co-del', i.id, 'Supprimer l’élève et ses séances') : '');
const coSale = (biz, o) => A.itemForm(o ? 'Modifier la vente' : 'Vente de formation', [{ k: 'date', l: 'Date', t: 'date', req: 1, half: 1 }, { k: 'amount', l: 'Montant', t: 'money', req: 1, half: 1 }, { k: 'qty', l: 'Nombre de ventes', t: 'int', half: 1, ph: '1' }, { k: 'label', l: 'Formation', half: 1, ph: 'Ex. Module débutant' }], o || { date: A.TODAY, qty: 1 }, (v) => {
  A.put('ops', o ? o.id : A.uid(), { ...(o ? A.strip(o) : {}), kind: 'in', biz, date: v.date, amount: v.amount, qty: v.qty || 1, cat: 'formation', form: 'co-sale', label: v.label || 'Vente de formation', created: (o && o.created) || A.now() }); if (!o) A.toast('Vente ajoutée');
}, o ? 'Enregistrer' : 'Ajouter');
A.OP_FORMS['co-sale'] = (o) => coSale(o.biz, o);
A.ITEM_EDIT.elv = (i) => elvForm(i.biz, i);

/* ============ 8. AGENCE : forfaits mensuels, marge par client, dépendance au plus gros client ============ */
const CLI = [{ k: 'name', l: 'Client', req: 1, half: 1 }, { k: 'service', l: 'Prestation', half: 1, ph: 'Ex. Réseaux sociaux' }, { k: 'fee', l: 'Forfait mensuel', t: 'money', req: 1, half: 1 }, { k: 'cost', l: 'Coût mensuel', t: 'money', half: 1, hint: 'Sous-traitants, outils, pub dépensée pour ce client.' },
  { k: 'start', l: 'Client depuis', t: 'date', req: 1, half: 1 }, { k: 'end', l: 'Fin du contrat', t: 'date', half: 1 }, { k: 'billDay', l: 'Jour de facturation', t: 'int', half: 1, ph: '1' }];
const activeIn = (c, m) => (c.start || '') <= A.addDays(A.monthAdd(m, 1) + '-01', -1) && (!c.end || c.end >= m + '-01');
const SHADES = ['var(--accent-line)', 'color-mix(in srgb,var(--accent-line) 72%,var(--card))', 'color-mix(in srgb,var(--accent-line) 50%,var(--card))', 'color-mix(in srgb,var(--accent-line) 32%,var(--card))', 'var(--muted2)'];
T.agency = { name: 'Agence', desc: 'Tes clients au forfait, la marge sur chacun, ton revenu récurrent et ta dépendance au plus gros client.', page(b) {
  const ops = A.opsOf(b.id), cls = A.itemsOf(b.id, 'cli'), act = cls.filter((c) => activeIn(c, S.month)).sort((x, y) => (y.fee || 0) - (x.fee || 0));
  const mrr = A.sum(act, (c) => c.fee || 0), mar = A.sum(act, (c) => (c.fee || 0) - (c.cost || 0)), top = act[0], topShare = mrr && top ? top.fee / mrr : 0;
  const age = act.length ? A.sum(act, (c) => Math.max(0, A.days(c.start) / 30.4)) / act.length : 0, billed = act.length && act.every((c) => A.get('ops', c.id + '-fee-' + S.month));
  const stack = act.length ? `<div class="stack100">${act.map((c, j) => `<i style="flex:${c.fee};background:${SHADES[Math.min(j, SHADES.length - 1)]}" title="${esc(c.name)} : ${A.pct1(c.fee / mrr)}"></i>`).join('')}</div>
    <ul class="stack-k">${act.map((c, j) => `<li><i style="background:${SHADES[Math.min(j, SHADES.length - 1)]}"></i>${esc(c.name)} <b>${A.pct1(c.fee / mrr)}</b></li>`).join('')}</ul>
    ${topShare > 0.4 ? `<p class="lbl" style="margin:0"><span class="neg">${esc(top.name)} pèse ${A.pct1(topShare)} de ton revenu.</span> S’il part, tu perds ${A.pct1(topShare)} de tes rentrées d’un coup : un ou deux clients de plus réduiraient ce risque.</p>` : '<p class="lbl" style="margin:0">Aucun client ne pèse plus de 40 % : ton revenu est bien réparti.</p>'}` : '<p class="lbl">Ajoute tes clients et leur forfait mensuel.</p>';
  return A.tplPage(b, {
    hero: { label: 'Revenu récurrent', value: A.money(mrr) + '<small> /mois</small>', chip: `Marge ${A.money(mar)} · ${act.length} client${act.length > 1 ? 's' : ''}` },
    acts: [act.length ? pri('ag-month', billed ? 'Forfaits de ' + A.monthName(S.month) + ' facturés' : 'Facturer ' + A.monthName(S.month), b.id) : pri('ag-new', '+ Client', b.id), act.length ? sec('ag-new', '+ Client', b.id) : ''].filter(Boolean),
    body: `${A.tiles([['Revenu récurrent', A.money(mrr), 'par mois'], ['Marge', A.money(mar), mrr ? A.pct1(mar / mrr) + ' du revenu' : ''], ['Plus gros client', top ? A.pct1(topShare) : '—', top ? esc(top.name) : '', topShare > 0.4 ? 'neg' : ''], ['Ancienneté', act.length ? Math.round(age) + ' mois' : '—', 'en moyenne']])}
    ${A.card('Poids de chaque client', 'Part de ton revenu récurrent de ' + esc(A.monthName(S.month)), stack)}
    ${A.card('Tes clients', '« Facturer ' + esc(A.monthName(S.month)) + ' » note le forfait et le coût de chaque client actif', cls.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Client</th><th class="n">Forfait</th><th class="n">Coût</th><th class="n">Marge</th><th class="n">Depuis</th><th></th></tr></thead><tbody>${cls.slice().sort((x, y) => activeIn(y, S.month) - activeIn(x, S.month) || (y.fee || 0) - (x.fee || 0)).map((c) => `<tr class="${activeIn(c, S.month) ? '' : 'dim'}"><td><b>${esc(c.name)}</b>${c.service ? `<div class="lbl">${esc(c.service)}</div>` : ''}</td><td class="n">${A.money(c.fee || 0)}</td><td class="n">${A.money(c.cost || 0)}</td><td class="n" style="font-weight:600">${A.money((c.fee || 0) - (c.cost || 0))} <small class="lbl">${c.fee ? A.pct1(((c.fee || 0) - (c.cost || 0)) / c.fee) : ''}</small></td><td class="n">${activeIn(c, S.month) ? Math.max(0, Math.round(A.days(c.start) / 30.4)) + ' mois' : 'terminé'}</td><td class="n">${sm('ag-edit', 'Modifier', c.id)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="lbl">Aucun client pour l’instant.</p>', { btn: sm('ag-new', '+ Client', b.id) })}
    ${A.card('Résultat par mois', '12 derniers mois', A.bars(A.series((m) => A.sumOps(ops, 'in', null, m) - A.sumOps(ops, 'out', null, m), (v) => A.money(v, true)), { aria: 'Résultat de l’agence par mois' }))}`
  });
} };
const cliForm = (biz, c) => A.itemForm(c ? 'Modifier le client' : 'Nouveau client', CLI, c || { start: A.TODAY, billDay: 1 }, (v) => {
  if (v.end && v.end < v.start) return 'La fin du contrat est avant son début.';
  A.put('items', c ? c.id : A.uid(), { ...(c ? A.strip(c) : {}), ...v, billDay: v.billDay || 1, kind: 'cli', biz: c ? c.biz : biz, created: (c && c.created) || A.now() }); A.toast(c ? 'Client modifié' : 'Client ajouté');
}, c ? 'Enregistrer' : 'Ajouter', c ? delBtn('ag-del', c.id, 'Supprimer le client') : '');
function agMonth(biz) {
  const m = S.month; let n = 0;
  for (const c of A.itemsOf(biz, 'cli').filter((x) => activeIn(x, m))) {
    const d = A.monthDay(m, c.billDay || 1), base = { biz, prop: c.id, date: d > A.TODAY && m === A.TODAY.slice(0, 7) ? A.TODAY : d };
    A.putOp(c.id + '-fee-' + m, { ...base, kind: 'in', amount: c.fee, cat: 'forfait', label: 'Forfait · ' + c.name }); n++;
    if (c.cost > 0) A.putOp(c.id + '-cost-' + m, { ...base, kind: 'out', amount: c.cost, cat: 'cout', label: 'Coût · ' + c.name });
  }
  A.toast(n + ' forfait' + (n > 1 ? 's' : '') + ' de ' + A.monthName(m) + ' noté' + (n > 1 ? 's' : ''));
}
A.ITEM_EDIT.cli = (c) => cliForm(c.biz, c);

/* ============ 9. AFFILIATION : clics, ventes, commissions, et ce que rapporte un clic sur chaque programme ============ */
const PROG = [{ k: 'name', l: 'Programme', req: 1, half: 1, ph: 'Ex. Amazon' }, { k: 'network', l: 'Plateforme', half: 1, ph: 'Ex. Awin' }, { k: 'rate', l: 'Commission', ph: 'Ex. 8 % ou 30 € par vente' }];
const statsOf = (biz, m) => A.itemsOf(biz, 'stat').filter((s) => !m || s.month === m);
T.affil = { name: 'Affiliation', desc: 'Tes programmes, leurs clics et leurs ventes, et ce que te rapporte un clic sur chacun.', page(b) {
  const progs = A.itemsOf(b.id, 'prog'), st = statsOf(b.id, S.month), sum = (arr, key) => A.sum(arr, (s) => s[key] || 0);
  const com = sum(st, 'commission'), clk = sum(st, 'clicks'), sal = sum(st, 'sales'), y = A.last12()[0], st12 = A.itemsOf(b.id, 'stat').filter((s) => s.month >= y.slice(0, 7));
  const rows = progs.map((p) => { const a = st.filter((s) => s.prog === p.id), a12 = st12.filter((s) => s.prog === p.id); return { p, clk: sum(a, 'clicks'), sal: sum(a, 'sales'), com: sum(a, 'commission'), clk12: sum(a12, 'clicks'), com12: sum(a12, 'commission') }; })
    .sort((x, y2) => (y2.com12 / (y2.clk12 || 1)) - (x.com12 / (x.clk12 || 1)));
  const cmax = Math.max(1, ...rows.map((r) => r.clk));
  const funnel = rows.length ? `<ul class="fun">${rows.map((r) => `<li><div class="fun-h"><b>${esc(r.p.name)}</b><span class="lbl">${esc([r.p.network, r.p.rate].filter(Boolean).join(' · '))}</span></div>
    <div class="fun-b" title="${r.clk} clics, ${r.sal} ventes"><i style="width:${(r.clk / cmax * 100).toFixed(1)}%"><i style="width:${r.clk ? Math.max(r.sal ? 2 : 0, r.sal / r.clk * 100).toFixed(1) : 0}%"></i></i></div>
    <div class="fun-n"><span>${r.clk.toLocaleString('fr-FR')} clics</span><span>${r.sal} vente${r.sal > 1 ? 's' : ''} · ${r.clk ? A.pct1(r.sal / r.clk) : '—'}</span><b>${A.money(r.com)}</b></div></li>`).join('')}</ul>` : '<p class="lbl">Ajoute tes programmes d’affiliation.</p>';
  const rank = rows.filter((r) => r.clk12).length ? `<div class="scroll"><table class="stack"><thead><tr><th>Programme</th><th class="n">Clics (12 mois)</th><th class="n">Commissions</th><th class="n">Pour 100 clics</th></tr></thead><tbody>${rows.filter((r) => r.clk12).map((r, j) => `<tr><td><b>${j + 1}. ${esc(r.p.name)}</b></td><td class="n">${r.clk12.toLocaleString('fr-FR')}</td><td class="n">${A.money(r.com12)}</td><td class="n" style="font-weight:600">${A.money(r.com12 / r.clk12 * 100)}</td></tr>`).join('')}</tbody></table></div><p class="lbl" style="margin:0">Mets en avant les premiers de la liste : à trafic égal, ils rapportent le plus.</p>` : '<p class="lbl">Le classement apparaît avec tes premiers relevés.</p>';
  return A.tplPage(b, {
    hero: { label: 'Commissions de ' + esc(A.monthName(S.month)), value: A.money(com), chip: `${clk.toLocaleString('fr-FR')} clics · ${sal} vente${sal > 1 ? 's' : ''}` },
    acts: [progs.length ? pri('af-stat', 'Relevé de ' + A.monthName(S.month), b.id) : pri('af-prog', '+ Programme', b.id), progs.length ? sec('af-prog', '+ Programme', b.id) : ''].filter(Boolean),
    body: `${A.tiles([['Commissions', A.money(com), 'en ' + A.monthName(S.month)], ['Clics', clk.toLocaleString('fr-FR'), progs.length + ' programme' + (progs.length > 1 ? 's' : '')], ['Taux de vente', clk ? A.pct1(sal / clk) : '—', 'ventes ÷ clics'], ['Gain par clic', clk ? A.money(com / clk) : '—', 'en moyenne']])}
    ${A.card('Des clics aux ventes', 'Barre claire : les clics · barre foncée : la part qui achète', funnel, { btn: progs.length ? sm('af-stat', '+ Relevé', b.id) : '' })}
    <div class="row">${A.card('Classement', 'Ce que rapportent 100 clics, sur 12 mois', rank, { flex: '1 1 380px' })}${A.card('Commissions par mois', '12 derniers mois', A.bars(A.series((m) => A.sum(statsOf(b.id, m), (s) => s.commission || 0)), { aria: 'Commissions par mois', cls: 'acc' }), { flex: '1 1 380px' })}</div>`
  });
} };
const progForm = (biz, p) => A.itemForm(p ? 'Modifier le programme' : 'Nouveau programme', PROG, p || {}, (v) => {
  A.put('items', p ? p.id : A.uid(), { ...(p ? A.strip(p) : {}), ...v, kind: 'prog', biz: p ? p.biz : biz, created: (p && p.created) || A.now() }); A.toast(p ? 'Programme modifié' : 'Programme ajouté');
}, p ? 'Enregistrer' : 'Ajouter', p ? delBtn('af-pdel', p.id, 'Supprimer le programme') : '');
const statForm = (biz, s) => { const progs = A.itemsOf(biz, 'prog'); if (!progs.length) return progForm(biz);
  const F = [{ k: 'prog', l: 'Programme', t: 'select', opts: progs.map((p) => [p.id, p.name]) }, { k: 'month', l: 'Mois', t: 'month', req: 1 }, { k: 'clicks', l: 'Clics', t: 'int', half: 1 }, { k: 'sales', l: 'Ventes', t: 'int', half: 1 }, { k: 'commission', l: 'Commissions', t: 'money' }];
  A.itemForm(s ? 'Modifier le relevé' : 'Relevé du mois', F, s || { prog: progs[0].id, month: S.month }, (v) => {
    const id = biz + '-st-' + v.prog + '-' + v.month, old = A.get('items', id), it = { ...(old ? A.strip(old) : {}), ...v, kind: 'stat', biz, created: (old && old.created) || A.now() };
    if (s && s.id !== id) A.removeItem(s); A.put('items', id, it);
    const p = A.get('items', v.prog); A.syncOps({ ...it, id }, [{ key: 'com', kind: 'in', amount: v.commission, date: opDate(v.month), cat: 'commission', label: 'Commissions · ' + (p ? p.name : '') }]);
    A.toast('Relevé enregistré');
  }, 'Enregistrer', s ? delBtn('af-sdel', s.id, 'Supprimer ce relevé') : ''); };
A.ITEM_EDIT.prog = (p) => progForm(p.biz, p); A.ITEM_EDIT.stat = (s) => statForm(s.biz, s);

/* ============ 10. ÉVÉNEMENTS / SOIRÉES : remplissage, point mort, résultat de chaque soirée ============ */
const EV = [{ k: 'name', l: 'Événement', req: 1, ph: 'Ex. Soirée électro #4' }, { k: 'date', l: 'Date', t: 'date', req: 1, half: 1 }, { k: 'venue', l: 'Lieu', half: 1 }, { k: 'capacity', l: 'Places', t: 'int', half: 1 }, { k: 'price', l: 'Prix moyen d’un billet', t: 'money', half: 1 },
  { k: 'tickets', l: 'Billets vendus', t: 'int', half: 1 }, { k: 'bar', l: 'Bar et autres recettes', t: 'money', half: 1 }, { k: 'costVenue', l: 'Salle', t: 'money', half: 1 }, { k: 'costArtists', l: 'Artistes', t: 'money', half: 1 }, { k: 'costOther', l: 'Autres coûts', t: 'money', hint: 'Communication, sécurité, matériel…' }];
const evCost = (e) => (e.costVenue || 0) + (e.costArtists || 0) + (e.costOther || 0);
const evRes = (e) => (e.tickets || 0) * (e.price || 0) + (e.bar || 0) - evCost(e);
const breakEven = (e) => (e.price > 0 ? Math.max(0, Math.ceil((evCost(e) - (e.bar || 0)) / e.price)) : null);
const syncEv = (e) => A.syncOps(e, [{ key: 'billets', kind: 'in', amount: (e.tickets || 0) * (e.price || 0), date: e.date, cat: 'billetterie', label: 'Billets · ' + e.name }, { key: 'bar', kind: 'in', amount: e.bar, date: e.date, cat: 'bar', label: 'Bar · ' + e.name },
  { key: 'salle', kind: 'out', amount: e.costVenue, date: e.date, cat: 'salle', label: 'Salle · ' + e.name }, { key: 'artistes', kind: 'out', amount: e.costArtists, date: e.date, cat: 'artistes', label: 'Artistes · ' + e.name }, { key: 'autres', kind: 'out', amount: e.costOther, date: e.date, cat: 'autres', label: 'Coûts · ' + e.name }]);
T.event = { name: 'Événements / soirées', desc: 'Chaque soirée : billets vendus, remplissage, à partir de combien de billets elle est rentable, et son résultat.', page(b) {
  const evs = A.itemsOf(b.id, 'ev'), up = evs.filter((e) => e.date >= A.TODAY).sort((x, y) => x.date.localeCompare(y.date)), past = evs.filter((e) => e.date < A.TODAY).sort((x, y) => y.date.localeCompare(x.date));
  const ops = A.opsOf(b.id), res = A.sumOps(ops, 'in', null, S.month) - A.sumOps(ops, 'out', null, S.month), evM = evs.filter((e) => A.inMonth(e.date, S.month));
  const p12 = past.filter((e) => e.date >= A.last12()[0]), fill = A.sum(p12.filter((e) => e.capacity), (e) => e.capacity) ? A.sum(p12.filter((e) => e.capacity), (e) => e.tickets || 0) / A.sum(p12.filter((e) => e.capacity), (e) => e.capacity) : null;
  const gauge = (e) => { const capN = e.capacity || Math.max(e.tickets || 0, breakEven(e) || 0, 1), be = breakEven(e), t = e.tickets || 0, d = A.days(A.TODAY, e.date);
    return `<article class="evc"><div class="evc-h"><div><b>${esc(e.name)}</b><span class="lbl">${esc(A.dayLabel(e.date))}${e.venue ? ' · ' + esc(e.venue) : ''}</span></div><span class="evc-d">${d === 0 ? 'ce soir' : d === 1 ? 'demain' : 'dans ' + d + ' j'}</span></div>
      <div class="gauge"><i style="width:${Math.min(100, t / capN * 100).toFixed(1)}%" class="${be != null && t >= be ? 'ok' : ''}"></i>${be != null && be <= capN ? `<b style="left:${(be / capN * 100).toFixed(1)}%"></b>` : ''}</div>
      <div class="evc-n"><span><b>${t}</b>${e.capacity ? ' / ' + e.capacity : ''} billets</span><span>${be == null ? 'Indique le prix du billet' : t >= be ? '<span class="pos">rentable</span>' : 'rentable à partir de ' + be + ' billets'}</span></div>
      <div class="bar">${sm('sv-tix', 'Billets vendus', e.id)}${sm('sv-edit', 'Modifier', e.id)}</div></article>`; };
  return A.tplPage(b, {
    hero: { label: 'Résultat de ' + esc(A.monthName(S.month)), value: A.money(res, true), vcls: A.cls(res), chip: `${evM.length} événement${evM.length > 1 ? 's' : ''} ce mois${up[0] ? ' · prochain ' + (A.days(A.TODAY, up[0].date) === 0 ? 'ce soir' : 'dans ' + A.days(A.TODAY, up[0].date) + ' j') : ''}` },
    acts: [pri('sv-new', '+ Événement', b.id)],
    body: `${A.tiles([['Événements', String(evM.length), 'en ' + A.monthName(S.month)], ['Remplissage', fill == null ? '—' : A.pct1(fill), 'moyenne sur 12 mois'], ['Par soirée', p12.length ? A.money(A.sum(p12, evRes) / p12.length, true) : '—', 'résultat moyen sur 12 mois'], ['À venir', String(up.length), up[0] ? 'prochain le ' + A.dayLabel(up[0].date) : 'Rien de prévu']])}
    ${A.card('À venir', 'Le trait sur la jauge : le nombre de billets à vendre pour rentrer dans tes frais', up.length ? `<div class="evcs">${up.map(gauge).join('')}</div>` : '<p class="lbl">Aucun événement prévu.</p>', { btn: sm('sv-new', '+ Événement', b.id) })}
    ${A.card('Passés', past.length + ' événement' + (past.length > 1 ? 's' : ''), past.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Événement</th><th>Date</th><th class="n">Billets</th><th class="n">Remplissage</th><th class="n">Recettes</th><th class="n">Coûts</th><th class="n">Résultat</th><th></th></tr></thead><tbody>${past.map((e) => `<tr><td><b>${esc(e.name)}</b></td><td>${esc(A.dayLabel(e.date))}</td><td class="n">${e.tickets || 0}</td><td class="n">${e.capacity ? A.pct1((e.tickets || 0) / e.capacity) : '—'}</td><td class="n">${A.money((e.tickets || 0) * (e.price || 0) + (e.bar || 0))}</td><td class="n">${A.money(evCost(e))}</td><td class="n ${A.cls(evRes(e))}" style="font-weight:600">${A.money(evRes(e), true)}</td><td class="n">${sm('sv-edit', 'Modifier', e.id)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="lbl">Tes soirées passées et leur résultat apparaîtront ici.</p>')}`
  });
} };
const evForm = (biz, e) => A.itemForm(e ? 'Modifier l’événement' : 'Nouvel événement', EV, e || { date: A.addDays(A.TODAY, 14) }, (v) => {
  const id = e ? e.id : A.uid(), it = { ...(e ? A.strip(e) : {}), ...v, kind: 'ev', biz: e ? e.biz : biz, created: (e && e.created) || A.now() };
  A.put('items', id, it); syncEv({ ...it, id }); A.toast(e ? 'Événement modifié' : 'Événement ajouté');
}, e ? 'Enregistrer' : 'Ajouter', e ? delBtn('sv-del', e.id, 'Supprimer l’événement') : '');
A.ITEM_EDIT.ev = (e) => evForm(e.biz, e);

Object.assign(A.acts, {
  'sa-rel': (el) => relForm(bizOf(el), S.month), 'sa-cost': (el) => saasCost(bizOf(el)), 'sa-del': del('Relevé supprimé'),
  'co-new': (el) => elvForm(bizOf(el)), 'co-edit': (el, id) => { const i = A.get('items', id); if (i) elvForm(i.biz, i); }, 'co-sale': (el) => coSale(bizOf(el)), 'co-del': del('Élève supprimé'),
  'co-sess': (el, id) => { const i = A.get('items', id); if (!i) return;
    const n = sessOf(i).length + 1;
    A.itemForm('Séance avec ' + esc(i.name), [{ k: 'date', l: 'Date', t: 'date', req: 1, half: 1 }, { k: 'hours', l: 'Durée (h)', t: 'num', req: 1, half: 1 }, { k: 'note', l: 'Note', ph: 'Ce que vous avez travaillé' }], { date: A.TODAY, hours: i.length || 1 }, (v) => {
      if (!(v.hours > 0)) return 'Indique une durée.';
      A.put('ops', A.uid(), { kind: 'time', biz: i.biz, item: i.id, cat: 'seance', date: v.date, hours: v.hours, label: 'Séance · ' + i.name, note: v.note || '', created: A.now() });
      A.toast('Séance notée (' + n + (i.sessions ? ' / ' + i.sessions : '') + ')');
    }, 'Ajouter'); },
  'ag-new': (el) => cliForm(bizOf(el)), 'ag-edit': (el, id) => { const c = A.get('items', id); if (c) cliForm(c.biz, c); }, 'ag-month': (el) => agMonth(bizOf(el)), 'ag-del': del('Client supprimé'),
  'af-prog': (el) => progForm(bizOf(el)), 'af-stat': (el) => statForm(bizOf(el)), 'af-pdel': del('Programme supprimé'), 'af-sdel': del('Relevé supprimé'),
  'sv-new': (el) => evForm(bizOf(el)), 'sv-edit': (el, id) => { const e = A.get('items', id); if (e) evForm(e.biz, e); }, 'sv-del': del('Événement supprimé'),
  'sv-tix': (el, id) => { const e = A.get('items', id); if (!e) return;
    A.itemForm('Billets vendus : ' + esc(e.name), [{ k: 'tickets', l: 'Billets vendus à ce jour', t: 'int', req: 1 }], { tickets: e.tickets || 0 }, (v) => { const it = { ...A.strip(e), tickets: v.tickets }; A.put('items', e.id, it); syncEv({ ...it, id: e.id }); A.toast(v.tickets + ' billets'); }, 'Enregistrer'); }
});
})();
