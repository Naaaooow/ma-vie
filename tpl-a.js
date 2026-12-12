/* Ma vie — modèles de business, 1re partie : e-commerce, achat-revente, freelance, YouTube, immobilier locatif */
(() => {
const A = window.App, S = A.S, esc = A.esc, T = A.TPLS;
const pri = (act, label, id) => `<button class="btn pri" type="button" data-act="${act}" data-id="${esc(id)}">${label}</button>`;
const sec = (act, label, id) => `<button class="btn" type="button" data-act="${act}" data-id="${esc(id)}">${label}</button>`;
const sm = (act, label, id) => `<button class="btn sm" type="button" data-act="${act}" data-id="${esc(id)}">${label}</button>`;
const bizOf = (el) => (el && el.dataset && el.dataset.id) || (location.hash.match(/^#biz-(.+)$/) || [])[1];
const delta = (a, b) => (b ? (a >= b ? '+' : '−') + A.pct1(Math.abs(a - b) / Math.abs(b)) + ' vs ' + A.monthName(A.monthAdd(S.month, -1)) : '');
A.OP_FORMS = A.OP_FORMS || {};
const k = (v) => (Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(1).replace('.', ',') + ' M' : Math.abs(v) >= 1e4 ? Math.round(v / 1e3) + ' k' : Math.abs(v) >= 1e3 ? (v / 1e3).toFixed(1).replace('.', ',') + ' k' : String(Math.round(v)));

/* ============ 1. E-COMMERCE : du chiffre d'affaires à la marge ============ */
const SHOP_OUT = [['stock', 'Marchandise'], ['pub', 'Publicité'], ['frais', 'Frais de plateforme'], ['livraison', 'Livraison'], ['retours', 'Retours'], ['autre', 'Autres dépenses']];
function shopMonth(ops, m) {
  const r = { ca: 0, orders: 0, ch: {}, out: {}, outT: 0 };
  for (const o of ops) {
    if (!A.inMonth(o.date, m)) continue;
    if (o.kind === 'in') { r.ca += o.amount || 0; r.orders += o.orders || 0; const c = o.channel || 'Sans canal'; r.ch[c] = (r.ch[c] || 0) + (o.amount || 0); }
    else if (o.kind === 'out') { const c = SHOP_OUT.some((x) => x[0] === o.cat) ? o.cat : 'autre'; r.out[c] = (r.out[c] || 0) + (o.amount || 0); r.outT += o.amount || 0; }
  }
  r.margin = r.ca - r.outT; r.aov = r.orders ? r.ca / r.orders : 0; r.roas = r.out.pub ? r.ca / r.out.pub : 0;
  return r;
}
function waterfall(r) {
  const steps = [['Chiffre d’affaires', r.ca, 'ca']].concat(SHOP_OUT.filter(([c]) => r.out[c]).map(([c, l]) => [l, -r.out[c], 'out']), [['Marge', r.margin, 'res']]);
  let run = 0; const segs = steps.map(([l, v, t]) => { let a, b; if (t === 'ca') { a = 0; b = v; run = v; } else if (t === 'out') { a = run + v; b = run; run += v; } else { a = Math.min(0, v); b = Math.max(0, v); } return { l, v, t, a, b }; });
  const mn = Math.min(0, ...segs.map((s) => s.a)), mx = Math.max(1, ...segs.map((s) => s.b)), X = (v) => ((v - mn) / (mx - mn)) * 100;
  return `<ol class="wf">${segs.map((s) => `<li class="${s.t}${s.t === 'res' && s.v < 0 ? ' neg' : ''}"><span class="wf-l">${esc(s.l)}</span><span class="wf-t"><i style="left:${X(s.a).toFixed(2)}%;width:${Math.max(0.6, X(s.b) - X(s.a)).toFixed(2)}%"></i></span><span class="wf-v">${s.t === 'out' ? '−' + A.money(-s.v) : A.money(s.v, s.t === 'res')}</span></li>`).join('')}</ol>`;
}
T.shop = { name: 'E-commerce', desc: 'Ventes, commandes et panier moyen, avec le chemin de ton chiffre d’affaires jusqu’à ta marge.', page(b) {
  const ops = A.opsOf(b.id), r = shopMonth(ops, S.month), p = shopMonth(ops, A.monthAdd(S.month, -1));
  const chs = Object.entries(r.ch).sort((x, y) => y[1] - x[1]), cmax = Math.max(1, ...chs.map((c) => c[1]));
  return A.tplPage(b, {
    hero: { label: 'Marge de ' + esc(A.monthName(S.month)), value: A.money(r.margin, true), vcls: A.cls(r.margin), chip: `CA ${A.money(r.ca)} · ${r.orders} commande${r.orders > 1 ? 's' : ''}` },
    acts: [pri('shop-sale', '+ Ventes', b.id), sec('shop-cost', '+ Dépense', b.id)],
    body: `${A.tiles([['Chiffre d’affaires', A.money(r.ca), delta(r.ca, p.ca)], ['Commandes', String(r.orders), r.orders ? A.money(r.aov) + ' de panier moyen' : 'Note-les avec tes ventes'],
      ['Panier moyen', r.orders ? A.money(r.aov) : '—', p.orders ? A.money(p.aov) + ' le mois d’avant' : ''], ['Retour sur la pub', r.out.pub ? '×' + r.roas.toFixed(1).replace('.', ',') : '—', r.out.pub ? A.money(r.out.pub) + ' de pub' : 'Pas de pub ce mois-ci']])}
    ${A.card('Du chiffre d’affaires à la marge', 'Ce que chaque poste mange sur tes ventes de ' + esc(A.monthName(S.month)), r.ca || r.outT ? waterfall(r) : '<p class="lbl">Note tes ventes et tes dépenses du mois pour voir où part ton argent.</p>', { cls: 'wf-card' })}
    <div class="row">${A.card('Par canal', 'Où tu vends', chs.length ? `<ul class="bars-h">${chs.map(([c, v]) => `<li><span>${esc(c)}</span><span class="bh"><i style="width:${(v / cmax * 100).toFixed(1)}%"></i></span><b>${A.money(v)}</b></li>`).join('')}</ul>` : '<p class="lbl">Indique le canal (Shopify, Etsy, Vinted…) quand tu notes tes ventes.</p>', { flex: '1 1 300px' })}
    ${A.card('Marge par mois', '12 derniers mois', A.bars(A.series((m) => shopMonth(ops, m).margin, (v) => A.money(v, true)), { aria: 'Marge des 12 derniers mois' }), { flex: '2 1 420px' })}</div>`
  });
} };
const SHOP_SALE = [{ k: 'date', l: 'Date', t: 'date', req: 1, half: 1 }, { k: 'amount', l: 'Montant des ventes', t: 'money', req: 1, half: 1 }, { k: 'orders', l: 'Nombre de commandes', t: 'int', half: 1, ph: 'Ex. 12' }, { k: 'channel', l: 'Canal', half: 1, ph: 'Ex. Shopify, Etsy' }, { k: 'note', l: 'Note', ph: 'Facultatif' }];
const SHOP_COST = [{ k: 'date', l: 'Date', t: 'date', req: 1, half: 1 }, { k: 'amount', l: 'Montant', t: 'money', req: 1, half: 1 }, { k: 'cat', l: 'Poste', t: 'select', opts: SHOP_OUT }, { k: 'label', l: 'Libellé', ph: 'Ex. Campagne Meta, réassort' }, { k: 'note', l: 'Note', ph: 'Facultatif' }];
const shopSale = (biz, o) => A.itemForm(o ? 'Modifier les ventes' : 'Ventes', SHOP_SALE, o || { date: A.TODAY }, (v) => {
  if (!(v.amount > 0)) return 'Indique un montant positif.';
  A.put('ops', o ? o.id : A.uid(), { ...(o ? A.strip(o) : {}), kind: 'in', biz, date: v.date, amount: v.amount, orders: v.orders || 0, channel: v.channel || '', cat: 'vente', form: 'shop-sale', label: 'Ventes' + (v.channel ? ' · ' + v.channel : ''), note: v.note || '', created: (o && o.created) || A.now() });
  if (!o) A.toast('Ventes ajoutées');
}, o ? 'Enregistrer' : 'Ajouter');
const shopCost = (biz, o) => A.itemForm(o ? 'Modifier la dépense' : 'Dépense', SHOP_COST, o || { date: A.TODAY, cat: 'stock' }, (v) => {
  if (!(v.amount > 0)) return 'Indique un montant positif.';
  const lab = v.label || (SHOP_OUT.find((x) => x[0] === v.cat) || [])[1];
  A.put('ops', o ? o.id : A.uid(), { ...(o ? A.strip(o) : {}), kind: 'out', biz, date: v.date, amount: v.amount, cat: v.cat, form: 'shop-cost', label: lab, note: v.note || '', created: (o && o.created) || A.now() });
  if (!o) A.toast('Dépense ajoutée');
}, o ? 'Enregistrer' : 'Ajouter');
A.OP_FORMS['shop-sale'] = (o) => shopSale(o.biz, o); A.OP_FORMS['shop-cost'] = (o) => shopCost(o.biz, o);

/* ============ 2. ACHAT-REVENTE : le stock, son âge, la marge par article ============ */
const ART = [{ k: 'name', l: 'Article', req: 1, ph: 'Ex. Nike Dunk Low Panda 42' }, { k: 'cat', l: 'Catégorie', half: 1, ph: 'Ex. Sneakers' }, { k: 'platform', l: 'Vendu sur', half: 1, ph: 'Ex. Vinted' },
  { k: 'buy', l: 'Prix d’achat', t: 'money', req: 1, half: 1 }, { k: 'buyDate', l: 'Acheté le', t: 'date', req: 1, half: 1 }, { k: 'ask', l: 'Prix demandé', t: 'money', half: 1 }, { k: 'fees', l: 'Frais (port, commission)', t: 'money', half: 1 },
  { k: 'sell', l: 'Vendu à', t: 'money', half: 1 }, { k: 'sellDate', l: 'Vendu le', t: 'date', half: 1 }, { k: 'note', l: 'Note', ph: 'Taille, état, défaut…' }];
const sold = (i) => i.sell > 0 && !!i.sellDate;
const margin = (i) => (i.sell || 0) - (i.buy || 0) - (i.fees || 0);
function syncArt(i) { A.syncOps(i, [{ key: 'achat', kind: 'out', amount: i.buy, date: i.buyDate, cat: 'achat', label: 'Achat · ' + i.name }, sold(i) && { key: 'vente', kind: 'in', amount: i.sell, date: i.sellDate, cat: 'vente', label: 'Vente · ' + i.name }, sold(i) && { key: 'frais', kind: 'out', amount: i.fees, date: i.sellDate, cat: 'frais', label: 'Frais · ' + i.name }]); }
const AGES = [[7, 'moins d’1 semaine'], [30, '1 à 4 semaines'], [90, '1 à 3 mois'], [1e9, 'plus de 3 mois']];
T.resell = { name: 'Achat-revente', desc: 'Ton stock d’articles, depuis combien de temps il dort, et ta marge sur chaque vente.', page(b) {
  const its = A.itemsOf(b.id, 'art'), stock = its.filter((i) => !sold(i)).sort((x, y) => (x.buyDate || '').localeCompare(y.buyDate || '')), soldM = its.filter((i) => sold(i) && A.inMonth(i.sellDate, S.month));
  const mM = A.sum(soldM, margin), buyM = A.sum(soldM, (i) => i.buy || 0), allSold = its.filter(sold), base = soldM.length ? soldM : allSold;
  const avgDays = base.length ? Math.round(A.sum(base, (i) => Math.max(0, A.days(i.buyDate, i.sellDate))) / base.length) : null;
  const buckets = AGES.map(() => []); stock.forEach((i) => { const d = A.days(i.buyDate); buckets[AGES.findIndex(([lim]) => d < lim)].push(i); });
  const ageBar = stock.length ? `<div class="age">${buckets.map((bk, j) => bk.length ? `<i class="a${j}" style="flex:${bk.length}" title="${bk.length} · ${AGES[j][1]}"><b>${bk.length}</b></i>` : '').join('')}</div>
    <ul class="age-k">${AGES.map(([, l], j) => `<li><i class="a${j}"></i>${esc(l)} : ${buckets[j].length}</li>`).join('')}</ul>` : '<p class="lbl">Ton stock est vide.</p>';
  const old = stock.filter((i) => A.days(i.buyDate) >= 60).slice(0, 3);
  const card = (i) => { const d = A.days(i.buyDate); return `<article class="art a${AGES.findIndex(([lim]) => d < lim)}"><div class="art-h"><b>${esc(i.name)}</b><span class="lbl">${esc([i.cat, i.platform].filter(Boolean).join(' · ') || 'Article')}</span></div>
    <div class="art-n"><span>Acheté <b>${A.money(i.buy)}</b></span>${i.ask ? `<span>Demandé <b>${A.money(i.ask)}</b></span>` : ''}<span class="art-d">${d} j en stock</span></div>
    <div class="bar">${sm('rs-sold', 'Vendu', i.id)}${sm('rs-edit', 'Modifier', i.id)}</div></article>`; };
  return A.tplPage(b, {
    hero: { label: 'Marge de ' + esc(A.monthName(S.month)), value: A.money(mM, true), vcls: A.cls(mM), chip: `${soldM.length} vendu${soldM.length > 1 ? 's' : ''} · ${stock.length} en stock` },
    acts: [pri('rs-new', '+ Article', b.id)],
    body: `${A.tiles([['En stock', String(stock.length), A.money(A.sum(stock, (i) => i.buy || 0)) + ' immobilisés'], ['Vendus ce mois', String(soldM.length), soldM.length ? A.money(A.sum(soldM, (i) => i.sell)) + ' de ventes' : ''],
      ['Marge moyenne', buyM ? A.pct1(mM / buyM) : '—', 'sur le prix d’achat'], ['Délai de vente', avgDays == null ? '—' : avgDays + ' j', soldM.length ? 'en moyenne ce mois-ci' : 'en moyenne']])}
    ${A.card('Âge du stock', 'Plus un article dort, plus il te coûte : pense à baisser son prix', ageBar + (old.length ? `<p class="lbl" style="margin:0">Depuis plus de 2 mois : ${old.map((i) => esc(i.name) + ' (' + A.days(i.buyDate) + ' j)').join(', ')}</p>` : ''))}
    ${A.card('En stock', stock.length + ' article' + (stock.length > 1 ? 's' : '') + ', les plus anciens d’abord', stock.length ? `<div class="arts">${stock.map(card).join('')}</div>` : '<p class="lbl">Ajoute tes articles dès que tu les achètes.</p>', { btn: sm('rs-new', '+ Article', b.id) })}
    ${A.card('Vendus en ' + esc(A.monthName(S.month)), '', soldM.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Article</th><th class="n">Achat</th><th class="n">Vente</th><th class="n">Frais</th><th class="n">Marge</th><th class="n">Jours</th><th></th></tr></thead><tbody>${soldM.map((i) => `<tr><td style="font-weight:600">${esc(i.name)}</td><td class="n">${A.money(i.buy)}</td><td class="n">${A.money(i.sell)}</td><td class="n">${A.money(i.fees || 0)}</td><td class="n ${A.cls(margin(i))}" style="font-weight:600">${A.money(margin(i), true)} <small class="lbl">${i.buy ? A.pct1(margin(i) / i.buy) : ''}</small></td><td class="n">${Math.max(0, A.days(i.buyDate, i.sellDate))}</td><td class="n">${sm('rs-edit', 'Modifier', i.id)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="lbl">Aucune vente ce mois-ci.</p>')}`
  });
} };
const artForm = (biz, i) => A.itemForm(i ? 'Modifier l’article' : 'Nouvel article', ART, i || { buyDate: A.TODAY }, (v) => {
  if ((v.sell > 0) !== !!v.sellDate) return 'Pour une vente, indique le prix et la date.';
  const id = i ? i.id : A.uid(), it = { ...(i ? A.strip(i) : {}), ...v, kind: 'art', biz: i ? i.biz : biz, created: (i && i.created) || A.now() };
  A.put('items', id, it); syncArt({ ...it, id }); A.toast(i ? 'Article modifié' : 'Article ajouté au stock');
}, i ? 'Enregistrer' : 'Ajouter', i ? `<button class="btn ghost" type="button" data-dlgact="rs-del" data-id="${esc(i.id)}" style="color:var(--loss);align-self:flex-start">Supprimer l’article</button>` : '');
const artSold = (i) => A.itemForm('Vendu : ' + esc(i.name), [{ k: 'sell', l: 'Vendu à', t: 'money', req: 1, half: 1 }, { k: 'sellDate', l: 'Le', t: 'date', req: 1, half: 1 }, { k: 'fees', l: 'Frais (port, commission)', t: 'money' }], { sell: i.ask || '', sellDate: A.TODAY, fees: i.fees }, (v) => {
  const it = { ...A.strip(i), ...v }; A.put('items', i.id, it); syncArt({ ...it, id: i.id });
  const m = margin(it); A.toast('Vendu : ' + A.money(m, true) + ' de marge');
}, 'Valider la vente');
A.ITEM_EDIT.art = (i) => artForm(i.biz, i);

/* ============ 3. FREELANCE : devis → accepté → facturé → payé ============ */
const STAGES = [['devis', 'Devis envoyé'], ['accepte', 'Accepté'], ['facture', 'Facturé'], ['paye', 'Payé'], ['perdu', 'Perdu']];
const MIS = [{ k: 'client', l: 'Client', req: 1, half: 1 }, { k: 'title', l: 'Mission', half: 1, ph: 'Ex. Site vitrine' }, { k: 'amount', l: 'Montant', t: 'money', req: 1, half: 1 }, { k: 'days', l: 'Jours de travail', t: 'num', half: 1, ph: 'Ex. 5' },
  { k: 'status', l: 'Étape', t: 'select', opts: STAGES }, { k: 'quoteDate', l: 'Devis du', t: 'date', half: 1 }, { k: 'invoiceDate', l: 'Facturé le', t: 'date', half: 1 }, { k: 'due', l: 'À payer avant le', t: 'date', half: 1 }, { k: 'paidDate', l: 'Payé le', t: 'date', half: 1 }, { k: 'note', l: 'Note', ph: 'Facultatif' }];
const syncMis = (i) => A.syncOps(i, [i.status === 'paye' && { key: 'paye', kind: 'in', amount: i.amount, date: i.paidDate, cat: 'paiement', label: (i.title ? i.title + ' · ' : '') + i.client }]);
T.free = { name: 'Freelance', desc: 'Tes missions du devis jusqu’au paiement, l’argent à encaisser, les retards et ton taux journalier.', page(b) {
  const its = A.itemsOf(b.id, 'mis'), by = (s) => its.filter((i) => i.status === s);
  const paidM = by('paye').filter((i) => A.inMonth(i.paidDate, S.month)), toGet = by('facture'), late = toGet.filter((i) => i.due && i.due < A.TODAY);
  const y = A.last12()[0], paid12 = by('paye').filter((i) => (i.paidDate || '') >= y), tjmDays = A.sum(paid12.filter((i) => i.days > 0), (i) => i.days), tjm = tjmDays ? A.sum(paid12.filter((i) => i.days > 0), (i) => i.amount) / tjmDays : 0;
  const decided = its.filter((i) => i.status !== 'devis'), won = decided.filter((i) => i.status !== 'perdu');
  const col = (s, list, foot) => `<div class="pcol"><div class="pcol-h"><b>${esc(STAGES.find((x) => x[0] === s)[1])}</b><span>${A.money(A.sum(list, (i) => i.amount || 0))}</span></div>${list.map((i) => {
    const lateD = s === 'facture' && i.due && i.due < A.TODAY ? A.days(i.due) : 0;
    const info = s === 'devis' ? (i.quoteDate ? 'envoyé le ' + A.dayLabel(i.quoteDate) : '') : s === 'facture' ? (lateD ? `<span class="neg">en retard de ${lateD} j</span>` : i.due ? 'à payer avant le ' + A.dayLabel(i.due) : '') : s === 'paye' ? 'payé le ' + A.dayLabel(i.paidDate) : '';
    const next = { devis: ['fr-acc', 'Accepté'], accepte: ['fr-inv', 'Facturer'], facture: ['fr-paid', 'Payé'] }[s];
    return `<article class="pcard${lateD ? ' late' : ''}"><b>${esc(i.client)}</b>${i.title ? `<span class="lbl">${esc(i.title)}</span>` : ''}<span class="pcard-a">${A.money(i.amount)}</span>${info ? `<span class="lbl">${info}</span>` : ''}
      <div class="bar">${next ? sm(next[0], next[1], i.id) : ''}${sm('fr-edit', 'Modifier', i.id)}</div></article>`; }).join('') || `<p class="lbl">${foot}</p>`}</div>`;
  const clients = {}; paid12.forEach((i) => (clients[i.client] = (clients[i.client] || 0) + (i.amount || 0)));
  const cl = Object.entries(clients).sort((x, y2) => y2[1] - x[1]).slice(0, 6), cmax = Math.max(1, ...cl.map((c) => c[1]));
  return A.tplPage(b, {
    hero: { label: 'Encaissé en ' + esc(A.monthName(S.month)), value: A.money(A.sum(paidM, (i) => i.amount)), chip: toGet.length ? `${A.money(A.sum(toGet, (i) => i.amount))} à encaisser${late.length ? ' · dont ' + A.money(A.sum(late, (i) => i.amount)) + ' en retard' : ''}` : 'Rien en attente de paiement', ccls: late.length ? 'neg' : '' },
    acts: [pri('fr-new', '+ Mission', b.id)],
    body: `${A.tiles([['Encaissé', A.money(A.sum(paidM, (i) => i.amount)), paidM.length + ' paiement' + (paidM.length > 1 ? 's' : '')], ['À encaisser', A.money(A.sum(toGet, (i) => i.amount)), toGet.length + ' facture' + (toGet.length > 1 ? 's' : '')],
      ['En retard', A.money(A.sum(late, (i) => i.amount)), late.length ? late.length + ' à relancer' : 'Aucun retard', late.length ? 'neg' : ''], ['Taux journalier', tjm ? A.money(tjm) : '—', tjm ? 'moyenne sur 12 mois' : 'Indique les jours de tes missions']])}
    ${A.card('Tes missions', 'De gauche à droite : chaque bouton fait avancer la mission', `<div class="pipe">${col('devis', by('devis'), 'Aucun devis en attente')}${col('accepte', by('accepte'), 'Rien à facturer')}${col('facture', toGet.sort((x, y2) => (x.due || '').localeCompare(y2.due || '')), 'Aucune facture en attente')}${col('paye', paidM, 'Rien d’encaissé ce mois-ci')}</div>
      ${decided.length ? `<p class="lbl" style="margin:0">Devis acceptés : ${A.pct1(won.length / decided.length)} (${won.length} sur ${decided.length})${by('perdu').length ? ' · ' + by('perdu').length + ' perdu' + (by('perdu').length > 1 ? 's' : '') : ''}</p>` : ''}`, { btn: sm('fr-new', '+ Mission', b.id) })}
    <div class="row">${A.card('Meilleurs clients', 'Encaissé sur 12 mois', cl.length ? `<ul class="bars-h">${cl.map(([c, v]) => `<li><span>${esc(c)}</span><span class="bh"><i style="width:${(v / cmax * 100).toFixed(1)}%"></i></span><b>${A.money(v)}</b></li>`).join('')}</ul>` : '<p class="lbl">Tes clients apparaîtront ici après leurs premiers paiements.</p>', { flex: '1 1 300px' })}
    ${A.card('Encaissé par mois', '12 derniers mois', A.bars(A.series((m) => A.sum(by('paye').filter((i) => A.inMonth(i.paidDate, m)), (i) => i.amount)), { aria: 'Encaissé par mois', cls: 'acc' }), { flex: '2 1 420px' })}</div>`
  });
} };
const misForm = (biz, i) => A.itemForm(i ? 'Modifier la mission' : 'Nouvelle mission', MIS, i || { status: 'devis', quoteDate: A.TODAY }, (v) => {
  if (v.status === 'paye' && !v.paidDate) return 'Indique la date du paiement.';
  const id = i ? i.id : A.uid(), it = { ...(i ? A.strip(i) : {}), ...v, kind: 'mis', biz: i ? i.biz : biz, created: (i && i.created) || A.now() };
  A.put('items', id, it); syncMis({ ...it, id }); A.toast(i ? 'Mission modifiée' : 'Mission ajoutée');
}, i ? 'Enregistrer' : 'Ajouter', i ? `<button class="btn ghost" type="button" data-dlgact="fr-del" data-id="${esc(i.id)}" style="color:var(--loss);align-self:flex-start">Supprimer la mission</button>` : '');
const misStep = (i, patch, msg) => { const it = { ...A.strip(i), ...patch }; A.put('items', i.id, it); syncMis({ ...it, id: i.id }); A.toast(msg); };
A.ITEM_EDIT.mis = (i) => misForm(i.biz, i);

/* ============ 4. YOUTUBE / CONTENU : rythme de publication, vues par vidéo, revenu pour 1 000 vues ============ */
const VID = [{ k: 'title', l: 'Titre', req: 1, max: 160 }, { k: 'date', l: 'Publiée le', t: 'date', req: 1, half: 1 }, { k: 'type', l: 'Format', t: 'select', half: 1, opts: [['video', 'Vidéo'], ['short', 'Short'], ['live', 'Live']] },
  { k: 'views', l: 'Vues', t: 'int', half: 1 }, { k: 'revenue', l: 'Revenus de la vidéo', t: 'money', half: 1, hint: 'Ce que YouTube Studio indique pour cette vidéo : sert au revenu pour 1 000 vues.' }, { k: 'sponsor', l: 'Sponsor', t: 'money', half: 1 }, { k: 'brand', l: 'Marque', half: 1, ph: 'Facultatif' }];
const TUBE_COST = [['materiel', 'Matériel'], ['montage', 'Montage, miniatures'], ['logiciel', 'Logiciels, musique'], ['autre', 'Autre']];
const syncVid = (i) => A.syncOps(i, [{ key: 'sponsor', kind: 'in', amount: i.sponsor, date: i.date, cat: 'sponsor', label: 'Sponsor' + (i.brand ? ' ' + i.brand : '') + ' · ' + i.title }]);
T.tube = { name: 'YouTube / contenu', desc: 'Tes vidéos, ton rythme de publication, les vues de chacune et ce que tu gagnes pour 1 000 vues.', page(b) {
  const ops = A.opsOf(b.id), vids = A.itemsOf(b.id, 'vid').sort((x, y) => (y.date || '').localeCompare(x.date || '')), vM = vids.filter((v) => A.inMonth(v.date, S.month));
  const inM = A.sumOps(ops, 'in', null, S.month), outM = A.sumOps(ops, 'out', null, S.month), viewsM = A.sum(vM, (v) => v.views || 0);
  const withRev = vids.filter((v) => v.revenue > 0 && v.views > 0), rpm = withRev.length ? A.sum(withRev, (v) => v.revenue) / A.sum(withRev, (v) => v.views) * 1000 : 0;
  /* rythme : 16 dernières semaines */
  const monday = (d) => { const x = new Date(d + 'T00:00'); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return A.isoDay(x); }, w0 = monday(A.TODAY), weeks = Array.from({ length: 16 }, (_, j) => A.addDays(w0, (j - 15) * 7));
  const cnt = weeks.map((w) => vids.filter((v) => v.date >= w && v.date < A.addDays(w, 7)).length), active = cnt.filter(Boolean).length;
  const cad = `<div class="cad">${weeks.map((w, j) => `<i class="c${Math.min(3, cnt[j])}" title="Semaine du ${esc(A.dayLabel(w))} : ${cnt[j]} vidéo${cnt[j] > 1 ? 's' : ''}"></i>`).join('')}</div><div class="cad-x"><span>il y a 16 semaines</span><span>cette semaine</span></div>
    <p class="lbl" style="margin:0">${active} semaine${active > 1 ? 's' : ''} sur 16 avec au moins une vidéo</p>`;
  const last = vids.slice(0, 12).reverse(), vmax = Math.max(1, ...last.map((v) => v.views || 0)), best = last.reduce((m, v) => (!m || (v.views || 0) > (m.views || 0) ? v : m), null);
  const vb = last.length ? `<div class="vbars">${last.map((v) => `<button type="button" class="vb${v === best ? ' best' : ''}" data-act="vd-edit" data-id="${esc(v.id)}" title="${esc(v.title)} · ${(v.views || 0).toLocaleString('fr-FR')} vues"><b>${k(v.views || 0)}</b><i style="height:${Math.max(2, (v.views || 0) / vmax * 100).toFixed(1)}%"></i></button>`).join('')}</div>${best ? `<p class="lbl" style="margin:0">Meilleure : « ${esc(best.title)} »</p>` : ''}` : '<p class="lbl">Ajoute tes vidéos pour comparer leurs vues.</p>';
  return A.tplPage(b, {
    hero: { label: 'Revenus de ' + esc(A.monthName(S.month)), value: A.money(inM), chip: `${vM.length} vidéo${vM.length > 1 ? 's' : ''} publiée${vM.length > 1 ? 's' : ''} · ${viewsM.toLocaleString('fr-FR')} vues`, ccls: '' },
    acts: [pri('vd-new', '+ Vidéo', b.id), sec('vd-pay', '+ Paiement YouTube', b.id)], more: [['vd-cost', '+ Dépense', b.id]],
    body: `${A.tiles([['Vidéos publiées', String(vM.length), 'en ' + A.monthName(S.month)], ['Vues', viewsM.toLocaleString('fr-FR'), 'des vidéos du mois'], ['Pour 1 000 vues', rpm ? A.money(rpm) : '—', rpm ? 'moyenne de tes vidéos' : 'Indique les revenus d’une vidéo'], ['Résultat du mois', A.money(inM - outM, true), outM ? A.money(outM) + ' de dépenses' : 'Aucune dépense', A.cls(inM - outM)]])}
    <div class="row">${A.card('Rythme de publication', 'Chaque case est une semaine : plus elle est foncée, plus tu as publié', cad, { flex: '1 1 320px' })}${A.card('Vues par vidéo', 'Tes 12 dernières vidéos', vb, { flex: '2 1 420px' })}</div>
    ${A.card('Tes vidéos', vids.length + ' au total', vids.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Vidéo</th><th>Publiée</th><th class="n">Vues</th><th class="n">Revenus</th><th class="n">Pour 1 000 vues</th><th class="n">Sponsor</th><th></th></tr></thead><tbody>${vids.slice(0, 30).map((v) => `<tr><td style="font-weight:600">${esc(v.title)}${v.type && v.type !== 'video' ? ` <small class="lbl">${v.type === 'short' ? 'Short' : 'Live'}</small>` : ''}</td><td>${esc(A.dayLabel(v.date))}</td><td class="n">${(v.views || 0).toLocaleString('fr-FR')}</td><td class="n">${v.revenue ? A.money(v.revenue) : '—'}</td><td class="n">${v.revenue && v.views ? A.money(v.revenue / v.views * 1000) : '—'}</td><td class="n">${v.sponsor ? A.money(v.sponsor) : ''}</td><td class="n">${sm('vd-edit', 'Modifier', v.id)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="lbl">Aucune vidéo pour l’instant.</p>', { btn: sm('vd-new', '+ Vidéo', b.id) })}`
  });
} };
const vidForm = (biz, i) => A.itemForm(i ? 'Modifier la vidéo' : 'Nouvelle vidéo', VID, i || { date: A.TODAY, type: 'video' }, (v) => {
  const id = i ? i.id : A.uid(), it = { ...(i ? A.strip(i) : {}), ...v, kind: 'vid', biz: i ? i.biz : biz, created: (i && i.created) || A.now() };
  A.put('items', id, it); syncVid({ ...it, id }); A.toast(i ? 'Vidéo modifiée' : 'Vidéo ajoutée');
}, i ? 'Enregistrer' : 'Ajouter', i ? `<button class="btn ghost" type="button" data-dlgact="vd-del" data-id="${esc(i.id)}" style="color:var(--loss);align-self:flex-start">Supprimer la vidéo</button>` : '');
const tubePay = (biz, o) => A.itemForm(o ? 'Modifier le paiement' : 'Paiement YouTube', [{ k: 'date', l: 'Reçu le', t: 'date', req: 1, half: 1 }, { k: 'amount', l: 'Montant', t: 'money', req: 1, half: 1 }, { k: 'note', l: 'Note', ph: 'Ex. AdSense de novembre' }], o || { date: A.TODAY }, (v) => {
  A.put('ops', o ? o.id : A.uid(), { ...(o ? A.strip(o) : {}), kind: 'in', biz, date: v.date, amount: v.amount, cat: 'adsense', form: 'tube-pay', label: 'Paiement YouTube', note: v.note || '', created: (o && o.created) || A.now() }); if (!o) A.toast('Paiement ajouté');
}, o ? 'Enregistrer' : 'Ajouter');
const tubeCost = (biz, o) => A.itemForm(o ? 'Modifier la dépense' : 'Dépense', [{ k: 'date', l: 'Date', t: 'date', req: 1, half: 1 }, { k: 'amount', l: 'Montant', t: 'money', req: 1, half: 1 }, { k: 'cat', l: 'Pour', t: 'select', opts: TUBE_COST }, { k: 'label', l: 'Libellé', ph: 'Ex. Micro, monteur' }], o || { date: A.TODAY, cat: 'materiel' }, (v) => {
  A.put('ops', o ? o.id : A.uid(), { ...(o ? A.strip(o) : {}), kind: 'out', biz, date: v.date, amount: v.amount, cat: v.cat, form: 'tube-cost', label: v.label || TUBE_COST.find((x) => x[0] === v.cat)[1], created: (o && o.created) || A.now() }); if (!o) A.toast('Dépense ajoutée');
}, o ? 'Enregistrer' : 'Ajouter');
A.OP_FORMS['tube-pay'] = (o) => tubePay(o.biz, o); A.OP_FORMS['tube-cost'] = (o) => tubeCost(o.biz, o);
A.ITEM_EDIT.vid = (i) => vidForm(i.biz, i);

/* ============ 5. IMMOBILIER LOCATIF : chaque bien, ses mois loués, son rendement ============ */
const BIEN = [{ k: 'name', l: 'Bien', req: 1, ph: 'Ex. T2 rue Victor Hugo' }, { k: 'price', l: 'Prix d’achat tout compris', t: 'money', req: 1, hint: 'Prix, frais de notaire et travaux.' },
  { k: 'rent', l: 'Loyer mensuel', t: 'money', req: 1, half: 1 }, { k: 'charges', l: 'Charges mensuelles', t: 'money', half: 1 }, { k: 'loan', l: 'Mensualité de crédit', t: 'money', half: 1 }, { k: 'rentDay', l: 'Jour du loyer', t: 'int', half: 1, ph: '5' },
  { k: 'tenant', l: 'Locataire', half: 1, ph: 'Facultatif' }, { k: 'state', l: 'Situation', t: 'select', half: 1, opts: [['loue', 'Loué'], ['vide', 'Vide']] }];
const rentOp = (p, m) => A.get('ops', p.id + '-loyer-' + m);
T.immo = { name: 'Immobilier locatif', desc: 'Tes biens, les loyers reçus mois par mois, le cash-flow après crédit et le rendement de chacun.', page(b) {
  const ops = A.opsOf(b.id), ps = A.itemsOf(b.id, 'bien').sort((x, y) => (x.created || '').localeCompare(y.created || ''));
  const inM = A.sumOps(ops, 'in', null, S.month), outM = A.sumOps(ops, 'out', null, S.month), rentsM = A.sumOps(ops, 'in', 'loyer', S.month);
  const price = A.sum(ps, (p) => p.price || 0), gross = price ? A.sum(ps, (p) => (p.rent || 0) * 12) / price : 0, net = price ? A.sum(ps, (p) => ((p.rent || 0) - (p.charges || 0)) * 12) / price : 0;
  const months = A.last12(), slots = ps.length * 12, paid = A.sum(ps, (p) => months.filter((m) => rentOp(p, m) || ops.some((o) => o.prop === p.id && o.cat === 'loyer' && A.inMonth(o.date, m))).length);
  const done = ps.length && ps.every((p) => p.state === 'vide' || rentOp(p, S.month));
  const card = (p) => { const cf = (p.rent || 0) - (p.charges || 0) - (p.loan || 0);
    return `<article class="prop"><div class="prop-h"><div><b>${esc(p.name)}</b><span class="lbl">${p.state === 'vide' ? '<span class="neg">Vide</span>' : 'Loué' + (p.tenant ? ' à ' + esc(p.tenant) : '')}</span></div>${sm('im-edit', 'Modifier', p.id)}</div>
      <dl class="prop-n"><div><dt>Loyer</dt><dd>${A.money(p.rent || 0)}</dd></div><div><dt>Charges</dt><dd>${A.money(p.charges || 0)}</dd></div><div><dt>Crédit</dt><dd>${A.money(p.loan || 0)}</dd></div><div><dt>Cash-flow</dt><dd class="${A.cls(cf)}">${A.money(cf, true)}</dd></div></dl>
      <div class="occ" aria-label="Loyers reçus sur 12 mois">${months.map((m) => `<i class="${rentOp(p, m) ? 'on' : ''}${m === S.month ? ' cur' : ''}" title="${esc(A.monthLong(m))} : ${rentOp(p, m) ? 'loyer reçu' : 'pas de loyer'}"><b>${esc(A.monthShort(m).charAt(0).toUpperCase())}</b></i>`).join('')}</div>
      <p class="lbl" style="margin:0">Rendement brut ${p.price ? A.pct1(p.rent * 12 / p.price) : '—'} · net ${p.price ? A.pct1(((p.rent || 0) - (p.charges || 0)) * 12 / p.price) : '—'}</p></article>`; };
  return A.tplPage(b, {
    hero: { label: 'Cash-flow de ' + esc(A.monthName(S.month)), value: A.money(inM - outM, true), vcls: A.cls(inM - outM), chip: `Loyers ${A.money(rentsM)} · ${ps.length} bien${ps.length > 1 ? 's' : ''}` },
    acts: [ps.length ? pri('im-month', done ? A.monthName(S.month).replace(/^./, (c) => c.toUpperCase()) + ' enregistré' : 'Enregistrer ' + A.monthName(S.month), b.id) : pri('im-new', '+ Bien', b.id), ps.length ? sec('im-new', '+ Bien', b.id) : ''].filter(Boolean),
    body: `${A.tiles([['Loyers reçus', A.money(rentsM), 'en ' + A.monthName(S.month)], ['Cash-flow', A.money(inM - outM, true), 'après charges et crédit', A.cls(inM - outM)], ['Rendement brut', gross ? A.pct1(gross) : '—', net ? 'net de charges : ' + A.pct1(net) : ''], ['Occupation', slots ? A.pct1(paid / slots) : '—', 'loyers reçus sur 12 mois']])}
    ${ps.length ? `<p class="lbl" style="margin:0">« Enregistrer ${esc(A.monthName(S.month))} » note d’un coup le loyer de chaque bien loué, ses charges et son crédit. Si un loyer n’est pas arrivé, supprime-le dans le journal.</p>` : ''}
    ${ps.length ? `<div class="props">${ps.map(card).join('')}</div>` : `<div class="empty"><p style="margin:0">Ajoute ton premier bien : prix, loyer, charges, crédit.</p>${pri('im-new', '+ Bien', b.id)}</div>`}
    ${A.card('Cash-flow par mois', '12 derniers mois, après charges et crédit', A.bars(A.series((m) => A.sumOps(ops, 'in', null, m) - A.sumOps(ops, 'out', null, m), (v) => A.money(v, true)), { aria: 'Cash-flow par mois' }))}`
  });
} };
const bienForm = (biz, p) => A.itemForm(p ? 'Modifier le bien' : 'Nouveau bien', BIEN, p || { state: 'loue', rentDay: 5 }, (v) => {
  A.put('items', p ? p.id : A.uid(), { ...(p ? A.strip(p) : {}), ...v, rentDay: v.rentDay || 5, kind: 'bien', biz: p ? p.biz : biz, created: (p && p.created) || A.now() }); A.toast(p ? 'Bien modifié' : 'Bien ajouté');
}, p ? 'Enregistrer' : 'Ajouter', p ? `<button class="btn ghost" type="button" data-dlgact="im-del" data-id="${esc(p.id)}" style="color:var(--loss);align-self:flex-start">Supprimer le bien</button>` : '');
function immoMonth(biz) {
  const m = S.month; let n = 0;
  for (const p of A.itemsOf(biz, 'bien')) {
    const d = A.monthDay(m, p.rentDay || 5), base = { biz, prop: p.id, date: d > A.TODAY && m === A.TODAY.slice(0, 7) ? A.TODAY : d };
    if (p.state !== 'vide' && p.rent > 0) { A.putOp(p.id + '-loyer-' + m, { ...base, kind: 'in', amount: p.rent, cat: 'loyer', label: 'Loyer · ' + p.name }); n++; }
    if (p.charges > 0) A.putOp(p.id + '-charges-' + m, { ...base, kind: 'out', amount: p.charges, cat: 'charges', label: 'Charges · ' + p.name });
    if (p.loan > 0) A.putOp(p.id + '-credit-' + m, { ...base, kind: 'out', amount: p.loan, cat: 'credit', label: 'Crédit · ' + p.name });
  }
  A.toast(n ? n + ' loyer' + (n > 1 ? 's' : '') + ' de ' + A.monthName(m) + ' enregistré' + (n > 1 ? 's' : '') : 'Charges de ' + A.monthName(m) + ' enregistrées');
}
A.ITEM_EDIT.bien = (p) => bienForm(p.biz, p);

Object.assign(A.acts, {
  'shop-sale': (el) => shopSale(bizOf(el)), 'shop-cost': (el) => shopCost(bizOf(el)),
  'rs-new': (el) => artForm(bizOf(el)), 'rs-edit': (el, id) => { const i = A.get('items', id); if (i) artForm(i.biz, i); }, 'rs-sold': (el, id) => { const i = A.get('items', id); if (i) artSold(i); },
  'rs-del': (el, id) => { const i = A.get('items', id); if (i) { A.closeDlg(); A.removeItem(i, 'Article supprimé'); } },
  'fr-new': (el) => misForm(bizOf(el)), 'fr-edit': (el, id) => { const i = A.get('items', id); if (i) misForm(i.biz, i); },
  'fr-del': (el, id) => { const i = A.get('items', id); if (i) { A.closeDlg(); A.removeItem(i, 'Mission supprimée'); } },
  'fr-acc': (el, id) => { const i = A.get('items', id); if (i) misStep(i, { status: 'accepte' }, 'Mission acceptée'); },
  'fr-inv': (el, id) => { const i = A.get('items', id); if (i) A.itemForm('Facturer : ' + esc(i.client), [{ k: 'invoiceDate', l: 'Facturé le', t: 'date', req: 1, half: 1 }, { k: 'due', l: 'À payer avant le', t: 'date', req: 1, half: 1 }], { invoiceDate: A.TODAY, due: A.addDays(A.TODAY, 30) }, (v) => misStep(i, { status: 'facture', ...v }, 'Facture notée'), 'Valider'); },
  'fr-paid': (el, id) => { const i = A.get('items', id); if (i) A.itemForm('Payé : ' + esc(i.client), [{ k: 'paidDate', l: 'Payé le', t: 'date', req: 1 }], { paidDate: A.TODAY }, (v) => misStep(i, { status: 'paye', ...v }, A.money(i.amount) + ' encaissés'), 'Valider'); },
  'vd-new': (el) => vidForm(bizOf(el)), 'vd-edit': (el, id) => { const i = A.get('items', id); if (i) vidForm(i.biz, i); }, 'vd-pay': (el) => tubePay(bizOf(el)), 'vd-cost': (el, id) => tubeCost(id || bizOf(el)),
  'vd-del': (el, id) => { const i = A.get('items', id); if (i) { A.closeDlg(); A.removeItem(i, 'Vidéo supprimée'); } },
  'im-new': (el) => bienForm(bizOf(el)), 'im-edit': (el, id) => { const p = A.get('items', id); if (p) bienForm(p.biz, p); }, 'im-month': (el) => immoMonth(bizOf(el)),
  'im-del': (el, id) => { const p = A.get('items', id); if (p) { A.closeDlg(); A.removeItem(p, 'Bien supprimé'); } }
});
})();
